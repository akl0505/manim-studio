import type { SceneObject } from './object.types';
import type { AnimationBlock, TimelineTrack } from './animation.types';

export const MANIM_STUDIO_SCHEMA_VERSION = '1.0.0' as const;

export type RenderQualityPreset = 'low' | 'medium' | 'high' | 'production' | 'fourk';

export interface ProjectMetadata {
  id: string;
  name: string;
  author: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSettings {
  resolutionWidth: number;
  resolutionHeight: number;
  fps: 15 | 24 | 30 | 60;
  backgroundColor: string;
  frameWidth: number; // Default 14.222222
  frameHeight: number; // Default 8.0
  quality: RenderQualityPreset;
  outputDirectory: string;
}

export interface SceneModel {
  id: string;
  name: string;
  duration: number; // Scene duration in seconds
  backgroundColor?: string;
  objects: SceneObject[];
  tracks: TimelineTrack[];
  animations: AnimationBlock[];
}

export interface ProjectModel {
  schemaVersion: string;
  metadata: ProjectMetadata;
  settings: ProjectSettings;
  activeSceneId: string;
  scenes: SceneModel[];
}

export interface RenderLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'stdout' | 'stderr';
  message: string;
}

export interface EnvironmentDiagnostics {
  pythonAvailable: boolean;
  pythonVersion: string | null;
  pythonPath: string | null;
  manimAvailable: boolean;
  manimVersion: string | null;
  manimPath: string | null;
  ffmpegAvailable: boolean;
  latexAvailable: boolean;
}

export interface RenderExecutionResult {
  success: boolean;
  exitCode: number;
  scriptPath: string;
  outputVideoPath: string | null;
  videoDataUrl: string | null;
  stdout: string;
  stderr: string;
  elapsedMs: number;
  generatedScript: string;
}
