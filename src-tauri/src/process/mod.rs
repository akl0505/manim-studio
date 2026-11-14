use crate::project::ProjectFile;
use crate::renderer;
use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentDiagnostics {
    pub python_available: bool,
    pub python_version: Option<String>,
    pub python_path: Option<String>,
    pub manim_available: bool,
    pub manim_version: Option<String>,
    pub manim_path: Option<String>,
    pub ffmpeg_available: bool,
    pub latex_available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderExecutionResult {
    pub success: bool,
    pub exit_code: i32,
    pub script_path: String,
    pub output_video_path: Option<String>,
    pub video_data_url: Option<String>,
    pub stdout: String,
    pub stderr: String,
    pub elapsed_ms: u64,
    pub generated_script: String,
}

fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((input.len() + 2) / 3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;

        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((triple >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(triple & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

fn run_version_probe(binary: &str, args: &[&str]) -> Option<String> {
    let output = Command::new(binary).args(args).output().ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let combined = if !stdout.is_empty() { stdout } else { stderr };
    combined
        .lines()
        .find(|line| !line.contains("SyntaxWarning") && !line.trim().is_empty())
        .map(|s| s.trim().to_string())
}

pub fn resolve_manim_binary() -> (Option<String>, Option<String>) {
    if let Some(ver) = run_version_probe("manim", &["--version"]) {
        return (Some("manim".to_string()), Some(ver));
    }

    if let Ok(user_profile) = env::var("USERPROFILE") {
        let candidates = [
            format!("{user_profile}\\.local\\bin\\manim.exe"),
            format!("{user_profile}\\AppData\\Roaming\\uv\\tools\\manim\\Scripts\\manim.exe"),
        ];
        for cand in candidates {
            if Path::new(&cand).exists() {
                if let Some(ver) = run_version_probe(&cand, &["--version"]) {
                    return (Some(cand), Some(ver));
                }
            }
        }
    }

    (None, None)
}

pub fn resolve_python_binary() -> (Option<String>, Option<String>) {
    if let Some(ver) = run_version_probe("python", &["--version"]) {
        return (Some("python".to_string()), Some(ver));
    }

    if let Ok(user_profile) = env::var("USERPROFILE") {
        let candidates = [
            format!("{user_profile}\\AppData\\Roaming\\uv\\tools\\manim\\Scripts\\python.exe"),
            format!("{user_profile}\\AppData\\Local\\Python\\bin\\python.exe"),
            "C:\\msys64\\ucrt64\\bin\\python.exe".to_string(),
        ];
        for cand in candidates {
            if Path::new(&cand).exists() {
                if let Some(ver) = run_version_probe(&cand, &["--version"]) {
                    return (Some(cand), Some(ver));
                }
            }
        }
    }

    (None, None)
}

pub fn probe_environment() -> EnvironmentDiagnostics {
    let (python_path, python_version) = resolve_python_binary();
    let (manim_path, manim_version) = resolve_manim_binary();
    let ffmpeg_cli = run_version_probe("ffmpeg", &["-version"]).is_some();
    let latex_available = run_version_probe("pdflatex", &["--version"]).is_some()
        || run_version_probe("xelatex", &["--version"]).is_some();

    // Manim CE v0.19+ bundles PyAV (`av`) for MP4 encoding even if standalone ffmpeg isn't on PATH
    let ffmpeg_available = ffmpeg_cli || manim_version.is_some();

    EnvironmentDiagnostics {
        python_available: python_version.is_some(),
        python_version,
        python_path,
        manim_available: manim_version.is_some(),
        manim_version,
        manim_path,
        ffmpeg_available,
        latex_available,
    }
}

fn find_rendered_mp4(root_dir: &Path, target_stem: &str) -> Option<PathBuf> {
    if !root_dir.exists() {
        return None;
    }
    let mut stack = vec![root_dir.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
            } else if path.extension().and_then(|e| e.to_str()) == Some("mp4") {
                if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                    if stem.contains(target_stem) || stem.contains("ManimStudioGeneratedScene") {
                        return Some(path);
                    }
                }
            }
        }
    }
    None
}

pub fn execute_manim_scene(
    project: &ProjectFile,
    scene_id: &str,
    preview_mode: bool,
) -> Result<RenderExecutionResult, String> {
    project.validate()?;

    let scene = project
        .scenes
        .iter()
        .find(|s| s.id == scene_id)
        .or_else(|| project.scenes.first())
        .ok_or_else(|| "No scene found in project to render.".to_string())?;

    let diag = probe_environment();
    let generated_script = renderer::compile_scene_to_manim_script(
        scene,
        &project.settings,
        diag.latex_available,
    )?;

    let temp_dir = PathBuf::from(".manimstudio-temp");
    fs::create_dir_all(&temp_dir)
        .map_err(|e| format!("Failed to create .manimstudio-temp directory: {e}"))?;

    let safe_scene_id: String = scene
        .id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    let script_path = temp_dir.join(format!("scene_{safe_scene_id}.py"));
    fs::write(&script_path, &generated_script)
        .map_err(|e| format!("Failed to write temporary Manim script: {e}"))?;

    let Some(manim_bin) = diag.manim_path else {
        return Err(
            "Manim Community Edition binary was not found on this system. Please verify Manim installation.".to_string(),
        );
    };

    let quality_flag = if preview_mode {
        "-ql"
    } else {
        match project.settings.quality.as_str() {
            "low" => "-ql",
            "medium" => "-qm",
            "production" => "-qp",
            "fourk" => "-qk",
            _ => "-qh",
        }
    };

    let media_dir = if preview_mode {
        temp_dir.join("media_preview")
    } else {
        PathBuf::from(&project.settings.output_directory)
    };

    let output_stem = if preview_mode {
        format!("preview_{safe_scene_id}")
    } else {
        let clean_name: String = scene
            .name
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
            .collect();
        format!("{clean_name}_{safe_scene_id}")
    };

    let started = Instant::now();
    let output = Command::new(&manim_bin)
        .args([
            "render",
            quality_flag,
            "--media_dir",
            &media_dir.to_string_lossy(),
            "-o",
            &output_stem,
            &script_path.to_string_lossy(),
            "ManimStudioGeneratedScene",
        ])
        .output()
        .map_err(|e| format!("Failed to spawn Manim subprocess '{manim_bin}': {e}"))?;

    let elapsed_ms = started.elapsed().as_millis() as u64;
    let exit_code = output.status.code().unwrap_or(-1);
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    let found_mp4 = find_rendered_mp4(&media_dir, &output_stem);
    let output_video_path = found_mp4
        .as_ref()
        .map(|p| p.to_string_lossy().to_string());

    // Read MP4 bytes (up to 30 MB) so the frontend Preview & Export video player can play it directly
    let video_data_url = found_mp4.and_then(|path| {
        let metadata = fs::metadata(&path).ok()?;
        if metadata.len() > 30 * 1024 * 1024 {
            return None;
        }
        let bytes = fs::read(&path).ok()?;
        Some(format!("data:video/mp4;base64,{}", encode_base64(&bytes)))
    });

    Ok(RenderExecutionResult {
        success: output.status.success(),
        exit_code,
        script_path: script_path.to_string_lossy().to_string(),
        output_video_path,
        video_data_url,
        stdout,
        stderr,
        elapsed_ms,
        generated_script,
    })
}
