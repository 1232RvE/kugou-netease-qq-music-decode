use super::{
    detect_audio_ext, extract_existing_tags, resolve_output_path, DecodeError, DecodeResult,
    ProgressCb,
};
use std::fs::File;
use std::io::{BufReader, BufWriter, Cursor, Read, Seek, SeekFrom, Write};
use std::path::Path;
use std::sync::OnceLock;

static KGM_MASK_XZ: &[u8] = include_bytes!("../../resources/kgm.mask");
static KGM_MASK: OnceLock<Result<Vec<u8>, String>> = OnceLock::new();

const KGM_HEADER: [u8; 16] = [
    0x7C, 0xD5, 0x32, 0xEB, 0x86, 0x02, 0x7F, 0x4B, 0xA8, 0xAF, 0xA6, 0x8E, 0x0F, 0xFF, 0x99, 0x14,
];
const VPR_HEADER: [u8; 16] = [
    0x05, 0x28, 0xBC, 0x96, 0xE9, 0xE4, 0x5A, 0x43, 0x91, 0xAA, 0xBD, 0xD0, 0x7A, 0xF5, 0x36, 0x31,
];
const VPR_MASK_DIFF: [u8; 17] = [
    0x25, 0xDF, 0xE8, 0xA6, 0x75, 0x1E, 0x75, 0x0E, 0x2F, 0x80, 0xF3, 0x2D, 0xB8, 0xB6, 0xE3, 0x11,
    0x00,
];

pub fn get_mask_table() -> Result<&'static [u8], DecodeError> {
    let res = KGM_MASK.get_or_init(|| {
        let mut cursor = Cursor::new(KGM_MASK_XZ);
        let mut out = Vec::with_capacity(82 * 1024 * 1024);
        lzma_rs::xz_decompress(&mut cursor, &mut out)
            .map_err(|e| format!("解压 kgm.mask 失败: {e}"))?;
        Ok(out)
    });
    match res {
        Ok(v) => Ok(v.as_slice()),
        Err(e) => Err(DecodeError::Crypto(e.clone())),
    }
}

#[inline]
fn slot2mask(mask: &[u8], pos: usize) -> u8 {
    let mut t = pos >> 4;
    let mut r = 0x10usize;
    let mut off = 0usize;
    while t > 0 {
        off = off.wrapping_add((t & 0x0F).wrapping_mul(r));
        t >>= 4;
        r <<= 4;
    }
    let idx = (off + (pos & 0x0F)) % mask.len();
    mask[idx]
}

pub fn decode_kgm(
    input: &Path,
    output_dir: Option<&Path>,
    overwrite: bool,
    on_progress: ProgressCb<'_>,
) -> Result<DecodeResult, DecodeError> {
    let mask = get_mask_table()?;
    let mut file = File::open(input)?;
    let total_size = file.metadata()?.len();
    if total_size < 0x40 {
        return Err(DecodeError::InvalidHeader("KGM/VPR 文件过小".into()));
    }

    let mut hdr = [0u8; 0x40];
    file.read_exact(&mut hdr)?;

    let is_vpr = if hdr[0..16] == KGM_HEADER {
        false
    } else if hdr[0..16] == VPR_HEADER {
        true
    } else {
        return Err(DecodeError::InvalidHeader(
            "未检测到有效的 KGM 或 VPR 文件头".into(),
        ));
    };

    let audio_offset = u32::from_le_bytes(hdr[0x10..0x14].try_into().unwrap()) as u64;
    let crypto_ver = u32::from_le_bytes(hdr[0x14..0x18].try_into().unwrap());
    if crypto_ver != 3 {
        return Err(DecodeError::UnsupportedFormat(format!(
            "暂不支持 KGM 加密版本 v{crypto_ver} (仅支持 v3)"
        )));
    }
    if audio_offset >= total_size || audio_offset < 0x3C {
        return Err(DecodeError::InvalidHeader("音频偏移量异常".into()));
    }

    let mut key1 = [0u8; 17];
    key1[..16].copy_from_slice(&hdr[0x1C..0x2C]);
    key1[16] = 0;

    file.seek(SeekFrom::Start(audio_offset))?;
    let payload_size = total_size - audio_offset;
    let mut reader = BufReader::with_capacity(64 * 1024, file);
    let mut buf = vec![0u8; 64 * 1024];

    let first_n = reader.read(&mut buf)?;
    if first_n == 0 {
        return Err(DecodeError::InvalidHeader("音频数据区为空".into()));
    }

    let decrypt_slice = |slice: &mut [u8], base_pos: usize| {
        for (i, b) in slice.iter_mut().enumerate() {
            let pos = base_pos + i;
            let mut med8 = key1[pos % 17] ^ *b;
            med8 ^= (med8 & 0x0F) << 4;
            let mut msk8 = slot2mask(mask, pos);
            msk8 ^= (msk8 & 0x0F) << 4;
            let mut out_b = med8 ^ msk8;
            if is_vpr {
                out_b ^= VPR_MASK_DIFF[pos % 17];
            }
            *b = out_b;
        }
    };

    decrypt_slice(&mut buf[..first_n], 0);
    let out_ext = detect_audio_ext(&buf[..first_n], "mp3");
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
        decrypt_slice(&mut buf[..n], written);
        writer.write_all(&buf[..n])?;
        written += n;
        on_progress(written as u64, payload_size);
    }
    writer.flush()?;

    let metadata = extract_existing_tags(&out_path, out_ext);
    Ok(DecodeResult {
        output_path: out_path,
        output_format: out_ext.to_string(),
        bytes_written: written as u64,
        metadata,
    })
}
