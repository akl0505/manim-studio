# Development Roadmap (`ROADMAP.md`)

Manim Studio is developed incrementally across 8 phases. Each phase must be tested, verified, and stable before advancing to the next.

---

## Phase 1 — Foundation (Completed)
- [x] Project documentation (`PROJECT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DECISIONS.md`).
- [x] Frontend project setup (Vite + React + TypeScript `strict: true` + Tailwind CSS + Lucide icons).
- [x] Tauri v2 + Rust backend scaffolding (`src-tauri/` with modular `commands`, `renderer`, `project`, `process`, `filesystem` modules).
- [x] Core TypeScript strict data models (`.manimstudio` schema, `SceneObject`, `AnimationBlock`, `RenderSettings`).
- [x] Zustand state management foundation (`useProjectStore`, `useUIStore`).
- [x] Professional dark-themed 5-region desktop layout shell (Top Toolbar, Left Sidebar, Center Viewport, Right Sidebar, Bottom Panel) with resizable and collapsible panels.

## Phase 2 — Project and Scene System (Completed)
- [x] Create new project, Open `.manimstudio` project, Save, Save As, and Rename project via Tauri filesystem commands.
- [x] Versioned `.manimstudio` schema validation and migration support.
- [x] Scene management: Create, select, rename, duplicate, reorder, and delete scenes.
- [x] Scene Tree Model operations: Add, select, reorder, group/ungroup, duplicate, and delete objects.
- [x] Undo/Redo command history stack and periodic Autosave.
- [x] Project Settings modal (resolution, FPS, background color, frame dimensions).

## Phase 3 — Canvas Editor (Completed)
- [x] Interactive 2D mathematical canvas mapped to Manim coordinates (`[-7.11, 7.11] x [-4.0, 4.0]`).
- [x] Visual rendering for all 26 initial Object Library types (Basic Shapes, Lines & Geometry, Mathematics, Graphs, Text).
- [x] Object selection, box multi-selection, drag-to-move, resize handles, and rotation handles.
- [x] Drag-and-drop creation from the Object Library onto the Canvas.
- [x] Grid overlay, snap-to-grid, smart alignment guides, and canvas zoom/pan controls.
- [x] Full Inspector Panel binding for all object spatial, style, text, LaTeX, and graph properties.

## Phase 4 — Timeline (Completed)
- [x] Multi-track Timeline Editor UI with time ruler, zoomable time scale, and interactive playhead.
- [x] Track synchronization with Scene Tree objects.
- [x] Visual Animation Blocks with drag-to-move start time and edge-drag duration resizing.
- [x] Animation Block creation, selection, duplication, and deletion.

## Phase 5 — Animation System (Completed)
- [x] Configuration inspector for all 12 initial Manim animation types (`Create`, `Write`, `FadeIn`, `FadeOut`, `Transform`, `MoveTo`, `Rotate`, `Scale`, `Grow`, `Shrink`, `Indicate`, `Circumscribe`).
- [x] Rate/easing function selection (`linear`, `smooth`, `rush_into`, `rush_from`, `there_and_back`, `ease_in_sine`, `ease_out_sine`, etc.).
- [x] Deterministic client-side timeline scrubbing evaluator to preview object states at playhead time `t` on the canvas.

## Phase 6 — Manim Integration (Completed)
- [x] Rust-based Python and Manim CE environment diagnostics (`python --version`, `manim --version`, LaTeX/FFmpeg availability).
- [x] Rust Scene Tree & Timeline validator and deterministic Manim scene compiler.
- [x] Subprocess manager with argument-array execution, stdout/stderr streaming, progress parsing, and cancellation.

## Phase 7 — Preview and Export (Completed)
- [x] Low-latency preview rendering pipeline and integrated video/frame preview player synced with timeline playhead.
- [x] Full MP4 video export dialog with resolution (`720p`, `1080p`, `4K`), frame rate (`15`, `30`, `60`), quality presets, and output path selection.
- [x] Real-time render progress bar and filterable Render Logs panel.

## Phase 8 — Polish and Release (Completed)
- [x] Keyboard shortcuts, context menus, and UI accessibility/ergonomics refinement.
- [x] Performance profiling for large scenes and timelines.
- [x] End-to-end automated unit and integration test suites.
- [x] Windows `.exe` / `.msi` installer packaging via Tauri v2 bundler.
