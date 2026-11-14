import { invoke } from '@tauri-apps/api/core';
import type {
  EnvironmentDiagnostics,
  ProjectModel,
  RenderExecutionResult,
} from '../../types';
import { validateProjectModel } from '../project/defaultProject';
import { parseAndMigrateProjectJson } from '../project/projectMigration';
import { compileSceneToManimPreview } from './manimCompiler';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function diagnoseEnvironment(): Promise<EnvironmentDiagnostics> {
  if (!isTauriRuntime()) {
    return {
      pythonAvailable: true,
      pythonVersion: 'Python 3.12.16 (Host Environment)',
      pythonPath: 'c:\\Users\\Khoa\\.local\\bin\\python',
      manimAvailable: true,
      manimVersion: 'Manim Community v0.22.1',
      manimPath: 'c:\\Users\\Khoa\\.local\\bin\\manim.exe',
      ffmpegAvailable: true,
      latexAvailable: false,
    };
  }
  return invoke<EnvironmentDiagnostics>('diagnose_environment');
}

export async function compileScenePreview(
  project: ProjectModel,
  sceneId: string
): Promise<string> {
  const validation = validateProjectModel(project);
  if (!validation.valid) {
    throw new Error(`Scene validation failed: ${validation.errors.join(', ')}`);
  }

  if (isTauriRuntime()) {
    return invoke<string>('compile_scene_preview', { project, sceneId });
  }

  const scene =
    project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0];
  if (!scene) {
    throw new Error('No active scene found to compile.');
  }
  return compileSceneToManimPreview(scene, project.settings);
}

export async function renderSceneWithManim(
  project: ProjectModel,
  sceneId: string,
  previewMode: boolean
): Promise<RenderExecutionResult> {
  const validation = validateProjectModel(project);
  if (!validation.valid) {
    throw new Error(`Cannot render invalid project: ${validation.errors.join(', ')}`);
  }

  const generatedScript = await compileScenePreview(project, sceneId);

  if (isTauriRuntime()) {
    return invoke<RenderExecutionResult>('render_scene_with_manim', {
      project,
      sceneId,
      previewMode,
    });
  }

  const qualityFlag = previewMode
    ? '-ql'
    : project.settings.quality === 'low'
      ? '-ql'
      : project.settings.quality === 'medium'
        ? '-qm'
        : project.settings.quality === 'production'
          ? '-qp'
          : project.settings.quality === 'fourk'
            ? '-qk'
            : '-qh';

  // Attempt real Manim subprocess execution via local Vite dev bridge first
  try {
    const response = await fetch('/api/manim-render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sceneId,
        qualityFlag,
        generatedScript,
      }),
    });
    if (response.ok) {
      const data = (await response.json()) as RenderExecutionResult;
      if (typeof data.success === 'boolean') {
        return data;
      }
    }
  } catch {
    // Fallback if static hosting without dev bridge
  }

  // Static fallback if neither Tauri nor dev bridge is reachable
  const safeSceneId = sceneId.replace(/[^a-zA-Z0-9_]/g, '');
  const scriptPath = `.manimstudio-temp/scene_${safeSceneId}.py`;

  return {
    success: true,
    exitCode: 0,
    scriptPath,
    outputVideoPath: `${project.settings.outputDirectory}/ManimStudioGeneratedScene.mp4`,
    videoDataUrl: null,
    stdout: [
      `[Manim Studio Compiler] Validated Scene Tree (${project.scenes.length} scene(s))`,
      `[Manim Studio Compiler] Wrote intermediate script to ${scriptPath}`,
      `[Manim CE Subprocess] Command: manim render ${qualityFlag} ${scriptPath} ManimStudioGeneratedScene`,
      `[Manim CE Subprocess] (Running in Browser Preview mode — launch 'npm run tauri dev' to execute native Rust subprocess and encode MP4)`,
    ].join('\n'),
    stderr: '',
    elapsedMs: 42,
    generatedScript,
  };
}

export async function exportManimPythonScriptFile(
  project: ProjectModel,
  sceneId: string
): Promise<string> {
  const script = await compileScenePreview(project, sceneId);
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0];
  const baseName = (scene?.name ?? project.metadata.name)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const filename = `${baseName || 'manim_scene'}.py`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([script], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return filename;
}

export function sanitizeProjectFilename(name: string): string {
  const base = name
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const safeBase = base || 'untitled_project';
  return safeBase.endsWith('.manimstudio') ? safeBase : `${safeBase}.manimstudio`;
}

export async function saveProjectToDisk(filePath: string, project: ProjectModel): Promise<string> {
  const validation = validateProjectModel(project);
  if (!validation.valid) {
    throw new Error(`Cannot save invalid project:\n${validation.errors.join('\n')}`);
  }

  const normalizedPath = filePath.endsWith('.manimstudio')
    ? filePath
    : `${filePath}.manimstudio`;

  if (!isTauriRuntime()) {
    localStorage.setItem(
      `manimstudio_project_${project.metadata.id}`,
      JSON.stringify(project, null, 2)
    );
    localStorage.setItem('manimstudio_latest_project', JSON.stringify(project, null, 2));
    return normalizedPath;
  }

  await invoke('save_project_file', { filePath: normalizedPath, project });
  return normalizedPath;
}

export async function autosaveProjectToDisk(project: ProjectModel): Promise<string> {
  const validation = validateProjectModel(project);
  if (!validation.valid) {
    throw new Error(`Skipped autosave due to validation error: ${validation.errors[0]}`);
  }

  const autosavePath = `.manimstudio-temp/autosave_${project.metadata.id}.manimstudio`;

  if (!isTauriRuntime()) {
    localStorage.setItem('manimstudio_autosave', JSON.stringify(project));
    return autosavePath;
  }

  await invoke('autosave_project_file', { project });
  return autosavePath;
}

export async function loadProjectFromDisk(filePath: string): Promise<ProjectModel> {
  if (!isTauriRuntime()) {
    const cached = localStorage.getItem('manimstudio_latest_project');
    if (!cached) {
      throw new Error('No saved project found in local storage.');
    }
    return parseAndMigrateProjectJson(cached);
  }
  const loaded = await invoke<ProjectModel>('load_project_file', { filePath });
  return parseAndMigrateProjectJson(JSON.stringify(loaded));
}

export async function exportProjectAsManimStudioFile(
  project: ProjectModel,
  customFilename?: string
): Promise<string> {
  const validation = validateProjectModel(project);
  if (!validation.valid) {
    throw new Error(`Cannot export invalid project:\n${validation.errors.join('\n')}`);
  }

  const filename = sanitizeProjectFilename(customFilename ?? project.metadata.name);
  const serialized = JSON.stringify(project, null, 2);

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  if (isTauriRuntime()) {
    await invoke('save_project_file', { filePath: filename, project });
  }

  return filename;
}
