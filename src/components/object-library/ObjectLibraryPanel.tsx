import React, { useState } from 'react';
import {
  Shapes,
  Layers,
  FolderTree,
  Search,
  Plus,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Pencil,
  Settings2,
} from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { useActiveScene } from '../../hooks/useActiveScene';
import {
  OBJECT_CATEGORY_LABELS,
  OBJECT_LIBRARY_CATALOG,
} from '../../features/scene/objectCatalog';
import { validateProjectModel } from '../../features/project/defaultProject';
import type { ObjectCategory } from '../../types';

const CATEGORY_ORDER: ObjectCategory[] = [
  'basic_shapes',
  'lines_geometry',
  'mathematics',
  'graphs',
  'text',
];

export const LeftSidebarPanel: React.FC = () => {
  const activeTab = useUIStore((s) => s.leftSidebarTab);
  const setActiveTab = useUIStore((s) => s.setLeftSidebarTab);
  const setSettingsOpen = useUIStore((s) => s.setProjectSettingsModalOpen);

  const project = useProjectStore((s) => s.project);
  const filePath = useProjectStore((s) => s.filePath);
  const autosaveEnabled = useProjectStore((s) => s.autosaveEnabled);
  const lastAutosavedAt = useProjectStore((s) => s.lastAutosavedAt);
  const selectedObjectIds = useProjectStore((s) => s.selectedObjectIds);

  const addObjectFromLibrary = useProjectStore((s) => s.addObjectFromLibrary);
  const selectObject = useProjectStore((s) => s.selectObject);
  const toggleVisibility = useProjectStore((s) => s.toggleObjectVisibility);
  const toggleLock = useProjectStore((s) => s.toggleObjectLock);
  const reorderObject = useProjectStore((s) => s.reorderObject);
  const duplicateObject = useProjectStore((s) => s.duplicateObject);
  const deleteObject = useProjectStore((s) => s.deleteObject);
  const deleteSelected = useProjectStore((s) => s.deleteSelectedObjects);

  const setActiveScene = useProjectStore((s) => s.setActiveScene);
  const addScene = useProjectStore((s) => s.addScene);
  const duplicateScene = useProjectStore((s) => s.duplicateScene);
  const deleteScene = useProjectStore((s) => s.deleteScene);
  const renameScene = useProjectStore((s) => s.renameScene);
  const reorderScene = useProjectStore((s) => s.reorderScene);
  const updateSceneProperties = useProjectStore((s) => s.updateSceneProperties);

  const { scene } = useActiveScene();
  const [searchQuery, setSearchQuery] = useState('');
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [sceneNameDraft, setSceneNameDraft] = useState('');

  const filteredCatalog = OBJECT_LIBRARY_CATALOG.filter(
    (item) =>
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const validation = validateProjectModel(project);

  const handleCommitSceneRename = (sceneId: string) => {
    if (sceneNameDraft.trim()) {
      renameScene(sceneId, sceneNameDraft.trim());
    }
    setEditingSceneId(null);
  };

  return (
    <aside className="h-full w-full bg-studio-panel flex flex-col border-r border-studio-border select-none overflow-hidden">
      {/* Sidebar Mode Tabs */}
      <div className="flex border-b border-studio-border bg-studio-bg/60 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('library')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'library'
              ? 'border-studio-accent text-white bg-studio-panel'
              : 'border-transparent text-studio-muted hover:text-studio-text'
          }`}
        >
          <Shapes className="w-3.5 h-3.5" />
          <span>Objects</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scenes')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'scenes'
              ? 'border-studio-accent text-white bg-studio-panel'
              : 'border-transparent text-studio-muted hover:text-studio-text'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Scenes</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('explorer')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'explorer'
              ? 'border-studio-accent text-white bg-studio-panel'
              : 'border-transparent text-studio-muted hover:text-studio-text'
          }`}
        >
          <FolderTree className="w-3.5 h-3.5" />
          <span>Project</span>
        </button>
      </div>

      {/* TAB 1: OBJECT LIBRARY */}
      {activeTab === 'library' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-studio-border">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-studio-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter 26 Manim objects..."
                className="w-full bg-studio-surface border border-studio-border rounded pl-8 pr-2.5 py-1 text-xs text-studio-text placeholder:text-studio-subtle focus:outline-none focus:border-studio-accent"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            {CATEGORY_ORDER.map((category) => {
              const items = filteredCatalog.filter((i) => i.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category}>
                  <div className="flex items-center justify-between mb-1.5 px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                      {OBJECT_CATEGORY_LABELS[category]}
                    </span>
                    <span className="text-[10px] text-studio-subtle font-mono">
                      {items.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {items.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/manim-object-type', item.type);
                        }}
                        onClick={() => addObjectFromLibrary(item.type)}
                        title={item.description}
                        className="flex flex-col items-start p-2 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border/70 hover:border-studio-accent/60 transition-all text-left group"
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-medium text-studio-text group-hover:text-white truncate">
                            {item.label}
                          </span>
                          <Plus className="w-3 h-3 text-studio-subtle group-hover:text-studio-accent shrink-0" />
                        </div>
                        <span className="text-[10px] text-studio-subtle font-mono mt-0.5 truncate w-full">
                          {item.type}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: SCENES & SCENE TREE HIERARCHY */}
      {activeTab === 'scenes' && (
        <div className="flex-1 flex flex-col min-h-0 divide-y divide-studio-border">
          {/* Scene Manager List */}
          <div className="p-2.5 flex flex-col max-h-56">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Scenes ({project.scenes.length})
              </span>
              <button
                type="button"
                onClick={() => addScene()}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] bg-studio-surface hover:bg-studio-elevated text-studio-text border border-studio-border"
              >
                <Plus className="w-3 h-3 text-studio-accent" />
                <span>New Scene</span>
              </button>
            </div>

            <div className="space-y-1 overflow-y-auto pr-0.5">
              {project.scenes.map((s, idx) => {
                const isActive = s.id === scene.id;
                const isEditing = editingSceneId === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => setActiveScene(s.id)}
                    className={`flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-studio-accent/20 border border-studio-accent/50 text-white'
                        : 'bg-studio-surface/60 hover:bg-studio-surface text-studio-text border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="text-[10px] font-mono text-studio-subtle shrink-0">
                        {idx + 1}.
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={sceneNameDraft}
                          onChange={(e) => setSceneNameDraft(e.target.value)}
                          onBlur={() => handleCommitSceneRename(s.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitSceneRename(s.id);
                            if (e.key === 'Escape') setEditingSceneId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          autoFocus
                          className="w-full bg-studio-bg border border-studio-accent rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                        />
                      ) : (
                        <span
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setSceneNameDraft(s.name);
                            setEditingSceneId(s.id);
                          }}
                          className="truncate font-medium"
                        >
                          {s.name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 ml-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSceneNameDraft(s.name);
                          setEditingSceneId(s.id);
                        }}
                        title="Rename Scene"
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderScene(s.id, 'up');
                        }}
                        title="Move Scene Up"
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === project.scenes.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderScene(s.id, 'down');
                        }}
                        title="Move Scene Down"
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateScene(s.id);
                        }}
                        title="Duplicate Scene (with fresh Object & Animation IDs)"
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      {project.scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteScene(s.id);
                          }}
                          title="Delete Scene"
                          className="p-1 rounded hover:bg-rose-500/20 text-studio-muted hover:text-rose-400"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Scene Quick Duration & Background Bar */}
            <div className="mt-2 pt-2 border-t border-studio-border/60 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="text-studio-subtle">Duration (s):</span>
                <input
                  type="number"
                  min={1}
                  max={300}
                  step={0.5}
                  value={scene.duration}
                  onChange={(e) =>
                    updateSceneProperties(scene.id, { duration: Number(e.target.value) })
                  }
                  className="w-14 bg-studio-surface border border-studio-border rounded px-1.5 py-0.5 font-mono text-[11px] text-studio-text"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-studio-subtle">BG:</span>
                <input
                  type="color"
                  value={scene.backgroundColor ?? project.settings.backgroundColor}
                  onChange={(e) =>
                    updateSceneProperties(scene.id, { backgroundColor: e.target.value })
                  }
                  className="w-5 h-5 rounded bg-transparent border border-studio-border cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Scene Tree Objects */}
          <div className="flex-1 flex flex-col min-h-0 p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Scene Tree ({scene.objects.length})
              </span>
              {selectedObjectIds.length > 0 && (
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete ({selectedObjectIds.length})</span>
                </button>
              )}
            </div>

            {scene.objects.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center p-4 text-xs text-studio-subtle">
                No objects in this scene yet. Add objects from the Objects tab.
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {scene.objects
                  .slice()
                  .sort((a, b) => b.zIndex - a.zIndex)
                  .map((obj) => {
                    const isSelected = selectedObjectIds.includes(obj.id);
                    return (
                      <div
                        key={obj.id}
                        onClick={(e) =>
                          selectObject(obj.id, e.shiftKey || e.ctrlKey || e.metaKey)
                        }
                        className={`flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer transition-colors group ${
                          isSelected
                            ? 'bg-studio-accent/20 border border-studio-accent text-white'
                            : 'bg-studio-surface/70 hover:bg-studio-surface text-studio-text border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: obj.properties.strokeColor }}
                          />
                          <span className="truncate font-medium">{obj.name}</span>
                          <span className="text-[10px] text-studio-subtle font-mono shrink-0">
                            {obj.type}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderObject(obj.id, 'up');
                            }}
                            title="Bring Forward (Z+1)"
                            className="p-0.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderObject(obj.id, 'down');
                            }}
                            title="Send Backward (Z-1)"
                            className="p-0.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              duplicateObject(obj.id);
                            }}
                            title="Duplicate Object"
                            className="p-0.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleVisibility(obj.id);
                            }}
                            title={obj.visible ? 'Hide Object' : 'Show Object'}
                            className="p-0.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                          >
                            {obj.visible ? (
                              <Eye className="w-3 h-3" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-studio-subtle" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLock(obj.id);
                            }}
                            title={obj.locked ? 'Unlock Object' : 'Lock Object'}
                            className="p-0.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                          >
                            {obj.locked ? (
                              <Lock className="w-3 h-3 text-amber-400" />
                            ) : (
                              <Unlock className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteObject(obj.id);
                            }}
                            title="Delete Object"
                            className="p-0.5 rounded hover:bg-rose-500/20 text-studio-muted hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PROJECT EXPLORER & SETTINGS SUMMARY */}
      {activeTab === 'explorer' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
          <div className="p-2.5 rounded bg-studio-surface border border-studio-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Project Summary
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-elevated hover:bg-studio-accent text-white text-[11px] transition-colors"
              >
                <Settings2 className="w-3 h-3" />
                <span>Settings</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1 text-[11px]">
              <span className="text-studio-subtle">Name:</span>
              <span className="col-span-2 font-medium text-studio-text truncate">
                {project.metadata.name}
              </span>
              <span className="text-studio-subtle">Author:</span>
              <span className="col-span-2 text-studio-text truncate">
                {project.metadata.author}
              </span>
              <span className="text-studio-subtle">Format:</span>
              <span className="col-span-2 font-mono text-studio-text">
                .manimstudio (v{project.schemaVersion})
              </span>
              <span className="text-studio-subtle">File:</span>
              <span className="col-span-2 font-mono text-studio-text truncate">
                {filePath ?? 'Unsaved (In-Memory)'}
              </span>
              <span className="text-studio-subtle">Resolution:</span>
              <span className="col-span-2 font-mono text-studio-text">
                {project.settings.resolutionWidth}×{project.settings.resolutionHeight} @{' '}
                {project.settings.fps}fps
              </span>
              <span className="text-studio-subtle">Autosave:</span>
              <span className="col-span-2 font-mono text-studio-text">
                {autosaveEnabled
                  ? lastAutosavedAt
                    ? `Saved ${new Date(lastAutosavedAt).toLocaleTimeString()}`
                    : 'Enabled (12s)'
                  : 'Disabled'}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded bg-studio-surface border border-studio-border space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
              Data Model Integrity
            </div>
            <div className="space-y-1.5 text-[11px] text-studio-muted">
              {validation.valid ? (
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Scene Tree &amp; Timeline References Valid</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validation.errors[0]}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{project.scenes.length} Scene(s) Active</span>
              </div>
              <div className="flex items-center gap-1.5 text-sky-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Manim CE v0.22.1 Subprocess Engine</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
