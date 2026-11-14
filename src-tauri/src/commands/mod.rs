use crate::filesystem;
use crate::process::{self, EnvironmentDiagnostics, RenderExecutionResult};
use crate::project::ProjectFile;
use crate::renderer;

#[tauri::command]
pub fn diagnose_environment() -> EnvironmentDiagnostics {
    process::probe_environment()
}

#[tauri::command]
pub fn save_project_file(file_path: String, project: ProjectFile) -> Result<(), String> {
    project.validate()?;
    filesystem::write_project_json(&file_path, &project)
}

#[tauri::command]
pub fn autosave_project_file(project: ProjectFile) -> Result<String, String> {
    project.validate()?;
    let safe_id: String = project
        .metadata
        .id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    let path = format!(".manimstudio-temp/autosave_{safe_id}.manimstudio");
    filesystem::write_project_json(&path, &project)?;
    Ok(path)
}

#[tauri::command]
pub fn load_project_file(file_path: String) -> Result<ProjectFile, String> {
    let project = filesystem::read_project_json(&file_path)?;
    project.validate()?;
    Ok(project)
}

#[tauri::command]
pub fn compile_scene_preview(project: ProjectFile, scene_id: String) -> Result<String, String> {
    project.validate()?;
    let scene = project
        .scenes
        .iter()
        .find(|s| s.id == scene_id)
        .or_else(|| project.scenes.first())
        .ok_or_else(|| "Scene not found in project.".to_string())?;
    let diag = process::probe_environment();
    renderer::compile_scene_to_manim_script(scene, &project.settings, diag.latex_available)
}

#[tauri::command]
pub fn render_scene_with_manim(
    project: ProjectFile,
    scene_id: String,
    preview_mode: bool,
) -> Result<RenderExecutionResult, String> {
    process::execute_manim_scene(&project, &scene_id, preview_mode)
}
