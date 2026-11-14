pub mod commands;
pub mod filesystem;
pub mod process;
pub mod project;
pub mod renderer;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::diagnose_environment,
            commands::save_project_file,
            commands::autosave_project_file,
            commands::load_project_file,
            commands::compile_scene_preview,
            commands::render_scene_with_manim,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Manim Studio tauri application");
}
