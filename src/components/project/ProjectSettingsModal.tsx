import React from 'react';
import { X, Settings2, Check } from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import type { ProjectSettings, RenderQualityPreset } from '../../types';

const RESOLUTION_PRESETS = [
  { label: '720p HD (1280 × 720)', width: 1280, height: 720 },
  { label: '1080p Full HD (1920 × 1080)', width: 1920, height: 1080 },
  { label: '1440p QHD (2560 × 1440)', width: 2560, height: 1440 },
  { label: '2160p 4K UHD (3840 × 2160)', width: 3840, height: 2160 },
] as const;

const FPS_OPTIONS: ProjectSettings['fps'][] = [15, 24, 30, 60];

const QUALITY_OPTIONS: { value: RenderQualityPreset; label: string }[] = [
  { value: 'low', label: 'Low (-ql • Fast Preview)' },
  { value: 'medium', label: 'Medium (-qm • 720p30)' },
  { value: 'high', label: 'High (-qh • 1080p60)' },
  { value: 'production', label: 'Production (-qp • 1440p60)' },
  { value: 'fourk', label: '4K Ultra (-qk • 2160p60)' },
];

export const ProjectSettingsModal: React.FC = () => {
  const isOpen = useUIStore((s) => s.projectSettingsModalOpen);
  const setOpen = useUIStore((s) => s.setProjectSettingsModalOpen);

  const project = useProjectStore((s) => s.project);
  const autosaveEnabled = useProjectStore((s) => s.autosaveEnabled);
  const setAutosaveEnabled = useProjectStore((s) => s.setAutosaveEnabled);
  const updateMetadata = useProjectStore((s) => s.updateProjectMetadata);
  const updateSettings = useProjectStore((s) => s.updateProjectSettings);

  if (!isOpen) return null;

  const { metadata, settings } = project;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 select-none"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-studio-panel border border-studio-border rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-studio-border flex items-center justify-between bg-studio-bg/50">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-studio-accent" />
            <h2 className="text-sm font-semibold text-white">Project Settings</h2>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-studio-surface border border-studio-border text-studio-muted">
              .manimstudio v{project.schemaVersion}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-studio-muted hover:text-white hover:bg-studio-surface transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-5 text-xs">
          {/* Section 1: Project Metadata */}
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
              Project Metadata
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">Project Name</label>
                <input
                  type="text"
                  value={metadata.name}
                  onChange={(e) => updateMetadata({ name: e.target.value })}
                  className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
                />
              </div>
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">Author</label>
                <input
                  type="text"
                  value={metadata.author}
                  onChange={(e) => updateMetadata({ author: e.target.value })}
                  className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-studio-subtle mb-1">Description</label>
              <textarea
                rows={2}
                value={metadata.description}
                onChange={(e) => updateMetadata({ description: e.target.value })}
                className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
              />
            </div>
          </div>

          <div className="h-px bg-studio-border" />

          {/* Section 2: Video Resolution & Frame Rate */}
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
              Resolution &amp; Frame Rate
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {RESOLUTION_PRESETS.map((preset) => {
                const isSelected =
                  settings.resolutionWidth === preset.width &&
                  settings.resolutionHeight === preset.height;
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
                    className={`px-2.5 py-1.5 rounded border text-left text-[11px] transition-colors ${
                      isSelected
                        ? 'bg-studio-accent/20 border-studio-accent text-white font-medium'
                        : 'bg-studio-surface border-studio-border text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">Width (px)</label>
                <input
                  type="number"
                  min={320}
                  max={7680}
                  step={16}
                  value={settings.resolutionWidth}
                  onChange={(e) =>
                    updateSettings({
                      resolutionWidth: Math.max(320, Number(e.target.value)),
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">Height (px)</label>
                <input
                  type="number"
                  min={240}
                  max={4320}
                  step={16}
                  value={settings.resolutionHeight}
                  onChange={(e) =>
                    updateSettings({
                      resolutionHeight: Math.max(240, Number(e.target.value)),
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">Frame Rate</label>
                <select
                  value={settings.fps}
                  onChange={(e) =>
                    updateSettings({
                      fps: Number(e.target.value) as ProjectSettings['fps'],
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs font-mono text-studio-text"
                >
                  {FPS_OPTIONS.map((fpsVal) => (
                    <option key={fpsVal} value={fpsVal}>
                      {fpsVal} FPS
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="h-px bg-studio-border" />

          {/* Section 3: Manim Coordinate Space & Output */}
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
              Manim Environment &amp; Output
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">
                  Manim Quality Preset
                </label>
                <select
                  value={settings.quality}
                  onChange={(e) =>
                    updateSettings({ quality: e.target.value as RenderQualityPreset })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text"
                >
                  {QUALITY_OPTIONS.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">
                  Default Background Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.backgroundColor}
                    onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
                    className="w-7 h-7 rounded bg-transparent border border-studio-border cursor-pointer"
                  />
                  <input
                    type="text"
                    value={settings.backgroundColor}
                    onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
                    className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-studio-subtle mb-1">
                  Output Directory
                </label>
                <input
                  type="text"
                  value={settings.outputDirectory}
                  onChange={(e) => updateSettings({ outputDirectory: e.target.value })}
                  className="w-full bg-studio-surface border border-studio-border rounded px-2.5 py-1.5 font-mono text-xs"
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-studio-text">
                  <input
                    type="checkbox"
                    checked={autosaveEnabled}
                    onChange={(e) => setAutosaveEnabled(e.target.checked)}
                    className="rounded accent-studio-accent"
                  />
                  <span>Enable Periodic Autosave (12s)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 border-t border-studio-border bg-studio-bg/60 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-studio-accent hover:bg-studio-accentHover text-white text-xs font-medium transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
};
