import {
  MANIM_STUDIO_SCHEMA_VERSION,
  type AnimationBlock,
  type ProjectModel,
  type SceneModel,
  type SceneObject,
  type TimelineTrack,
} from '../../types';
import { generateId, nowIso } from '../../utils/id';
import { validateProjectModel } from './defaultProject';

/**
 * Deeply clones a SceneModel while assigning fresh unique IDs to the scene,
 * all SceneObjects, all TimelineTracks, and all AnimationBlocks, and remapping
 * internal foreign keys (`objectId`, `targetObjectId`, `trackId`).
 */
export function cloneSceneWithNewIds(source: SceneModel, customName?: string): SceneModel {
  const objectIdMap = new Map<string, string>();
  const trackIdMap = new Map<string, string>();

  const clonedObjects: SceneObject[] = source.objects.map((obj, index) => {
    const newObjId = generateId('obj');
    objectIdMap.set(obj.id, newObjId);
    return {
      ...JSON.parse(JSON.stringify(obj)),
      id: newObjId,
      zIndex: index,
    };
  });

  const clonedTracks: TimelineTrack[] = source.tracks
    .map((track) => {
      const mappedObjectId = objectIdMap.get(track.objectId);
      if (!mappedObjectId) return null;
      const newTrackId = generateId('track');
      trackIdMap.set(track.id, newTrackId);
      return {
        ...track,
        id: newTrackId,
        objectId: mappedObjectId,
      };
    })
    .filter((t): t is TimelineTrack => t !== null);

  const clonedAnimations: AnimationBlock[] = source.animations
    .map((anim) => {
      const mappedTargetObjId = objectIdMap.get(anim.targetObjectId);
      const mappedTrackId = trackIdMap.get(anim.trackId);
      if (!mappedTargetObjId || !mappedTrackId) return null;

      const clonedParams = { ...anim.parameters };
      if (clonedParams.targetObjectId && objectIdMap.has(clonedParams.targetObjectId)) {
        clonedParams.targetObjectId = objectIdMap.get(clonedParams.targetObjectId);
      }

      return {
        ...JSON.parse(JSON.stringify(anim)),
        id: generateId('anim'),
        trackId: mappedTrackId,
        targetObjectId: mappedTargetObjId,
        parameters: clonedParams,
      };
    })
    .filter((a): a is AnimationBlock => a !== null);

  return {
    id: generateId('scene'),
    name: customName ?? `${source.name} (Copy)`,
    duration: source.duration,
    backgroundColor: source.backgroundColor ?? '#000000',
    objects: clonedObjects,
    tracks: clonedTracks,
    animations: clonedAnimations,
  };
}

/**
 * Validates and migrates raw parsed JSON from a `.manimstudio` file to the current schema version.
 */
export function parseAndMigrateProjectJson(rawJson: string): ProjectModel {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON syntax in .manimstudio file: ${msg}`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Project file root must be a JSON object.');
  }

  const candidate = parsed as Partial<ProjectModel> & { version?: string };
  const timestamp = nowIso();

  // Support legacy `version` field if migrating from pre-1.0 files
  const schemaVersion =
    candidate.schemaVersion ?? candidate.version ?? MANIM_STUDIO_SCHEMA_VERSION;

  const migrated: ProjectModel = {
    schemaVersion: MANIM_STUDIO_SCHEMA_VERSION,
    metadata: {
      id: candidate.metadata?.id || generateId('proj'),
      name: candidate.metadata?.name || 'Imported Manim Project',
      author: candidate.metadata?.author || 'Manim Studio User',
      description: candidate.metadata?.description || '',
      createdAt: candidate.metadata?.createdAt || timestamp,
      updatedAt: timestamp,
    },
    settings: {
      resolutionWidth: candidate.settings?.resolutionWidth ?? 1920,
      resolutionHeight: candidate.settings?.resolutionHeight ?? 1080,
      fps: candidate.settings?.fps ?? 60,
      backgroundColor: candidate.settings?.backgroundColor ?? '#000000',
      frameWidth: candidate.settings?.frameWidth ?? 14.222222,
      frameHeight: candidate.settings?.frameHeight ?? 8.0,
      quality: candidate.settings?.quality ?? 'high',
      outputDirectory: candidate.settings?.outputDirectory ?? './renders',
    },
    activeSceneId: candidate.activeSceneId ?? '',
    scenes: Array.isArray(candidate.scenes) ? candidate.scenes : [],
  };

  if (
    migrated.scenes.length > 0 &&
    !migrated.scenes.some((s) => s.id === migrated.activeSceneId)
  ) {
    migrated.activeSceneId = migrated.scenes[0]?.id ?? '';
  }

  // Ensure every object in every scene has a synchronized timeline track
  for (const scene of migrated.scenes) {
    scene.duration = Math.max(1, Number(scene.duration) || 8);
    scene.objects = (scene.objects ?? []).map((obj, idx) => ({
      ...obj,
      visible: obj.visible ?? true,
      locked: obj.locked ?? false,
      zIndex: typeof obj.zIndex === 'number' ? obj.zIndex : idx,
    }));

    const existingTracks = scene.tracks ?? [];
    for (const obj of scene.objects) {
      if (!existingTracks.some((t) => t.objectId === obj.id)) {
        existingTracks.push({
          id: generateId('track'),
          objectId: obj.id,
          label: obj.name,
          muted: false,
          locked: false,
        });
      }
    }
    scene.tracks = existingTracks;
    scene.animations = scene.animations ?? [];
  }

  // Suppress unused variable warning while preserving schema audit trail
  void schemaVersion;

  const validation = validateProjectModel(migrated);
  if (!validation.valid) {
    throw new Error(`Project validation failed:\n• ${validation.errors.join('\n• ')}`);
  }

  return migrated;
}
