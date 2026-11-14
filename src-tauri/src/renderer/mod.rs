use crate::project::{AnimationBlockData, ProjectSettings, SceneData, SceneObjectData};
use serde_json::Value;
use std::collections::{HashMap, HashSet};

/// Validates and sanitizes a hex color string (`#RRGGBB`), returning a safe uppercase hex string.
pub fn sanitize_hex_color(raw: &str, fallback: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.len() == 7
        && trimmed.starts_with('#')
        && trimmed[1..].chars().all(|c| c.is_ascii_hexdigit())
    {
        return trimmed.to_uppercase();
    }
    fallback.to_uppercase()
}

/// Escapes a string literal safely for inclusion inside double-quoted Python string literals.
pub fn escape_python_string(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len() + 8);
    for ch in raw.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => {}
            '\t' => out.push_str("\\t"),
            c if c.is_control() => {}
            c => out.push(c),
        }
    }
    out
}

/// Strictly validates a mathematical expression (`y = f(x)` or `(x(t), y(t))`) to prevent
/// any arbitrary Python code injection. Only numbers, arithmetic operators, parentheses,
/// variables (`x`, `t`), constants (`pi`, `e`, `tau`), and whitelisted `np.` functions are allowed.
pub fn sanitize_math_expression(raw: &str) -> Result<String, String> {
    let expr = raw.trim().replace('^', "**");
    if expr.is_empty() {
        return Ok("0".to_string());
    }
    if expr.len() > 160 {
        return Err("Mathematical expression exceeds maximum allowed length (160 chars).".to_string());
    }

    // Reject any dangerous characters or dunder tokens
    for ch in expr.chars() {
        let allowed = ch.is_ascii_alphanumeric()
            || matches!(ch, '+' | '-' | '*' | '/' | '(' | ')' | '.' | ' ' | '_');
        if !allowed {
            return Err(format!(
                "Disallowed character '{ch}' in mathematical expression."
            ));
        }
    }

    let allowed_identifiers: HashSet<&str> = [
        "x", "t", "np", "math", "sin", "cos", "tan", "asin", "acos", "atan", "arcsin", "arccos",
        "arctan", "sinh", "cosh", "tanh", "exp", "log", "log10", "sqrt", "cbrt", "abs", "fabs",
        "floor", "ceil", "sinc", "pi", "e", "tau",
    ]
    .into_iter()
    .collect();

    // Extract all alphabetic/underscore identifiers and verify they are strictly whitelisted
    let mut current_ident = String::new();
    for ch in expr.chars() {
        if ch.is_ascii_alphabetic() || ch == '_' {
            current_ident.push(ch);
        } else if !current_ident.is_empty() {
            if !allowed_identifiers.contains(current_ident.as_str()) {
                return Err(format!(
                    "Disallowed identifier '{}' in mathematical expression.",
                    current_ident
                ));
            }
            current_ident.clear();
        }
    }
    if !current_ident.is_empty() && !allowed_identifiers.contains(current_ident.as_str()) {
        return Err(format!(
            "Disallowed identifier '{}' in mathematical expression.",
            current_ident
        ));
    }

    Ok(expr)
}

fn prop_f64(props: &Value, key: &str, default: f64) -> f64 {
    props
        .get(key)
        .and_then(|v| v.as_f64())
        .filter(|v| v.is_finite())
        .unwrap_or(default)
}

fn prop_str(props: &Value, key: &str, default: &str) -> String {
    props
        .get(key)
        .and_then(|v| v.as_str())
        .unwrap_or(default)
        .to_string()
}

fn map_rate_func_to_manim(rate_func: &str) -> &'static str {
    match rate_func {
        "linear" => "rate_functions.linear",
        "smooth" => "rate_functions.smooth",
        "rush_into" => "rate_functions.rush_into",
        "rush_from" => "rate_functions.rush_from",
        "there_and_back" => "rate_functions.there_and_back",
        "ease_in_sine" => "rate_functions.ease_in_sine",
        "ease_out_sine" => "rate_functions.ease_out_sine",
        "ease_in_out_sine" => "rate_functions.ease_in_out_sine",
        "ease_in_quad" => "rate_functions.ease_in_quad",
        "ease_out_quad" => "rate_functions.ease_out_quad",
        _ => "rate_functions.smooth",
    }
}

fn compile_object_constructor(
    var_name: &str,
    obj: &SceneObjectData,
    latex_available: bool,
) -> Result<Vec<String>, String> {
    let p = &obj.properties;
    let x = prop_f64(p, "x", 0.0);
    let y = prop_f64(p, "y", 0.0);
    let z = prop_f64(p, "z", 0.0);
    let width = prop_f64(p, "width", 2.0).max(0.05);
    let height = prop_f64(p, "height", 2.0).max(0.05);
    let radius = prop_f64(p, "radius", width / 2.0).max(0.05);
    let rotation_deg = prop_f64(p, "rotation", 0.0);
    let fill_color = sanitize_hex_color(&prop_str(p, "fillColor", "#3B82F6"), "#3B82F6");
    let fill_opacity = prop_f64(p, "fillOpacity", 0.5).clamp(0.0, 1.0);
    let stroke_color = sanitize_hex_color(&prop_str(p, "strokeColor", "#60A5FA"), "#60A5FA");
    let stroke_width = prop_f64(p, "strokeWidth", 4.0).clamp(0.0, 50.0);

    let mut lines = Vec::new();

    let constructor_expr = match obj.object_type.as_str() {
        "Circle" => format!(
            "Circle(radius={radius:.3}, fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
        ),
        "Dot" => format!(
            "Dot(radius={radius:.3}, color=\"{fill_color}\", fill_opacity={fill_opacity:.2})"
        ),
        "Square" => format!(
            "Square(side_length={width:.3}, fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
        ),
        "Rectangle" => format!(
            "Rectangle(width={width:.3}, height={height:.3}, fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
        ),
        "Triangle" => format!(
            "Triangle(fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2}).scale_to_fit_width({width:.3})"
        ),
        "Polygon" => {
            let sides = (prop_f64(p, "sides", 6.0) as usize).clamp(3, 24);
            format!(
                "RegularPolygon(n={sides}, fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2}).scale_to_fit_width({width:.3})"
            )
        }
        "Ellipse" => format!(
            "Ellipse(width={width:.3}, height={height:.3}, fill_color=\"{fill_color}\", fill_opacity={fill_opacity:.2}, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
        ),
        "Line" => format!(
            "Line(start=[{:.3}, 0, 0], end=[{:.3}, 0, 0], stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})",
            -width / 2.0,
            width / 2.0
        ),
        "DashedLine" => format!(
            "DashedLine(start=[{:.3}, 0, 0], end=[{:.3}, 0, 0], stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})",
            -width / 2.0,
            width / 2.0
        ),
        "Arrow" | "Vector" => format!(
            "Arrow(start=[{:.3}, 0, 0], end=[{:.3}, 0, 0], color=\"{stroke_color}\", stroke_width={stroke_width:.2}, buff=0)",
            -width / 2.0,
            width / 2.0
        ),
        "DoubleArrow" => format!(
            "DoubleArrow(start=[{:.3}, 0, 0], end=[{:.3}, 0, 0], color=\"{stroke_color}\", stroke_width={stroke_width:.2}, buff=0)",
            -width / 2.0,
            width / 2.0
        ),
        "Arc" | "Angle" => {
            let start_deg = prop_f64(p, "startAngle", 0.0);
            let arc_deg = prop_f64(p, "arcAngle", 90.0);
            format!(
                "Arc(radius={radius:.3}, start_angle={start_deg:.2} * DEGREES, angle={arc_deg:.2} * DEGREES, stroke_color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
            )
        }
        "NumberLine" => {
            let x_min = p.get("xRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-5.0);
            let x_max = p.get("xRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(5.0);
            let x_step = p.get("xRange").and_then(|r| r.get("step")).and_then(|v| v.as_f64()).unwrap_or(1.0).max(0.25);
            format!(
                "NumberLine(x_range=[{x_min:.2}, {x_max:.2}, {x_step:.2}], length={width:.3}, color=\"{stroke_color}\")"
            )
        }
        "Axes" => {
            let x_min = p.get("xRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-4.0);
            let x_max = p.get("xRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(4.0);
            let x_step = p.get("xRange").and_then(|r| r.get("step")).and_then(|v| v.as_f64()).unwrap_or(1.0).max(0.25);
            let y_min = p.get("yRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-3.0);
            let y_max = p.get("yRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(3.0);
            let y_step = p.get("yRange").and_then(|r| r.get("step")).and_then(|v| v.as_f64()).unwrap_or(1.0).max(0.25);
            format!(
                "Axes(x_range=[{x_min:.2}, {x_max:.2}, {x_step:.2}], y_range=[{y_min:.2}, {y_max:.2}, {y_step:.2}], x_length={width:.3}, y_length={height:.3}, tips=False)"
            )
        }
        "CoordinatePlane" | "NumberPlane" => {
            let x_min = p.get("xRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-5.0);
            let x_max = p.get("xRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(5.0);
            let x_step = p.get("xRange").and_then(|r| r.get("step")).and_then(|v| v.as_f64()).unwrap_or(1.0).max(0.25);
            let y_min = p.get("yRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-3.0);
            let y_max = p.get("yRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(3.0);
            let y_step = p.get("yRange").and_then(|r| r.get("step")).and_then(|v| v.as_f64()).unwrap_or(1.0).max(0.25);
            format!(
                "NumberPlane(x_range=[{x_min:.2}, {x_max:.2}, {x_step:.2}], y_range=[{y_min:.2}, {y_max:.2}, {y_step:.2}], x_length={width:.3}, y_length={height:.3})"
            )
        }
        "FunctionGraph" => {
            let raw_fn = prop_str(p, "functionExpression", "np.sin(x)");
            let safe_fn = sanitize_math_expression(&raw_fn)?;
            let x_min = p.get("xRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(-3.14);
            let x_max = p.get("xRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(3.14);
            format!(
                "FunctionGraph(lambda x: {safe_fn}, x_range=[{x_min:.2}, {x_max:.2}], color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
            )
        }
        "ParametricCurve" => {
            let raw_x = prop_str(p, "parametricX", "2 * np.cos(t)");
            let raw_y = prop_str(p, "parametricY", "np.sin(2 * t)");
            let safe_x = sanitize_math_expression(&raw_x)?;
            let safe_y = sanitize_math_expression(&raw_y)?;
            let t_min = p.get("tRange").and_then(|r| r.get("min")).and_then(|v| v.as_f64()).unwrap_or(0.0);
            let t_max = p.get("tRange").and_then(|r| r.get("max")).and_then(|v| v.as_f64()).unwrap_or(6.28);
            format!(
                "ParametricFunction(lambda t: np.array([{safe_x}, {safe_y}, 0]), t_range=[{t_min:.2}, {t_max:.2}], color=\"{stroke_color}\", stroke_width={stroke_width:.2})"
            )
        }
        "MathTex" | "Tex" | "Equation" => {
            let raw_tex = prop_str(p, "latexContent", "e^{i\\pi} + 1 = 0");
            let font_size = prop_f64(p, "fontSize", 44.0).clamp(10.0, 144.0);
            if latex_available {
                let escaped = escape_python_string(&raw_tex);
                let cls = if obj.object_type == "Tex" { "Tex" } else { "MathTex" };
                format!("{cls}(\"{escaped}\", font_size={font_size:.1}, color=\"{fill_color}\")")
            } else {
                // Graceful fallback to Pango Text when system LaTeX (pdflatex) is not installed
                let escaped = escape_python_string(&raw_tex);
                format!(
                    "Text(\"{escaped}\", font_size={:.1}, color=\"{fill_color}\")",
                    (font_size * 0.75).max(14.0)
                )
            }
        }
        "Matrix" => {
            let escaped_name = escape_python_string(&obj.name);
            format!("Text(\"[ {escaped_name} ]\", font_size=32, color=\"{fill_color}\")")
        }
        "Title" | "Label" | "Paragraph" | "Text" | _ => {
            let raw_text = prop_str(p, "textContent", &obj.name);
            let escaped = escape_python_string(&raw_text);
            let font_size = prop_f64(p, "fontSize", 36.0).clamp(10.0, 144.0);
            format!(
                "Text(\"{escaped}\", font_size={font_size:.1}, color=\"{fill_color}\")"
            )
        }
    };

    lines.push(format!("        {var_name} = {constructor_expr}"));
    lines.push(format!("        {var_name}.move_to([{x:.3}, {y:.3}, {z:.3}])"));
    if rotation_deg.abs() > 1e-3 {
        lines.push(format!("        {var_name}.rotate({rotation_deg:.2} * DEGREES)"));
    }

    Ok(lines)
}

/// Validates that a `SceneData` instance can be safely compiled into Manim Community instructions.
pub fn validate_scene_for_render(scene: &SceneData) -> Result<(), String> {
    if scene.duration <= 0.0 {
        return Err(format!(
            "Scene '{}' must have a positive duration.",
            scene.name
        ));
    }
    Ok(())
}

/// Compiles a validated `SceneData` and `ProjectSettings` into a self-contained, deterministic
/// Manim Community Edition Python module (`ManimStudioGeneratedScene`).
pub fn compile_scene_to_manim_script(
    scene: &SceneData,
    settings: &ProjectSettings,
    latex_available: bool,
) -> Result<String, String> {
    validate_scene_for_render(scene)?;

    let bg_color = sanitize_hex_color(
        scene
            .background_color
            .as_deref()
            .unwrap_or(&settings.background_color),
        "#000000",
    );

    let mut out = String::new();
    out.push_str("# AUTO-GENERATED BY MANIM STUDIO — DO NOT EDIT MANUALLY\n");
    out.push_str("from manim import *\n");
    out.push_str("import numpy as np\n\n");
    out.push_str(&format!(
        "config.pixel_width = {}\nconfig.pixel_height = {}\nconfig.frame_rate = {}\nconfig.background_color = \"{}\"\n\n",
        settings.resolution_width.clamp(320, 7680),
        settings.resolution_height.clamp(240, 4320),
        settings.fps.clamp(10, 120),
        bg_color
    ));
    out.push_str("class ManimStudioGeneratedScene(Scene):\n");
    out.push_str("    def construct(self):\n");

    if scene.objects.is_empty() {
        out.push_str(&format!("        self.wait({:.2})\n", scene.duration.max(1.0)));
        return Ok(out);
    }

    // Sort objects by zIndex and assign safe Python variable names `mobj_0`, `mobj_1`, ...
    let mut sorted_objects = scene.objects.clone();
    sorted_objects.sort_by_key(|o| o.z_index);

    let mut obj_var_map: HashMap<String, String> = HashMap::new();
    for (idx, obj) in sorted_objects.iter().enumerate() {
        if !obj.visible {
            continue;
        }
        let var_name = format!("mobj_{idx}");
        obj_var_map.insert(obj.id.clone(), var_name.clone());
        let constructor_lines = compile_object_constructor(&var_name, obj, latex_available)?;
        for line in constructor_lines {
            out.push_str(&line);
            out.push('\n');
        }
    }
    out.push('\n');

    // Filter out animations on muted tracks or hidden objects
    let muted_tracks: HashSet<String> = scene
        .tracks
        .iter()
        .filter(|t| t.muted)
        .map(|t| t.id.clone())
        .collect();

    let mut active_anims: Vec<&AnimationBlockData> = scene
        .animations
        .iter()
        .filter(|a| !muted_tracks.contains(&a.track_id) && obj_var_map.contains_key(&a.target_object_id))
        .collect();
    active_anims.sort_by(|a, b| {
        a.start_time
            .partial_cmp(&b.start_time)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    // Any visible object whose first animation is NOT an entrance animation should be added upfront
    let entrance_types: HashSet<&str> = ["Create", "Write", "FadeIn", "Grow"].into_iter().collect();
    let mut objects_with_entrance: HashSet<String> = HashSet::new();
    for anim in &active_anims {
        if entrance_types.contains(anim.animation_type.as_str()) {
            objects_with_entrance.insert(anim.target_object_id.clone());
        }
    }

    for obj in &sorted_objects {
        if !obj.visible {
            continue;
        }
        if !objects_with_entrance.contains(&obj.id) {
            if let Some(var_name) = obj_var_map.get(&obj.id) {
                out.push_str(&format!("        self.add({var_name})\n"));
            }
        }
    }

    // Emit sequential timeline animations with accurate wait gaps
    let mut current_clock = 0.0_f64;
    for anim in &active_anims {
        let Some(var_name) = obj_var_map.get(&anim.target_object_id) else {
            continue;
        };

        if anim.start_time > current_clock + 0.02 {
            let wait_gap = anim.start_time - current_clock;
            out.push_str(&format!("        self.wait({wait_gap:.2})\n"));
            current_clock = anim.start_time;
        }

        let duration = anim.duration.max(0.1);
        let rate_fn = map_rate_func_to_manim(&anim.rate_func);
        let p = &anim.parameters;

        let anim_expr = match anim.animation_type.as_str() {
            "Create" => format!("Create({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "Write" => format!("Write({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "FadeIn" => format!("FadeIn({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "FadeOut" => format!("FadeOut({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "Grow" => format!("GrowFromCenter({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "Shrink" => format!("ShrinkToCenter({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
            "MoveTo" => {
                let tx = prop_f64(p, "targetX", 2.0);
                let ty = prop_f64(p, "targetY", 0.0);
                let tz = prop_f64(p, "targetZ", 0.0);
                format!(
                    "{var_name}.animate(run_time={duration:.2}, rate_func={rate_fn}).move_to([{tx:.3}, {ty:.3}, {tz:.3}])"
                )
            }
            "Rotate" => {
                let deg = prop_f64(p, "angleDegrees", 90.0);
                format!(
                    "Rotate({var_name}, angle={deg:.2} * DEGREES, run_time={duration:.2}, rate_func={rate_fn})"
                )
            }
            "Scale" => {
                let factor = prop_f64(p, "scaleFactor", 1.5).max(0.05);
                format!(
                    "{var_name}.animate(run_time={duration:.2}, rate_func={rate_fn}).scale({factor:.3})"
                )
            }
            "Transform" => {
                let target_id = prop_str(p, "targetObjectId", "");
                if let Some(target_var) = obj_var_map.get(&target_id) {
                    format!(
                        "Transform({var_name}, {target_var}.copy(), run_time={duration:.2}, rate_func={rate_fn})"
                    )
                } else {
                    format!(
                        "Indicate({var_name}, run_time={duration:.2}, rate_func={rate_fn})"
                    )
                }
            }
            "Indicate" => {
                let scale_factor = prop_f64(p, "indicateScaleFactor", 1.25).max(1.05);
                let color = sanitize_hex_color(&prop_str(p, "highlightColor", "#FACC15"), "#FACC15");
                format!(
                    "Indicate({var_name}, scale_factor={scale_factor:.2}, color=\"{color}\", run_time={duration:.2}, rate_func={rate_fn})"
                )
            }
            "Circumscribe" => {
                let color = sanitize_hex_color(&prop_str(p, "highlightColor", "#FACC15"), "#FACC15");
                format!(
                    "Circumscribe({var_name}, color=\"{color}\", run_time={duration:.2}, rate_func={rate_fn})"
                )
            }
            _ => format!("Create({var_name}, run_time={duration:.2}, rate_func={rate_fn})"),
        };

        out.push_str(&format!("        self.play({anim_expr})\n"));
        current_clock += duration;
    }

    if scene.duration > current_clock + 0.05 {
        let remaining = scene.duration - current_clock;
        out.push_str(&format!("        self.wait({remaining:.2})\n"));
    } else if active_anims.is_empty() {
        out.push_str(&format!("        self.wait({:.2})\n", scene.duration.max(1.0)));
    }

    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::TimelineTrackData;
    use serde_json::json;

    #[test]
    fn sanitizes_valid_and_malicious_math_expressions() {
        assert_eq!(
            sanitize_math_expression("np.sin(x) + 0.5 * x^2").unwrap(),
            "np.sin(x) + 0.5 * x**2"
        );
        assert!(sanitize_math_expression("__import__('os').system('calc')").is_err());
        assert!(sanitize_math_expression("eval('1+1')").is_err());
    }

    #[test]
    fn compiles_scene_to_valid_manim_script() {
        let scene = SceneData {
            id: "scene_1".to_string(),
            name: "Calculus Scene".to_string(),
            duration: 5.0,
            background_color: Some("#000000".to_string()),
            objects: vec![SceneObjectData {
                id: "obj_1".to_string(),
                name: "Unit Circle".to_string(),
                object_type: "Circle".to_string(),
                category: "basic_shapes".to_string(),
                visible: true,
                locked: false,
                z_index: 0,
                properties: json!({
                    "x": -1.5,
                    "y": 0.5,
                    "z": 0.0,
                    "width": 2.0,
                    "height": 2.0,
                    "radius": 1.0,
                    "rotation": 0.0,
                    "fillColor": "#ef4444",
                    "fillOpacity": 0.4,
                    "strokeColor": "#f87171",
                    "strokeWidth": 4.0
                }),
            }],
            tracks: vec![TimelineTrackData {
                id: "track_1".to_string(),
                object_id: "obj_1".to_string(),
                label: "Unit Circle".to_string(),
                muted: false,
                locked: false,
            }],
            animations: vec![AnimationBlockData {
                id: "anim_1".to_string(),
                name: "Create Circle".to_string(),
                track_id: "track_1".to_string(),
                target_object_id: "obj_1".to_string(),
                animation_type: "Create".to_string(),
                start_time: 0.5,
                duration: 1.5,
                rate_func: "smooth".to_string(),
                parameters: json!({}),
            }],
        };

        let settings = ProjectSettings {
            resolution_width: 1920,
            resolution_height: 1080,
            fps: 60,
            background_color: "#000000".to_string(),
            frame_width: 14.222,
            frame_height: 8.0,
            quality: "high".to_string(),
            output_directory: "./renders".to_string(),
        };

        let script = compile_scene_to_manim_script(&scene, &settings, false).unwrap();
        assert!(script.contains("class ManimStudioGeneratedScene(Scene):"));
        assert!(script.contains("mobj_0 = Circle(radius=1.000"));
        assert!(script.contains("self.wait(0.50)"));
        assert!(script.contains("self.play(Create(mobj_0, run_time=1.50, rate_func=rate_functions.smooth))"));
    }
}
