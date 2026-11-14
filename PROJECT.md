# Manim Studio (`PROJECT.md`)

## 1. Product Vision
**Manim Studio** is a professional desktop visual animation editor powered by **Manim Community Edition (Manim CE)**. It enables educators, mathematicians, students, and technical creators to author mathematical animations visually without manually writing Python code.

### Core Capabilities
- **Visual Canvas Authoring**: Drag-and-drop creation, selection, transformation, snapping, and alignment of mathematical and geometric objects.
- **Categorized Object Library**: First-class support for Basic Shapes, Lines & Geometry, Mathematics (`MathTex`, `Tex`, `Matrix`, `Axes`, `CoordinatePlane`, `NumberLine`), Graphs (`FunctionGraph`, `ParametricCurve`, `NumberPlane`), and Text primitives.
- **Real-Time Property Inspector**: Direct manipulation of spatial transforms (X/Y/Z position, dimensions, rotation), styling (fill color, opacity, stroke color, stroke width), and mathematical/LaTeX parameters.
- **Multi-Track Visual Timeline**: Professional keyframe and animation block timeline supporting entrance, emphasis, transform, movement, and exit animations (`Create`, `Write`, `FadeIn`, `FadeOut`, `Transform`, `MoveTo`, `Rotate`, `Scale`, `Grow`, `Shrink`, `Indicate`, `Circumscribe`) with configurable easing/rate functions.
- **Scene Tree & Project Management**: Multi-scene `.manimstudio` project files with versioned JSON schemas, undo/redo history, and autosave.
- **Deterministic Manim CE Rendering & Export**: Subprocess execution of Manim Community Edition managed safely by the Rust/Tauri backend, supporting preview frame/video generation, real-time progress reporting, render diagnostics, and full MP4 export.

---

## 2. Strict Non-AI Boundaries
Manim Studio is **strictly a deterministic visual editor** for Manim Community Edition. It is **NOT** an AI video generator.

The following are permanently prohibited in the codebase and product:
- No AI video generation or text-to-video pipelines.
- No natural-language prompt-to-scene or prompt-to-animation generation.
- No embedded LLM/AI assistants that generate scenes, objects, or Python code.
- No execution of arbitrary user-supplied Python scripts or shell commands.

Every scene object and animation block is explicitly authored through the visual UI and serialized through the deterministic **Scene Tree Model**.

---

## 3. Technology Stack
| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Desktop Shell & Backend** | **Tauri v2 + Rust** | Native window management, filesystem I/O, project serialization, Python/Manim environment diagnostics, and safe subprocess execution. |
| **Frontend Framework** | **React 18 + TypeScript (Strict)** | Modular UI components for the canvas, timeline, inspector, object library, and toolbars. |
| **Build Tooling** | **Vite** | Fast frontend bundling and HMR integration with Tauri v2. |
| **State Management** | **Zustand** | Deterministic stores for Project/Scene Tree state, Timeline state, Selection/History, and UI Layout. |
| **Styling & Icons** | **Tailwind CSS + Lucide React** | Dark-themed, high-density desktop interface inspired by Blender, DaVinci Resolve, and VS Code. |
| **Animation Engine** | **Manim Community Edition** | Invoked by the Rust backend using validated intermediate instructions derived from the Scene Tree Model. |

---

## 4. `.manimstudio` Project File Format
Projects are stored on disk as UTF-8 JSON files with the `.manimstudio` extension:
- **`schemaVersion`**: Semantic schema version (`"1.0.0"`) for forward-compatible migrations.
- **`metadata`**: Project ID, name, author, creation/modification timestamps, and description.
- **`settings`**: Resolution (`1920x1080`, `1280x720`, `3840x2160`), frame rate (`15`, `30`, `60` FPS), background color, coordinate bounds (`[-7.11, 7.11] x [-4.0, 4.0]`), and export quality preset.
- **`activeSceneId`**: Currently active scene identifier.
- **`scenes`**: Ordered array of `SceneModel` definitions, each containing:
  - **`objects`**: Ordered Scene Tree array of `SceneObject` nodes with stable UUIDs and typed properties.
  - **`tracks`**: Timeline track definitions.
  - **`animations`**: `AnimationBlock` definitions referencing valid object UUIDs, start times, durations, rate functions, and parameters.
