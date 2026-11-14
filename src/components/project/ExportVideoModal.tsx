import React, { useState } from 'react';
import {
  X,
  Film,
  Download,
  FileCode2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FolderOutput,
  Layers,
  Gauge,
  Monitor,
} from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import type { RenderQualityPreset } from '../../types';
import {
  exportManimPythonScriptFile,
  renderSceneWithManim,
} from '../../features/renderer/tauriBridge';

const RESOLUTION_PRESETS: Array<{ label: string; width: number; height: number; tag: string }> = [
  { label: '720p HD', width: 1280, height: 720, tag: '16:9' },
  { label: '1080p Full HD', width: 1920, height: 1080, tag: '16:9' },
  { label: '1440p QHD', width: 2560, height: 1440, tag: '16:9' },
  { label: '2160p 4K UHD', width: 3840, height: 2160, tag: '16:9' },
];

const QUALITY_OPTIONS: Array<{
  value: RenderQualityPreset;
  flag: string;
  label: string;
  desc: string;
}> = [
  { value: 'low', flag: '-ql', label: 'Low (Preview)', desc: 'Fastest turnaround (480p / 15fps base)' },
  { value: 'medium', flag: '-qm', label: 'Medium (720p)', desc: 'Balanced speed and clarity' },
  { value: 'high', flag: '-qh', label: 'High (1080p)', desc: 'Standard HD production export' },
  { value: 'production', flag: '-qp', label: 'Production (1440p)', desc: '2K broadcast clarity' },
  { value: 'fourk', flag: '-qk', label: 'Ultra 4K (2160p)', desc: 'Maximum publication quality' },
];

export const ExportVideoModal: React.FC = () => {
  const isOpen = useUIStore((s) => s.exportModalOpen);
  const setOpen = useUIStore((s) => s.setExportModalOpen);
  const setBottomTab = useUIStore((s) => s.setBottomPanelTab);

  const project = useProjectStore((s) => s.project);
  const updateSettings = useProjectStore((s) => s.updateProjectSettings);
  const isRendering = useProjectStore((s) => s.isRendering);
  const setIsRendering = useProjectStore((s) => s.setIsRendering);
  const lastRenderResult = useProjectStore((s) => s.lastRenderResult);
  const setLastRenderResult = useProjectStore((s) => s.setLastRenderResult);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);

  const [selectedSceneId, setSelectedSceneId] = useState<string>(project.activeSceneId);

  if (!isOpen) return null;

  const targetScene =
    project.scenes.find((s) => s.id === selectedSceneId) ??
    project.scenes.find((s) => s.id === project.activeSceneId) ??
    project.scenes[0];

  const handleStartExportRender = async () => {
    if (isRendering || !targetScene) return;

    setIsRendering(true);
    appendRenderLog(
      'info',
      `[Export] Starting Manim export (${project.settings.resolutionWidth}x${project.settings.resolutionHeight} @ ${project.settings.fps}fps, quality=${project.settings.quality}) for scene "${targetScene.name}"...`
    );

    try {
      const result = await renderSceneWithManim(
        project,
        targetScene.id,
        project.settings.quality === 'low'
      );
      setLastRenderResult(result);

      if (result.stdout.trim()) {
        for (const line of result.stdout.trim().split('\n')) {
          if (line.trim()) appendRenderLog('stdout', line);
        }
      }
      if (result.stderr.trim()) {
        for (const line of result.stderr.trim().split('\n')) {
          if (line.trim()) {
            appendRenderLog(result.success ? 'info' : 'stderr', line);
          }
        }
      }

      if (result.success) {
        appendRenderLog(
          'info',
          `[Export] Completed in ${result.elapsedMs}ms -> ${result.outputVideoPath ?? result.scriptPath}`
        );
      } else {
        appendRenderLog(
          'error',
          `[Export] Manim failed with exit code ${result.exitCode}.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `[Export] Failed: ${msg}`);
    } finally {
      setIsRendering(false);
    }
  };

  const handleDownloadPythonScript = async () => {
    if (!targetScene) return;
    try {
      const filename = await exportManimPythonScriptFile(project, targetScene.id);
      appendRenderLog('info', `Downloaded compiled Manim script: ${filename}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Script export failed: ${msg}`);
    }
  };

  const handleDownloadMp4 = () => {
    if (!lastRenderResult?.videoDataUrl) return;
    const safeName = (targetScene?.name ?? project.metadata.name)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .toLowerCase();
    const anchor = document.createElement('a');
    anchor.href = lastRenderResult.videoDataUrl;
    anchor.download = `${safeName || 'manim_export'}.mp4`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    appendRenderLog('info', `Downloaded rendered video ${safeName || 'manim_export'}.mp4`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 select-none">
      <div className="w-full max-w-2xl bg-studio-panel border border-studio-border rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="h-12 px-4 bg-studio-surface border-b border-studio-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-studio-accent" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-studio-text">
              Render & Export Video (Manim Community Edition)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-studio-muted hover:text-white hover:bg-studio-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Scene Selection & Summary */}
          <div className="bg-studio-surface border border-studio-border rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-studio-accent" />
                <span>Target Scene</span>
              </label>
              {targetScene && (
                <span className="text-[10px] font-mono text-studio-muted">
                  {targetScene.objects.length} objects • {targetScene.animations.length} animations •{' '}
                  {targetScene.duration}s
                </span>
              )}
            </div>
            <select
              value={targetScene?.id ?? ''}
              onChange={(e) => setSelectedSceneId(e.target.value)}
              className="w-full bg-studio-bg border border-studio-border rounded px-2.5 py-1.5 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
            >
              {project.scenes.map((scene, idx) => (
                <option key={scene.id} value={scene.id}>
                  Scene {idx + 1}: {scene.name} ({scene.duration}s)
                </option>
              ))}
            </select>
          </div>

          {/* Resolution & FPS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-studio-surface border border-studio-border rounded p-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-sky-400" />
                <span>Resolution Preset</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {RESOLUTION_PRESETS.map((preset) => {
                  const active =
                    project.settings.resolutionWidth === preset.width &&
                    project.settings.resolutionHeight === preset.height;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        updateSettings({
                          resolutionWidth: preset.width,
                          resolutionHeight: preset.height,
                        })
                      }
                      className={`px-2 py-1.5 rounded border text-left transition-colors ${
                        active
                          ? 'bg-studio-accent/20 border-studio-accent text-white'
                          : 'bg-studio-bg border-studio-border text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <div className="text-[11px] font-medium">{preset.label}</div>
                      <div className="text-[9px] font-mono opacity-75">
                        {preset.width}×{preset.height}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-studio-surface border border-studio-border rounded p-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                <span>Frame Rate & Output Directory</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([15, 24, 30, 60] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => updateSettings({ fps })}
                    className={`py-1.5 rounded border text-center font-mono text-[11px] transition-colors ${
                      project.settings.fps === fps
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-semibold'
                        : 'bg-studio-bg border-studio-border text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
              <div className="pt-1">
                <label className="text-[10px] text-studio-muted flex items-center gap-1 mb-1">
                  <FolderOutput className="w-3 h-3" />
                  <span>Output Directory</span>
                </label>
                <input
                  type="text"
                  value={project.settings.outputDirectory}
                  onChange={(e) => updateSettings({ outputDirectory: e.target.value })}
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-[11px] font-mono text-studio-text focus:outline-none focus:border-studio-accent"
                />
              </div>
            </div>
          </div>

          {/* Quality Preset */}
          <div className="bg-studio-surface border border-studio-border rounded p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
              Manim CE Render Quality Flag
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
              {QUALITY_OPTIONS.map((q) => {
                const active = project.settings.quality === q.value;
                return (
                  <button
                    key={q.value}
                    type="button"
                    onClick={() => updateSettings({ quality: q.value })}
                    className={`p-2 rounded border text-left transition-colors ${
                      active
                        ? 'bg-studio-accent/20 border-studio-accent text-white'
                        : 'bg-studio-bg border-studio-border text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold">{q.label.split(' ')[0]}</span>
                      <span className="text-[9px] font-mono px-1 rounded bg-black/30 text-sky-300">
                        {q.flag}
                      </span>
                    </div>
                    <div className="text-[9px] opacity-75 mt-1 leading-tight">{q.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Render Progress & Output Status */}
          <div className="bg-studio-bg border border-studio-border rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Render Job Status
              </span>
              <button
                type="button"
                onClick={() => {
                  setBottomTab('logs');
                  setOpen(false);
                }}
                className="text-[10px] text-sky-400 hover:underline"
              >
                Open Full Render Logs →
              </button>
            </div>

            {isRendering ? (
              <div className="flex items-center gap-2.5 py-3 px-2 text-amber-300">
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                <div>
                  <div className="text-xs font-medium">
                    Executing Manim Community Edition subprocess...
                  </div>
                  <div className="text-[10px] text-studio-muted">
                    Compiling Scene Tree and rendering frames to MP4...
                  </div>
                </div>
              </div>
            ) : lastRenderResult ? (
              <div className="space-y-2">
                <div
                  className={`flex items-center justify-between p-2 rounded border ${
                    lastRenderResult.success
                      ? 'bg-emerald-950/30 border-emerald-700/40 text-emerald-300'
                      : 'bg-rose-950/30 border-rose-700/40 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {lastRenderResult.success ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    )}
                    <div className="truncate">
                      <div className="text-[11px] font-semibold">
                        {lastRenderResult.success
                          ? `Render Succeeded (${lastRenderResult.elapsedMs}ms)`
                          : `Render Failed (Exit Code ${lastRenderResult.exitCode})`}
                      </div>
                      <div className="text-[10px] font-mono opacity-80 truncate">
                        {lastRenderResult.outputVideoPath ?? lastRenderResult.scriptPath}
                      </div>
                    </div>
                  </div>
                  {lastRenderResult.videoDataUrl && (
                    <button
                      type="button"
                      onClick={handleDownloadMp4}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium shrink-0 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save MP4</span>
                    </button>
                  )}
                </div>

                {lastRenderResult.videoDataUrl && (
                  <div className="rounded overflow-hidden border border-studio-border bg-black">
                    <video
                      src={lastRenderResult.videoDataUrl}
                      controls
                      loop
                      className="w-full max-h-48 object-contain"
                    />
                  </div>
                )}

                {!lastRenderResult.success && lastRenderResult.stderr && (
                  <pre className="p-2 rounded bg-black/50 border border-rose-500/30 text-rose-300 font-mono text-[10px] max-h-28 overflow-y-auto whitespace-pre-wrap">
                    {lastRenderResult.stderr}
                  </pre>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-studio-muted py-2">
                Ready to compile Scene Tree and invoke Manim CE. Click{' '}
                <strong className="text-studio-text">Render & Export MP4</strong> below to start.
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="h-14 px-4 bg-studio-surface border-t border-studio-border flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleDownloadPythonScript}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-studio-bg hover:bg-studio-elevated text-studio-text border border-studio-border text-xs font-medium transition-colors"
          >
            <FileCode2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Export Manim .py Script</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 rounded bg-studio-bg hover:bg-studio-elevated text-studio-muted hover:text-studio-text border border-studio-border text-xs transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleStartExportRender}
              disabled={isRendering}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-studio-accent hover:bg-studio-accentHover text-white text-xs font-semibold disabled:opacity-50 transition-colors shadow-sm"
            >
              <Film className="w-3.5 h-3.5" />
              <span>{isRendering ? 'Rendering MP4...' : 'Render & Export MP4'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
