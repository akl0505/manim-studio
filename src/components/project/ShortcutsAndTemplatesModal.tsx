import React, { useState } from 'react';
import { X, Sparkles, Keyboard, BookOpen, PlayCircle } from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { PROJECT_TEMPLATES } from '../../features/project/projectTemplates';

const SHORTCUT_GROUPS: Array<{
  category: string;
  items: Array<{ keys: string; action: string }>;
}> = [
  {
    category: 'Playback & Timeline',
    items: [
      { keys: 'Space', action: 'Play / Pause timeline preview' },
      { keys: 'Click / Drag Ruler', action: 'Scrub playhead time t' },
      { keys: 'Drag Block Edges', action: 'Trim animation start time or duration' },
    ],
  },
  {
    category: 'Canvas & Object Editing',
    items: [
      { keys: 'V / H', action: 'Switch between Select Tool (V) and Hand Pan Tool (H)' },
      { keys: 'Arrow Keys', action: 'Nudge selected objects by 0.1 MUnits (Shift = 0.5)' },
      { keys: 'Ctrl + D', action: 'Duplicate selected object(s)' },
      { keys: 'Ctrl + A', action: 'Select all unlocked objects in scene' },
      { keys: 'Delete / Backspace', action: 'Delete selected object(s)' },
      { keys: 'Shift + Rotate Handle', action: 'Snap object rotation to 15° increments' },
    ],
  },
  {
    category: 'Project & Export',
    items: [
      { keys: 'Ctrl + S', action: 'Save project (.manimstudio)' },
      { keys: 'Ctrl + E', action: 'Open Render & Export Video modal' },
      { keys: 'Ctrl + Z / Ctrl + Y', action: 'Undo / Redo scene change' },
      { keys: '?', action: 'Open Starter Templates & Keyboard Shortcuts' },
    ],
  },
];

export const ShortcutsAndTemplatesModal: React.FC = () => {
  const isOpen = useUIStore((s) => s.shortcutsModalOpen);
  const setOpen = useUIStore((s) => s.setShortcutsModalOpen);
  const setProject = useProjectStore((s) => s.setProject);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);

  const [activeTab, setActiveTab] = useState<'templates' | 'shortcuts'>('templates');

  if (!isOpen) return null;

  const handleLoadTemplate = (templateId: string) => {
    const found = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    const built = found.buildProject();
    setProject(built, null);
    appendRenderLog('info', `Loaded starter template "${found.title}".`);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 select-none">
      <div className="w-full max-w-2xl bg-studio-panel border border-studio-border rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="h-12 px-4 bg-studio-surface border-b border-studio-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-studio-accent" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-studio-text">
              Starter Mathematical Templates & Keyboard Shortcuts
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

        {/* Sub-Tabs */}
        <div className="h-9 px-4 bg-studio-bg border-b border-studio-border flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors ${
              activeTab === 'templates'
                ? 'bg-studio-accent text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Starter Project Templates ({PROJECT_TEMPLATES.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shortcuts')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors ${
              activeTab === 'shortcuts'
                ? 'bg-studio-accent text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Keyboard Shortcuts</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1 text-xs">
          {activeTab === 'templates' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PROJECT_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-md bg-studio-surface border border-studio-border hover:border-studio-accent/60 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-studio-accent/15 text-sky-300 border border-studio-accent/30">
                        {tpl.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{tpl.title}</h3>
                    <p className="text-[11px] text-studio-muted leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLoadTemplate(tpl.id)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-studio-bg hover:bg-studio-accent text-studio-text hover:text-white border border-studio-border hover:border-studio-accent text-xs font-medium transition-colors"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Load Template</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {SHORTCUT_GROUPS.map((group) => (
                <div
                  key={group.category}
                  className="bg-studio-surface border border-studio-border rounded p-3 space-y-2"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-accent">
                    {group.category}
                  </div>
                  <div className="divide-y divide-studio-border/60">
                    {group.items.map((item) => (
                      <div
                        key={item.keys}
                        className="py-1.5 flex items-center justify-between gap-4"
                      >
                        <span className="text-studio-text">{item.action}</span>
                        <kbd className="px-2 py-0.5 rounded bg-studio-bg border border-studio-border font-mono text-[11px] text-sky-300 shrink-0">
                          {item.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-11 px-4 bg-studio-surface border-t border-studio-border flex items-center justify-between text-[11px] text-studio-muted shrink-0">
          <span>Tip: Press ? anywhere on the canvas to toggle this dialog.</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-3 py-1 rounded bg-studio-bg hover:bg-studio-elevated text-studio-text border border-studio-border text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
