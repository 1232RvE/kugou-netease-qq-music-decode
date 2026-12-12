pub mod kgm;
pub mod ncm;
pub mod qmc;

use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Qmc,
    Kgm,
    Ncm,
}

impl Platform {
    pub fn as_str(&self) -> &'static str {
        match self {
            Platform::Qmc => "qmc",
            Platform::Kgm => "kgm",
            Platform::Ncm => "ncm",
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecodeMetadata {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub cover_data_url: Option<String>,
}

#[derive(Debug, Clone)]
pub struct DecodeResult {
    pub output_path: PathBuf,
    pub output_format: String,
    pub bytes_written: u64,
    pub metadata: DecodeMetadata,
}

#[derive(Debug, Error)]
pub enum DecodeError {
    #[error("不支持的音频格式: {0}")]
    UnsupportedFormat(String),
    #[error("文件格式头无效或已损坏: {0}")]
    InvalidHeader(String),
    #[error("解密失败: {0}")]
    Crypto(String),
    #[error("文件读写失败: {0}")]
    Io(#[from] std::io::Error),
}

pub type ProgressCb<'a> = &'a dyn Fn(u64, u64);

pub fn supported_extensions() -> &'static [&'static str] {
    &[
        "qmc0", "qmc3", "qmc2", "qmc4", "qmc6", "qmc8", "qmcflac", "qmcogg", "tkm", "bkcmp3",
        "bkcflac", "kgm", "kgma", "vpr", "ncm",
    ]
}

pub fn detect_platform(path: &Path) -> Option<Platform> {
    let ext = path.extension()?.to_str()?.to_ascii_lowercase();
    match ext.as_str() {
        "qmc0" | "qmc3" | "qmc2" | "qmc4" | "qmc6" | "qmc8" | "qmcflac" | "qmcogg" | "tkm"
        | "bkcmp3" | "bkcflac" => Some(Platform::Qmc),
        "kgm" | "kgma" | "vpr" => Some(Platform::Kgm),
        "ncm" => Some(Platform::Ncm),
        _ => None,
    }
}

pub fn detect_audio_ext(header: &[u8], fallback: &'static str) -> &'static str {
    if header.len() >= 4 && &header[0..4] == b"fLaC" {
        return "flac";
    }
    if header.len() >= 3 && &header[0..3] == b"ID3" {
        return "mp3";
    }
    if header.len() >= 2 && header[0] == 0xFF && (header[1] & 0xE0) == 0xE0 {
        return "mp3";
    }
    if header.len() >= 4 && &header[0..4] == b"OggS" {
        return "ogg";
    }
    if header.len() >= 4 && &header[0..4] == b"RIFF" {
        return "wav";
    }
    if header.len() >= 8 && &header[4..8] == b"ftyp" {
        return "m4a";
    }
    fallback
}

pub fn resolve_output_path(
    input: &Path,
    output_dir: Option<&Path>,
    ext: &str,
    overwrite: bool,
) -> Result<PathBuf, DecodeError> {
    let parent = match output_dir {
        Some(dir) => {
            fs::create_dir_all(dir)?;
            dir.to_path_buf()
        }
        None => input
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| PathBuf::from(".")),
    };

    let stem = input
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("unlocked_audio");

    let candidate = parent.join(format!("{stem}.{ext}"));
    if overwrite || !candidate.exists() {
        return Ok(candidate);
    }

    for idx in 1..10_000 {
        let numbered = parent.join(format!("{stem} ({idx}).{ext}"));
        if !numbered.exists() {
            return Ok(numbered);
        }
    }

    Err(DecodeError::Io(std::io::Error::new(
        std::io::ErrorKind::AlreadyExists,
        "输出目录中同名文件过多",
    )))
}

pub fn cover_bytes_to_data_url(data: &[u8]) -> Option<String> {
    if data.is_empty() || data.len() > 2 * 1024 * 1024 {
        return None;
    }
    let mime = if data.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else if data.starts_with(&[0xFF, 0xD8]) {
        "image/jpeg"
    } else if data.starts_with(b"GIF8") {
        "image/gif"
    } else if data.starts_with(b"RIFF") && data.len() >= 12 && &data[8..12] == b"WEBP" {
        "image/webp"
    } else {
        "image/jpeg"
    };
    Some(format!("data:{mime};base64,{}", B64.encode(data)))
}

pub fn extract_existing_tags(path: &Path, ext: &str) -> DecodeMetadata {
    use id3::TagLike;

    match ext {
        "mp3" => {
            if let Ok(tag) = id3::Tag::read_from_path(path) {
                let cover = tag
                    .pictures()
                    .next()
                    .and_then(|pic| cover_bytes_to_data_url(&pic.data));
                return DecodeMetadata {
                    title: tag.title().map(|s| s.to_string()),
                    artist: tag.artist().map(|s| s.to_string()),
                    album: tag.album().map(|s| s.to_string()),
                    cover_data_url: cover,
                };
            }
        }
        "flac" => {
            if let Ok(tag) = metaflac::Tag::read_from_path(path) {
                let title = tag
                    .vorbis_comments()
                    .and_then(|v| v.title())
                    .and_then(|s| s.first().cloned());
                let artist = tag
                    .vorbis_comments()
                    .and_then(|v| v.artist())
                    .and_then(|s| s.first().cloned());
                let album = tag
                    .vorbis_comments()
                    .and_then(|v| v.album())
                    .and_then(|s| s.first().cloned());
                let cover = tag
                    .pictures()
                    .next()
                    .and_then(|pic| cover_bytes_to_data_url(&pic.data));
                return DecodeMetadata {
                    title,
                    artist,
                    album,
                    cover_data_url: cover,
                };
            }
        }
        _ => {}
    }
    DecodeMetadata::default()
}

pub fn decode_file(
    input: &Path,
    output_dir: Option<&Path>,
    overwrite: bool,
    on_progress: ProgressCb<'_>,
) -> Result<DecodeResult, DecodeError> {
    let platform = detect_platform(input).ok_or_else(|| {
        DecodeError::UnsupportedFormat(
            input
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("unknown")
                .to_string(),
        )
    })?;

    match platform {
        Platform::Qmc => qmc::decode_qmc(input, output_dir, overwrite, on_progress),
        Platform::Kgm => kgm::decode_kgm(input, output_dir, overwrite, on_progress),
        Platform::Ncm => ncm::decode_ncm(input, output_dir, overwrite, on_progress),
    }
}
