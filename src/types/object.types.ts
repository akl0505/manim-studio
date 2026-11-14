export type ObjectCategory =
  | 'basic_shapes'
  | 'lines_geometry'
  | 'mathematics'
  | 'graphs'
  | 'text';

export type ManimObjectType =
  // Basic Shapes
  | 'Circle'
  | 'Square'
  | 'Rectangle'
  | 'Triangle'
  | 'Polygon'
  | 'Ellipse'
  | 'Dot'
  // Lines and Geometry
  | 'Line'
  | 'Arrow'
  | 'DoubleArrow'
  | 'DashedLine'
  | 'Arc'
  | 'Angle'
  | 'Vector'
  // Mathematics
  | 'MathTex'
  | 'Tex'
  | 'Equation'
  | 'Matrix'
  | 'NumberLine'
  | 'CoordinatePlane'
  | 'Axes'
  // Graphs
  | 'FunctionGraph'
  | 'ParametricCurve'
  | 'NumberPlane'
  // Text
  | 'Text'
  | 'Paragraph'
  | 'Title'
  | 'Label';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Range3 {
  min: number;
  max: number;
  step: number;
}

export interface SceneObjectProperties {
  // Spatial (in Manim coordinate units: default frame is [-7.11, 7.11] x [-4, 4])
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  radius?: number;
  rotation: number; // Degrees
  scaleX: number;
  scaleY: number;

  // Appearance
  fillColor: string;
  fillOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  strokeOpacity: number;

  // Endpoints for Line / Arrow / DoubleArrow / DashedLine / Vector
  startPoint?: Vector3D;
  endPoint?: Vector3D;

  // Geometry / Arc / Angle / Polygon parameters
  arcAngle?: number; // Degrees
  startAngle?: number; // Degrees
  sides?: number;
  points?: Vector3D[];

  // Text & LaTeX
  textContent?: string;
  latexContent?: string;
  fontSize?: number;
  fontFamily?: string;

  // Matrix
  matrixRows?: number;
  matrixCols?: number;
  matrixEntries?: string[][];

  // Axes / NumberLine / CoordinatePlane / NumberPlane
  xRange?: Range3;
  yRange?: Range3;
  showNumbers?: boolean;
  showTips?: boolean;
  showGrid?: boolean;

  // Graphs
  functionExpression?: string; // e.g., "np.sin(x)" or "x**2"
  parametricX?: string; // e.g., "np.cos(t)"
  parametricY?: string; // e.g., "np.sin(t)"
  tRange?: Range3;
}

export interface SceneObject {
  id: string;
  name: string;
  type: ManimObjectType;
  category: ObjectCategory;
  visible: boolean;
  locked: boolean;
  zIndex: number;
  properties: SceneObjectProperties;
}

export interface ObjectLibraryItemDefinition {
  type: ManimObjectType;
  label: string;
  category: ObjectCategory;
  description: string;
  defaultProperties: SceneObjectProperties;
}
