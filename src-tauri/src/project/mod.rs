use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectMetadata {
    pub id: String,
    pub name: String,
    pub author: String,
    pub description: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSettings {
    pub resolution_width: u32,
    pub resolution_height: u32,
    pub fps: u32,
    pub background_color: String,
    pub frame_width: f64,
    pub frame_height: f64,
    pub quality: String,
    pub output_directory: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneObjectData {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub object_type: String,
    pub category: String,
    pub visible: bool,
    pub locked: bool,
    pub z_index: i32,
    pub properties: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelineTrackData {
    pub id: String,
    pub object_id: String,
    pub label: String,
    pub muted: bool,
    pub locked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnimationBlockData {
    pub id: String,
    pub name: String,
    pub track_id: String,
    pub target_object_id: String,
    #[serde(rename = "type")]
    pub animation_type: String,
    pub start_time: f64,
    pub duration: f64,
    pub rate_func: String,
    pub parameters: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneData {
    pub id: String,
    pub name: String,
    pub duration: f64,
    pub background_color: Option<String>,
    pub objects: Vec<SceneObjectData>,
    pub tracks: Vec<TimelineTrackData>,
    pub animations: Vec<AnimationBlockData>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectFile {
    pub schema_version: String,
    pub metadata: ProjectMetadata,
    pub settings: ProjectSettings,
    pub active_scene_id: String,
    pub scenes: Vec<SceneData>,
}

impl ProjectFile {
    pub fn validate(&self) -> Result<(), String> {
        if self.schema_version.trim().is_empty() {
            return Err("Project schemaVersion cannot be empty.".to_string());
        }
        if self.metadata.id.trim().is_empty() || self.metadata.name.trim().is_empty() {
            return Err("Project metadata must include a non-empty id and name.".to_string());
        }
        if self.scenes.is_empty() {
            return Err("Project must contain at least one scene.".to_string());
        }

        for scene in &self.scenes {
            let mut object_ids = HashSet::new();
            for obj in &scene.objects {
                if obj.id.trim().is_empty() {
                    return Err(format!(
                        "Scene '{}' contains an object with an empty ID.",
                        scene.name
                    ));
                }
                if !object_ids.insert(obj.id.clone()) {
                    return Err(format!(
                        "Scene '{}' contains duplicate object ID '{}'.",
                        scene.name, obj.id
                    ));
                }
            }

            for anim in &scene.animations {
                if !object_ids.contains(&anim.target_object_id) {
                    return Err(format!(
                        "Animation '{}' in scene '{}' references unknown object ID '{}'.",
                        anim.name, scene.name, anim.target_object_id
                    ));
                }
                if anim.start_time < 0.0 || anim.duration <= 0.0 {
                    return Err(format!(
                        "Animation '{}' has invalid timing (start_time={}, duration={}).",
                        anim.name, anim.start_time, anim.duration
                    ));
                }
            }
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn sample_project() -> ProjectFile {
        ProjectFile {
            schema_version: "1.0.0".to_string(),
            metadata: ProjectMetadata {
                id: "proj_1".to_string(),
                name: "Test Project".to_string(),
                author: "Tester".to_string(),
                description: "Unit test project".to_string(),
                created_at: "2026-11-10T00:00:00Z".to_string(),
                updated_at: "2026-11-10T00:00:00Z".to_string(),
            },
            settings: ProjectSettings {
                resolution_width: 1920,
                resolution_height: 1080,
                fps: 60,
                background_color: "#000000".to_string(),
                frame_width: 14.222,
                frame_height: 8.0,
                quality: "high".to_string(),
                output_directory: "./renders".to_string(),
            },
            active_scene_id: "scene_1".to_string(),
            scenes: vec![SceneData {
                id: "scene_1".to_string(),
                name: "Scene 1".to_string(),
                duration: 5.0,
                background_color: Some("#000000".to_string()),
                objects: vec![SceneObjectData {
                    id: "obj_1".to_string(),
                    name: "Circle 1".to_string(),
                    object_type: "Circle".to_string(),
                    category: "basic_shapes".to_string(),
                    visible: true,
                    locked: false,
                    z_index: 0,
                    properties: json!({ "x": 0.0, "y": 0.0 }),
                }],
                tracks: vec![TimelineTrackData {
                    id: "track_1".to_string(),
                    object_id: "obj_1".to_string(),
                    label: "Circle 1".to_string(),
                    muted: false,
                    locked: false,
                }],
                animations: vec![AnimationBlockData {
                    id: "anim_1".to_string(),
                    name: "Create Circle".to_string(),
                    track_id: "track_1".to_string(),
                    target_object_id: "obj_1".to_string(),
                    animation_type: "Create".to_string(),
                    start_time: 0.0,
                    duration: 1.5,
                    rate_func: "smooth".to_string(),
                    parameters: json!({}),
                }],
            }],
        }
    }

    #[test]
    fn valid_project_passes_validation() {
        let proj = sample_project();
        assert!(proj.validate().is_ok());
    }

    #[test]
    fn animation_referencing_missing_object_fails_validation() {
        let mut proj = sample_project();
        proj.scenes[0].animations[0].target_object_id = "non_existent_obj".to_string();
        let err = proj.validate().unwrap_err();
        assert!(err.contains("unknown object ID"));
    }

    #[test]
    fn duplicate_object_ids_fail_validation() {
        let mut proj = sample_project();
        let dup = proj.scenes[0].objects[0].clone();
        proj.scenes[0].objects.push(dup);
        let err = proj.validate().unwrap_err();
        assert!(err.contains("duplicate object ID"));
    }
}
