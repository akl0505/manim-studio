import React from 'react';
import type { SceneObject } from '../../types';
import type { EvaluatedObjectEffects } from '../../features/animation/timelineEvaluator';
import { manimToScreen, type ViewportTransform } from '../../utils/coordinates';
import {
  evaluateMathExpression,
  renderLatexToHtml,
} from '../../utils/mathEval';

export type ResizeHandleDirection = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface SceneObjectRendererProps {
  object: SceneObject;
  effects?: EvaluatedObjectEffects;
  viewport: ViewportTransform;
  isSelected: boolean;
  isPrimarySelected: boolean;
  showGizmos?: boolean;
  onSelectMouseDown: (e: React.MouseEvent, obj: SceneObject) => void;
  onStartResize: (
    e: React.MouseEvent,
    obj: SceneObject,
    handle: ResizeHandleDirection
  ) => void;
  onStartRotate: (e: React.MouseEvent, obj: SceneObject) => void;
}

function buildRegularPolygonPoints(
  sides: number,
  rx: number,
  ry: number
): string {
  const count = Math.max(3, Math.min(32, Math.round(sides)));
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
    const px = rx * Math.cos(angle);
    const py = ry * Math.sin(angle);
    pts.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return pts.join(' ');
}

function buildCircularArcPath(
  radiusPx: number,
  startDeg: number,
  sweepDeg: number
): string {
  const clampedSweep = Math.max(-359.9, Math.min(359.9, sweepDeg));
  const startRad = (-startDeg * Math.PI) / 180;
  const endRad = (-(startDeg + clampedSweep) * Math.PI) / 180;

  const x1 = radiusPx * Math.cos(startRad);
  const y1 = radiusPx * Math.sin(startRad);
  const x2 = radiusPx * Math.cos(endRad);
  const y2 = radiusPx * Math.sin(endRad);

  const largeArcFlag = Math.abs(clampedSweep) > 180 ? 1 : 0;
  const sweepFlag = clampedSweep >= 0 ? 0 : 1;

  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radiusPx.toFixed(2)} ${radiusPx.toFixed(2)} 0 ${largeArcFlag} ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const SceneObjectRenderer: React.FC<SceneObjectRendererProps> = ({
  object: obj,
  effects,
  viewport,
  isSelected,
  isPrimarySelected,
  showGizmos = true,
  onSelectMouseDown,
  onStartResize,
  onStartRotate,
}) => {
  if (!obj.visible) return null;

  const { properties } = obj;
  const drawProgress = effects?.drawProgress ?? 1.0;
  if (drawProgress <= 0.001 && properties.fillOpacity <= 0.001 && (properties.strokeOpacity ?? 1) <= 0.001) {
    return null;
  }

  const screenPos = manimToScreen(properties.x, properties.y, viewport);
  const ppu = screenPos.pixelsPerUnit;

  const effectiveWidthM =
    obj.type === 'Circle' || obj.type === 'Dot' || obj.type === 'Arc'
      ? (properties.radius ?? properties.width / 2) * 2
      : properties.width;
  const effectiveHeightM =
    obj.type === 'Circle' || obj.type === 'Dot' || obj.type === 'Arc'
      ? (properties.radius ?? properties.height / 2) * 2
      : properties.height;

  const widthPx = Math.max(12, effectiveWidthM * ppu * (properties.scaleX ?? 1));
  const heightPx = Math.max(12, effectiveHeightM * ppu * (properties.scaleY ?? 1));
  const strokePx = Math.max(0, properties.strokeWidth * 0.5);
  const strokeOpacity = properties.strokeOpacity ?? 1;

  // Progressive stroke dash props for `Create` / `Write` when 0 < drawProgress < 1
  const progressiveStrokeProps =
    drawProgress < 0.999
      ? {
          pathLength: 100,
          strokeDasharray: 100,
          strokeDashoffset: Number(((1 - drawProgress) * 100).toFixed(2)),
        }
      : {};

  // Render helper for arrow heads at (x2, y2) pointing from (x1, y1)
  const renderArrowTip = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    size = 9
  ) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const p1x = x2 - size * Math.cos(angle - Math.PI / 6);
    const p1y = y2 - size * Math.sin(angle - Math.PI / 6);
    const p2x = x2 - size * Math.cos(angle + Math.PI / 6);
    const p2y = y2 - size * Math.sin(angle + Math.PI / 6);
    return (
      <polygon
        points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`}
        fill={color}
        opacity={strokeOpacity}
      />
    );
  };

  const renderPrimitive = () => {
    switch (obj.type) {
      // ==================== 1. BASIC SHAPES ====================
      case 'Circle':
      case 'Dot': {
        const r = Math.max(4, (properties.radius ?? properties.width / 2) * ppu * properties.scaleX);
        return (
          <circle
            cx={0}
            cy={0}
            r={r}
            fill={properties.fillColor}
            fillOpacity={properties.fillOpacity}
            stroke={properties.strokeColor}
            strokeWidth={strokePx}
            strokeOpacity={strokeOpacity}
            {...progressiveStrokeProps}
          />
        );
      }

      case 'Ellipse':
        return (
          <ellipse
            cx={0}
            cy={0}
            rx={widthPx / 2}
            ry={heightPx / 2}
            fill={properties.fillColor}
            fillOpacity={properties.fillOpacity}
            stroke={properties.strokeColor}
            strokeWidth={strokePx}
            strokeOpacity={strokeOpacity}
            {...progressiveStrokeProps}
          />
        );

      case 'Square':
      case 'Rectangle':
        return (
          <rect
            x={-widthPx / 2}
            y={-heightPx / 2}
            width={widthPx}
            height={heightPx}
            fill={properties.fillColor}
            fillOpacity={properties.fillOpacity}
            stroke={properties.strokeColor}
            strokeWidth={strokePx}
            strokeOpacity={strokeOpacity}
            {...progressiveStrokeProps}
          />
        );

      case 'Triangle':
        return (
          <polygon
            points={buildRegularPolygonPoints(3, widthPx / 2, heightPx / 2)}
            fill={properties.fillColor}
            fillOpacity={properties.fillOpacity}
            stroke={properties.strokeColor}
            strokeWidth={strokePx}
            strokeOpacity={strokeOpacity}
            {...progressiveStrokeProps}
          />
        );

      case 'Polygon':
        return (
          <polygon
            points={buildRegularPolygonPoints(
              properties.sides ?? 6,
              widthPx / 2,
              heightPx / 2
            )}
            fill={properties.fillColor}
            fillOpacity={properties.fillOpacity}
            stroke={properties.strokeColor}
            strokeWidth={strokePx}
            strokeOpacity={strokeOpacity}
            {...progressiveStrokeProps}
          />
        );

      // ==================== 2. LINES AND GEOMETRY ====================
      case 'Line':
      case 'DashedLine':
      case 'Arrow':
      case 'DoubleArrow':
      case 'Vector': {
        let x1 = -widthPx / 2;
        let y1 = 0;
        let x2 = widthPx / 2;
        let y2 = 0;

        if (properties.startPoint && properties.endPoint) {
          const dx = properties.endPoint.x - properties.startPoint.x;
          const dy = properties.endPoint.y - properties.startPoint.y;
          x1 = (-dx / 2) * ppu;
          y1 = (dy / 2) * ppu;
          x2 = (dx / 2) * ppu;
          y2 = (-dy / 2) * ppu;
        }

        // Interpolate line end by drawProgress during Create
        const curX2 = x1 + (x2 - x1) * drawProgress;
        const curY2 = y1 + (y2 - y1) * drawProgress;

        return (
          <g>
            <line
              x1={x1}
              y1={y1}
              x2={curX2}
              y2={curY2}
              stroke={properties.strokeColor}
              strokeWidth={Math.max(1.5, strokePx)}
              strokeOpacity={strokeOpacity}
              strokeDasharray={obj.type === 'DashedLine' ? '7 5' : undefined}
            />
            {(obj.type === 'Arrow' ||
              obj.type === 'DoubleArrow' ||
              obj.type === 'Vector') &&
              drawProgress > 0.1 &&
              renderArrowTip(x1, y1, curX2, curY2, properties.strokeColor, 10)}
            {obj.type === 'DoubleArrow' &&
              drawProgress > 0.1 &&
              renderArrowTip(curX2, curY2, x1, y1, properties.strokeColor, 10)}
          </g>
        );
      }

      case 'Arc': {
        const r = Math.max(10, (properties.radius ?? 1.5) * ppu);
        const startDeg = properties.startAngle ?? 0;
        const arcDeg = (properties.arcAngle ?? 90) * drawProgress;
        return (
          <path
            d={buildCircularArcPath(r, startDeg, arcDeg)}
            fill="none"
            stroke={properties.strokeColor}
            strokeWidth={Math.max(1.5, strokePx)}
            strokeOpacity={strokeOpacity}
          />
        );
      }

      case 'Angle': {
        const r = Math.max(14, (properties.radius ?? 0.8) * ppu);
        const startDeg = properties.startAngle ?? 0;
        const arcDeg = (properties.arcAngle ?? 45) * drawProgress;
        const rayLen = r * 1.45;
        const startRad = (-startDeg * Math.PI) / 180;
        const endRad = (-(startDeg + arcDeg) * Math.PI) / 180;
        return (
          <g opacity={strokeOpacity}>
            <line
              x1={0}
              y1={0}
              x2={rayLen * Math.cos(startRad)}
              y2={rayLen * Math.sin(startRad)}
              stroke="#64748b"
              strokeWidth={1.2}
            />
            <line
              x1={0}
              y1={0}
              x2={rayLen * Math.cos(endRad)}
              y2={rayLen * Math.sin(endRad)}
              stroke="#64748b"
              strokeWidth={1.2}
            />
            <path
              d={buildCircularArcPath(r * 0.65, startDeg, arcDeg)}
              fill="none"
              stroke={properties.strokeColor}
              strokeWidth={Math.max(1.5, strokePx)}
            />
            <text
              x={r * 0.85 * Math.cos((startRad + endRad) / 2)}
              y={r * 0.85 * Math.sin((startRad + endRad) / 2)}
              fill={properties.strokeColor}
              fontSize={10}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {Math.round(arcDeg)}°
            </text>
          </g>
        );
      }

      // ==================== 3. MATHEMATICS ====================
      case 'NumberLine': {
        const xMin = properties.xRange?.min ?? -5;
        const xMax = properties.xRange?.max ?? 5;
        const xStep = Math.max(0.25, properties.xRange?.step ?? 1);
        const span = Math.max(1, xMax - xMin);
        const ticks: number[] = [];
        for (let v = xMin; v <= xMax + 1e-6; v += xStep) {
          ticks.push(Number(v.toFixed(2)));
        }

        return (
          <g opacity={strokeOpacity}>
            <line
              x1={-widthPx / 2}
              y1={0}
              x2={-widthPx / 2 + widthPx * drawProgress}
              y2={0}
              stroke={properties.strokeColor}
              strokeWidth={Math.max(1.5, strokePx)}
            />
            {properties.showTips && drawProgress > 0.9 && (
              <>
                {renderArrowTip(0, 0, widthPx / 2, 0, properties.strokeColor, 8)}
                {renderArrowTip(0, 0, -widthPx / 2, 0, properties.strokeColor, 8)}
              </>
            )}
            {ticks.map((val) => {
              const ratio = (val - xMin) / span;
              if (ratio > drawProgress) return null;
              const tx = (ratio - 0.5) * widthPx;
              return (
                <g key={val} transform={`translate(${tx}, 0)`}>
                  <line
                    x1={0}
                    y1={-5}
                    x2={0}
                    y2={5}
                    stroke={properties.strokeColor}
                    strokeWidth={1.2}
                  />
                  {properties.showNumbers && (
                    <text
                      x={0}
                      y={16}
                      textAnchor="middle"
                      fill={properties.strokeColor}
                      fontSize={9}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      }

      case 'Axes':
      case 'CoordinatePlane':
      case 'NumberPlane': {
        const xMin = properties.xRange?.min ?? -4;
        const xMax = properties.xRange?.max ?? 4;
        const xStep = Math.max(0.5, properties.xRange?.step ?? 1);
        const yMin = properties.yRange?.min ?? -3;
        const yMax = properties.yRange?.max ?? 3;
        const yStep = Math.max(0.5, properties.yRange?.step ?? 1);

        const xSpan = Math.max(1, xMax - xMin);
        const ySpan = Math.max(1, yMax - yMin);

        const xTicks: number[] = [];
        for (let v = xMin; v <= xMax + 1e-6; v += xStep) {
          xTicks.push(Number(v.toFixed(2)));
        }
        const yTicks: number[] = [];
        for (let v = yMin; v <= yMax + 1e-6; v += yStep) {
          yTicks.push(Number(v.toFixed(2)));
        }

        const isPlane =
          obj.type === 'CoordinatePlane' ||
          obj.type === 'NumberPlane' ||
          Boolean(properties.showGrid);

        return (
          <g opacity={strokeOpacity * drawProgress}>
            {/* Optional Grid Lines */}
            {isPlane && (
              <g opacity={0.35}>
                {xTicks.map((val) => {
                  const tx = ((val - xMin) / xSpan - 0.5) * widthPx;
                  return (
                    <line
                      key={`gx_${val}`}
                      x1={tx}
                      y1={-heightPx / 2}
                      x2={tx}
                      y2={heightPx / 2}
                      stroke={properties.strokeColor}
                      strokeWidth={0.8}
                    />
                  );
                })}
                {yTicks.map((val) => {
                  const ty = -((val - yMin) / ySpan - 0.5) * heightPx;
                  return (
                    <line
                      key={`gy_${val}`}
                      x1={-widthPx / 2}
                      y1={ty}
                      x2={widthPx / 2}
                      y2={ty}
                      stroke={properties.strokeColor}
                      strokeWidth={0.8}
                    />
                  );
                })}
              </g>
            )}

            {/* Main Axes */}
            <line
              x1={-widthPx / 2}
              y1={0}
              x2={widthPx / 2}
              y2={0}
              stroke={obj.type === 'NumberPlane' ? '#ffffff' : properties.strokeColor}
              strokeWidth={Math.max(1.5, strokePx)}
            />
            <line
              x1={0}
              y1={-heightPx / 2}
              x2={0}
              y2={heightPx / 2}
              stroke={obj.type === 'NumberPlane' ? '#ffffff' : properties.strokeColor}
              strokeWidth={Math.max(1.5, strokePx)}
            />

            {properties.showTips && (
              <>
                {renderArrowTip(0, 0, widthPx / 2, 0, properties.strokeColor, 8)}
                {renderArrowTip(0, 0, 0, -heightPx / 2, properties.strokeColor, 8)}
              </>
            )}

            {/* Ticks & Numbers */}
            {xTicks
              .filter((v) => Math.abs(v) > 1e-5)
              .map((val) => {
                const tx = ((val - xMin) / xSpan - 0.5) * widthPx;
                return (
                  <g key={`xt_${val}`} transform={`translate(${tx}, 0)`}>
                    <line
                      x1={0}
                      y1={-3.5}
                      x2={0}
                      y2={3.5}
                      stroke={properties.strokeColor}
                      strokeWidth={1}
                    />
                    {properties.showNumbers && (
                      <text
                        x={0}
                        y={13}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize={8.5}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val}
                      </text>
                    )}
                  </g>
                );
              })}

            {yTicks
              .filter((v) => Math.abs(v) > 1e-5)
              .map((val) => {
                const ty = -((val - yMin) / ySpan - 0.5) * heightPx;
                return (
                  <g key={`yt_${val}`} transform={`translate(0, ${ty})`}>
                    <line
                      x1={-3.5}
                      y1={0}
                      x2={3.5}
                      y2={0}
                      stroke={properties.strokeColor}
                      strokeWidth={1}
                    />
                    {properties.showNumbers && (
                      <text
                        x={-8}
                        y={3}
                        textAnchor="end"
                        fill="#cbd5e1"
                        fontSize={8.5}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val}
                      </text>
                    )}
                  </g>
                );
              })}
          </g>
        );
      }

      case 'Matrix': {
        const entries = properties.matrixEntries ?? [
          ['1', '0'],
          ['0', '1'],
        ];
        const rows = entries.length;
        const cols = entries[0]?.length ?? 2;
        const hw = widthPx / 2;
        const hh = heightPx / 2;
        const bracketHook = Math.min(10, widthPx * 0.12);

        return (
          <g opacity={drawProgress * strokeOpacity}>
            {/* Left Bracket [ */}
            <path
              d={`M ${-hw + bracketHook} ${-hh} L ${-hw} ${-hh} L ${-hw} ${hh} L ${-hw + bracketHook} ${hh}`}
              fill="none"
              stroke={properties.strokeColor}
              strokeWidth={Math.max(1.8, strokePx)}
            />
            {/* Right Bracket ] */}
            <path
              d={`M ${hw - bracketHook} ${-hh} L ${hw} ${-hh} L ${hw} ${hh} L ${hw - bracketHook} ${hh}`}
              fill="none"
              stroke={properties.strokeColor}
              strokeWidth={Math.max(1.8, strokePx)}
            />
            {/* Matrix Cells */}
            {entries.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                const cx =
                  cols === 1
                    ? 0
                    : -hw * 0.65 + (cIdx / (cols - 1)) * (hw * 1.3);
                const cy =
                  rows === 1
                    ? 0
                    : -hh * 0.55 + (rIdx / (rows - 1)) * (hh * 1.1);
                return (
                  <text
                    key={`${rIdx}_${cIdx}`}
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={properties.fillColor}
                    fillOpacity={properties.fillOpacity}
                    fontSize={Math.max(11, Math.min(22, heightPx / (rows + 1)))}
                    fontFamily="Georgia, Cambria, serif"
                  >
                    {cell}
                  </text>
                );
              })
            )}
          </g>
        );
      }

      case 'MathTex':
      case 'Tex':
      case 'Equation': {
        const html = renderLatexToHtml(
          properties.latexContent ?? obj.name,
          obj.type === 'Tex'
        );
        const fontSizePx = Math.max(
          12,
          Math.min(34, (properties.fontSize ?? 44) * 0.42 * viewport.zoom)
        );
        const foWidth = Math.max(widthPx * 3, 640);
        const foHeight = Math.max(heightPx * 3, 240);
        const scaleX = properties.scaleX ?? 1;
        const scaleY = properties.scaleY ?? 1;
        const clipInset =
          drawProgress < 0.999 ? `inset(0 ${(1 - drawProgress) * 100}% 0 0)` : undefined;

        return (
          <foreignObject
            x={-foWidth / 2}
            y={-foHeight / 2}
            width={foWidth}
            height={foHeight}
            style={{ pointerEvents: 'none', overflow: 'visible' }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            >
              <div
                style={{
                  color: properties.fillColor || properties.strokeColor || '#ffffff',
                  opacity: Math.max(properties.fillOpacity, drawProgress),
                  fontSize: `${fontSizePx}px`,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  transform:
                    scaleX !== 1 || scaleY !== 1
                      ? `scale(${scaleX}, ${scaleY})`
                      : undefined,
                  clipPath: clipInset,
                }}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </div>
          </foreignObject>
        );
      }

      // ==================== 4. GRAPHS ====================
      case 'FunctionGraph': {
        const expr = properties.functionExpression ?? 'np.sin(x)';
        const xMin = properties.xRange?.min ?? -3.14;
        const xMax = properties.xRange?.max ?? 3.14;
        const totalSamples = 96;
        const activeSamples = Math.max(2, Math.round(totalSamples * drawProgress));
        const spanX = Math.max(0.1, xMax - xMin);
        const dParts: string[] = [];

        for (let i = 0; i <= activeSamples; i++) {
          const ratio = i / totalSamples;
          const xVal = xMin + ratio * spanX;
          const yVal = evaluateMathExpression(expr, { x: xVal });
          const clampedY = Math.max(-10, Math.min(10, yVal));

          const sx = (ratio - 0.5) * widthPx;
          const sy = -clampedY * (heightPx / 2.5);
          dParts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(2)} ${sy.toFixed(2)}`);
        }

        return (
          <path
            d={dParts.join(' ')}
            fill="none"
            stroke={properties.strokeColor}
            strokeWidth={Math.max(2, strokePx)}
            strokeOpacity={strokeOpacity}
          />
        );
      }

      case 'ParametricCurve': {
        const exprX = properties.parametricX ?? '2 * np.cos(t)';
        const exprY = properties.parametricY ?? 'np.sin(2 * t)';
        const tMin = properties.tRange?.min ?? 0;
        const tMax = properties.tRange?.max ?? 6.28;
        const totalSamples = 120;
        const activeSamples = Math.max(2, Math.round(totalSamples * drawProgress));
        const spanT = Math.max(0.1, tMax - tMin);
        const dParts: string[] = [];

        for (let i = 0; i <= activeSamples; i++) {
          const tVal = tMin + (i / totalSamples) * spanT;
          const xv = evaluateMathExpression(exprX, { t: tVal });
          const yv = evaluateMathExpression(exprY, { t: tVal });
          const sx = Math.max(-widthPx, Math.min(widthPx, xv * (widthPx / 4)));
          const sy = Math.max(-heightPx, Math.min(heightPx, -yv * (heightPx / 4)));
          dParts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(2)} ${sy.toFixed(2)}`);
        }

        return (
          <path
            d={dParts.join(' ')}
            fill="none"
            stroke={properties.strokeColor}
            strokeWidth={Math.max(2, strokePx)}
            strokeOpacity={strokeOpacity}
          />
        );
      }

      // ==================== 5. TEXT ====================
      case 'Title': {
        const rawText = properties.textContent ?? obj.name;
        const sliced =
          drawProgress < 0.999
            ? rawText.slice(0, Math.ceil(rawText.length * drawProgress))
            : rawText;
        const fontSizePx = Math.max(
          14,
          Math.min(32, (properties.fontSize ?? 44) * 0.42 * viewport.zoom)
        );
        return (
          <g opacity={Math.max(properties.fillOpacity, drawProgress)}>
            <text
              x={0}
              y={-4}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={properties.fillColor}
              fontSize={fontSizePx}
              fontWeight={600}
              fontFamily={properties.fontFamily ?? 'Inter, sans-serif'}
            >
              {sliced}
            </text>
            <line
              x1={-widthPx / 2}
              y1={heightPx / 2 - 4}
              x2={-widthPx / 2 + widthPx * drawProgress}
              y2={heightPx / 2 - 4}
              stroke={properties.fillColor}
              strokeWidth={1.5}
              opacity={0.75}
            />
          </g>
        );
      }

      case 'Label': {
        const fontSizePx = Math.max(
          11,
          Math.min(24, (properties.fontSize ?? 24) * 0.45 * viewport.zoom)
        );
        return (
          <g opacity={Math.max(properties.fillOpacity, drawProgress)}>
            <rect
              x={-widthPx / 2}
              y={-heightPx / 2}
              width={widthPx}
              height={heightPx}
              rx={4}
              fill="#0f172a"
              fillOpacity={0.85}
              stroke={properties.fillColor}
              strokeWidth={1.2}
              {...progressiveStrokeProps}
            />
            <text
              x={0}
              y={1}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={properties.fillColor}
              fontSize={fontSizePx}
              fontFamily={properties.fontFamily ?? 'JetBrains Mono, monospace'}
            >
              {properties.textContent ?? obj.name}
            </text>
          </g>
        );
      }

      case 'Paragraph':
      case 'Text':
      default: {
        const rawText = properties.textContent ?? obj.name;
        const sliced =
          drawProgress < 0.999
            ? rawText.slice(0, Math.ceil(rawText.length * drawProgress))
            : rawText;
        const lines = sliced.split('\n');
        const fontSizePx = Math.max(
          11,
          Math.min(30, (properties.fontSize ?? 32) * 0.42 * viewport.zoom)
        );
        const lineHeight = fontSizePx * 1.25;
        const startY = -((lines.length - 1) * lineHeight) / 2;

        return (
          <text
            x={0}
            y={startY}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={properties.fillColor}
            fillOpacity={Math.max(properties.fillOpacity, drawProgress)}
            fontSize={fontSizePx}
            fontFamily={properties.fontFamily ?? 'Inter, sans-serif'}
          >
            {lines.map((line, idx) => (
              <tspan key={idx} x={0} dy={idx === 0 ? 0 : lineHeight}>
                {line}
              </tspan>
            ))}
          </text>
        );
      }
    }
  };

  const halfW = widthPx / 2 + 6;
  const halfH = heightPx / 2 + 6;

  const resizeHandles: { id: ResizeHandleDirection; cx: number; cy: number; cursor: string }[] = [
    { id: 'nw', cx: -halfW, cy: -halfH, cursor: 'nwse-resize' },
    { id: 'n', cx: 0, cy: -halfH, cursor: 'ns-resize' },
    { id: 'ne', cx: halfW, cy: -halfH, cursor: 'nesw-resize' },
    { id: 'e', cx: halfW, cy: 0, cursor: 'ew-resize' },
    { id: 'se', cx: halfW, cy: halfH, cursor: 'nwse-resize' },
    { id: 's', cx: 0, cy: halfH, cursor: 'ns-resize' },
    { id: 'sw', cx: -halfW, cy: halfH, cursor: 'nesw-resize' },
    { id: 'w', cx: -halfW, cy: 0, cursor: 'ew-resize' },
  ];

  const circumscribeProg = effects?.circumscribeProgress ?? null;

  return (
    <g
      transform={`translate(${screenPos.x}, ${screenPos.y}) rotate(${-properties.rotation})`}
      onMouseDown={(e) => onSelectMouseDown(e, obj)}
      className={obj.locked ? 'cursor-not-allowed' : 'cursor-move'}
    >
      {/* Invisible Hit Target for Thin Lines/Text */}
      <rect
        x={-widthPx / 2}
        y={-heightPx / 2}
        width={widthPx}
        height={heightPx}
        fill="transparent"
      />

      {renderPrimitive()}

      {/* Active Circumscribe Animation Highlight Frame */}
      {circumscribeProg !== null && (
        <rect
          x={-halfW - 4}
          y={-halfH - 4}
          width={(halfW + 4) * 2}
          height={(halfH + 4) * 2}
          rx={3}
          fill="none"
          stroke={effects?.circumscribeColor ?? '#facc15'}
          strokeWidth={2.5}
          pathLength={100}
          strokeDasharray="65 35"
          strokeDashoffset={Number(((1 - circumscribeProg) * 100).toFixed(2))}
        />
      )}

      {/* Selection Bounding Box & Interactive Transform Gizmos */}
      {showGizmos && isSelected && (
        <g>
          <rect
            x={-halfW}
            y={-halfH}
            width={halfW * 2}
            height={halfH * 2}
            fill="none"
            stroke={isPrimarySelected ? '#3b82f6' : '#60a5fa'}
            strokeWidth={1.25}
            strokeDasharray="4 2"
          />

          {/* Rotation Gizmo Stem + Handle (Primary Selected Unlocked Object) */}
          {isPrimarySelected && !obj.locked && (
            <g>
              <line
                x1={0}
                y1={-halfH}
                x2={0}
                y2={-halfH - 18}
                stroke="#3b82f6"
                strokeWidth={1.25}
              />
              <circle
                cx={0}
                cy={-halfH - 18}
                r={4.5}
                fill="#ffffff"
                stroke="#3b82f6"
                strokeWidth={1.75}
                className="cursor-grab"
                onMouseDown={(e) => onStartRotate(e, obj)}
              />
            </g>
          )}

          {/* 8 Resize Handles (Primary Selected Unlocked Object) */}
          {isPrimarySelected &&
            !obj.locked &&
            resizeHandles.map((h) => (
              <rect
                key={h.id}
                x={h.cx - 3.5}
                y={h.cy - 3.5}
                width={7}
                height={7}
                rx={1}
                fill="#ffffff"
                stroke="#3b82f6"
                strokeWidth={1.5}
                style={{ cursor: h.cursor }}
                onMouseDown={(e) => onStartResize(e, obj, h.id)}
              />
            ))}
        </g>
      )}
    </g>
  );
};
