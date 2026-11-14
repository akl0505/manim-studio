# Technical & Architectural Decisions (`DECISIONS.md`)

## ADR-001: Intermediate Scene Tree Model & Zero Arbitrary Python Execution
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: Manim Community Edition scenes are written in Python. Allowing the frontend to construct or execute arbitrary Python strings would introduce severe security vulnerabilities (code injection) and tight coupling between UI components and Python syntax.
- **Decision**:
  1. All user interactions in the UI exclusively read and mutate a strongly-typed JSON **Scene Tree Model** (`SceneObject[]`) and **Animation Timeline Model** (`AnimationBlock[]`).
  2. The frontend never constructs Python code or invokes shell commands.
  3. The Rust backend validates all IDs, numeric bounds, colors, and enum variants before translating the intermediate representation into a sanitized temporary Manim module executed via `Command::new(python_bin).args(...)` without a shell.

---

## ADR-002: Canonical Manim Coordinate Space in the Data Model
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: A visual canvas works in screen pixels, whereas Manim Community Edition positions objects in mathematical units (`MUnits`, default `14.222 x 8.0` centered at `(0, 0, 0)` with `+Y` pointing up).
- **Decision**: Store all spatial properties (`x`, `y`, `z`, `width`, `height`, `radius`, `points`) in **Manim mathematical units** inside the Scene Tree Model. The React Canvas component applies a pure affine viewport transform (`manimToScreen` / `screenToManim`) for rendering and pointer events. This guarantees 1:1 visual fidelity between the editor canvas and Manim video output across any screen resolution or zoom level.

---

## ADR-003: Versioned `.manimstudio` JSON File Format
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: As Manim Studio evolves across phases, new object properties and animation types will be added. Users' saved projects must remain loadable.
- **Decision**: Every `.manimstudio` project file includes a top-level `schemaVersion: "1.0.0"` field and strict structural metadata. Both the TypeScript frontend and Rust backend validate the schema version on load and pass older files through deterministic migration functions prior to hydrating the store.

---

## ADR-004: Modular Zustand State Architecture
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: A desktop animation studio coordinates project metadata, scene trees, timeline tracks, undo/redo history, layout docking, and render logs. A single monolithic state file quickly becomes unmaintainable, while scattered React context providers cause unnecessary re-renders.
- **Decision**: Separate state into focused Zustand stores (`useProjectStore` for scenes/objects/animations/history, `useUIStore` for panel widths, collapse states, active tabs, and viewport zoom/pan, and `useRenderStore` for Manim diagnostics, render status, and logs).

---

## ADR-005: Deep Scene Duplication with Deterministic Foreign-Key Remapping
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: Duplicating a scene by shallow-copying or naively cloning JSON would preserve existing `SceneObject.id`, `TimelineTrack.id`, and `AnimationBlock.id` values across scenes, violating global uniqueness and causing ambiguous references.
- **Decision**: `cloneSceneWithNewIds` (`src/features/project/projectMigration.ts`) constructs fresh UUIDs for the duplicated scene, every object, every track, and every animation block while maintaining a bijective `objectIdMap` and `trackIdMap` to rewrite `track.objectId`, `anim.targetObjectId`, `anim.trackId`, and `anim.parameters.targetObjectId`.

---

## ADR-006: Safe Recursive-Descent Math Expression Evaluator for Canvas Graphs
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: Rendering `FunctionGraph` ($y = f(x)$) and `ParametricCurve` ($(x(t), y(t))$) on the visual canvas requires evaluating mathematical formulas entered by the user (such as `np.sin(x)`, `0.25 * x^2 - 1`, or `2 * np.cos(t)`). Using `eval()` or `new Function()` would violate strict security engineering rules.
- **Decision**: Implemented a pure recursive-descent parser and tokenizer (`src/utils/mathEval.ts`) that evaluates arithmetic operators (`+`, `-`, `*`, `/`, `^`, `**`), variables (`x`, `t`), constants (`pi`, `e`, `tau`), and whitelisted trigonometric/transcendental functions without ever invoking `eval()` or dynamic code execution.

---

## ADR-007: Deterministic Timeline Evaluator for Real-Time Canvas Playback
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: Users need immediate visual feedback when scrubbing the playhead or configuring animation timing and easing curves before triggering a full Manim CE video render.
- **Decision**: Implemented `evaluateSceneAtTime(scene, timeSeconds)` (`src/features/animation/timelineEvaluator.ts`) as a pure function of the Scene Tree and Timeline models. It evaluates all 10 Manim rate functions (`smooth` $10t^3 - 15t^4 + 6t^5$, `rush_into`, `rush_from`, `there_and_back`, etc.) and all 12 animation types in chronological order without mutating the underlying base `SceneObject` properties.

---

## ADR-008: Strict Input Whitelisting & Graceful LaTeX-to-Pango Fallback in the Manim Compiler
- **Date**: 2026-11-10
- **Status**: Accepted
- **Context**: Compiling `FunctionGraph` and `ParametricCurve` objects to Manim requires emitting Python `lambda` expressions, and compiling `MathTex`/`Tex`/`Equation` objects requires a system LaTeX installation (`pdflatex`/`xelatex`) which may not be installed on all Windows machines.
- **Decision**:
  1. `sanitize_math_expression` in `src-tauri/src/renderer/mod.rs` enforces a strict character and identifier whitelist (`x`, `t`, `np`, `math`, and standard trig/transcendental functions), rejecting any arbitrary identifiers or dunder tokens.
  2. When `probe_environment()` detects that `pdflatex`/`xelatex` is absent on the host, `compile_scene_to_manim_script` automatically falls back to Pango-rendered `Text(...)` for equation objects so Manim video renders still succeed out of the box.

## ADR-009: Dev-Server Subprocess Parity & Starter Mathematical Templates
- **Status**: Accepted (Phase 7 & Phase 8)
- **Context**: Users previewing Manim Studio in browser dev mode (`http://localhost:1420/`) needed the same real `.mp4` rendering and file download capabilities as the native Tauri desktop runtime without weakening the security boundary.
- **Decision**:
  1. Added `vite.manim-bridge.mjs` (`/api/manim-render`) which accepts only validated scene IDs, restricted quality flags (`-ql`, `-qm`, `-qh`, `-qp`, `-qk`), and compiler-generated scripts, executing `manim` strictly via Node's `execFile` argument array (never shell strings) and returning `data:video/mp4;base64,...` streams.
  2. Added 4 curated mathematical starter templates (`projectTemplates.ts`) and a global Keyboard Shortcuts & Templates modal (`?`).
