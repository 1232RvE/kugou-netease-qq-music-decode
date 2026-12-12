pub mod decoders;

use decoders::{decode_file, detect_platform, supported_extensions, Platform};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Instant;
use tauri::Emitter;
use tokio::sync::Semaphore;
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScannedFile {
    pub id: String,
    pub path: String,
    pub file_name: String,
    pub ext: String,
    pub platform: Platform,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertJob {
    pub id: String,
    pub path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertOptions {
    pub output_dir: Option<String>,
    pub overwrite: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionProgressEvent {
    pub id: String,
    pub status: String,
    pub progress: f32,
    pub output_path: Option<String>,
    pub output_format: Option<String>,
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub cover_data_url: Option<String>,
    pub duration_ms: Option<u64>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchSummary {
    pub total: usize,
    pub succeeded: usize,
    pub failed: usize,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatus {
    pub supported_extensions: Vec<String>,
    pub kgm_mask_ready: bool,
    pub kgm_mask_bytes: usize,
    pub concurrency: usize,
}

#[tauri::command]
async fn scan_paths(paths: Vec<String>) -> Result<Vec<ScannedFile>, String> {
    tokio::task::spawn_blocking(move || {
        let mut results = Vec::new();
        let mut seen = HashSet::new();

        for raw in paths {
            let p = PathBuf::from(&raw);
            if !p.exists() {
                continue;
            }
            if p.is_file() {
                try_push_scanned(&p, &mut seen, &mut results);
            } else if p.is_dir() {
                for entry in WalkDir::new(&p).follow_links(false).into_iter().flatten() {
                    if entry.file_type().is_file() {
                        try_push_scanned(entry.path(), &mut seen, &mut results);
                    }
                }
            }
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("扫描任务异常: {e}"))?
}

fn try_push_scanned(
    path: &Path,
    seen: &mut HashSet<String>,
    results: &mut Vec<ScannedFile>,
) {
    let Some(platform) = detect_platform(path) else {
        return;
    };
    let canonical = path.to_string_lossy().to_string();
    let dedup_key = canonical.to_ascii_lowercase();
    if !seen.insert(dedup_key) {
        return;
    }
    let size_bytes = path.metadata().map(|m| m.len()).unwrap_or(0);
    let file_name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("unknown")
        .to_string();
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    results.push(ScannedFile {
        id: canonical.clone(),
        path: canonical,
        file_name,
        ext,
        platform,
        size_bytes,
    });
}

#[tauri::command]
async fn convert_files(
    app: tauri::AppHandle,
    jobs: Vec<ConvertJob>,
    options: ConvertOptions,
) -> Result<BatchSummary, String> {
    let batch_start = Instant::now();
    let total = jobs.len();
    let worker_count = std::thread::available_parallelism()
        .map(|n| n.get().clamp(2, 4))
        .unwrap_or(4);
    let semaphore = Arc::new(Semaphore::new(worker_count));
    let out_dir = options
        .output_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);
    let overwrite = options.overwrite;

    let mut handles = Vec::with_capacity(total);
    for job in jobs {
        let permit = semaphore
            .clone()
            .acquire_owned()
            .await
            .map_err(|e| format!("并发调度失败: {e}"))?;
        let app_handle = app.clone();
        let job_out_dir = out_dir.clone();

        let handle = tokio::task::spawn_blocking(move || {
            let _permit = permit;
            let file_start = Instant::now();

            let _ = app_handle.emit(
                "conversion-progress",
                ConversionProgressEvent {
                    id: job.id.clone(),
                    status: "converting".into(),
                    progress: 0.0,
                    output_path: None,
                    output_format: None,
                    title: None,
                    artist: None,
                    album: None,
                    cover_data_url: None,
                    duration_ms: None,
                    error: None,
                },
            );

            let last_pct = std::sync::atomic::AtomicI32::new(-1);
            let progress_cb = |done: u64, total_bytes: u64| {
                if total_bytes == 0 {
                    return;
                }
                let pct = ((done as f64 / total_bytes as f64) * 100.0).clamp(0.0, 99.0);
                let bucket = (pct as i32) / 4;
                let prev = last_pct.load(std::sync::atomic::Ordering::Relaxed);
                if bucket > prev {
                    last_pct.store(bucket, std::sync::atomic::Ordering::Relaxed);
                    let _ = app_handle.emit(
                        "conversion-progress",
                        ConversionProgressEvent {
                            id: job.id.clone(),
                            status: "converting".into(),
                            progress: pct as f32,
                            output_path: None,
                            output_format: None,
                            title: None,
                            artist: None,
                            album: None,
                            cover_data_url: None,
                            duration_ms: None,
                            error: None,
                        },
                    );
                }
            };

            let input_path = PathBuf::from(&job.path);
            let res = decode_file(
                &input_path,
                job_out_dir.as_deref(),
                overwrite,
                &progress_cb,
            );
            let duration_ms = file_start.elapsed().as_millis() as u64;

            match res {
                Ok(decoded) => {
                    let _ = app_handle.emit(
                        "conversion-progress",
                        ConversionProgressEvent {
                            id: job.id,
                            status: "done".into(),
                            progress: 100.0,
                            output_path: Some(decoded.output_path.to_string_lossy().to_string()),
                            output_format: Some(decoded.output_format),
                            title: decoded.metadata.title,
                            artist: decoded.metadata.artist,
                            album: decoded.metadata.album,
                            cover_data_url: decoded.metadata.cover_data_url,
                            duration_ms: Some(duration_ms),
                            error: None,
                        },
                    );
                    true
                }
                Err(err) => {
                    let _ = app_handle.emit(
                        "conversion-progress",
                        ConversionProgressEvent {
                            id: job.id,
                            status: "error".into(),
                            progress: 0.0,
                            output_path: None,
                            output_format: None,
                            title: None,
                            artist: None,
                            album: None,
                            cover_data_url: None,
                            duration_ms: Some(duration_ms),
                            error: Some(err.to_string()),
                        },
                    );
                    false
                }
            }
        });
        handles.push(handle);
    }

    let mut succeeded = 0usize;
    let mut failed = 0usize;
    for h in handles {
        match h.await {
            Ok(true) => succeeded += 1,
            _ => failed += 1,
        }
    }

    Ok(BatchSummary {
        total,
        succeeded,
        failed,
        elapsed_ms: batch_start.elapsed().as_millis() as u64,
    })
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err("目标文件不存在".into());
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{}\"", path))
            .spawn()
            .map_err(|e| format!("无法打开资源管理器: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err("目标文件夹不存在".into());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer.exe")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("无法打开文件夹: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn get_engine_status() -> Result<EngineStatus, String> {
    tokio::task::spawn_blocking(|| {
        let mask_res = decoders::kgm::get_mask_table();
        let (kgm_mask_ready, kgm_mask_bytes) = match mask_res {
            Ok(m) => (true, m.len()),
            Err(_) => (false, 0),
        };
        let concurrency = std::thread::available_parallelism()
            .map(|n| n.get().clamp(2, 4))
            .unwrap_or(4);
        EngineStatus {
            supported_extensions: supported_extensions()
                .iter()
                .map(|s| s.to_string())
                .collect(),
            kgm_mask_ready,
            kgm_mask_bytes,
            concurrency,
        }
    })
    .await
    .map_err(|e| format!("获取引擎状态失败: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            scan_paths,
            convert_files,
            reveal_in_explorer,
            open_folder,
            get_engine_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::decoders::{decode_file, kgm, ncm, qmc};
    use aes::cipher::{generic_array::GenericArray, BlockEncrypt, KeyInit};
    use aes::Aes128;
    use base64::{engine::general_purpose::STANDARD as B64, Engine};
    use std::fs;
    use std::io::Write;
    use std::path::Path;
    use std::process::{Command, Stdio};

    fn aes128_ecb_encrypt(key: &[u8; 16], plain: &[u8]) -> Vec<u8> {
        let pad = 16 - (plain.len() % 16);
        let mut buf = plain.to_vec();
        buf.extend(std::iter::repeat_n(pad as u8, pad));
        let cipher = Aes128::new(GenericArray::from_slice(key));
        for chunk in buf.chunks_exact_mut(16) {
            cipher.encrypt_block(GenericArray::from_mut_slice(chunk));
        }
        buf
    }

    #[test]
    fn test_qmc_static_cipher_roundtrip_and_boundary() {
        let temp_dir = std::env::temp_dir().join("music_unlock_glass_qmc_test");
        let _ = fs::remove_dir_all(&temp_dir);
        fs::create_dir_all(&temp_dir).unwrap();

        // Boundary check around 0x7FFF
        assert_ne!(qmc::map_l(0), 0);
        assert_eq!(qmc::map_l(0x7FFF + 1), qmc::map_l(1));
        assert_eq!(qmc::map_l(0x7FFF * 2 + 5), qmc::map_l(5));

        // 1. QMC3 -> MP3
        let mut mp3_plain = b"ID3\x03\x00\x00\x00\x00\x00\x00".to_vec();
        mp3_plain.extend((0..40_000).map(|i| (i % 251) as u8));
        let mut qmc3_enc = mp3_plain.clone();
        for (i, b) in qmc3_enc.iter_mut().enumerate() {
            *b ^= qmc::map_l(i);
        }
        let qmc3_path = temp_dir.join("sample_track.qmc3");
        fs::write(&qmc3_path, &qmc3_enc).unwrap();

        let res_mp3 = decode_file(&qmc3_path, Some(&temp_dir), true, &|_, _| {}).unwrap();
        assert_eq!(res_mp3.output_format, "mp3");
        assert_eq!(fs::read(&res_mp3.output_path).unwrap(), mp3_plain);

        // 2. QMCFLAC -> FLAC
        let mut flac_plain = b"fLaC\x00\x00\x00\x22".to_vec();
        flac_plain.extend((0..10_000).map(|i| ((i * 7) % 253) as u8));
        let mut qmcflac_enc = flac_plain.clone();
        for (i, b) in qmcflac_enc.iter_mut().enumerate() {
            *b ^= qmc::map_l(i);
        }
        let qmcflac_path = temp_dir.join("lossless.qmcflac");
        fs::write(&qmcflac_path, &qmcflac_enc).unwrap();

        let res_flac = decode_file(&qmcflac_path, Some(&temp_dir), true, &|_, _| {}).unwrap();
        assert_eq!(res_flac.output_format, "flac");
        assert_eq!(fs::read(&res_flac.output_path).unwrap(), flac_plain);

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_kgm_and_vpr_matches_original_unlock_kugou_exe() {
        let orig_exe = Path::new(
            r"F:\酷狗KGM转MP3或者FLAC\酷狗KGM转MP3或者FLAC\unlock-kugou-windows-amd64-alpha2.exe",
        );
        let orig_mask = Path::new(
            r"F:\酷狗KGM转MP3或者FLAC\酷狗KGM转MP3或者FLAC\kgm.mask",
        );
        assert!(orig_exe.exists(), "Original unlock-kugou exe must exist");

        let work_dir = std::env::temp_dir().join("music_unlock_glass_kgm_parity");
        let _ = fs::remove_dir_all(&work_dir);
        fs::create_dir_all(&work_dir).unwrap();
        fs::copy(orig_mask, work_dir.join("kgm.mask")).unwrap();

        let mask = kgm::get_mask_table().unwrap();
        assert_eq!(mask.len(), 81_979_061);

        // Helper to encrypt synthetic payload using inverse of KGM/VPR transform
        let make_encrypted = |is_vpr: bool, plain: &[u8]| -> Vec<u8> {
            let mut hdr = vec![0u8; 0x40];
            if is_vpr {
                hdr[0..16].copy_from_slice(&[
                    0x05, 0x28, 0xBC, 0x96, 0xE9, 0xE4, 0x5A, 0x43, 0x91, 0xAA, 0xBD, 0xD0, 0x7A,
                    0xF5, 0x36, 0x31,
                ]);
            } else {
                hdr[0..16].copy_from_slice(&[
                    0x7C, 0xD5, 0x32, 0xEB, 0x86, 0x02, 0x7F, 0x4B, 0xA8, 0xAF, 0xA6, 0x8E, 0x0F,
                    0xFF, 0x99, 0x14,
                ]);
            }
            // audio_offset = 0x40, crypto_ver = 3
            hdr[0x10..0x14].copy_from_slice(&(0x40u32).to_le_bytes());
            hdr[0x14..0x18].copy_from_slice(&(3u32).to_le_bytes());
            let mut key1 = [0u8; 17];
            for i in 0..16 {
                key1[i] = ((i * 19 + 7) & 0xFF) as u8;
            }
            hdr[0x1C..0x2C].copy_from_slice(&key1[..16]);

            let vpr_diff: [u8; 17] = [
                0x25, 0xDF, 0xE8, 0xA6, 0x75, 0x1E, 0x75, 0x0E, 0x2F, 0x80, 0xF3, 0x2D, 0xB8, 0xB6,
                0xE3, 0x11, 0x00,
            ];

            let mut enc = hdr;
            for (pos, &p_byte) in plain.iter().enumerate() {
                let mut t = pos >> 4;
                let mut r = 0x10usize;
                let mut off = 0usize;
                while t > 0 {
                    off += (t & 0x0F) * r;
                    t >>= 4;
                    r <<= 4;
                }
                let mut msk8 = mask[(off + (pos & 0x0F)) % mask.len()];
                msk8 ^= (msk8 & 0x0F) << 4;

                let mut target = p_byte;
                if is_vpr {
                    target ^= vpr_diff[pos % 17];
                }
                let med8 = target ^ msk8;
                // Inverse of med8 ^= (med8 & 0x0F) << 4 is the same operation!
                let pre = med8 ^ ((med8 & 0x0F) << 4);
                let cipher_b = pre ^ key1[pos % 17];
                enc.push(cipher_b);
            }
            enc
        };

        let mut mp3_plain = b"ID3\x03\x00\x00\x00\x00\x00\x00".to_vec();
        mp3_plain.extend((0..8192).map(|i| (i % 199) as u8));
        let kgm_path = work_dir.join("test_song.kgm");
        fs::write(&kgm_path, make_encrypted(false, &mp3_plain)).unwrap();

        let mut flac_plain = b"fLaC\x00\x00\x00\x22".to_vec();
        flac_plain.extend((0..8192).map(|i| ((i * 11) % 211) as u8));
        let vpr_path = work_dir.join("test_hires.vpr");
        fs::write(&vpr_path, make_encrypted(true, &flac_plain)).unwrap();

        // Run original unlock-kugou executable
        let mut child = Command::new(orig_exe)
            .current_dir(&work_dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("Failed to spawn unlock-kugou exe");
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(b"\r\n");
        }
        let output = child.wait_with_output().unwrap();
        assert!(output.status.success());

        let orig_kgm_out = fs::read(work_dir.join("kgm-vpr-out").join("test_song.mp3")).unwrap();
        let orig_vpr_out = fs::read(work_dir.join("kgm-vpr-out").join("test_hires.flac")).unwrap();
        assert_eq!(orig_kgm_out, mp3_plain, "Synthetic KGM must match original tool");
        assert_eq!(orig_vpr_out, flac_plain, "Synthetic VPR must match original tool");

        // Now run our native Rust decoder into a separate dir and verify byte-for-byte parity
        let rust_out_dir = work_dir.join("rust_out");
        let rust_kgm = kgm::decode_kgm(&kgm_path, Some(&rust_out_dir), true, &|_, _| {}).unwrap();
        let rust_vpr = kgm::decode_kgm(&vpr_path, Some(&rust_out_dir), true, &|_, _| {}).unwrap();

        assert_eq!(rust_kgm.output_format, "mp3");
        assert_eq!(fs::read(&rust_kgm.output_path).unwrap(), orig_kgm_out);
        assert_eq!(rust_vpr.output_format, "flac");
        assert_eq!(fs::read(&rust_vpr.output_path).unwrap(), orig_vpr_out);

        let _ = fs::remove_dir_all(&work_dir);
    }

    #[test]
    fn test_ncm_full_roundtrip_mp3_with_tags_and_cover() {
        let temp_dir = std::env::temp_dir().join("music_unlock_glass_ncm_test");
        let _ = fs::remove_dir_all(&temp_dir);
        fs::create_dir_all(&temp_dir).unwrap();

        let core_key: [u8; 16] = [
            0x68, 0x7A, 0x48, 0x52, 0x41, 0x6D, 0x73, 0x6F, 0x35, 0x6B, 0x49, 0x6E, 0x62, 0x61,
            0x78, 0x57,
        ];
        let meta_key: [u8; 16] = [
            0x23, 0x31, 0x34, 0x6C, 0x6A, 0x6B, 0x5F, 0x21, 0x5C, 0x5D, 0x26, 0x30, 0x55, 0x3C,
            0x27, 0x28,
        ];

        let rc4_secret = b"test_secret_rc4_key_12345";
        let mut key_plain = b"neteasecloudmusic".to_vec();
        key_plain.extend_from_slice(rc4_secret);
        let mut key_enc = aes128_ecb_encrypt(&core_key, &key_plain);
        for b in &mut key_enc {
            *b ^= 0x64;
        }

        let meta_json = r#"music:{"musicName":"夜曲","artist":[["周杰伦",6452]],"album":"十一月的萧邦","format":"mp3"}"#.as_bytes();
        let meta_aes = aes128_ecb_encrypt(&meta_key, meta_json);
        let meta_b64 = B64.encode(&meta_aes);
        let mut meta_raw = b"163 key(Don't modify):".to_vec();
        meta_raw.extend_from_slice(meta_b64.as_bytes());
        for b in &mut meta_raw {
            *b ^= 0x63;
        }

        // Minimal 1x1 PNG bytes
        let png_cover: Vec<u8> = vec![
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48,
            0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00,
            0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41, 0x54, 0x78,
            0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
            0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
        ];

        // Build RC4 keystream identical to NCM spec
        let mut key_box = [0u8; 256];
        for i in 0..256 {
            key_box[i] = i as u8;
        }
        let mut last_byte: usize = 0;
        let mut key_offset: usize = 0;
        for i in 0..256 {
            let swap = key_box[i];
            let c = swap
                .wrapping_add(last_byte as u8)
                .wrapping_add(rc4_secret[key_offset]);
            key_offset = (key_offset + 1) % rc4_secret.len();
            key_box[i] = key_box[c as usize];
            key_box[c as usize] = swap;
            last_byte = c as usize;
        }
        let mut ks = [0u8; 256];
        for i in 0..256 {
            let j = (i + 1) & 0xFF;
            let a = key_box[j] as usize;
            let b = key_box[(a + j) & 0xFF] as usize;
            ks[i] = key_box[(a + b) & 0xFF];
        }

        // Valid silent MP3 frames
        let mut audio_plain = vec![0xFF, 0xFB, 0x90, 0x00];
        audio_plain.extend(std::iter::repeat_n(0x00u8, 413));
        let mut audio_enc = audio_plain.clone();
        for (i, b) in audio_enc.iter_mut().enumerate() {
            *b ^= ks[i & 0xFF];
        }

        let mut ncm_bytes = Vec::new();
        ncm_bytes.extend_from_slice(b"CTENFDAM\x00\x00");
        ncm_bytes.extend_from_slice(&(key_enc.len() as u32).to_le_bytes());
        ncm_bytes.extend_from_slice(&key_enc);
        ncm_bytes.extend_from_slice(&(meta_raw.len() as u32).to_le_bytes());
        ncm_bytes.extend_from_slice(&meta_raw);
        ncm_bytes.extend_from_slice(&[0u8; 9]); // CRC32 + gap
        ncm_bytes.extend_from_slice(&(png_cover.len() as u32).to_le_bytes());
        ncm_bytes.extend_from_slice(&png_cover);
        ncm_bytes.extend_from_slice(&audio_enc);

        let ncm_path = temp_dir.join("nocturne.ncm");
        fs::write(&ncm_path, &ncm_bytes).unwrap();

        let res = ncm::decode_ncm(&ncm_path, Some(&temp_dir), true, &|_, _| {}).unwrap();
        assert_eq!(res.output_format, "mp3");
        assert_eq!(res.metadata.title.as_deref(), Some("夜曲"));
        assert_eq!(res.metadata.artist.as_deref(), Some("周杰伦"));
        assert_eq!(res.metadata.album.as_deref(), Some("十一月的萧邦"));
        assert!(res
            .metadata
            .cover_data_url
            .as_deref()
            .unwrap()
            .starts_with("data:image/png;base64,"));

        // Verify ID3 tag was written into the output MP3
        use id3::TagLike;
        let tag = id3::Tag::read_from_path(&res.output_path).unwrap();
        assert_eq!(tag.title(), Some("夜曲"));
        assert_eq!(tag.artist(), Some("周杰伦"));
        assert_eq!(tag.album(), Some("十一月的萧邦"));
        assert_eq!(tag.pictures().count(), 1);

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
