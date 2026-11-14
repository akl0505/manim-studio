export type ManimAnimationType =
  | 'Create'
  | 'Write'
  | 'FadeIn'
  | 'FadeOut'
  | 'Transform'
  | 'MoveTo'
  | 'Rotate'
  | 'Scale'
  | 'Grow'
  | 'Shrink'
  | 'Indicate'
  | 'Circumscribe';

export type ManimRateFunc =
  | 'smooth'
  | 'linear'
  | 'rush_into'
  | 'rush_from'
  | 'there_and_back'
  | 'ease_in_sine'
  | 'ease_out_sine'
  | 'ease_in_out_sine'
  | 'ease_in_quad'
  | 'ease_out_quad';

export interface AnimationParameters {
  // MoveTo
  targetX?: number;
  targetY?: number;
  targetZ?: number;

  // Rotate
  angleDegrees?: number;

  // Scale
  scaleFactor?: number;

  // Transform
  targetObjectId?: string;

  // Indicate / Circumscribe
  highlightColor?: string;
  indicateScaleFactor?: number;
}

export interface AnimationBlock {
  id: string;
  name: string;
  trackId: string;
  targetObjectId: string;
  type: ManimAnimationType;
  startTime: number; // Seconds (>= 0)
  duration: number; // Seconds (> 0)
  rateFunc: ManimRateFunc;
  parameters: AnimationParameters;
}

export interface TimelineTrack {
  id: string;
  objectId: string;
  label: string;
  muted: boolean;
  locked: boolean;
}
