import React, { useRef, useState } from 'react';
import {
  Save,
  FileDown,
  FolderOpen,
  Undo2,
  Redo2,
  Play,
  Film,
  Download,
  PanelLeft,
  PanelRight,
  PanelBottom,
  FolderPlus,
  Columns2,
  MonitorPlay,
  PenTool,
  Settings2,
  BookOpen,
} from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import {
  exportProjectAsManimStudioFile,
  renderSceneWithManim,
  sanitizeProjectFilename,
  saveProjectToDisk,
} from '../../features/renderer/tauriBridge';
import { parseAndMigrateProjectJson } from '../../features/project/projectMigration';

export const TopToolbar: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const filePath = useProjectStore((s) => s.filePath);
  const isDirty = useProjectStore((s) => s.isDirty);
  const lastAutosavedAt = useProjectStore((s) => s.lastAutosavedAt);
  const pastCount = useProjectStore((s) => s.pastProjects.length);
  const futureCount = useProjectStore((s) => s.futureProjects.length);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const newProject = useProjectStore((s) => s.newProject);
  const setProject = useProjectStore((s) => s.setProject);
  const renameProject = useProjectStore((s) => s.renameProject);
  const markSaved = useProjectStore((s) => s.markSaved);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);
  const isRendering = useProjectStore((s) => s.isRendering);
  const setIsRendering = useProjectStore((s) => s.setIsRendering);
  const setLastRenderResult = useProjectStore((s) => s.setLastRenderResult);

  const leftCollapsed = useUIStore((s) => s.leftSidebarCollapsed);
  const rightCollapsed = useUIStore((s) => s.rightSidebarCollapsed);
  const bottomCollapsed = useUIStore((s) => s.bottomPanelCollapsed);
  const toggleLeft = useUIStore((s) => s.toggleLeftSidebar);
  const toggleRight = useUIStore((s) => s.toggleRightSidebar);
  const toggleBottom = useUIStore((s) => s.toggleBottomPanel);
  const centerMode = useUIStore((s) => s.centerViewportMode);
  const setCenterMode = useUIStore((s) => s.setCenterViewportMode);
  const setBottomTab = useUIStore((s) => s.setBottomPanelTab);
  const setSettingsOpen = useUIStore((s) => s.setProjectSettingsModalOpen);
  const setExportOpen = useUIStore((s) => s.setExportModalOpen);
  const setShortcutsOpen = useUIStore((s) => s.setShortcutsModalOpen);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(project.metadata.name);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCommitName = () => {
    setIsEditingName(false);
    if (nameInput.trim()) {
      renameProject(nameInput.trim());
    } else {
      setNameInput(project.metadata.name);
    }
  };

  const handleNewProject = () => {
    newProject('Untitled Manim Project');
    appendRenderLog('info', 'Created new .manimstudio project.');
  };

  const handleOpenFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawText = await file.text();
      const loaded = parseAndMigrateProjectJson(rawText);
      setProject(loaded, file.name);
      appendRenderLog(
        'info',
        `Opened project "${loaded.metadata.name}" from "${file.name}" (${loaded.scenes.length} scene(s)).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Failed to open project file: ${msg}`);
      setBottomTab('logs');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    try {
      const targetPath = filePath ?? sanitizeProjectFilename(project.metadata.name);
      const savedPath = await saveProjectToDisk(targetPath, project);
      markSaved(savedPath);
      appendRenderLog('info', `Saved project "${project.metadata.name}" to ${savedPath}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Failed to save project: ${msg}`);
      setBottomTab('logs');
    }
  };

  const handleSaveAs = async () => {
    try {
      const exportedFilename = await exportProjectAsManimStudioFile(project);
      markSaved(exportedFilename);
      appendRenderLog(
        'info',
        `Exported project as "${exportedFilename}" (schema v${project.schemaVersion}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Save As failed: ${msg}`);
      setBottomTab('logs');
    }
  };

  const executeManimRenderJob = async (previewMode: boolean) => {
    if (isRendering) return;
    const activeScene = project.scenes.find((s) => s.id === project.activeSceneId);
    const sceneName = activeScene?.name ?? 'Scene';

    setIsRendering(true);
    setBottomTab('logs');
    if (previewMode) {
      setCenterMode('split');
    }

    appendRenderLog(
      'info',
      `Starting Manim ${previewMode ? 'Preview (-ql)' : `Render (${project.settings.quality})`} for "${sceneName}"...`
    );

    try {
      const result = await renderSceneWithManim(
        project,
        project.activeSceneId,
        previewMode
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
          `Manim render completed in ${result.elapsedMs}ms. Output: ${result.outputVideoPath ?? result.scriptPath}`
        );
      } else {
        appendRenderLog(
          'error',
          `Manim exited with code ${result.exitCode}. Check stderr output above.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Manim render error: ${msg}`);
    } finally {
      setIsRendering(false);
    }
  };

  const handlePreviewRequest = () => {
    void executeManimRenderJob(true);
  };

  const handleRenderRequest = () => {
    void executeManimRenderJob(false);
  };

  return (
    <header className="h-11 bg-studio-panel border-b border-studio-border px-3 flex items-center justify-between shrink-0 select-none">
      {/* Hidden File Input for Open .manimstudio */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".manimstudio,.json,application/json"
        onChange={handleOpenFileChange}
        className="hidden"
      />

      {/* Left: Brand, Project Name & File Lifecycle Controls */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-studio-accent flex items-center justify-center text-xs font-bold text-white shadow-sm">
            M
          </div>
          <span className="text-xs font-semibold tracking-wider uppercase text-studio-muted hidden md:inline">
            Manim Studio
          </span>
        </div>

        <div className="h-4 w-px bg-studio-border" />

        {/* Project Name */}
        <div className="flex items-center gap-1.5">
          {isEditingName ? (
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleCommitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitName();
                if (e.key === 'Escape') {
                  setNameInput(project.metadata.name);
                  setIsEditingName(false);
                }
              }}
              autoFocus
              className="bg-studio-surface border border-studio-accent rounded px-2 py-0.5 text-xs text-studio-text focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameInput(project.metadata.name);
                setIsEditingName(true);
              }}
              title="Click to rename project"
              className="text-xs font-medium text-studio-text hover:text-white px-1.5 py-0.5 rounded hover:bg-studio-surface transition-colors truncate max-w-[180px]"
            >
              {project.metadata.name}
            </button>
          )}
          {isDirty ? (
            <span
              title="Unsaved changes"
              className="w-2 h-2 rounded-full bg-amber-400 inline-block shrink-0"
            />
          ) : (
            lastAutosavedAt && (
              <span
                title={`Autosaved at ${new Date(lastAutosavedAt).toLocaleTimeString()}`}
                className="w-2 h-2 rounded-full bg-emerald-400 inline-block shrink-0"
              />
            )
          )}
        </div>

        {/* File & History Controls */}
        <div className="flex items-center gap-1 ml-0.5">
          <button
            type="button"
            onClick={handleNewProject}
            title="New Project"
            className="p-1.5 rounded text-studio-muted hover:text-studio-text hover:bg-studio-surface transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Open Project (.manimstudio)"
            className="p-1.5 rounded text-studio-muted hover:text-studio-text hover:bg-studio-surface transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleSave}
            title="Save Project"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-studio-text bg-studio-surface hover:bg-studio-elevated border border-studio-border transition-colors"
          >
            <Save className="w-3.5 h-3.5 text-studio-accent" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAs}
            title="Save As (.manimstudio file)"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-studio-muted hover:text-studio-text bg-studio-surface hover:bg-studio-elevated border border-studio-border transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">Save As</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Project Settings"
            className="p-1.5 rounded text-studio-muted hover:text-studio-text hover:bg-studio-surface transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Starter Templates & Keyboard Shortcuts (?)"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-studio-muted hover:text-studio-text bg-studio-surface hover:bg-studio-elevated border border-studio-border transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xl:inline">Templates</span>
          </button>

          <div className="h-4 w-px bg-studio-border mx-0.5" />

          <button
            type="button"
            onClick={undo}
            disabled={pastCount === 0}
            title={`Undo (${pastCount})`}
            className="p-1.5 rounded text-studio-muted hover:text-studio-text hover:bg-studio-surface disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={futureCount === 0}
            title={`Redo (${futureCount})`}
            className="p-1.5 rounded text-studio-muted hover:text-studio-text hover:bg-studio-surface disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Workspace Mode Switcher */}
      <div className="flex items-center bg-studio-bg p-0.5 rounded border border-studio-border">
        <button
          type="button"
          onClick={() => setCenterMode('canvas')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
            centerMode === 'canvas'
              ? 'bg-studio-elevated text-white shadow-sm'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>Canvas</span>
        </button>
        <button
          type="button"
          onClick={() => setCenterMode('split')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
            centerMode === 'split'
              ? 'bg-studio-elevated text-white shadow-sm'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>Split</span>
        </button>
        <button
          type="button"
          onClick={() => setCenterMode('preview')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
            centerMode === 'preview'
              ? 'bg-studio-elevated text-white shadow-sm'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          <MonitorPlay className="w-3.5 h-3.5" />
          <span>Preview</span>
        </button>
      </div>

      {/* Right: Panel Dock Toggles & Render / Export Actions */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5 bg-studio-bg p-0.5 rounded border border-studio-border">
          <button
            type="button"
            onClick={toggleLeft}
            title="Toggle Left Sidebar"
            className={`p-1.5 rounded transition-colors ${
              !leftCollapsed
                ? 'bg-studio-surface text-studio-accent'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleBottom}
            title="Toggle Bottom Timeline Panel"
            className={`p-1.5 rounded transition-colors ${
              !bottomCollapsed
                ? 'bg-studio-surface text-studio-accent'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleRight}
            title="Toggle Right Inspector Sidebar"
            className={`p-1.5 rounded transition-colors ${
              !rightCollapsed
                ? 'bg-studio-surface text-studio-accent'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-4 w-px bg-studio-border" />

        <button
          type="button"
          onClick={handlePreviewRequest}
          disabled={isRendering}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-studio-surface hover:bg-studio-elevated text-studio-text border border-studio-border disabled:opacity-50 transition-colors"
        >
          <Play className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isRendering ? 'Running...' : 'Preview'}</span>
        </button>

        <button
          type="button"
          onClick={handleRenderRequest}
          disabled={isRendering}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-studio-accent hover:bg-studio-accentHover text-white disabled:opacity-50 transition-colors"
        >
          <Film className="w-3.5 h-3.5" />
          <span>{isRendering ? 'Rendering...' : 'Render'}</span>
        </button>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-studio-surface hover:bg-studio-elevated text-studio-text border border-studio-border transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-sky-400" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
