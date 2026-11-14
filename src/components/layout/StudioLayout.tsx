import React, { useEffect, useState } from 'react';
import { useProjectStore, useUIStore } from '../../stores';
import { TopToolbar } from '../toolbar/TopToolbar';
import { LeftSidebarPanel } from '../object-library/ObjectLibraryPanel';
import { CanvasViewport } from '../canvas/CanvasViewport';
import { InspectorPanel } from '../inspector/InspectorPanel';
import { TimelinePanel } from '../timeline/TimelinePanel';
import { ProjectSettingsModal } from '../project/ProjectSettingsModal';
import { ExportVideoModal } from '../project/ExportVideoModal';
import { ShortcutsAndTemplatesModal } from '../project/ShortcutsAndTemplatesModal';
import {
  diagnoseEnvironment,
  sanitizeProjectFilename,
  saveProjectToDisk,
} from '../../features/renderer/tauriBridge';
import { useAutosave } from '../../hooks/useAutosave';

export const StudioLayout: React.FC = () => {
  useAutosave();

  const leftWidth = useUIStore((s) => s.leftSidebarWidth);
  const rightWidth = useUIStore((s) => s.rightSidebarWidth);
  const bottomHeight = useUIStore((s) => s.bottomPanelHeight);

  const leftCollapsed = useUIStore((s) => s.leftSidebarCollapsed);
  const rightCollapsed = useUIStore((s) => s.rightSidebarCollapsed);
  const bottomCollapsed = useUIStore((s) => s.bottomPanelCollapsed);

  const setLeftWidth = useUIStore((s) => s.setLeftSidebarWidth);
  const setRightWidth = useUIStore((s) => s.setRightSidebarWidth);
  const setBottomHeight = useUIStore((s) => s.setBottomPanelHeight);
  const setExportModalOpen = useUIStore((s) => s.setExportModalOpen);
  const setShortcutsModalOpen = useUIStore((s) => s.setShortcutsModalOpen);

  const isPlaying = useProjectStore((s) => s.isPlaying);
  const currentTime = useProjectStore((s) => s.currentTime);
  const setCurrentTime = useProjectStore((s) => s.setCurrentTime);
  const setIsPlaying = useProjectStore((s) => s.setIsPlaying);
  const project = useProjectStore((s) => s.project);
  const filePath = useProjectStore((s) => s.filePath);
  const isDirty = useProjectStore((s) => s.isDirty);
  const markSaved = useProjectStore((s) => s.markSaved);
  const envDiag = useProjectStore((s) => s.environmentDiagnostics);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);
  const setEnvironmentDiagnostics = useProjectStore((s) => s.setEnvironmentDiagnostics);

  const [resizingPane, setResizingPane] = useState<'left' | 'right' | 'bottom' | null>(null);

  // Run initial environment check on startup
  useEffect(() => {
    diagnoseEnvironment()
      .then((diag) => {
        setEnvironmentDiagnostics(diag);
        if (diag.manimAvailable) {
          appendRenderLog(
            'info',
            `Detected ${diag.manimVersion ?? 'Manim'} (${diag.manimPath ?? 'manim'}) & ${diag.pythonVersion ?? 'Python'}.`
          );
        } else {
          appendRenderLog('warn', 'Manim Community binary not detected on PATH.');
        }
      })
      .catch(() => {
        // Safe fallback in browser mode
      });
  }, [appendRenderLog, setEnvironmentDiagnostics]);

  // Timeline playhead ticker
  useEffect(() => {
    if (!isPlaying) return;
    const activeScene = project.scenes.find((s) => s.id === project.activeSceneId);
    const maxDuration = activeScene?.duration ?? 8;

    const interval = window.setInterval(() => {
      const next = currentTime + 0.05;
      if (next >= maxDuration) {
        setCurrentTime(0);
        setIsPlaying(false);
      } else {
        setCurrentTime(next);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [isPlaying, currentTime, project, setCurrentTime, setIsPlaying]);

  // Global drag resize handler for split panes
  useEffect(() => {
    if (!resizingPane) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (resizingPane === 'left') {
        setLeftWidth(e.clientX);
      } else if (resizingPane === 'right') {
        setRightWidth(window.innerWidth - e.clientX);
      } else if (resizingPane === 'bottom') {
        setBottomHeight(window.innerHeight - e.clientY);
      }
    };

    const handleMouseUp = () => {
      setResizingPane(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizingPane, setLeftWidth, setRightWidth, setBottomHeight]);

  // Global Studio Keyboard Shortcuts (Space, Ctrl+S, Ctrl+E, ?)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;
      if (isMod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const targetPath = filePath ?? sanitizeProjectFilename(project.metadata.name);
        void saveProjectToDisk(targetPath, project).then((saved) => {
          markSaved(saved);
          appendRenderLog('info', `Saved project to ${saved} (Ctrl+S).`);
        });
        return;
      }

      if (isMod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setExportModalOpen(true);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(!isPlaying);
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    appendRenderLog,
    filePath,
    isPlaying,
    markSaved,
    project,
    setExportModalOpen,
    setIsPlaying,
    setShortcutsModalOpen,
  ]);

  const activeScene =
    project.scenes.find((s) => s.id === project.activeSceneId) ?? project.scenes[0];

  return (
    <div className="h-screen w-screen flex flex-col bg-studio-bg text-studio-text overflow-hidden">
      {/* 1. TOP TOOLBAR */}
      <TopToolbar />

      {/* MIDDLE ROW: LEFT SIDEBAR + CENTER VIEWPORT + RIGHT INSPECTOR */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* 2. LEFT SIDEBAR */}
        {!leftCollapsed && (
          <>
            <div style={{ width: `${leftWidth}px` }} className="h-full shrink-0">
              <LeftSidebarPanel />
            </div>
            <div
              onMouseDown={() => setResizingPane('left')}
              title="Drag to resize Left Sidebar"
              className="w-1 h-full bg-transparent hover:bg-studio-accent/60 cursor-col-resize transition-colors shrink-0 z-20"
            />
          </>
        )}

        {/* 3. CENTER VIEWPORT */}
        <CanvasViewport />

        {/* 4. RIGHT INSPECTOR SIDEBAR */}
        {!rightCollapsed && (
          <>
            <div
              onMouseDown={() => setResizingPane('right')}
              title="Drag to resize Right Inspector"
              className="w-1 h-full bg-transparent hover:bg-studio-accent/60 cursor-col-resize transition-colors shrink-0 z-20"
            />
            <div style={{ width: `${rightWidth}px` }} className="h-full shrink-0">
              <InspectorPanel />
            </div>
          </>
        )}
      </div>

      {/* 5. BOTTOM PANEL (TIMELINE & RENDER LOGS) */}
      {!bottomCollapsed && (
        <>
          <div
            onMouseDown={() => setResizingPane('bottom')}
            title="Drag to resize Bottom Timeline Panel"
            className="h-1 w-full bg-transparent hover:bg-studio-accent/60 cursor-row-resize transition-colors shrink-0 z-20"
          />
          <div style={{ height: `${bottomHeight}px` }} className="w-full shrink-0">
            <TimelinePanel />
          </div>
        </>
      )}

      {/* 6. BOTTOM STATUS BAR */}
      <footer className="h-6 bg-studio-panel border-t border-studio-border px-3 flex items-center justify-between text-[10px] font-mono text-studio-muted shrink-0 select-none">
        <div className="flex items-center gap-3">
          <span className="text-studio-text font-semibold">
            {activeScene?.name ?? 'Scene'}
          </span>
          <span>
            {activeScene?.objects.length ?? 0} objects •{' '}
            {activeScene?.animations.length ?? 0} animations •{' '}
            {activeScene?.duration.toFixed(1) ?? '8.0'}s
          </span>
          <span className="hidden sm:inline text-studio-subtle">|</span>
          <span className="hidden sm:inline">
            {project.settings.resolutionWidth}×{project.settings.resolutionHeight} @{' '}
            {project.settings.fps}fps ({project.settings.quality})
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className={envDiag?.manimAvailable ? 'text-emerald-400' : 'text-amber-400'}>
            {envDiag?.manimAvailable
              ? `● ${envDiag.manimVersion ?? 'Manim CE Ready'}`
              : '○ Manim CE Standby'}
          </span>
          <span className="text-studio-subtle">|</span>
          <span>{isDirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(true)}
            className="text-sky-400 hover:underline"
          >
            Press ? for Shortcuts &amp; Templates
          </button>
        </div>
      </footer>

      {/* PROJECT SETTINGS, EXPORT & SHORTCUTS MODALS */}
      <ProjectSettingsModal />
      <ExportVideoModal />
      <ShortcutsAndTemplatesModal />
    </div>
  );
};
