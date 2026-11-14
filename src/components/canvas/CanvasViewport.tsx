import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Magnet,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Trash2,
  Film,
  Info,
  MousePointer,
  Hand,
  AlignCenter,
  Sparkles,
  RefreshCw,
  Download,
  Video,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { useActiveScene } from '../../hooks/useActiveScene';
import { renderSceneWithManim } from '../../features/renderer/tauriBridge';
import {
  DEFAULT_MANIM_FRAME_HEIGHT,
  DEFAULT_MANIM_FRAME_WIDTH,
  manimToScreen,
  screenToManim,
  snapValue,
} from '../../utils/coordinates';
import { evaluateSceneAtTime } from '../../features/animation/timelineEvaluator';
import {
  SceneObjectRenderer,
  type ResizeHandleDirection,
} from './SceneObjectRenderer';
import type { ManimObjectType, SceneObject } from '../../types';

const BASE_STAGE_WIDTH = 720;
const BASE_STAGE_HEIGHT = 405; // 16:9 ratio
const ALIGN_SNAP_THRESHOLD = 0.14; // Manim units

type ActiveCanvasTool = 'select' | 'pan';

interface AlignmentGuide {
  axis: 'vertical' | 'horizontal';
  manimCoord: number;
  label: string;
}

type InteractionState =
  | {
      mode: 'move';
      anchorManim: { x: number; y: number };
      initialPositions: Record<string, { x: number; y: number }>;
      primaryId: string;
    }
  | {
      mode: 'resize';
      objectId: string;
      handle: ResizeHandleDirection;
      anchorManim: { x: number; y: number };
      initialWidth: number;
      initialHeight: number;
      initialRadius?: number;
    }
  | {
      mode: 'rotate';
      objectId: string;
      centerManim: { x: number; y: number };
    }
  | {
      mode: 'marquee';
      startManim: { x: number; y: number };
      currentManim: { x: number; y: number };
    }
  | {
      mode: 'pan';
      startClientX: number;
      startClientY: number;
      initialPanX: number;
      initialPanY: number;
    };

export const CanvasViewport: React.FC = () => {
  const centerMode = useUIStore((s) => s.centerViewportMode);
  const zoom = useUIStore((s) => s.canvasZoom);
  const panX = useUIStore((s) => s.canvasPanX);
  const panY = useUIStore((s) => s.canvasPanY);
  const showGrid = useUIStore((s) => s.showGrid);
  const snapToGrid = useUIStore((s) => s.snapToGrid);
  const gridStep = useUIStore((s) => s.gridStep);
  const showAlignmentGuides = useUIStore((s) => s.showAlignmentGuides);

  const setZoom = useUIStore((s) => s.setCanvasZoom);
  const setPan = useUIStore((s) => s.setCanvasPan);
  const resetViewport = useUIStore((s) => s.resetCanvasViewport);
  const toggleShowGrid = useUIStore((s) => s.toggleShowGrid);
  const toggleSnapToGrid = useUIStore((s) => s.toggleSnapToGrid);

  const selectedObjectIds = useProjectStore((s) => s.selectedObjectIds);
  const selectObject = useProjectStore((s) => s.selectObject);
  const selectAllObjects = useProjectStore((s) => s.selectAllObjects);
  const updateObjectProperties = useProjectStore((s) => s.updateObjectProperties);
  const addObjectFromLibrary = useProjectStore((s) => s.addObjectFromLibrary);
  const duplicateSelected = useProjectStore((s) => s.duplicateSelectedObjects);
  const deleteSelected = useProjectStore((s) => s.deleteSelectedObjects);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const currentTime = useProjectStore((s) => s.currentTime);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const project = useProjectStore((s) => s.project);
  const isRendering = useProjectStore((s) => s.isRendering);
  const setIsRendering = useProjectStore((s) => s.setIsRendering);
  const lastRenderResult = useProjectStore((s) => s.lastRenderResult);
  const setLastRenderResult = useProjectStore((s) => s.setLastRenderResult);
  const lastRenderedSceneUpdatedAt = useProjectStore((s) => s.lastRenderedSceneUpdatedAt);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);
  const setExportModalOpen = useUIStore((s) => s.setExportModalOpen);

  const { scene, primarySelectedObject } = useActiveScene();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [activeTool, setActiveTool] = useState<ActiveCanvasTool>('select');
  const [guidesEnabled, setGuidesEnabled] = useState<boolean>(showAlignmentGuides);
  const [liveAnimOnCanvas, setLiveAnimOnCanvas] = useState<boolean>(true);
  const [previewSourceMode, setPreviewSourceMode] = useState<'timeline' | 'manimVideo'>('timeline');
  const [interaction, setInteraction] = useState<InteractionState | null>(null);
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([]);
  const [pointerCoords, setPointerCoords] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const viewportTransform = {
    canvasWidthPx: BASE_STAGE_WIDTH,
    canvasHeightPx: BASE_STAGE_HEIGHT,
    frameWidth: DEFAULT_MANIM_FRAME_WIDTH,
    frameHeight: DEFAULT_MANIM_FRAME_HEIGHT,
    zoom,
    panX,
    panY,
  };

  const previewViewportTransform = {
    canvasWidthPx: BASE_STAGE_WIDTH,
    canvasHeightPx: BASE_STAGE_HEIGHT,
    frameWidth: DEFAULT_MANIM_FRAME_WIDTH,
    frameHeight: DEFAULT_MANIM_FRAME_HEIGHT,
    zoom: 1.0,
    panX: 0,
    panY: 0,
  };

  // Evaluate animated scene objects at `currentTime`
  const evaluatedObjects = useMemo(
    () => evaluateSceneAtTime(scene, currentTime),
    [scene, currentTime]
  );

  // Whether the main Canvas should display evaluated timeline states vs static base pose
  const shouldEvaluateCanvas =
    !interaction && (isPlaying || (liveAnimOnCanvas && currentTime > 0));

  // Global keyboard shortcuts for Canvas editing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedObjectIds.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAllObjects();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedObjectIds.length > 0
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 0.5 : 0.1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
        for (const objId of selectedObjectIds) {
          const obj = scene.objects.find((o) => o.id === objId);
          if (obj && !obj.locked) {
            updateObjectProperties(objId, {
              x: Number((obj.properties.x + dx).toFixed(2)),
              y: Number((obj.properties.y + dy).toFixed(2)),
            });
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedObjectIds,
    scene.objects,
    deleteSelected,
    duplicateSelected,
    selectAllObjects,
    undo,
    redo,
    updateObjectProperties,
  ]);

  const getManimCoordsFromEvent = (e: React.MouseEvent | React.DragEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = BASE_STAGE_WIDTH / rect.width;
    const scaleY = BASE_STAGE_HEIGHT / rect.height;
    const localX = (e.clientX - rect.left) * scaleX;
    const localY = (e.clientY - rect.top) * scaleY;
    return screenToManim(localX, localY, viewportTransform);
  };

  const handleBackgroundMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button === 1 || activeTool === 'pan' || e.altKey) {
      setInteraction({
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPanX: panX,
        initialPanY: panY,
      });
      return;
    }

    const coords = getManimCoordsFromEvent(e);
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      selectObject(null);
    }

    setInteraction({
      mode: 'marquee',
      startManim: coords,
      currentManim: coords,
    });
  };

  const handleSelectObjectMouseDown = (e: React.MouseEvent, obj: SceneObject) => {
    e.stopPropagation();

    if (activeTool === 'pan' || e.button === 1) {
      setInteraction({
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPanX: panX,
        initialPanY: panY,
      });
      return;
    }

    const isMulti = e.shiftKey || e.ctrlKey || e.metaKey;
    const alreadySelected = selectedObjectIds.includes(obj.id);

    if (!alreadySelected || isMulti) {
      selectObject(obj.id, isMulti);
    }

    if (obj.locked) return;

    const coords = getManimCoordsFromEvent(e);
    const activeSelection =
      alreadySelected && !isMulti
        ? selectedObjectIds
        : isMulti
          ? [...new Set([...selectedObjectIds, obj.id])]
          : [obj.id];

    const initialPositions: Record<string, { x: number; y: number }> = {};
    for (const id of activeSelection) {
      const target = scene.objects.find((o) => o.id === id);
      if (target && !target.locked) {
        initialPositions[id] = { x: target.properties.x, y: target.properties.y };
      }
    }

    setInteraction({
      mode: 'move',
      anchorManim: coords,
      initialPositions,
      primaryId: obj.id,
    });
  };

  const handleStartResize = (
    e: React.MouseEvent,
    obj: SceneObject,
    handle: ResizeHandleDirection
  ) => {
    e.stopPropagation();
    const baseObj = scene.objects.find((o) => o.id === obj.id) ?? obj;
    if (baseObj.locked) return;
    const coords = getManimCoordsFromEvent(e);
    setInteraction({
      mode: 'resize',
      objectId: baseObj.id,
      handle,
      anchorManim: coords,
      initialWidth: baseObj.properties.width,
      initialHeight: baseObj.properties.height,
      initialRadius: baseObj.properties.radius,
    });
  };

  const handleStartRotate = (e: React.MouseEvent, obj: SceneObject) => {
    e.stopPropagation();
    const baseObj = scene.objects.find((o) => o.id === obj.id) ?? obj;
    if (baseObj.locked) return;
    setInteraction({
      mode: 'rotate',
      objectId: baseObj.id,
      centerManim: { x: baseObj.properties.x, y: baseObj.properties.y },
    });
  };

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getManimCoordsFromEvent(e);
    setPointerCoords(coords);

    if (!interaction) return;

    // 1. PAN VIEWPORT
    if (interaction.mode === 'pan') {
      const dx = e.clientX - interaction.startClientX;
      const dy = e.clientY - interaction.startClientY;
      setPan(interaction.initialPanX + dx, interaction.initialPanY + dy);
      return;
    }

    // 2. MARQUEE MULTI-SELECT
    if (interaction.mode === 'marquee') {
      setInteraction({
        ...interaction,
        currentManim: coords,
      });

      const minX = Math.min(interaction.startManim.x, coords.x);
      const maxX = Math.max(interaction.startManim.x, coords.x);
      const minY = Math.min(interaction.startManim.y, coords.y);
      const maxY = Math.max(interaction.startManim.y, coords.y);

      const insideIds = scene.objects
        .filter(
          (o) =>
            o.visible &&
            !o.locked &&
            o.properties.x >= minX &&
            o.properties.x <= maxX &&
            o.properties.y >= minY &&
            o.properties.y <= maxY
        )
        .map((o) => o.id);

      useProjectStore.setState({ selectedObjectIds: insideIds });
      return;
    }

    // 3. MOVE OBJECT(S) WITH GRID SNAP & SMART ALIGNMENT GUIDES
    if (interaction.mode === 'move') {
      const dx = coords.x - interaction.anchorManim.x;
      const dy = coords.y - interaction.anchorManim.y;

      const primaryInit = interaction.initialPositions[interaction.primaryId];
      if (!primaryInit) return;

      let targetX = snapValue(primaryInit.x + dx, gridStep, snapToGrid);
      let targetY = snapValue(primaryInit.y + dy, gridStep, snapToGrid);
      const newGuides: AlignmentGuide[] = [];

      if (guidesEnabled) {
        if (Math.abs(targetX) <= ALIGN_SNAP_THRESHOLD) {
          targetX = 0;
          newGuides.push({ axis: 'vertical', manimCoord: 0, label: 'X = 0' });
        }
        if (Math.abs(targetY) <= ALIGN_SNAP_THRESHOLD) {
          targetY = 0;
          newGuides.push({ axis: 'horizontal', manimCoord: 0, label: 'Y = 0' });
        }

        for (const other of scene.objects) {
          if (interaction.initialPositions[other.id] || !other.visible) continue;
          if (Math.abs(targetX - other.properties.x) <= ALIGN_SNAP_THRESHOLD) {
            targetX = other.properties.x;
            newGuides.push({
              axis: 'vertical',
              manimCoord: other.properties.x,
              label: `Align ${other.name}`,
            });
          }
          if (Math.abs(targetY - other.properties.y) <= ALIGN_SNAP_THRESHOLD) {
            targetY = other.properties.y;
            newGuides.push({
              axis: 'horizontal',
              manimCoord: other.properties.y,
              label: `Align ${other.name}`,
            });
          }
        }
      }

      setActiveGuides(newGuides);

      const appliedDx = targetX - primaryInit.x;
      const appliedDy = targetY - primaryInit.y;

      for (const [objId, initPos] of Object.entries(interaction.initialPositions)) {
        updateObjectProperties(objId, {
          x: Number((initPos.x + appliedDx).toFixed(2)),
          y: Number((initPos.y + appliedDy).toFixed(2)),
        });
      }
      return;
    }

    // 4. RESIZE OBJECT VIA GIZMO HANDLE
    if (interaction.mode === 'resize') {
      const dx = coords.x - interaction.anchorManim.x;
      const dy = coords.y - interaction.anchorManim.y;

      let nextW = interaction.initialWidth;
      let nextH = interaction.initialHeight;

      if (interaction.handle.includes('e')) nextW += dx * 2;
      if (interaction.handle.includes('w')) nextW -= dx * 2;
      if (interaction.handle.includes('n')) nextH += dy * 2;
      if (interaction.handle.includes('s')) nextH -= dy * 2;

      nextW = Math.max(0.2, snapValue(nextW, gridStep / 2, snapToGrid));
      nextH = Math.max(0.2, snapValue(nextH, gridStep / 2, snapToGrid));

      const targetObj = scene.objects.find((o) => o.id === interaction.objectId);
      if (!targetObj) return;

      if (
        targetObj.type === 'Circle' ||
        targetObj.type === 'Dot' ||
        targetObj.type === 'Arc'
      ) {
        const radius = Number((Math.max(nextW, nextH) / 2).toFixed(2));
        updateObjectProperties(interaction.objectId, {
          radius,
          width: radius * 2,
          height: radius * 2,
        });
      } else if (targetObj.type === 'Square') {
        const side = Number(Math.max(nextW, nextH).toFixed(2));
        updateObjectProperties(interaction.objectId, {
          width: side,
          height: side,
        });
      } else {
        updateObjectProperties(interaction.objectId, {
          width: Number(nextW.toFixed(2)),
          height: Number(nextH.toFixed(2)),
        });
      }
      return;
    }

    // 5. ROTATE OBJECT VIA TOP GIZMO HANDLE
    if (interaction.mode === 'rotate') {
      const dx = coords.x - interaction.centerManim.x;
      const dy = coords.y - interaction.centerManim.y;
      const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
      const normalized = ((Math.round(rawDeg) % 360) + 360) % 360;
      const finalAngle = e.shiftKey ? Math.round(normalized / 15) * 15 : normalized;
      updateObjectProperties(interaction.objectId, {
        rotation: finalAngle,
      });
    }
  };

  const handlePointerUp = () => {
    setInteraction(null);
    setActiveGuides([]);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom(zoom + delta);
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rawType = e.dataTransfer.getData('application/manim-object-type') as
      | ManimObjectType
      | '';
    if (!rawType) return;
    const coords = getManimCoordsFromEvent(e);
    const snappedX = snapValue(coords.x, gridStep, snapToGrid);
    const snappedY = snapValue(coords.y, gridStep, snapToGrid);
    addObjectFromLibrary(rawType, { x: snappedX, y: snappedY });
  };

  const isPreviewStale =
    lastRenderedSceneUpdatedAt !== null &&
    lastRenderedSceneUpdatedAt !== project.metadata.updatedAt;

  const handleRefreshManimPreview = async () => {
    if (isRendering) return;
    setIsRendering(true);
    appendRenderLog('info', `Refreshing Manim preview (-ql) for "${scene.name}"...`);
    try {
      const result = await renderSceneWithManim(project, scene.id, true);
      setLastRenderResult(result);
      if (result.videoDataUrl) {
        setPreviewSourceMode('manimVideo');
      }
      if (result.success) {
        appendRenderLog(
          'info',
          `Preview ready in ${result.elapsedMs}ms: ${result.outputVideoPath ?? result.scriptPath}`
        );
      } else {
        appendRenderLog('error', `Manim preview failed (exit code ${result.exitCode}).`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Manim preview error: ${msg}`);
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <main className="flex-1 flex flex-col bg-studio-bg min-w-0 min-h-0 select-none overflow-hidden">
      {/* Canvas Sub-Toolbar */}
      <div className="h-9 bg-studio-panel/80 border-b border-studio-border px-3 flex items-center justify-between text-xs shrink-0">
        {/* Left: Tool Mode, Grid, Snap, Alignment Guides, Live Anim & Zoom */}
        <div className="flex items-center gap-1.5">
          {/* Select vs Pan Tool */}
          <div className="flex items-center bg-studio-bg p-0.5 rounded border border-studio-border mr-1">
            <button
              type="button"
              onClick={() => setActiveTool('select')}
              title="Select & Transform Tool (V)"
              className={`p-1 rounded transition-colors ${
                activeTool === 'select'
                  ? 'bg-studio-accent text-white'
                  : 'text-studio-muted hover:text-white'
              }`}
            >
              <MousePointer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('pan')}
              title="Hand / Pan Viewport Tool (H)"
              className={`p-1 rounded transition-colors ${
                activeTool === 'pan'
                  ? 'bg-studio-accent text-white'
                  : 'text-studio-muted hover:text-white'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleShowGrid}
            title="Toggle Coordinate Grid"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${
              showGrid
                ? 'bg-studio-accent/15 border-studio-accent/50 text-studio-accent'
                : 'bg-studio-surface border-studio-border text-studio-muted'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>

          <button
            type="button"
            onClick={toggleSnapToGrid}
            title="Toggle Snap to Grid (0.5 MUnits)"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${
              snapToGrid
                ? 'bg-studio-accent/15 border-studio-accent/50 text-studio-accent'
                : 'bg-studio-surface border-studio-border text-studio-muted'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Snap ({gridStep})</span>
          </button>

          <button
            type="button"
            onClick={() => setGuidesEnabled(!guidesEnabled)}
            title="Toggle Smart Alignment Guides"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${
              guidesEnabled
                ? 'bg-fuchsia-500/15 border-fuchsia-500/50 text-fuchsia-300'
                : 'bg-studio-surface border-studio-border text-studio-muted'
            }`}
          >
            <AlignCenter className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Guides</span>
          </button>

          <button
            type="button"
            onClick={() => setLiveAnimOnCanvas(!liveAnimOnCanvas)}
            title="Evaluate Timeline Animations Live on Canvas during Scrubbing & Playback"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${
              liveAnimOnCanvas
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-studio-surface border-studio-border text-studio-muted'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Live Anim</span>
          </button>

          <div className="h-4 w-px bg-studio-border mx-1" />

          <button
            type="button"
            onClick={() => setZoom(zoom - 0.15)}
            title="Zoom Out"
            className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] text-studio-text w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom(zoom + 0.15)}
            title="Zoom In"
            className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetViewport}
            title="Reset Zoom & Pan"
            className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Coordinates & Quick Object Actions */}
        <div className="flex items-center gap-3">
          <div className="font-mono text-[11px] text-studio-muted">
            X: <span className="text-studio-text">{pointerCoords.x.toFixed(2)}</span> Y:{' '}
            <span className="text-studio-text">{pointerCoords.y.toFixed(2)}</span>
          </div>

          {selectedObjectIds.length > 0 && (
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-studio-accent px-1.5 py-0.5 rounded bg-studio-accent/10 border border-studio-accent/30">
                {selectedObjectIds.length} sel
              </span>
              <button
                type="button"
                onClick={duplicateSelected}
                title="Duplicate Selected (Ctrl+D)"
                className="p-1 rounded bg-studio-surface hover:bg-studio-elevated text-studio-muted hover:text-white border border-studio-border"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                title="Delete Selected (Del)"
                className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Viewport Area (Canvas / Split / Preview) */}
      <div className="flex-1 flex min-h-0 overflow-hidden divide-x divide-studio-border">
        {/* VISUAL CANVAS EDITOR */}
        {(centerMode === 'canvas' || centerMode === 'split') && (
          <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#090b0e] relative overflow-hidden">
            <div
              style={{ backgroundColor: scene.backgroundColor ?? '#000000' }}
              className="w-full max-w-[860px] aspect-video rounded-md border border-studio-border shadow-2xl overflow-hidden relative"
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${BASE_STAGE_WIDTH} ${BASE_STAGE_HEIGHT}`}
                className={`w-full h-full block ${
                  activeTool === 'pan' || interaction?.mode === 'pan'
                    ? 'cursor-grab active:cursor-grabbing'
                    : 'cursor-crosshair'
                }`}
                onMouseDown={handleBackgroundMouseDown}
                onMouseMove={handlePointerMove}
                onMouseUp={handlePointerUp}
                onMouseLeave={handlePointerUp}
                onWheel={handleWheel}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
              >
                {/* Manim Coordinate Grid Overlay */}
                {showGrid && (
                  <g opacity={0.22}>
                    {Array.from({ length: 15 }, (_, i) => i - 7).map((gx) => {
                      const pos = manimToScreen(gx, 0, viewportTransform);
                      return (
                        <line
                          key={`vx_${gx}`}
                          x1={pos.x}
                          y1={0}
                          x2={pos.x}
                          y2={BASE_STAGE_HEIGHT}
                          stroke={gx === 0 ? '#60a5fa' : '#334155'}
                          strokeWidth={gx === 0 ? 1.2 : 0.75}
                        />
                      );
                    })}
                    {Array.from({ length: 9 }, (_, i) => i - 4).map((gy) => {
                      const pos = manimToScreen(0, gy, viewportTransform);
                      return (
                        <line
                          key={`hy_${gy}`}
                          x1={0}
                          y1={pos.y}
                          x2={BASE_STAGE_WIDTH}
                          y2={pos.y}
                          stroke={gy === 0 ? '#60a5fa' : '#334155'}
                          strokeWidth={gy === 0 ? 1.2 : 0.75}
                        />
                      );
                    })}
                  </g>
                )}

                {/* Smart Alignment Guides */}
                {activeGuides.map((g, idx) => {
                  if (g.axis === 'vertical') {
                    const pos = manimToScreen(g.manimCoord, 0, viewportTransform);
                    return (
                      <line
                        key={`guide_v_${idx}`}
                        x1={pos.x}
                        y1={0}
                        x2={pos.x}
                        y2={BASE_STAGE_HEIGHT}
                        stroke="#e879f9"
                        strokeWidth={1.25}
                        strokeDasharray="4 3"
                      />
                    );
                  }
                  const pos = manimToScreen(0, g.manimCoord, viewportTransform);
                  return (
                    <line
                      key={`guide_h_${idx}`}
                      x1={0}
                      y1={pos.y}
                      x2={BASE_STAGE_WIDTH}
                      y2={pos.y}
                      stroke="#e879f9"
                      strokeWidth={1.25}
                      strokeDasharray="4 3"
                    />
                  );
                })}

                {/* Scene Tree Objects (Static Pose vs Live Evaluated Timeline Pose) */}
                {(shouldEvaluateCanvas
                  ? evaluatedObjects
                      .slice()
                      .sort((a, b) => a.object.zIndex - b.object.zIndex)
                  : scene.objects
                      .slice()
                      .sort((a, b) => a.zIndex - b.zIndex)
                      .map((obj) => ({ object: obj, effects: undefined }))
                ).map(({ object: obj, effects }) => (
                  <SceneObjectRenderer
                    key={obj.id}
                    object={obj}
                    effects={effects}
                    viewport={viewportTransform}
                    isSelected={selectedObjectIds.includes(obj.id)}
                    isPrimarySelected={primarySelectedObject?.id === obj.id}
                    showGizmos={!isPlaying}
                    onSelectMouseDown={handleSelectObjectMouseDown}
                    onStartResize={handleStartResize}
                    onStartRotate={handleStartRotate}
                  />
                ))}

                {/* Marquee Selection Box */}
                {interaction?.mode === 'marquee' &&
                  (() => {
                    const p1 = manimToScreen(
                      interaction.startManim.x,
                      interaction.startManim.y,
                      viewportTransform
                    );
                    const p2 = manimToScreen(
                      interaction.currentManim.x,
                      interaction.currentManim.y,
                      viewportTransform
                    );
                    const rx = Math.min(p1.x, p2.x);
                    const ry = Math.min(p1.y, p2.y);
                    const rw = Math.abs(p2.x - p1.x);
                    const rh = Math.abs(p2.y - p1.y);
                    return (
                      <rect
                        x={rx}
                        y={ry}
                        width={rw}
                        height={rh}
                        fill="#3b82f6"
                        fillOpacity={0.15}
                        stroke="#60a5fa"
                        strokeWidth={1}
                        strokeDasharray="3 2"
                      />
                    );
                  })()}
              </svg>

              {/* Corner Badge */}
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-studio-panel/80 border border-studio-border text-[10px] font-mono text-studio-muted pointer-events-none flex items-center gap-1.5">
                <span>
                  {scene.name} • Manim Stage (14.22 × 8.0)
                </span>
                {shouldEvaluateCanvas && (
                  <span className="text-emerald-400">
                    • t={currentTime.toFixed(2)}s
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PREVIEW VIEWPORT (Interactive Timeline Evaluator + Manim CE Video Player) */}
        {(centerMode === 'preview' || centerMode === 'split') && (
          <div className="flex-1 flex flex-col bg-[#090b0e] relative overflow-hidden">
            {/* Preview Pane Control Bar */}
            <div className="h-8 px-3 bg-studio-panel/90 border-b border-studio-border flex items-center justify-between text-[11px] shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="flex items-center bg-studio-bg p-0.5 rounded border border-studio-border">
                  <button
                    type="button"
                    onClick={() => setPreviewSourceMode('timeline')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      previewSourceMode === 'timeline'
                        ? 'bg-studio-elevated text-emerald-400'
                        : 'text-studio-muted hover:text-white'
                    }`}
                  >
                    <Film className="w-3 h-3" />
                    <span>Interactive Timeline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSourceMode('manimVideo')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      previewSourceMode === 'manimVideo'
                        ? 'bg-studio-elevated text-sky-400'
                        : 'text-studio-muted hover:text-white'
                    }`}
                  >
                    <Video className="w-3 h-3" />
                    <span>Manim CE Video (.mp4)</span>
                  </button>
                </div>

                {isPreviewStale && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px]">
                    Scene modified since last render
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRefreshManimPreview}
                  disabled={isRendering}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium transition-colors disabled:opacity-50 ${
                    isPreviewStale
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                      : 'bg-studio-surface hover:bg-studio-elevated border-studio-border text-studio-text'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isRendering ? 'animate-spin text-amber-400' : 'text-emerald-400'}`} />
                  <span>{isRendering ? 'Rendering (-ql)...' : 'Refresh Preview (-ql)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-accent/20 hover:bg-studio-accent/30 border border-studio-accent/50 text-sky-300 text-[10px] font-medium transition-colors"
                >
                  <Download className="w-3 h-3" />
                  <span>Export HD</span>
                </button>
              </div>
            </div>

            {/* Preview Stage Body */}
            <div className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden">
              {previewSourceMode === 'timeline' ? (
                <div
                  style={{ backgroundColor: scene.backgroundColor ?? '#000000' }}
                  className="w-full max-w-[860px] aspect-video rounded-md border border-studio-border shadow-2xl overflow-hidden relative"
                >
                  <svg
                    viewBox={`0 0 ${BASE_STAGE_WIDTH} ${BASE_STAGE_HEIGHT}`}
                    className="w-full h-full block"
                  >
                    {evaluatedObjects
                      .slice()
                      .sort((a, b) => a.object.zIndex - b.object.zIndex)
                      .map(({ object: obj, effects }) => (
                        <SceneObjectRenderer
                          key={obj.id}
                          object={obj}
                          effects={effects}
                          viewport={previewViewportTransform}
                          isSelected={false}
                          isPrimarySelected={false}
                          showGizmos={false}
                          onSelectMouseDown={() => undefined}
                          onStartResize={() => undefined}
                          onStartRotate={() => undefined}
                        />
                      ))}
                  </svg>

                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-studio-panel/85 border border-studio-border text-[10px] font-mono text-emerald-400 flex items-center gap-1.5">
                    <Film className="w-3 h-3" />
                    <span>
                      Timeline Preview • {currentTime.toFixed(2)}s / {scene.duration.toFixed(1)}s
                    </span>
                  </div>

                  <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-studio-panel/85 border border-studio-border text-[10px] text-studio-muted flex items-center gap-1">
                    <Info className="w-3 h-3 text-sky-400 shrink-0" />
                    <span>
                      {project.settings.resolutionWidth}×{project.settings.resolutionHeight} @{' '}
                      {project.settings.fps}fps
                    </span>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-[860px] aspect-video rounded-md border border-studio-border bg-black shadow-2xl overflow-hidden relative flex flex-col items-center justify-center">
                  {isRendering ? (
                    <div className="flex flex-col items-center gap-2 text-center p-6">
                      <RefreshCw className="w-7 h-7 text-studio-accent animate-spin" />
                      <div className="text-xs font-semibold text-white">
                        Manim Community Edition is rendering &ldquo;{scene.name}&rdquo;...
                      </div>
                      <div className="text-[11px] text-studio-muted">
                        Executing safe Rust subprocess and encoding MP4 stream
                      </div>
                    </div>
                  ) : lastRenderResult?.videoDataUrl ? (
                    <video
                      key={lastRenderResult.outputVideoPath ?? lastRenderResult.elapsedMs}
                      src={lastRenderResult.videoDataUrl}
                      controls
                      autoPlay
                      loop
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : lastRenderResult ? (
                    <div className="max-w-md p-6 text-center space-y-3">
                      <div className="flex items-center justify-center gap-2 text-xs font-semibold">
                        {lastRenderResult.success ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-rose-400" />
                        )}
                        <span className="text-white">
                          {lastRenderResult.success
                            ? `Manim Script Compiled & Verified (${lastRenderResult.elapsedMs}ms)`
                            : `Manim Subprocess Exited with Code ${lastRenderResult.exitCode}`}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-sky-300 bg-studio-panel/80 border border-studio-border rounded px-2.5 py-1.5 break-all">
                        {lastRenderResult.outputVideoPath ?? lastRenderResult.scriptPath}
                      </div>
                      <p className="text-[11px] text-studio-muted leading-relaxed">
                        In Browser Preview mode, use <strong>Interactive Timeline</strong> for real-time 60fps playback, or run within the native Tauri desktop window to stream the encoded <code>.mp4</code> file directly.
                      </p>
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewSourceMode('timeline')}
                          className="px-3 py-1 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-xs text-studio-text"
                        >
                          Switch to Interactive Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setExportModalOpen(true)}
                          className="px-3 py-1 rounded bg-studio-accent hover:bg-studio-accentHover text-xs text-white font-medium"
                        >
                          Open Export Options
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-sm p-6 text-center space-y-3">
                      <Video className="w-8 h-8 text-studio-muted mx-auto" />
                      <div className="text-xs font-semibold text-white">
                        No Manim MP4 Render Cached Yet
                      </div>
                      <p className="text-[11px] text-studio-muted">
                        Click <strong>Refresh Preview (-ql)</strong> above to compile &ldquo;{scene.name}&rdquo; and execute Manim Community Edition.
                      </p>
                      <button
                        type="button"
                        onClick={handleRefreshManimPreview}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-studio-accent hover:bg-studio-accentHover text-white text-xs font-medium transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Render Low-Quality Preview (-ql)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
