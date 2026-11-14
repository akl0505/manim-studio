import {
  MANIM_STUDIO_SCHEMA_VERSION,
  type ProjectModel,
  type SceneModel,
  type SceneObject,
} from '../../types';
import { generateId, nowIso } from '../../utils/id';
import { getObjectDefinition } from '../scene/objectCatalog';

export function createInitialScene(name = 'Scene 1'): SceneModel {
  const sceneId = generateId('scene');
  const circleDef = getObjectDefinition('Circle');
  const eqDef = getObjectDefinition('Equation');
  const axesDef = getObjectDefinition('Axes');

  const axesObj: SceneObject = {
    id: generateId('obj'),
    name: 'Coordinate Axes',
    type: 'Axes',
    category: 'mathematics',
    visible: true,
    locked: false,
    zIndex: 0,
    properties: {
      ...axesDef.defaultProperties,
      x: 0,
      y: -0.3,
    },
  };

  const circleObj: SceneObject = {
    id: generateId('obj'),
    name: 'Unit Circle',
    type: 'Circle',
    category: 'basic_shapes',
    visible: true,
    locked: false,
    zIndex: 1,
    properties: {
      ...circleDef.defaultProperties,
      x: -2.2,
      y: -0.3,
      radius: 1.2,
      width: 2.4,
      height: 2.4,
    },
  };

  const equationObj: SceneObject = {
    id: generateId('obj'),
    name: 'Euler Identity',
    type: 'Equation',
    category: 'mathematics',
    visible: true,
    locked: false,
    zIndex: 2,
    properties: {
      ...eqDef.defaultProperties,
      x: 1.8,
      y: 2.6,
    },
  };

  const track1Id = generateId('track');
  const track2Id = generateId('track');
  const track3Id = generateId('track');

  return {
    id: sceneId,
    name,
    duration: 8.0,
    backgroundColor: '#000000',
    objects: [axesObj, circleObj, equationObj],
    tracks: [
      { id: track1Id, objectId: axesObj.id, label: axesObj.name, muted: false, locked: false },
      { id: track2Id, objectId: circleObj.id, label: circleObj.name, muted: false, locked: false },
      { id: track3Id, objectId: equationObj.id, label: equationObj.name, muted: false, locked: false },
    ],
    animations: [
      {
        id: generateId('anim'),
        name: 'Create Axes',
        trackId: track1Id,
        targetObjectId: axesObj.id,
        type: 'Create',
        startTime: 0.0,
        duration: 1.5,
        rateFunc: 'smooth',
        parameters: {},
      },
      {
        id: generateId('anim'),
        name: 'Create Unit Circle',
        trackId: track2Id,
        targetObjectId: circleObj.id,
        type: 'Create',
        startTime: 1.2,
        duration: 1.5,
        rateFunc: 'smooth',
        parameters: {},
      },
      {
        id: generateId('anim'),
        name: 'Write Euler Identity',
        trackId: track3Id,
        targetObjectId: equationObj.id,
        type: 'Write',
        startTime: 2.4,
        duration: 1.8,
        rateFunc: 'smooth',
        parameters: {},
      },
    ],
  };
}

export function createDefaultProject(name = 'Untitled Manim Project'): ProjectModel {
  const initialScene = createInitialScene('Scene 1');
  const timestamp = nowIso();

  return {
    schemaVersion: MANIM_STUDIO_SCHEMA_VERSION,
    metadata: {
      id: generateId('proj'),
      name,
      author: 'Manim Studio User',
      description: 'Created with Manim Studio',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    settings: {
      resolutionWidth: 1920,
      resolutionHeight: 1080,
      fps: 60,
      backgroundColor: '#000000',
      frameWidth: 14.222222,
      frameHeight: 8.0,
      quality: 'high',
      outputDirectory: './renders',
    },
    activeSceneId: initialScene.id,
    scenes: [initialScene],
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProjectModel(project: ProjectModel): ValidationResult {
  const errors: string[] = [];

  if (!project.schemaVersion) {
    errors.push('Missing project schemaVersion.');
  }
  if (!project.metadata?.id || !project.metadata?.name) {
    errors.push('Project metadata must include a valid id and name.');
  }
  if (!Array.isArray(project.scenes) || project.scenes.length === 0) {
    errors.push('Project must contain at least one scene.');
  }

  for (const scene of project.scenes) {
    const objectIds = new Set<string>();
    for (const obj of scene.objects) {
      if (!obj.id) {
        errors.push(`Scene "${scene.name}" contains an object without a stable ID.`);
      } else if (objectIds.has(obj.id)) {
        errors.push(`Scene "${scene.name}" contains duplicate object ID "${obj.id}".`);
      } else {
        objectIds.add(obj.id);
      }
    }

    for (const anim of scene.animations) {
      if (!objectIds.has(anim.targetObjectId)) {
        errors.push(
          `Animation "${anim.name}" (${anim.id}) references non-existent targetObjectId "${anim.targetObjectId}".`
        );
      }
      if (anim.startTime < 0) {
        errors.push(`Animation "${anim.name}" has negative startTime (${anim.startTime}).`);
      }
      if (anim.duration <= 0) {
        errors.push(`Animation "${anim.name}" must have duration > 0.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
