import type {
  ManimAnimationType,
  ManimRateFunc,
  SceneModel,
  SceneObject,
} from '../../types';

export interface EvaluatedObjectEffects {
  /** 0..1 progress for Create / Write progressive stroke & clip reveal */
  drawProgress: number;
  /** Active Circumscribe progress (0..1) if currently circumscribing, else null */
  circumscribeProgress: number | null;
  circumscribeColor: string;
}

export interface EvaluatedSceneObject {
  object: SceneObject;
  effects: EvaluatedObjectEffects;
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    return [r || 0, g || 0, b || 0];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r || 0, g || 0, b || 0];
  }
  return [255, 255, 255];
}

export function lerpHexColor(colorA: string, colorB: string, t: number): string {
  const alpha = clamp01(t);
  const [r1, g1, b1] = parseHexToRgb(colorA);
  const [r2, g2, b2] = parseHexToRgb(colorB);
  const r = Math.round(lerp(r1, r2, alpha))
    .toString(16)
    .padStart(2, '0');
  const g = Math.round(lerp(g1, g2, alpha))
    .toString(16)
    .padStart(2, '0');
  const b = Math.round(lerp(b1, b2, alpha))
    .toString(16)
    .padStart(2, '0');
  return `#${r}${g}${b}`;
}

/**
 * Evaluates Manim Community rate functions for normalized time t in [0, 1].
 */
export function evaluateRateFunc(rateFunc: ManimRateFunc, rawT: number): number {
  const t = clamp01(rawT);
  switch (rateFunc) {
    case 'linear':
      return t;
    case 'smooth': {
      // Manim smooth step polynomial: 10t^3 - 15t^4 + 6t^5
      return t * t * t * (10 + t * (-15 + 6 * t));
    }
    case 'rush_into':
      return 2 * evaluateRateFunc('smooth', 0.5 * t);
    case 'rush_from':
      return 2 * evaluateRateFunc('smooth', 0.5 * (t + 1)) - 1;
    case 'there_and_back': {
      const mirrored = t < 0.5 ? 2 * t : 2 * (1 - t);
      return evaluateRateFunc('smooth', mirrored);
    }
    case 'ease_in_sine':
      return 1 - Math.cos((t * Math.PI) / 2);
    case 'ease_out_sine':
      return Math.sin((t * Math.PI) / 2);
    case 'ease_in_out_sine':
      return -(Math.cos(Math.PI * t) - 1) / 2;
    case 'ease_in_quad':
      return t * t;
    case 'ease_out_quad':
      return 1 - (1 - t) * (1 - t);
    default:
      return t;
  }
}

const ENTRANCE_TYPES = new Set<ManimAnimationType>([
  'Create',
  'Write',
  'FadeIn',
  'Grow',
]);

/**
 * Computes the animated state of all objects in a SceneModel at `timeSeconds`.
 */
export function evaluateSceneAtTime(
  scene: SceneModel,
  timeSeconds: number
): EvaluatedSceneObject[] {
  const mutedTrackIds = new Set(
    scene.tracks.filter((t) => t.muted).map((t) => t.id)
  );

  // Active (non-muted) animations sorted chronologically by startTime
  const activeAnimations = scene.animations
    .filter((a) => !mutedTrackIds.has(a.trackId))
    .slice()
    .sort((a, b) => a.startTime - b.startTime);

  return scene.objects.map((baseObj) => {
    const evaluated: SceneObject = JSON.parse(JSON.stringify(baseObj));
    const props = evaluated.properties;
    const baseFillOpacity = props.fillOpacity;
    const baseStrokeOpacity = props.strokeOpacity ?? 1.0;

    const effects: EvaluatedObjectEffects = {
      drawProgress: 1.0,
      circumscribeProgress: null,
      circumscribeColor: '#facc15',
    };

    const objAnims = activeAnimations.filter(
      (a) => a.targetObjectId === baseObj.id
    );

    if (objAnims.length === 0) {
      return { object: evaluated, effects };
    }

    // If the first animation on this object is an Entrance animation and
    // current playhead time is strictly before that entrance starts, hide the object
    const firstAnim = objAnims[0];
    if (
      firstAnim &&
      ENTRANCE_TYPES.has(firstAnim.type) &&
      timeSeconds < firstAnim.startTime
    ) {
      props.fillOpacity = 0;
      props.strokeOpacity = 0;
      effects.drawProgress = 0;
      return { object: evaluated, effects };
    }

    for (const anim of objAnims) {
      if (timeSeconds < anim.startTime) {
        continue;
      }

      const rawProgress = clamp01(
        (timeSeconds - anim.startTime) / Math.max(0.001, anim.duration)
      );
      const alpha = evaluateRateFunc(anim.rateFunc, rawProgress);
      const isOngoing = timeSeconds <= anim.startTime + anim.duration;

      switch (anim.type) {
        case 'Create':
        case 'Write': {
          if (isOngoing) {
            effects.drawProgress = alpha;
            props.strokeOpacity = baseStrokeOpacity;
            // In Manim Create/Write, fill fades in during the second half of the stroke draw
            const fillAlpha = clamp01((alpha - 0.4) / 0.6);
            props.fillOpacity = Number((baseFillOpacity * fillAlpha).toFixed(3));
          } else {
            effects.drawProgress = 1.0;
            props.fillOpacity = baseFillOpacity;
            props.strokeOpacity = baseStrokeOpacity;
          }
          break;
        }

        case 'FadeIn': {
          props.fillOpacity = Number((baseFillOpacity * alpha).toFixed(3));
          props.strokeOpacity = Number((baseStrokeOpacity * alpha).toFixed(3));
          effects.drawProgress = 1.0;
          break;
        }

        case 'FadeOut': {
          props.fillOpacity = Number((baseFillOpacity * (1 - alpha)).toFixed(3));
          props.strokeOpacity = Number((baseStrokeOpacity * (1 - alpha)).toFixed(3));
          break;
        }

        case 'Grow': {
          const factor = Math.max(0.001, alpha);
          props.scaleX = Number(((baseObj.properties.scaleX ?? 1) * factor).toFixed(3));
          props.scaleY = Number(((baseObj.properties.scaleY ?? 1) * factor).toFixed(3));
          props.fillOpacity = Number((baseFillOpacity * alpha).toFixed(3));
          props.strokeOpacity = Number((baseStrokeOpacity * alpha).toFixed(3));
          break;
        }

        case 'Shrink': {
          const factor = Math.max(0.001, 1 - alpha);
          props.scaleX = Number(((baseObj.properties.scaleX ?? 1) * factor).toFixed(3));
          props.scaleY = Number(((baseObj.properties.scaleY ?? 1) * factor).toFixed(3));
          props.fillOpacity = Number((baseFillOpacity * (1 - alpha)).toFixed(3));
          props.strokeOpacity = Number((baseStrokeOpacity * (1 - alpha)).toFixed(3));
          break;
        }

        case 'MoveTo': {
          const tx = anim.parameters.targetX ?? props.x + 2;
          const ty = anim.parameters.targetY ?? props.y;
          const tz = anim.parameters.targetZ ?? props.z;
          props.x = Number(lerp(props.x, tx, alpha).toFixed(3));
          props.y = Number(lerp(props.y, ty, alpha).toFixed(3));
          props.z = Number(lerp(props.z, tz, alpha).toFixed(3));
          break;
        }

        case 'Rotate': {
          const deltaAngle = anim.parameters.angleDegrees ?? 90;
          props.rotation = Number((props.rotation + deltaAngle * alpha).toFixed(2));
          break;
        }

        case 'Scale': {
          const targetFactor = anim.parameters.scaleFactor ?? 1.5;
          const currentMult = lerp(1, targetFactor, alpha);
          props.scaleX = Number((props.scaleX * currentMult).toFixed(3));
          props.scaleY = Number((props.scaleY * currentMult).toFixed(3));
          break;
        }

        case 'Transform': {
          const targetId = anim.parameters.targetObjectId;
          const targetObj = scene.objects.find((o) => o.id === targetId);
          if (targetObj) {
            props.x = Number(lerp(props.x, targetObj.properties.x, alpha).toFixed(3));
            props.y = Number(lerp(props.y, targetObj.properties.y, alpha).toFixed(3));
            props.width = Number(
              lerp(props.width, targetObj.properties.width, alpha).toFixed(3)
            );
            props.height = Number(
              lerp(props.height, targetObj.properties.height, alpha).toFixed(3)
            );
            props.rotation = Number(
              lerp(props.rotation, targetObj.properties.rotation, alpha).toFixed(2)
            );
            props.fillColor = lerpHexColor(
              props.fillColor,
              targetObj.properties.fillColor,
              alpha
            );
            props.strokeColor = lerpHexColor(
              props.strokeColor,
              targetObj.properties.strokeColor,
              alpha
            );
          } else {
            // Default visual morph when no targetObjectId is selected yet
            props.rotation = Number((props.rotation + 45 * alpha).toFixed(2));
            props.fillColor = lerpHexColor(props.fillColor, '#a855f7', alpha);
            props.strokeColor = lerpHexColor(props.strokeColor, '#c084fc', alpha);
          }
          break;
        }

        case 'Indicate': {
          if (isOngoing) {
            // Indicate pulses out and back regardless of rateFunc or uses symmetric pulse
            const pulse =
              anim.rateFunc === 'there_and_back'
                ? alpha
                : Math.sin(rawProgress * Math.PI);
            const scaleBoost = anim.parameters.indicateScaleFactor ?? 1.25;
            const highlight = anim.parameters.highlightColor ?? '#facc15';
            const mult = lerp(1, scaleBoost, pulse);
            props.scaleX = Number((props.scaleX * mult).toFixed(3));
            props.scaleY = Number((props.scaleY * mult).toFixed(3));
            props.fillColor = lerpHexColor(props.fillColor, highlight, pulse);
            props.strokeColor = lerpHexColor(props.strokeColor, highlight, pulse);
          }
          break;
        }

        case 'Circumscribe': {
          if (isOngoing) {
            effects.circumscribeProgress = rawProgress;
            effects.circumscribeColor = anim.parameters.highlightColor ?? '#facc15';
          }
          break;
        }
      }
    }

    return { object: evaluated, effects };
  });
}
