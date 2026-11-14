import type { ManimAnimationType, ManimRateFunc } from '../../types';

export interface AnimationTypeMetadata {
  type: ManimAnimationType;
  label: string;
  category: 'entrance' | 'exit' | 'transform' | 'emphasis';
  defaultDuration: number;
  color: string;
  description: string;
}

export const ANIMATION_CATALOG: AnimationTypeMetadata[] = [
  {
    type: 'Create',
    label: 'Create',
    category: 'entrance',
    defaultDuration: 1.5,
    color: '#3b82f6',
    description: 'Progressively draws the stroke and fill of a mobject.',
  },
  {
    type: 'Write',
    label: 'Write',
    category: 'entrance',
    defaultDuration: 1.5,
    color: '#06b6d4',
    description: 'Simulates handwriting for Text, Tex, and MathTex objects.',
  },
  {
    type: 'FadeIn',
    label: 'Fade In',
    category: 'entrance',
    defaultDuration: 1.0,
    color: '#10b981',
    description: 'Smoothly transitions object opacity from 0 to target opacity.',
  },
  {
    type: 'FadeOut',
    label: 'Fade Out',
    category: 'exit',
    defaultDuration: 1.0,
    color: '#ef4444',
    description: 'Smoothly transitions object opacity to 0.',
  },
  {
    type: 'Transform',
    label: 'Transform',
    category: 'transform',
    defaultDuration: 1.5,
    color: '#8b5cf6',
    description: 'Morphs the target mobject into another mobject state.',
  },
  {
    type: 'MoveTo',
    label: 'Move To',
    category: 'transform',
    defaultDuration: 1.2,
    color: '#f59e0b',
    description: 'Translates the mobject center to target (X, Y, Z) coordinates.',
  },
  {
    type: 'Rotate',
    label: 'Rotate',
    category: 'transform',
    defaultDuration: 1.2,
    color: '#ec4899',
    description: 'Rotates the mobject by a specified angle in degrees.',
  },
  {
    type: 'Scale',
    label: 'Scale',
    category: 'transform',
    defaultDuration: 1.0,
    color: '#14b8a6',
    description: 'Scales the mobject by a multiplicative factor.',
  },
  {
    type: 'Grow',
    label: 'Grow',
    category: 'entrance',
    defaultDuration: 1.0,
    color: '#22c55e',
    description: 'Grows the mobject from its center (`GrowFromCenter`).',
  },
  {
    type: 'Shrink',
    label: 'Shrink',
    category: 'exit',
    defaultDuration: 1.0,
    color: '#f97316',
    description: 'Shrinks the mobject down to a point (`ShrinkToCenter`).',
  },
  {
    type: 'Indicate',
    label: 'Indicate',
    category: 'emphasis',
    defaultDuration: 1.0,
    color: '#eab308',
    description: 'Temporarily scales and recolors an object to draw attention.',
  },
  {
    type: 'Circumscribe',
    label: 'Circumscribe',
    category: 'emphasis',
    defaultDuration: 1.2,
    color: '#a855f7',
    description: 'Draws a temporary highlighting shape around the target object.',
  },
];

export const RATE_FUNCTION_OPTIONS: { value: ManimRateFunc; label: string }[] = [
  { value: 'smooth', label: 'Smooth (Default Manim)' },
  { value: 'linear', label: 'Linear' },
  { value: 'rush_into', label: 'Rush Into (Ease In)' },
  { value: 'rush_from', label: 'Rush From (Ease Out)' },
  { value: 'there_and_back', label: 'There and Back' },
  { value: 'ease_in_sine', label: 'Ease In Sine' },
  { value: 'ease_out_sine', label: 'Ease Out Sine' },
  { value: 'ease_in_out_sine', label: 'Ease In Out Sine' },
  { value: 'ease_in_quad', label: 'Ease In Quad' },
  { value: 'ease_out_quad', label: 'Ease Out Quad' },
];
