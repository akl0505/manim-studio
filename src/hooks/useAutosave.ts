import { useEffect } from 'react';
import { useProjectStore } from '../stores';
import { autosaveProjectToDisk } from '../features/renderer/tauriBridge';
import { nowIso } from '../utils/id';

const AUTOSAVE_INTERVAL_MS = 12000;

export function useAutosave(): void {
  const project = useProjectStore((s) => s.project);
  const isDirty = useProjectStore((s) => s.isDirty);
  const autosaveEnabled = useProjectStore((s) => s.autosaveEnabled);
  const recordAutosave = useProjectStore((s) => s.recordAutosave);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);

  useEffect(() => {
    if (!autosaveEnabled || !isDirty) return;

    const timer = window.setTimeout(async () => {
      try {
        await autosaveProjectToDisk(project);
        recordAutosave(nowIso());
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        appendRenderLog('warn', `Autosave warning: ${msg}`);
      }
    }, AUTOSAVE_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [project, isDirty, autosaveEnabled, recordAutosave, appendRenderLog]);
}
