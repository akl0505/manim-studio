# System Architecture (`ARCHITECTURE.md`)

## 1. Architectural Overview & Core Pipeline
Manim Studio enforces a strict separation between visual authoring, intermediate data representation, and rendering execution.

**Core Principle**: The frontend **never** generates or executes arbitrary Python code from user input. Instead, all edits mutate the **Scene Tree Model** and **Animation Timeline Model**, which are validated and translated by the backend renderer into safe, structured Manim Community Edition operations.

```mermaid
flowchart LR
    UI["User Interface (React + TypeScript)"]
    STM["Scene Tree Model (Zustand Store)"]
    ATM["Animation Timeline Model (Zustand Store)"]
    IPC["Tauri IPC Commands (Typed JSON)"]
    VAL["Rust Validator & Compiler"]
    MANIM["Manim Community Subprocess"]
    OUT["Preview Frames & MP4 Video Output"]

    UI --> STM
    UI --> ATM
    STM --> IPC
    ATM --> IPC
    IPC --> VAL
    VAL --> MANIM
    MANIM --> OUT
```

---

## 2. Layered Module Responsibilities

### 2.1 Frontend (`src/`)
1. **UI Layout & Chrome (`src/components/layout/`, `src/components/toolbar/`)**
   - Manages the 5-region professional desktop workspace: Top Toolbar, Left Sidebar (Project Explorer, Scene List, Object Library), Center Viewport (Visual Canvas & Preview Player), Right Sidebar (Inspector), and Bottom Panel (Timeline & Render Logs).
   - Supports resizable split panes and collapsible panels persisted via `useUIStore`.
2. **Scene Tree & Project Management (`src/features/project/`, `src/features/scene/`)**
   - Maintains the canonical `ProjectModel` and per-scene `SceneObject[]` hierarchy.
   - Provides deterministic Undo/Redo snapshot history and dirty-state tracking.
3. **Visual Canvas Editor (`src/components/canvas/`)**
   - Maps Manim's mathematical coordinate space (`MUnits`: default `14.22 x 8.0` aspect `16:9` centered at `(0, 0)`) to interactive viewport coordinates.
   - Handles selection, multi-selection, drag-move, resize handles, rotation handles, grid snapping, and alignment guides.
4. **Object Library (`src/components/object-library/`)**
   - Categorized catalog of all 26 initial Manim object types across Basic Shapes, Lines and Geometry, Mathematics, Graphs, and Text.
   - Instantiates default validated `SceneObject` payloads into the active scene.
5. **Inspector Panel (`src/components/inspector/`)**
   - Context-aware property editor that reads and updates the selected `SceneObject` or `AnimationBlock` in real time.
6. **Timeline & Animation System (`src/components/timeline/`, `src/features/animation/`)**
   - Visualizes time ruler, playhead, object tracks, and draggable/resizable `AnimationBlock` items.
   - Enforces referential integrity: every `AnimationBlock.targetObjectId` must reference an existing `SceneObject.id` in the same scene.
7. **Renderer Bridge (`src/features/renderer/`)**
   - Invokes typed Tauri commands for environment diagnostics, project file I/O, preview rendering, and MP4 export, streaming stdout/stderr logs and progress events into the UI.

### 2.2 Tauri / Rust Backend (`src-tauri/src/`)
1. **`commands/`**: Tauri `#[tauri::command]` handlers exposing safe IPC endpoints to the frontend.
2. **`project/`**: Rust structs mirroring the `.manimstudio` JSON schema (`ProjectFile`, `SceneData`, `SceneObjectData`, `AnimationData`) with strict structural and semantic validation prior to disk writes or rendering.
3. **`filesystem/`**: Atomic project save/load (`*.manimstudio`), autosave management, and temporary build directory lifecycle.
4. **`renderer/`**: Deterministic compiler that validates the `SceneData` intermediate representation and generates a self-contained, parameterized Manim CE script using strictly sanitized literals and typed constructors—never unvalidated string interpolation.
5. **`process/`**: Python and Manim CE environment discovery, subprocess spawning (`std::process::Command` / `tokio::process::Command`) with explicit argument arrays (zero shell invocation), stdout/stderr capture, progress parsing, and process cancellation.

---

## 3. Coordinate System Mapping
Manim Community Edition uses a Cartesian coordinate system centered at `(0, 0, 0)`:
- Default frame height: `8.0` Manim units (`y` in `[-4.0, +4.0]`).
- Default frame width (16:9): `14.222...` Manim units (`x` in `[-7.111..., +7.111...]`).
- All `SceneObject` positions (`x`, `y`, `z`) and geometric dimensions (`width`, `height`, `radius`) in the Scene Tree Model are stored in **Manim units** so that the visual canvas and the Manim CE renderer share a 1:1 mathematical coordinate system.
