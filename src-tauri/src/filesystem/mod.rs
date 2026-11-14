use crate::project::ProjectFile;
use std::fs;
use std::path::Path;

pub fn write_project_json(file_path: &str, project: &ProjectFile) -> Result<(), String> {
    let path = Path::new(file_path);
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("Failed to create directory: {e}"))?;
        }
    }

    let serialized = serde_json::to_string_pretty(project)
        .map_err(|e| format!("Failed to serialize project JSON: {e}"))?;

    fs::write(path, serialized).map_err(|e| format!("Failed to write project file: {e}"))
}

pub fn read_project_json(file_path: &str) -> Result<ProjectFile, String> {
    let path = Path::new(file_path);
    let raw = fs::read_to_string(path).map_err(|e| format!("Failed to read project file: {e}"))?;
    let project: ProjectFile =
        serde_json::from_str(&raw).map_err(|e| format!("Invalid .manimstudio JSON format: {e}"))?;
    Ok(project)
}
