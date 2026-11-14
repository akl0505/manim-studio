import type {
  ManimAnimationType,
  ManimRateFunc,
  ProjectSettings,
  SceneModel,
  SceneObject,
} from '../../types';

function sanitizeHex(color: string, fallback = '#3B82F6'): string {
  const trimmed = (color || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

function escapePyStr(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '')
    .replace(/\n/g, '\\n');
}

function formatLatexForPangoFallback(raw: string): string {
  return raw
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\infty/g, '∞')
    .replace(/\\int/g, '∫')
    .replace(/\\sum/g, '∑')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\pm/g, '±')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\^\{([^{}]+)\}/g, '^($1)')
    .replace(/_\{([^{}]+)\}/g, '_($1)')
    .replace(/[{}]/g, '')
    .replace(/\\/g, '');
}

function sanitizeMathExpr(raw: string): string {
  const expr = (raw || '0').trim().replace(/\^/g, '**');
  if (!/^[a-zA-Z0-9_+\-*/().\s]+$/.test(expr)) {
    return '0';
  }
  return expr;
}

function mapRateFunc(rf: ManimRateFunc): string {
  return `rate_functions.${rf || 'smooth'}`;
}

function compileObjectConstructor(varName: string, obj: SceneObject): string[] {
  const p = obj.properties;
  const x = p.x.toFixed(3);
  const y = p.y.toFixed(3);
  const z = p.z.toFixed(3);
  const w = Math.max(0.05, p.width).toFixed(3);
  const h = Math.max(0.05, p.height).toFixed(3);
  const r = Math.max(0.05, p.radius ?? p.width / 2).toFixed(3);
  const fill = sanitizeHex(p.fillColor, '#3B82F6');
  const fillOp = Math.max(0, Math.min(1, p.fillOpacity)).toFixed(2);
  const stroke = sanitizeHex(p.strokeColor, '#60A5FA');
  const strokeW = Math.max(0, p.strokeWidth).toFixed(2);

  let expr = '';
  switch (obj.type) {
    case 'Circle':
      expr = `Circle(radius=${r}, fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'Dot':
      expr = `Dot(radius=${r}, color="${fill}", fill_opacity=${fillOp})`;
      break;
    case 'Square':
      expr = `Square(side_length=${w}, fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'Rectangle':
      expr = `Rectangle(width=${w}, height=${h}, fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'Triangle':
      expr = `Triangle(fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW}).scale_to_fit_width(${w})`;
      break;
    case 'Polygon':
      expr = `RegularPolygon(n=${Math.max(3, Math.min(24, p.sides ?? 6))}, fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW}).scale_to_fit_width(${w})`;
      break;
    case 'Ellipse':
      expr = `Ellipse(width=${w}, height=${h}, fill_color="${fill}", fill_opacity=${fillOp}, stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'Line':
      expr = `Line(start=[${(-p.width / 2).toFixed(3)}, 0, 0], end=[${(p.width / 2).toFixed(3)}, 0, 0], stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'DashedLine':
      expr = `DashedLine(start=[${(-p.width / 2).toFixed(3)}, 0, 0], end=[${(p.width / 2).toFixed(3)}, 0, 0], stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'Arrow':
    case 'Vector':
      expr = `Arrow(start=[${(-p.width / 2).toFixed(3)}, 0, 0], end=[${(p.width / 2).toFixed(3)}, 0, 0], color="${stroke}", stroke_width=${strokeW}, buff=0)`;
      break;
    case 'DoubleArrow':
      expr = `DoubleArrow(start=[${(-p.width / 2).toFixed(3)}, 0, 0], end=[${(p.width / 2).toFixed(3)}, 0, 0], color="${stroke}", stroke_width=${strokeW}, buff=0)`;
      break;
    case 'Arc':
    case 'Angle':
      expr = `Arc(radius=${r}, start_angle=${(p.startAngle ?? 0).toFixed(2)} * DEGREES, angle=${(p.arcAngle ?? 90).toFixed(2)} * DEGREES, stroke_color="${stroke}", stroke_width=${strokeW})`;
      break;
    case 'NumberLine': {
      const xr = p.xRange ?? { min: -5, max: 5, step: 1 };
      expr = `NumberLine(x_range=[${xr.min}, ${xr.max}, ${xr.step}], length=${w}, color="${stroke}")`;
      break;
    }
    case 'Axes': {
      const xr = p.xRange ?? { min: -4, max: 4, step: 1 };
      const yr = p.yRange ?? { min: -3, max: 3, step: 1 };
      expr = `Axes(x_range=[${xr.min}, ${xr.max}, ${xr.step}], y_range=[${yr.min}, ${yr.max}, ${yr.step}], x_length=${w}, y_length=${h}, tips=False)`;
      break;
    }
    case 'CoordinatePlane':
    case 'NumberPlane': {
      const xr = p.xRange ?? { min: -5, max: 5, step: 1 };
      const yr = p.yRange ?? { min: -3, max: 3, step: 1 };
      expr = `NumberPlane(x_range=[${xr.min}, ${xr.max}, ${xr.step}], y_range=[${yr.min}, ${yr.max}, ${yr.step}], x_length=${w}, y_length=${h})`;
      break;
    }
    case 'FunctionGraph': {
      const fn = sanitizeMathExpr(p.functionExpression ?? 'np.sin(x)');
      const xr = p.xRange ?? { min: -3.14, max: 3.14, step: 0.1 };
      expr = `FunctionGraph(lambda x: ${fn}, x_range=[${xr.min}, ${xr.max}], color="${stroke}", stroke_width=${strokeW})`;
      break;
    }
    case 'ParametricCurve': {
      const fx = sanitizeMathExpr(p.parametricX ?? '2 * np.cos(t)');
      const fy = sanitizeMathExpr(p.parametricY ?? 'np.sin(2 * t)');
      const tr = p.tRange ?? { min: 0, max: 6.28, step: 0.05 };
      expr = `ParametricFunction(lambda t: np.array([${fx}, ${fy}, 0]), t_range=[${tr.min}, ${tr.max}], color="${stroke}", stroke_width=${strokeW})`;
      break;
    }
    case 'MathTex':
    case 'Tex':
    case 'Equation': {
      const rawLatex = p.latexContent ?? 'e^{i\\pi} + 1 = 0';
      const tex = escapePyStr(rawLatex);
      const fallbackTxt = escapePyStr(formatLatexForPangoFallback(rawLatex));
      const fs = Math.max(10, p.fontSize ?? 44).toFixed(1);
      expr = `_safe_tex("${tex}", "${fallbackTxt}", font_size=${fs}, color="${fill}")`;
      break;
    }
    case 'Matrix': {
      const entries = p.matrixEntries ?? [
        ['1', '0'],
        ['0', '1'],
      ];
      const formattedRows = entries.map((r) => `[  ${r.join('   ')}  ]`).join('\\n');
      expr = `Text("${escapePyStr(formattedRows)}", font_size=32.0, color="${stroke}")`;
      break;
    }
    default: {
      const txt = escapePyStr(p.textContent ?? obj.name);
      const fs = Math.max(10, p.fontSize ?? 36).toFixed(1);
      expr = `Text("${txt}", font_size=${fs}, color="${fill}")`;
      break;
    }
  }

  const lines = [
    `        ${varName} = ${expr}`,
    `        ${varName}.move_to([${x}, ${y}, ${z}])`,
  ];
  if (Math.abs(p.rotation) > 1e-3) {
    lines.push(`        ${varName}.rotate(${p.rotation.toFixed(2)} * DEGREES)`);
  }
  return lines;
}

const ENTRANCE_SET = new Set<ManimAnimationType>(['Create', 'Write', 'FadeIn', 'Grow']);

/**
 * Deterministic read-only compiler that previews the Manim Community instructions
 * corresponding to the active Scene Tree and Animation Timeline.
 */
export function compileSceneToManimPreview(
  scene: SceneModel,
  settings: ProjectSettings
): string {
  const bg = sanitizeHex(scene.backgroundColor ?? settings.backgroundColor, '#000000');
  const lines: string[] = [
    '# AUTO-GENERATED BY MANIM STUDIO — DO NOT EDIT MANUALLY',
    'from manim import *',
    'import numpy as np',
    'import shutil',
    '',
    'config.disable_caching = True',
    `config.background_color = "${bg}"`,
    '',
    '_HAS_LATEX = shutil.which("latex") is not None and shutil.which("dvisvgm") is not None',
    '',
    'def _safe_tex(tex_str, fallback_str, font_size=44.0, color="#FFFFFF"):',
    '    if _HAS_LATEX:',
    '        return MathTex(tex_str, font_size=font_size, color=color)',
    '    return Text(fallback_str, font_size=max(12.0, font_size * 0.78), color=color)',
    '',
    'class ManimStudioGeneratedScene(Scene):',
    '    def construct(self):',
  ];

  const sortedObjects = scene.objects
    .filter((o) => o.visible)
    .slice()
    .sort((a, b) => a.zIndex - b.zIndex);

  if (sortedObjects.length === 0) {
    lines.push(`        self.wait(${Math.max(1, scene.duration).toFixed(2)})`);
    return lines.join('\n');
  }

  const varMap = new Map<string, string>();
  sortedObjects.forEach((obj, idx) => {
    const varName = `mobj_${idx}`;
    varMap.set(obj.id, varName);
    lines.push(...compileObjectConstructor(varName, obj));
  });
  lines.push('');

  const mutedTracks = new Set(scene.tracks.filter((t) => t.muted).map((t) => t.id));
  const activeAnims = scene.animations
    .filter((a) => !mutedTracks.has(a.trackId) && varMap.has(a.targetObjectId))
    .slice()
    .sort((a, b) => a.startTime - b.startTime);

  const hasEntrance = new Set<string>();
  for (const a of activeAnims) {
    if (ENTRANCE_SET.has(a.type)) {
      hasEntrance.add(a.targetObjectId);
    }
  }

  for (const obj of sortedObjects) {
    if (!hasEntrance.has(obj.id)) {
      const v = varMap.get(obj.id);
      if (v) lines.push(`        self.add(${v})`);
    }
  }

  let clock = 0;
  for (const anim of activeAnims) {
    const v = varMap.get(anim.targetObjectId);
    if (!v) continue;

    if (anim.startTime > clock + 0.02) {
      lines.push(`        self.wait(${(anim.startTime - clock).toFixed(2)})`);
      clock = anim.startTime;
    }

    const dur = Math.max(0.1, anim.duration).toFixed(2);
    const rf = mapRateFunc(anim.rateFunc);
    const p = anim.parameters;

    let callExpr = `Create(${v}, run_time=${dur}, rate_func=${rf})`;
    switch (anim.type) {
      case 'Create':
      case 'Write':
      case 'FadeIn':
      case 'FadeOut':
        callExpr = `${anim.type}(${v}, run_time=${dur}, rate_func=${rf})`;
        break;
      case 'Grow':
        callExpr = `GrowFromCenter(${v}, run_time=${dur}, rate_func=${rf})`;
        break;
      case 'Shrink':
        callExpr = `ShrinkToCenter(${v}, run_time=${dur}, rate_func=${rf})`;
        break;
      case 'MoveTo':
        callExpr = `${v}.animate(run_time=${dur}, rate_func=${rf}).move_to([${(p.targetX ?? 2).toFixed(3)}, ${(p.targetY ?? 0).toFixed(3)}, ${(p.targetZ ?? 0).toFixed(3)}])`;
        break;
      case 'Rotate':
        callExpr = `Rotate(${v}, angle=${(p.angleDegrees ?? 90).toFixed(2)} * DEGREES, run_time=${dur}, rate_func=${rf})`;
        break;
      case 'Scale':
        callExpr = `${v}.animate(run_time=${dur}, rate_func=${rf}).scale(${(p.scaleFactor ?? 1.5).toFixed(3)})`;
        break;
      case 'Transform': {
        const targetVar = p.targetObjectId ? varMap.get(p.targetObjectId) : undefined;
        callExpr = targetVar
          ? `Transform(${v}, ${targetVar}.copy(), run_time=${dur}, rate_func=${rf})`
          : `Indicate(${v}, run_time=${dur}, rate_func=${rf})`;
        break;
      }
      case 'Indicate':
        callExpr = `Indicate(${v}, scale_factor=${(p.indicateScaleFactor ?? 1.25).toFixed(2)}, color="${sanitizeHex(p.highlightColor ?? '#FACC15', '#FACC15')}", run_time=${dur}, rate_func=${rf})`;
        break;
      case 'Circumscribe':
        callExpr = `Circumscribe(${v}, color="${sanitizeHex(p.highlightColor ?? '#FACC15', '#FACC15')}", run_time=${dur}, rate_func=${rf})`;
        break;
    }

    lines.push(`        self.play(${callExpr})`);
    clock += anim.duration;
  }

  if (scene.duration > clock + 0.05) {
    lines.push(`        self.wait(${(scene.duration - clock).toFixed(2)})`);
  }

  return lines.join('\n');
}
