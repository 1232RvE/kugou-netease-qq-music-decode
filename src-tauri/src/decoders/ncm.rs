use super::{
    cover_bytes_to_data_url, detect_audio_ext, resolve_output_path, DecodeError, DecodeMetadata,
    DecodeResult, ProgressCb,
};
use aes::cipher::{generic_array::GenericArray, BlockDecrypt, KeyInit};
use aes::Aes128;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use id3::frame::{Picture, PictureType};
use id3::TagLike;
use serde::Deserialize;
use serde_json::Value;
use std::fs::File;
use std::io::{BufReader, BufWriter, Read, Seek, SeekFrom, Write};
use std::path::Path;

const NCM_MAGIC: &[u8; 8] = b"CTENFDAM";
const CORE_KEY: [u8; 16] = [
    0x68, 0x7A, 0x48, 0x52, 0x41, 0x6D, 0x73, 0x6F, 0x35, 0x6B, 0x49, 0x6E, 0x62, 0x61, 0x78, 0x57,
];
const META_KEY: [u8; 16] = [
    0x23, 0x31, 0x34, 0x6C, 0x6A, 0x6B, 0x5F, 0x21, 0x5C, 0x5D, 0x26, 0x30, 0x55, 0x3C, 0x27, 0x28,
];

#[derive(Debug, Deserialize)]
struct NcmMetaJson {
    #[serde(rename = "musicName")]
    music_name: Option<String>,
    artist: Option<Vec<Value>>,
    album: Option<String>,
    format: Option<String>,
}

fn aes128_ecb_decrypt(key: &[u8; 16], data: &[u8]) -> Result<Vec<u8>, DecodeError> {
    if data.is_empty() || data.len() % 16 != 0 {
        return Err(DecodeError::Crypto("AES 数据长度不是 16 的倍数".into()));
    }
    let cipher = Aes128::new(GenericArray::from_slice(key));
    let mut out = data.to_vec();
    for chunk in out.chunks_exact_mut(16) {
        cipher.decrypt_block(GenericArray::from_mut_slice(chunk));
    }
    let pad = *out.last().unwrap_or(&0) as usize;
    if pad == 0 || pad > 16 || pad > out.len() {
        return Err(DecodeError::Crypto("PKCS7 填充无效".into()));
    }
    if !out[out.len() - pad..].iter().all(|&b| b as usize == pad) {
        return Err(DecodeError::Crypto("PKCS7 填充校验失败".into()));
    }
    out.truncate(out.len() - pad);
    Ok(out)
}

fn build_rc4_keystream(key: &[u8]) -> [u8; 256] {
    let mut key_box = [0u8; 256];
    for (i, slot) in key_box.iter_mut().enumerate() {
        *slot = i as u8;
    }

    let mut last_byte: usize = 0;
    let mut key_offset: usize = 0;
    for i in 0..256 {
        let swap = key_box[i];
        let c = swap
            .wrapping_add(last_byte as u8)
            .wrapping_add(key[key_offset]);
        key_offset += 1;
        if key_offset >= key.len() {
            key_offset = 0;
        }
        key_box[i] = key_box[c as usize];
        key_box[c as usize] = swap;
        last_byte = c as usize;
    }

    let mut keystream = [0u8; 256];
    for (i, slot) in keystream.iter_mut().enumerate() {
        let j = (i + 1) & 0xFF;
        let a = key_box[j] as usize;
        let b = key_box[(a + j) & 0xFF] as usize;
        *slot = key_box[(a + b) & 0xFF];
    }
    keystream
}

fn read_u32_le<R: Read>(r: &mut R) -> Result<u32, DecodeError> {
    let mut b = [0u8; 4];
    r.read_exact(&mut b)?;
    Ok(u32::from_le_bytes(b))
}

fn parse_artists(artists: &[Value]) -> Option<String> {
    let names: Vec<String> = artists
        .iter()
        .filter_map(|v| match v {
            Value::Array(arr) => arr.first().and_then(|x| x.as_str()).map(|s| s.to_string()),
            Value::String(s) => Some(s.clone()),
            _ => None,
        })
        .filter(|s| !s.is_empty())
        .collect();
    if names.is_empty() {
        None
    } else {
        Some(names.join(" / "))
    }
}

fn embed_metadata(
    out_path: &Path,
    ext: &str,
    meta: &DecodeMetadata,
    cover_bytes: &[u8],
) -> Result<(), String> {
    let cover_mime = if cover_bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else {
        "image/jpeg"
    };

    match ext {
        "mp3" => {
            let mut tag = id3::Tag::read_from_path(out_path).unwrap_or_default();
            if let Some(t) = &meta.title {
                tag.set_title(t);
            }
            if let Some(a) = &meta.artist {
                tag.set_artist(a);
            }
            if let Some(al) = &meta.album {
                tag.set_album(al);
            }
            if !cover_bytes.is_empty() {
                tag.remove_picture_by_type(PictureType::CoverFront);
                tag.add_frame(Picture {
                    mime_type: cover_mime.to_string(),
                    picture_type: PictureType::CoverFront,
                    description: "Cover".to_string(),
                    data: cover_bytes.to_vec(),
                });
            }
            tag.write_to_path(out_path, id3::Version::Id3v23)
                .map_err(|e| e.to_string())?;
        }
        "flac" => {
            let mut tag = metaflac::Tag::read_from_path(out_path).unwrap_or_default();
            {
                let comments = tag.vorbis_comments_mut();
                if let Some(t) = &meta.title {
                    comments.set_title(vec![t.clone()]);
                }
                if let Some(a) = &meta.artist {
                    comments.set_artist(vec![a.clone()]);
                }
                if let Some(al) = &meta.album {
                    comments.set_album(vec![al.clone()]);
                }
            }
            if !cover_bytes.is_empty() {
                tag.remove_picture_type(metaflac::block::PictureType::CoverFront);
                tag.add_picture(
                    cover_mime,
                    metaflac::block::PictureType::CoverFront,
                    cover_bytes.to_vec(),
                );
            }
            tag.save().map_err(|e| e.to_string())?;
        }
        _ => {}
    }
    Ok(())
}

pub fn decode_ncm(
    input: &Path,
    output_dir: Option<&Path>,
    overwrite: bool,
    on_progress: ProgressCb<'_>,
) -> Result<DecodeResult, DecodeError> {
    let mut file = File::open(input)?;
    let total_size = file.metadata()?.len();

    let mut magic = [0u8; 8];
    file.read_exact(&mut magic)?;
    if &magic != NCM_MAGIC {
        return Err(DecodeError::InvalidHeader(
            "不是有效的网易云 NCM 文件 (缺少 CTENFDAM 头)".into(),
        ));
    }
    file.seek(SeekFrom::Current(2))?;

    let key_len = read_u32_le(&mut file)? as usize;
    if key_len == 0 || key_len > 1024 * 1024 {
        return Err(DecodeError::InvalidHeader("NCM 密钥区长度异常".into()));
    }
    let mut key_data = vec![0u8; key_len];
    file.read_exact(&mut key_data)?;
    for b in &mut key_data {
        *b ^= 0x64;
    }
    let decrypted_key = aes128_ecb_decrypt(&CORE_KEY, &key_data)?;
    if !decrypted_key.starts_with(b"neteasecloudmusic") {
        return Err(DecodeError::Crypto("NCM 核心密钥校验失败".into()));
    }
    let rc4_key = &decrypted_key[17..];
    if rc4_key.is_empty() {
        return Err(DecodeError::Crypto("NCM RC4 密钥为空".into()));
    }
    let keystream = build_rc4_keystream(rc4_key);

    let meta_len = read_u32_le(&mut file)? as usize;
    let mut parsed_meta = DecodeMetadata::default();
    let mut meta_format: Option<String> = None;

    if meta_len > 0 {
        if meta_len > 10 * 1024 * 1024 {
            return Err(DecodeError::InvalidHeader("NCM 元数据区异常过大".into()));
        }
        let mut meta_raw = vec![0u8; meta_len];
        file.read_exact(&mut meta_raw)?;
        for b in &mut meta_raw {
            *b ^= 0x63;
        }
        if meta_raw.len() > 22 && &meta_raw[..22] == b"163 key(Don't modify):" {
            if let Ok(b64_decoded) = B64.decode(&meta_raw[22..]) {
                if let Ok(json_prefixed) = aes128_ecb_decrypt(&META_KEY, &b64_decoded) {
                    if json_prefixed.starts_with(b"music:") {
                        if let Ok(meta_json) =
                            serde_json::from_slice::<NcmMetaJson>(&json_prefixed[6..])
                        {
                            parsed_meta.title = meta_json.music_name;
                            parsed_meta.artist =
                                meta_json.artist.as_deref().and_then(parse_artists);
                            parsed_meta.album = meta_json.album;
                            meta_format = meta_json.format;
                        }
                    }
                }
            }
        }
    }

    // Skip 4-byte CRC32 + 5-byte gap
    file.seek(SeekFrom::Current(9))?;

    let cover_len = read_u32_le(&mut file)? as usize;
    let mut cover_bytes = Vec::new();
    if cover_len > 0 && cover_len <= 16 * 1024 * 1024 {
        cover_bytes.resize(cover_len, 0);
        file.read_exact(&mut cover_bytes)?;
        parsed_meta.cover_data_url = cover_bytes_to_data_url(&cover_bytes);
    }

    let audio_pos = file.stream_position()?;
    let payload_size = total_size.saturating_sub(audio_pos);

    let mut reader = BufReader::with_capacity(64 * 1024, file);
    let mut buf = vec![0u8; 64 * 1024];

    let first_n = reader.read(&mut buf)?;
    if first_n == 0 {
        return Err(DecodeError::InvalidHeader("NCM 音频流为空".into()));
    }
    for (i, b) in buf[..first_n].iter_mut().enumerate() {
        *b ^= keystream[i & 0xFF];
    }

    let fallback = match meta_format.as_deref() {
        Some("flac") => "flac",
        _ => "mp3",
    };
    let out_ext = detect_audio_ext(&buf[..first_n], fallback);
    let out_path = resolve_output_path(input, output_dir, out_ext, overwrite)?;

    let out_file = File::create(&out_path)?;
    let mut writer = BufWriter::with_capacity(64 * 1024, out_file);
    writer.write_all(&buf[..first_n])?;

    let mut written: usize = first_n;
    on_progress(written as u64, payload_size);

    loop {
        let n = reader.read(&mut buf)?;
        if n == 0 {
            break;
        }
        for (i, b) in buf[..n].iter_mut().enumerate() {
            *b ^= keystream[(written + i) & 0xFF];
        }
        writer.write_all(&buf[..n])?;
        written += n;
        on_progress(written as u64, payload_size);
    }
    writer.flush()?;

    // Best-effort ID3v2 / FLAC tag & album art embedding
    let _ = embed_metadata(&out_path, out_ext, &parsed_meta, &cover_bytes);

    Ok(DecodeResult {
        output_path: out_path,
        output_format: out_ext.to_string(),
        bytes_written: written as u64,
        metadata: parsed_meta,
    })
}
