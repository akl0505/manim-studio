import { create } from 'zustand';
import type {
  AnimationBlock,
  EnvironmentDiagnostics,
  ManimAnimationType,
  ManimObjectType,
  ProjectMetadata,
  ProjectModel,
  ProjectSettings,
  RenderExecutionResult,
  RenderLogEntry,
  SceneModel,
  SceneObject,
  SceneObjectProperties,
} from '../types';
import { createDefaultProject, createInitialScene } from '../features/project/defaultProject';
import { cloneSceneWithNewIds } from '../features/project/projectMigration';
import { getObjectDefinition } from '../features/scene/objectCatalog';
import { ANIMATION_CATALOG } from '../features/animation/animationCatalog';
import { generateId, nowIso } from '../utils/id';

const MAX_HISTORY_STEPS = 50;

export type LayerReorderDirection = 'up' | 'down' | 'front' | 'back';

export interface ProjectStoreState {
  project: ProjectModel;
  filePath: string | null;
  isDirty: boolean;

  // Autosave state
  autosaveEnabled: boolean;
  lastAutosavedAt: string | null;

  // Undo / Redo snapshots
  pastProjects: ProjectModel[];
  futureProjects: ProjectModel[];

  // Selection state
  selectedObjectIds: string[];
  selectedAnimationId: string | null;

  // Timeline playback state
  currentTime: number;
  isPlaying: boolean;

  // Render logs & Manim Engine state
  renderLogs: RenderLogEntry[];
  environmentDiagnostics: EnvironmentDiagnostics | null;
  isRendering: boolean;
  lastRenderResult: RenderExecutionResult | null;
  lastRenderedSceneUpdatedAt: string | null;

  // Project lifecycle actions
  newProject: (name?: string) => void;
  setProject: (project: ProjectModel, filePath?: string | null) => void;
  renameProject: (name: string) => void;
  updateProjectMetadata: (
    patch: Partial<Pick<ProjectMetadata, 'name' | 'author' | 'description'>>
  ) => void;
  updateProjectSettings: (patch: Partial<ProjectSettings>) => void;
  markSaved: (filePath?: string | null) => void;
  setAutosaveEnabled: (enabled: boolean) => void;
  recordAutosave: (timestamp: string) => void;
  undo: () => void;
  redo: () => void;

  // Scene management actions
  setActiveScene: (sceneId: string) => void;
  addScene: (name?: string) => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  reorderScene: (sceneId: string, direction: 'up' | 'down') => void;
  updateSceneProperties: (
    sceneId: string,
    patch: Partial<Pick<SceneModel, 'duration' | 'backgroundColor'>>
  ) => void;

  // Scene Tree Object management actions
  addObjectFromLibrary: (type: ManimObjectType, position?: { x: number; y: number }) => SceneObject;
  selectObject: (objectId: string | null, multi?: boolean) => void;
  selectAllObjects: () => void;
  updateObjectProperties: (objectId: string, partialProps: Partial<SceneObjectProperties>) => void;
  renameObject: (objectId: string, name: string) => void;
  toggleObjectVisibility: (objectId: string) => void;
  toggleObjectLock: (objectId: string) => void;
  reorderObject: (objectId: string, direction: LayerReorderDirection) => void;
  duplicateObject: (objectId: string) => void;
  deleteObject: (objectId: string) => void;
  duplicateSelectedObjects: () => void;
  deleteSelectedObjects: () => void;

  // Animation & Timeline actions
  selectAnimation: (animationId: string | null) => void;
  toggleTrackMute: (trackId: string) => void;
  toggleTrackLock: (trackId: string) => void;
  addAnimationForObject: (
    objectId: string,
    type: ManimAnimationType,
    atStartTime?: number
  ) => AnimationBlock | null;
  duplicateAnimationBlock: (animationId: string) => AnimationBlock | null;
  updateAnimationBlock: (animationId: string, patch: Partial<AnimationBlock>) => void;
  deleteAnimationBlock: (animationId: string) => void;
  setCurrentTime: (timeSeconds: number) => void;
  setIsPlaying: (playing: boolean) => void;

  // Render logs & Manim Engine actions
  appendRenderLog: (level: RenderLogEntry['level'], message: string) => void;
  clearRenderLogs: () => void;
  setEnvironmentDiagnostics: (diag: EnvironmentDiagnostics) => void;
  setIsRendering: (rendering: boolean) => void;
  setLastRenderResult: (result: RenderExecutionResult | null) => void;
}

function cloneProject(project: ProjectModel): ProjectModel {
  return JSON.parse(JSON.stringify(project)) as ProjectModel;
}

function normalizeSceneZIndices(scene: SceneModel): void {
  const sorted = [...scene.objects].sort((a, b) => a.zIndex - b.zIndex);
  sorted.forEach((obj, idx) => {
    obj.zIndex = idx;
  });
  scene.objects = sorted;
}

export const useProjectStore = create<ProjectStoreState>((set, get) => {
  const initialProject = createDefaultProject();
  const initialFirstObjectId = initialProject.scenes[0]?.objects[1]?.id ?? null;

  const commitChange = (mutator: (draft: ProjectModel) => void) => {
    const current = get().project;
    const snapshot = cloneProject(current);
    const next = cloneProject(current);
    mutator(next);
    next.metadata.updatedAt = nowIso();

    set((state) => ({
      project: next,
      isDirty: true,
      pastProjects: [...state.pastProjects.slice(-(MAX_HISTORY_STEPS - 1)), snapshot],
      futureProjects: [],
    }));
  };

  return {
    project: initialProject,
    filePath: null,
    isDirty: false,
    autosaveEnabled: true,
    lastAutosavedAt: null,
    pastProjects: [],
    futureProjects: [],
    selectedObjectIds: initialFirstObjectId ? [initialFirstObjectId] : [],
    selectedAnimationId: null,
    currentTime: 0,
    isPlaying: false,
    renderLogs: [
      {
        id: generateId('log'),
        timestamp: nowIso(),
        level: 'info',
        message: 'Manim Studio initialized. Scene Tree Model v1.0.0 ready.',
      },
    ],
    environmentDiagnostics: null,
    isRendering: false,
    lastRenderResult: null,
    lastRenderedSceneUpdatedAt: null,

    newProject: (name) => {
      const fresh = createDefaultProject(name);
      const firstObjId = fresh.scenes[0]?.objects[1]?.id ?? null;
      set({
        project: fresh,
        filePath: null,
        isDirty: false,
        lastAutosavedAt: null,
        pastProjects: [],
        futureProjects: [],
        selectedObjectIds: firstObjId ? [firstObjId] : [],
        selectedAnimationId: null,
        currentTime: 0,
        isPlaying: false,
      });
    },

    setProject: (project, filePath = null) => {
      const cloned = cloneProject(project);
      const firstScene =
        cloned.scenes.find((s) => s.id === cloned.activeSceneId) ?? cloned.scenes[0];
      const firstObjId = firstScene?.objects[0]?.id ?? null;
      set({
        project: cloned,
        filePath,
        isDirty: false,
        pastProjects: [],
        futureProjects: [],
        selectedObjectIds: firstObjId ? [firstObjId] : [],
        selectedAnimationId: null,
        currentTime: 0,
        isPlaying: false,
      });
    },

    renameProject: (name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      commitChange((draft) => {
        draft.metadata.name = trimmed;
      });
    },

    updateProjectMetadata: (patch) => {
      commitChange((draft) => {
        if (patch.name !== undefined && patch.name.trim()) {
          draft.metadata.name = patch.name.trim();
        }
        if (patch.author !== undefined) {
          draft.metadata.author = patch.author;
        }
        if (patch.description !== undefined) {
          draft.metadata.description = patch.description;
        }
      });
    },

    updateProjectSettings: (patch) => {
      commitChange((draft) => {
        draft.settings = {
          ...draft.settings,
          ...patch,
        };
      });
    },

    markSaved: (filePath) => {
      set((state) => ({
        isDirty: false,
        filePath: filePath !== undefined ? filePath : state.filePath,
      }));
    },

    setAutosaveEnabled: (enabled) => set({ autosaveEnabled: enabled }),

    recordAutosave: (timestamp) => set({ lastAutosavedAt: timestamp }),

    undo: () => {
      const { pastProjects, project, futureProjects } = get();
      if (pastProjects.length === 0) return;
      const previous = pastProjects[pastProjects.length - 1];
      if (!previous) return;
      set({
        project: previous,
        isDirty: true,
        pastProjects: pastProjects.slice(0, -1),
        futureProjects: [cloneProject(project), ...futureProjects.slice(0, MAX_HISTORY_STEPS - 1)],
      });
    },

    redo: () => {
      const { pastProjects, project, futureProjects } = get();
      if (futureProjects.length === 0) return;
      const next = futureProjects[0];
      if (!next) return;
      set({
        project: next,
        isDirty: true,
        pastProjects: [...pastProjects, cloneProject(project)],
        futureProjects: futureProjects.slice(1),
      });
    },

    setActiveScene: (sceneId) => {
      const targetScene = get().project.scenes.find((s) => s.id === sceneId);
      if (!targetScene) return;
      set((state) => ({
        project: {
          ...state.project,
          activeSceneId: sceneId,
        },
        selectedObjectIds: targetScene.objects[0] ? [targetScene.objects[0].id] : [],
        selectedAnimationId: null,
        currentTime: 0,
        isPlaying: false,
      }));
    },

    addScene: (name) => {
      const sceneCount = get().project.scenes.length;
      const newScene = createInitialScene(name ?? `Scene ${sceneCount + 1}`);
      newScene.objects = [];
      newScene.tracks = [];
      newScene.animations = [];

      commitChange((draft) => {
        draft.scenes.push(newScene);
        draft.activeSceneId = newScene.id;
      });
      set({ selectedObjectIds: [], selectedAnimationId: null, currentTime: 0 });
    },

    duplicateScene: (sceneId) => {
      let duplicatedFirstObjId: string | null = null;
      commitChange((draft) => {
        const sourceIndex = draft.scenes.findIndex((s) => s.id === sceneId);
        if (sourceIndex === -1) return;
        const source = draft.scenes[sourceIndex];
        if (!source) return;
        const copy = cloneSceneWithNewIds(source);
        duplicatedFirstObjId = copy.objects[0]?.id ?? null;
        draft.scenes.splice(sourceIndex + 1, 0, copy);
        draft.activeSceneId = copy.id;
      });
      set({
        selectedObjectIds: duplicatedFirstObjId ? [duplicatedFirstObjId] : [],
        selectedAnimationId: null,
        currentTime: 0,
      });
    },

    deleteScene: (sceneId) => {
      const scenes = get().project.scenes;
      if (scenes.length <= 1) return;
      commitChange((draft) => {
        draft.scenes = draft.scenes.filter((s) => s.id !== sceneId);
        if (draft.activeSceneId === sceneId && draft.scenes[0]) {
          draft.activeSceneId = draft.scenes[0].id;
        }
      });
      set({ selectedObjectIds: [], selectedAnimationId: null, currentTime: 0 });
    },

    renameScene: (sceneId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      commitChange((draft) => {
        const target = draft.scenes.find((s) => s.id === sceneId);
        if (target) target.name = trimmed;
      });
    },

    reorderScene: (sceneId, direction) => {
      commitChange((draft) => {
        const index = draft.scenes.findIndex((s) => s.id === sceneId);
        if (index === -1) return;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= draft.scenes.length) return;
        const [removed] = draft.scenes.splice(index, 1);
        if (removed) {
          draft.scenes.splice(targetIndex, 0, removed);
        }
      });
    },

    updateSceneProperties: (sceneId, patch) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === sceneId);
        if (!scene) return;
        if (patch.duration !== undefined) {
          scene.duration = Math.max(1, Number(patch.duration.toFixed(1)));
        }
        if (patch.backgroundColor !== undefined) {
          scene.backgroundColor = patch.backgroundColor;
        }
      });
    },

    addObjectFromLibrary: (type, position) => {
      const def = getObjectDefinition(type);
      const currentScene = get().project.scenes.find(
        (s) => s.id === get().project.activeSceneId
      );
      const existingCount =
        currentScene?.objects.filter((o) => o.type === type).length ?? 0;

      const newObj: SceneObject = {
        id: generateId('obj'),
        name: `${def.label} ${existingCount + 1}`,
        type,
        category: def.category,
        visible: true,
        locked: false,
        zIndex: currentScene?.objects.length ?? 0,
        properties: {
          ...JSON.parse(JSON.stringify(def.defaultProperties)),
          ...(position ? { x: position.x, y: position.y } : {}),
        },
      };

      const trackId = generateId('track');

      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        scene.objects.push(newObj);
        normalizeSceneZIndices(scene);
        scene.tracks.push({
          id: trackId,
          objectId: newObj.id,
          label: newObj.name,
          muted: false,
          locked: false,
        });
      });

      set({ selectedObjectIds: [newObj.id], selectedAnimationId: null });
      return newObj;
    },

    selectObject: (objectId, multi = false) => {
      if (!objectId) {
        set({ selectedObjectIds: [] });
        return;
      }
      set((state) => {
        if (!multi) {
          return { selectedObjectIds: [objectId], selectedAnimationId: null };
        }
        const exists = state.selectedObjectIds.includes(objectId);
        return {
          selectedObjectIds: exists
            ? state.selectedObjectIds.filter((id) => id !== objectId)
            : [...state.selectedObjectIds, objectId],
          selectedAnimationId: null,
        };
      });
    },

    selectAllObjects: () => {
      const scene = get().project.scenes.find((s) => s.id === get().project.activeSceneId);
      if (!scene) return;
      set({
        selectedObjectIds: scene.objects.filter((o) => !o.locked).map((o) => o.id),
        selectedAnimationId: null,
      });
    },

    updateObjectProperties: (objectId, partialProps) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const obj = scene?.objects.find((o) => o.id === objectId);
        if (!obj || obj.locked) return;
        obj.properties = {
          ...obj.properties,
          ...partialProps,
        };
      });
    },

    renameObject: (objectId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        const obj = scene.objects.find((o) => o.id === objectId);
        if (obj) obj.name = trimmed;
        const track = scene.tracks.find((t) => t.objectId === objectId);
        if (track) track.label = trimmed;
      });
    },

    toggleObjectVisibility: (objectId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const obj = scene?.objects.find((o) => o.id === objectId);
        if (obj) obj.visible = !obj.visible;
      });
    },

    toggleObjectLock: (objectId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const obj = scene?.objects.find((o) => o.id === objectId);
        if (obj) obj.locked = !obj.locked;
      });
    },

    reorderObject: (objectId, direction) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        normalizeSceneZIndices(scene);
        const idx = scene.objects.findIndex((o) => o.id === objectId);
        if (idx === -1) return;

        const [item] = scene.objects.splice(idx, 1);
        if (!item) return;

        if (direction === 'up') {
          scene.objects.splice(Math.min(scene.objects.length, idx + 1), 0, item);
        } else if (direction === 'down') {
          scene.objects.splice(Math.max(0, idx - 1), 0, item);
        } else if (direction === 'front') {
          scene.objects.push(item);
        } else if (direction === 'back') {
          scene.objects.unshift(item);
        }

        scene.objects.forEach((obj, i) => {
          obj.zIndex = i;
        });
      });
    },

    duplicateObject: (objectId) => {
      let newId: string | null = null;
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        const orig = scene.objects.find((o) => o.id === objectId);
        if (!orig) return;
        const copy: SceneObject = JSON.parse(JSON.stringify(orig));
        copy.id = generateId('obj');
        copy.name = `${orig.name} Copy`;
        copy.properties.x = Number((orig.properties.x + 0.5).toFixed(2));
        copy.properties.y = Number((orig.properties.y - 0.5).toFixed(2));
        copy.zIndex = scene.objects.length;
        scene.objects.push(copy);
        normalizeSceneZIndices(scene);
        scene.tracks.push({
          id: generateId('track'),
          objectId: copy.id,
          label: copy.name,
          muted: false,
          locked: false,
        });
        newId = copy.id;
      });
      if (newId) {
        set({ selectedObjectIds: [newId], selectedAnimationId: null });
      }
    },

    deleteObject: (objectId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        scene.objects = scene.objects.filter((o) => o.id !== objectId);
        normalizeSceneZIndices(scene);
        scene.tracks = scene.tracks.filter((t) => t.objectId !== objectId);
        scene.animations = scene.animations.filter((a) => a.targetObjectId !== objectId);
      });
      set((state) => ({
        selectedObjectIds: state.selectedObjectIds.filter((id) => id !== objectId),
      }));
    },

    duplicateSelectedObjects: () => {
      const selectedIds = get().selectedObjectIds;
      if (selectedIds.length === 0) return;
      const newIds: string[] = [];

      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        for (const id of selectedIds) {
          const orig = scene.objects.find((o) => o.id === id);
          if (!orig) continue;
          const copy: SceneObject = JSON.parse(JSON.stringify(orig));
          copy.id = generateId('obj');
          copy.name = `${orig.name} Copy`;
          copy.properties.x = Number((orig.properties.x + 0.5).toFixed(2));
          copy.properties.y = Number((orig.properties.y - 0.5).toFixed(2));
          copy.zIndex = scene.objects.length;
          scene.objects.push(copy);
          scene.tracks.push({
            id: generateId('track'),
            objectId: copy.id,
            label: copy.name,
            muted: false,
            locked: false,
          });
          newIds.push(copy.id);
        }
        normalizeSceneZIndices(scene);
      });

      set({ selectedObjectIds: newIds });
    },

    deleteSelectedObjects: () => {
      const selectedIds = new Set(get().selectedObjectIds);
      if (selectedIds.size === 0) return;

      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        scene.objects = scene.objects.filter((o) => !selectedIds.has(o.id));
        normalizeSceneZIndices(scene);
        scene.tracks = scene.tracks.filter((t) => !selectedIds.has(t.objectId));
        scene.animations = scene.animations.filter(
          (a) => !selectedIds.has(a.targetObjectId)
        );
      });

      set({ selectedObjectIds: [], selectedAnimationId: null });
    },

    selectAnimation: (animationId) => {
      set({ selectedAnimationId: animationId });
    },

    toggleTrackMute: (trackId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const track = scene?.tracks.find((t) => t.id === trackId);
        if (track) track.muted = !track.muted;
      });
    },

    toggleTrackLock: (trackId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const track = scene?.tracks.find((t) => t.id === trackId);
        if (track) track.locked = !track.locked;
      });
    },

    addAnimationForObject: (objectId, type, atStartTime) => {
      const animMeta = ANIMATION_CATALOG.find((a) => a.type === type);
      const duration = animMeta?.defaultDuration ?? 1.0;
      let created: AnimationBlock | null = null;

      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        const obj = scene.objects.find((o) => o.id === objectId);
        if (!obj) return;

        let track = scene.tracks.find((t) => t.objectId === objectId);
        if (!track) {
          track = {
            id: generateId('track'),
            objectId: obj.id,
            label: obj.name,
            muted: false,
            locked: false,
          };
          scene.tracks.push(track);
        }
        if (track.locked) return;

        const existingOnTrack = scene.animations.filter((a) => a.trackId === track.id);
        const lastEndTime = existingOnTrack.reduce(
          (max, a) => Math.max(max, a.startTime + a.duration),
          0
        );
        const resolvedStart =
          atStartTime !== undefined
            ? Math.max(0, Number(atStartTime.toFixed(2)))
            : Number(lastEndTime.toFixed(2));

        created = {
          id: generateId('anim'),
          name: `${type} ${obj.name}`,
          trackId: track.id,
          targetObjectId: obj.id,
          type,
          startTime: resolvedStart,
          duration,
          rateFunc: 'smooth',
          parameters:
            type === 'Rotate'
              ? { angleDegrees: 90 }
              : type === 'Scale'
                ? { scaleFactor: 1.5 }
                : type === 'MoveTo'
                  ? { targetX: obj.properties.x + 2, targetY: obj.properties.y, targetZ: 0 }
                  : {},
        };

        scene.animations.push(created);
        if (created.startTime + created.duration > scene.duration) {
          scene.duration = Math.ceil(created.startTime + created.duration + 1);
        }
      });

      if (created) {
        set({ selectedAnimationId: (created as AnimationBlock).id });
      }
      return created;
    },

    duplicateAnimationBlock: (animationId) => {
      let duplicated: AnimationBlock | null = null;
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        const source = scene.animations.find((a) => a.id === animationId);
        if (!source) return;
        const track = scene.tracks.find((t) => t.id === source.trackId);
        if (track?.locked) return;

        const copy: AnimationBlock = {
          ...JSON.parse(JSON.stringify(source)),
          id: generateId('anim'),
          name: `${source.name} Copy`,
          startTime: Number((source.startTime + source.duration).toFixed(2)),
        };
        scene.animations.push(copy);
        if (copy.startTime + copy.duration > scene.duration) {
          scene.duration = Math.ceil(copy.startTime + copy.duration + 1);
        }
        duplicated = copy;
      });
      if (duplicated) {
        set({ selectedAnimationId: (duplicated as AnimationBlock).id });
      }
      return duplicated;
    },

    updateAnimationBlock: (animationId, patch) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        const anim = scene?.animations.find((a) => a.id === animationId);
        if (!anim) return;
        const track = scene?.tracks.find((t) => t.id === anim.trackId);
        if (track?.locked) return;
        Object.assign(anim, patch);
        anim.startTime = Math.max(0, Number(anim.startTime.toFixed(2)));
        anim.duration = Math.max(0.1, Number(anim.duration.toFixed(2)));
        if ( scene && anim.startTime + anim.duration > scene.duration) {
          scene.duration = Math.ceil(anim.startTime + anim.duration + 0.5);
        }
      });
    },

    deleteAnimationBlock: (animationId) => {
      commitChange((draft) => {
        const scene = draft.scenes.find((s) => s.id === draft.activeSceneId);
        if (!scene) return;
        scene.animations = scene.animations.filter((a) => a.id !== animationId);
      });
      set((state) => ({
        selectedAnimationId:
          state.selectedAnimationId === animationId ? null : state.selectedAnimationId,
      }));
    },

    setCurrentTime: (timeSeconds) => {
      const scene = get().project.scenes.find((s) => s.id === get().project.activeSceneId);
      const maxDuration = scene?.duration ?? 10;
      const clamped = Math.max(0, Math.min(maxDuration, Number(timeSeconds.toFixed(2))));
      set({ currentTime: clamped });
    },

    setIsPlaying: (playing) => set({ isPlaying: playing }),

    appendRenderLog: (level, message) =>
      set((state) => ({
        renderLogs: [
          ...state.renderLogs,
          {
            id: generateId('log'),
            timestamp: nowIso(),
            level,
            message,
          },
        ],
      })),

    clearRenderLogs: () => set({ renderLogs: [] }),
    setEnvironmentDiagnostics: (diag) => set({ environmentDiagnostics: diag }),
    setIsRendering: (rendering) => set({ isRendering: rendering }),
    setLastRenderResult: (result) =>
      set((state) => ({
        lastRenderResult: result,
        lastRenderedSceneUpdatedAt: result ? state.project.metadata.updatedAt : null,
      })),
  };
});
