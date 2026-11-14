import {
  MANIM_STUDIO_SCHEMA_VERSION,
  type ProjectModel,
  type SceneObject,
} from '../../types';
import { generateId, nowIso } from '../../utils/id';
import { getObjectDefinition } from '../scene/objectCatalog';
import { createDefaultProject } from './defaultProject';

export interface ProjectTemplateDescriptor {
  id: string;
  title: string;
  category: 'Trigonometry' | 'Calculus' | 'Linear Algebra' | 'Geometry';
  description: string;
  buildProject: () => ProjectModel;
}

function makeObj(
  type: SceneObject['type'],
  name: string,
  zIndex: number,
  overrides: Partial<SceneObject['properties']>
): SceneObject {
  const def = getObjectDefinition(type);
  return {
    id: generateId('obj'),
    name,
    type,
    category: def.category,
    visible: true,
    locked: false,
    zIndex,
    properties: {
      ...JSON.parse(JSON.stringify(def.defaultProperties)),
      ...overrides,
    },
  };
}

export const PROJECT_TEMPLATES: ProjectTemplateDescriptor[] = [
  {
    id: 'trig-unit-circle',
    title: 'Unit Circle & Euler Identity',
    category: 'Trigonometry',
    description:
      'Coordinate axes, unit circle, and Euler formula sequenced with smooth Create and Write animations.',
    buildProject: () => createDefaultProject('Unit Circle & Euler Identity'),
  },
  {
    id: 'calculus-derivative',
    title: 'Calculus: Parabola & Secant-Tangent',
    category: 'Calculus',
    description:
      'Visualizes f(x) = 0.25*x^2 on coordinate axes with an animated tangent line and derivative formula.',
    buildProject: (): ProjectModel => {
      const timestamp = nowIso();
      const sceneId = generateId('scene');

      const axes = makeObj('Axes', 'Calculus Axes', 0, {
        x: 0,
        y: -0.5,
        width: 9,
        height: 5.5,
        xRange: { min: -4, max: 4, step: 1 },
        yRange: { min: -1, max: 4, step: 1 },
      });
      const graph = makeObj('FunctionGraph', 'Parabola 0.25*x^2', 1, {
        x: 0,
        y: -0.5,
        width: 9,
        height: 5.5,
        functionExpression: '0.25 * x^2',
        strokeColor: '#38bdf8',
        strokeWidth: 4,
      });
      const tangent = makeObj('Line', 'Tangent Line', 2, {
        x: 1.5,
        y: 0.4,
        startPoint: { x: 0.2, y: -0.6, z: 0 },
        endPoint: { x: 3.4, y: 2.2, z: 0 },
        strokeColor: '#f59e0b',
        strokeWidth: 3.5,
      });
      const eq = makeObj('Equation', 'Derivative Equation', 3, {
        x: -2.6,
        y: 2.5,
        latexContent: "\\frac{d}{dx}(0.25x^2) = 0.5x",
        strokeColor: '#f8fafc',
        fontSize: 36,
      });

      const t0 = generateId('track');
      const t1 = generateId('track');
      const t2 = generateId('track');
      const t3 = generateId('track');

      return {
        schemaVersion: MANIM_STUDIO_SCHEMA_VERSION,
        metadata: {
          id: generateId('proj'),
          name: 'Calculus Derivative Visualizer',
          author: 'Manim Studio User',
          description: 'Parabola curve and derivative tangent visualization',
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
        activeSceneId: sceneId,
        scenes: [
          {
            id: sceneId,
            name: 'Derivative Scene',
            duration: 8.0,
            backgroundColor: '#000000',
            objects: [axes, graph, tangent, eq],
            tracks: [
              { id: t0, objectId: axes.id, label: axes.name, muted: false, locked: false },
              { id: t1, objectId: graph.id, label: graph.name, muted: false, locked: false },
              { id: t2, objectId: tangent.id, label: tangent.name, muted: false, locked: false },
              { id: t3, objectId: eq.id, label: eq.name, muted: false, locked: false },
            ],
            animations: [
              {
                id: generateId('anim'),
                name: 'Create Axes',
                trackId: t0,
                targetObjectId: axes.id,
                type: 'Create',
                startTime: 0,
                duration: 1.4,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Plot Parabola',
                trackId: t1,
                targetObjectId: graph.id,
                type: 'Create',
                startTime: 1.2,
                duration: 1.8,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Draw Tangent',
                trackId: t2,
                targetObjectId: tangent.id,
                type: 'Create',
                startTime: 2.8,
                duration: 1.5,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Write Derivative Formula',
                trackId: t3,
                targetObjectId: eq.id,
                type: 'Write',
                startTime: 4.0,
                duration: 1.8,
                rateFunc: 'smooth',
                parameters: {},
              },
            ],
          },
        ],
      };
    },
  },
  {
    id: 'linear-algebra-basis',
    title: 'Linear Algebra: Basis Vectors & Matrix',
    category: 'Linear Algebra',
    description:
      'NumberPlane grid with basis vectors i-hat and j-hat plus a 2x2 transformation matrix.',
    buildProject: (): ProjectModel => {
      const timestamp = nowIso();
      const sceneId = generateId('scene');

      const plane = makeObj('NumberPlane', 'Coordinate Grid', 0, {
        x: 0,
        y: 0,
        width: 10,
        height: 6,
      });
      const iHat = makeObj('Vector', 'Basis i-hat', 1, {
        x: 1.0,
        y: 0,
        startPoint: { x: 0, y: 0, z: 0 },
        endPoint: { x: 2.0, y: 0, z: 0 },
        strokeColor: '#22c55e',
        strokeWidth: 5,
      });
      const jHat = makeObj('Vector', 'Basis j-hat', 2, {
        x: 0,
        y: 1.0,
        startPoint: { x: 0, y: 0, z: 0 },
        endPoint: { x: 0, y: 2.0, z: 0 },
        strokeColor: '#f97316',
        strokeWidth: 5,
      });
      const matrix = makeObj('Matrix', 'Linear Map Matrix', 3, {
        x: -4.2,
        y: 2.2,
        strokeColor: '#e2e8f0',
      });

      const t0 = generateId('track');
      const t1 = generateId('track');
      const t2 = generateId('track');
      const t3 = generateId('track');

      return {
        schemaVersion: MANIM_STUDIO_SCHEMA_VERSION,
        metadata: {
          id: generateId('proj'),
          name: 'Linear Algebra Basis Transformation',
          author: 'Manim Studio User',
          description: 'Basis vectors on a NumberPlane with matrix notation',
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
        activeSceneId: sceneId,
        scenes: [
          {
            id: sceneId,
            name: 'Basis Vectors',
            duration: 8.0,
            backgroundColor: '#000000',
            objects: [plane, iHat, jHat, matrix],
            tracks: [
              { id: t0, objectId: plane.id, label: plane.name, muted: false, locked: false },
              { id: t1, objectId: iHat.id, label: iHat.name, muted: false, locked: false },
              { id: t2, objectId: jHat.id, label: jHat.name, muted: false, locked: false },
              { id: t3, objectId: matrix.id, label: matrix.name, muted: false, locked: false },
            ],
            animations: [
              {
                id: generateId('anim'),
                name: 'FadeIn Grid',
                trackId: t0,
                targetObjectId: plane.id,
                type: 'FadeIn',
                startTime: 0,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Grow i-hat',
                trackId: t1,
                targetObjectId: iHat.id,
                type: 'Grow',
                startTime: 1.0,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Grow j-hat',
                trackId: t2,
                targetObjectId: jHat.id,
                type: 'Grow',
                startTime: 1.8,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Write Matrix',
                trackId: t3,
                targetObjectId: matrix.id,
                type: 'Write',
                startTime: 2.8,
                duration: 1.5,
                rateFunc: 'smooth',
                parameters: {},
              },
            ],
          },
        ],
      };
    },
  },
  {
    id: 'geometry-showcase',
    title: 'Geometry: Shapes, Rotation & Circumscribe',
    category: 'Geometry',
    description:
      'Demonstrates geometric primitives, rotation, scaling, and Circumscribe emphasis animations.',
    buildProject: (): ProjectModel => {
      const timestamp = nowIso();
      const sceneId = generateId('scene');

      const title = makeObj('Title', 'Theorem Title', 0, {
        x: 0,
        y: 2.9,
        textContent: 'Geometric Transformations',
        fontSize: 40,
      });
      const square = makeObj('Square', 'Primary Square', 1, {
        x: -2.8,
        y: -0.3,
        width: 2.2,
        height: 2.2,
        strokeColor: '#38bdf8',
        fillColor: '#38bdf8',
        fillOpacity: 0.2,
      });
      const triangle = makeObj('Triangle', 'Equilateral Triangle', 2, {
        x: 0,
        y: -0.3,
        width: 2.4,
        height: 2.2,
        strokeColor: '#a855f7',
        fillColor: '#a855f7',
        fillOpacity: 0.2,
      });
      const polygon = makeObj('Polygon', 'Regular Hexagon', 3, {
        x: 2.8,
        y: -0.3,
        width: 2.4,
        height: 2.4,
        sides: 6,
        strokeColor: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 0.2,
      });

      const t0 = generateId('track');
      const t1 = generateId('track');
      const t2 = generateId('track');
      const t3 = generateId('track');

      return {
        schemaVersion: MANIM_STUDIO_SCHEMA_VERSION,
        metadata: {
          id: generateId('proj'),
          name: 'Geometry Transformations Showcase',
          author: 'Manim Studio User',
          description: 'Square, Triangle, and Hexagon with Rotate and Circumscribe animations',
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
        activeSceneId: sceneId,
        scenes: [
          {
            id: sceneId,
            name: 'Geometry Stage',
            duration: 8.0,
            backgroundColor: '#000000',
            objects: [title, square, triangle, polygon],
            tracks: [
              { id: t0, objectId: title.id, label: title.name, muted: false, locked: false },
              { id: t1, objectId: square.id, label: square.name, muted: false, locked: false },
              { id: t2, objectId: triangle.id, label: triangle.name, muted: false, locked: false },
              { id: t3, objectId: polygon.id, label: polygon.name, muted: false, locked: false },
            ],
            animations: [
              {
                id: generateId('anim'),
                name: 'Write Title',
                trackId: t0,
                targetObjectId: title.id,
                type: 'Write',
                startTime: 0,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Create Square',
                trackId: t1,
                targetObjectId: square.id,
                type: 'Create',
                startTime: 0.8,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Rotate Square',
                trackId: t1,
                targetObjectId: square.id,
                type: 'Rotate',
                startTime: 2.4,
                duration: 1.5,
                rateFunc: 'ease_in_out_sine',
                parameters: { angleDegrees: 45 },
              },
              {
                id: generateId('anim'),
                name: 'Create Triangle',
                trackId: t2,
                targetObjectId: triangle.id,
                type: 'Create',
                startTime: 1.2,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Indicate Triangle',
                trackId: t2,
                targetObjectId: triangle.id,
                type: 'Indicate',
                startTime: 3.0,
                duration: 1.2,
                rateFunc: 'there_and_back',
                parameters: { indicateScaleFactor: 1.25, highlightColor: '#facc15' },
              },
              {
                id: generateId('anim'),
                name: 'Create Hexagon',
                trackId: t3,
                targetObjectId: polygon.id,
                type: 'Create',
                startTime: 1.6,
                duration: 1.2,
                rateFunc: 'smooth',
                parameters: {},
              },
              {
                id: generateId('anim'),
                name: 'Circumscribe Hexagon',
                trackId: t3,
                targetObjectId: polygon.id,
                type: 'Circumscribe',
                startTime: 3.6,
                duration: 1.4,
                rateFunc: 'smooth',
                parameters: { highlightColor: '#38bdf8' },
              },
            ],
          },
        ],
      };
    },
  },
];
