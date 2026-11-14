import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Clock,
  Terminal,
  ZoomIn,
  ZoomOut,
  Trash2,
  Copy,
  Plus,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Magnet,
  Code2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { useActiveScene } from '../../hooks/useActiveScene';
import { ANIMATION_CATALOG } from '../../features/animation/animationCatalog';
import { compileSceneToManimPreview } from '../../features/renderer/manimCompiler';
import { diagnoseEnvironment } from '../../features/renderer/tauriBridge';
import type { AnimationBlock, ManimAnimationType } from '../../types';

type TimelineDragState =
  | {
      mode: 'scrub';
    }
  | {
      mode: 'move_block';
      animationId: string;
      startClientX: number;
      initialStartTime: number;
      duration: number;
    }
  | {
      mode: 'resize_left';
      animationId: string;
      startClientX: number;
      initialStartTime: number;
      initialDuration: number;
    }
  | {
      mode: 'resize_right';
      animationId: string;
      startClientX: number;
      initialStartTime: number;
      initialDuration: number;
    };

const SNAP_TIME_THRESHOLD_SEC = 0.08;

export const TimelinePanel: React.FC = () => {
  const bottomTab = useUIStore((s) => s.bottomPanelTab);
  const setBottomTab = useUIStore((s) => s.setBottomPanelTab);
  const pxPerSec = useUIStore((s) => s.timelineZoomPxPerSec);
  const setTimelineZoom = useUIStore((s) => s.setTimelineZoom);
  const setInspectorTab = useUIStore((s) => s.setInspectorTab);

  const currentTime = useProjectStore((s) => s.currentTime);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const setCurrentTime = useProjectStore((s) => s.setCurrentTime);
  const setIsPlaying = useProjectStore((s) => s.setIsPlaying);
  const selectedObjectIds = useProjectStore((s) => s.selectedObjectIds);
  const selectedAnimationId = useProjectStore((s) => s.selectedAnimationId);
  const selectAnimation = useProjectStore((s) => s.selectAnimation);
  const selectObject = useProjectStore((s) => s.selectObject);

  const toggleTrackMute = useProjectStore((s) => s.toggleTrackMute);
  const toggleTrackLock = useProjectStore((s) => s.toggleTrackLock);
  const addAnimationForObject = useProjectStore((s) => s.addAnimationForObject);
  const duplicateAnimationBlock = useProjectStore((s) => s.duplicateAnimationBlock);
  const updateAnimationBlock = useProjectStore((s) => s.updateAnimationBlock);
  const deleteAnimationBlock = useProjectStore((s) => s.deleteAnimationBlock);

  const renderLogs = useProjectStore((s) => s.renderLogs);
  const clearRenderLogs = useProjectStore((s) => s.clearRenderLogs);
  const project = useProjectStore((s) => s.project);
  const envDiag = useProjectStore((s) => s.environmentDiagnostics);
  const setEnvDiag = useProjectStore((s) => s.setEnvironmentDiagnostics);
  const appendRenderLog = useProjectStore((s) => s.appendRenderLog);

  const { scene, primarySelectedObject, selectedAnimation } = useActiveScene();

  const compiledManimScript = useMemo(
    () => compileSceneToManimPreview(scene, project.settings),
    [scene, project.settings]
  );

  const handleRefreshDiagnostics = async () => {
    try {
      const diag = await diagnoseEnvironment();
      setEnvDiag(diag);
      appendRenderLog(
        'info',
        `Environment check complete: Manim=${diag.manimVersion ?? 'N/A'}, Python=${diag.pythonVersion ?? 'N/A'}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendRenderLog('error', `Diagnostics failed: ${msg}`);
    }
  };

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [quickAnimType, setQuickAnimType] = useState<ManimAnimationType>('Create');
  const [dragState, setDragState] = useState<TimelineDragState | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'info' | 'stdout' | 'error'>('all');
  const lanesContainerRef = useRef<HTMLDivElement | null>(null);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return renderLogs;
    if (logFilter === 'error') {
      return renderLogs.filter((l) => l.level === 'error' || l.level === 'stderr' || l.level === 'warn');
    }
    return renderLogs.filter((l) => l.level === logFilter);
  }, [renderLogs, logFilter]);

  const totalSeconds = Math.max(8, Math.ceil(scene.duration + 1));
  const timelineWidthPx = totalSeconds * pxPerSec;

  const clientXToTime = (clientX: number): number => {
    const container = lanesContainerRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const offsetX = clientX - rect.left + container.scrollLeft;
    return Math.max(0, Math.min(scene.duration, Number((offsetX / pxPerSec).toFixed(2))));
  };

  const snapTimeValue = (rawTime: number, excludeAnimId?: string): number => {
    let result = Math.max(0, rawTime);
    if (!snapEnabled) {
      return Number(result.toFixed(2));
    }

    // Snap to playhead or other animation block boundaries first
    const snapTargets: number[] = [0, currentTime, scene.duration];
    for (const anim of scene.animations) {
      if (anim.id === excludeAnimId) continue;
      snapTargets.push(anim.startTime, anim.startTime + anim.duration);
    }

    for (const target of snapTargets) {
      if (Math.abs(result - target) <= SNAP_TIME_THRESHOLD_SEC) {
        return Number(target.toFixed(2));
      }
    }

    // Otherwise snap to 0.1s grid
    return Number((Math.round(result * 10) / 10).toFixed(2));
  };

  // Global mouse move / up listeners for scrubbing, block dragging, and edge resizing
  useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (dragState.mode === 'scrub') {
        const t = clientXToTime(e.clientX);
        setCurrentTime(snapEnabled ? Math.round(t * 20) / 20 : t);
        return;
      }

      const deltaSec = (e.clientX - dragState.startClientX) / pxPerSec;

      if (dragState.mode === 'move_block') {
        const rawStart = Math.max(0, dragState.initialStartTime + deltaSec);
        const snappedStart = snapTimeValue(rawStart, dragState.animationId);
        updateAnimationBlock(dragState.animationId, { startTime: snappedStart });
        return;
      }

      if (dragState.mode === 'resize_left') {
        const endTime = dragState.initialStartTime + dragState.initialDuration;
        const maxStart = Math.max(0, endTime - 0.1);
        const rawStart = Math.max(0, Math.min(maxStart, dragState.initialStartTime + deltaSec));
        const snappedStart = Math.min(maxStart, snapTimeValue(rawStart, dragState.animationId));
        const nextDuration = Math.max(0.1, Number((endTime - snappedStart).toFixed(2)));
        updateAnimationBlock(dragState.animationId, {
          startTime: snappedStart,
          duration: nextDuration,
        });
        return;
      }

      if (dragState.mode === 'resize_right') {
        const rawEnd = Math.max(
          dragState.initialStartTime + 0.1,
          dragState.initialStartTime + dragState.initialDuration + deltaSec
        );
        const snappedEnd = snapTimeValue(rawEnd, dragState.animationId);
        const nextDuration = Math.max(
          0.1,
          Number((snappedEnd - dragState.initialStartTime).toFixed(2))
        );
        updateAnimationBlock(dragState.animationId, { duration: nextDuration });
      }
    };

    const handleMouseUp = () => {
      setDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  });

  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsPlaying(false);
    const t = clientXToTime(e.clientX);
    setCurrentTime(t);
    setDragState({ mode: 'scrub' });
  };

  const handleBlockMouseDown = (e: React.MouseEvent, block: AnimationBlock, locked: boolean) => {
    e.stopPropagation();
    selectAnimation(block.id);
    selectObject(block.targetObjectId);
    setInspectorTab('animation');

    if (locked) return;

    setDragState({
      mode: 'move_block',
      animationId: block.id,
      startClientX: e.clientX,
      initialStartTime: block.startTime,
      duration: block.duration,
    });
  };

  const handleResizeLeftMouseDown = (
    e: React.MouseEvent,
    block: AnimationBlock,
    locked: boolean
  ) => {
    e.stopPropagation();
    selectAnimation(block.id);
    setInspectorTab('animation');
    if (locked) return;

    setDragState({
      mode: 'resize_left',
      animationId: block.id,
      startClientX: e.clientX,
      initialStartTime: block.startTime,
      initialDuration: block.duration,
    });
  };

  const handleResizeRightMouseDown = (
    e: React.MouseEvent,
    block: AnimationBlock,
    locked: boolean
  ) => {
    e.stopPropagation();
    selectAnimation(block.id);
    setInspectorTab('animation');
    if (locked) return;

    setDragState({
      mode: 'resize_right',
      animationId: block.id,
      startClientX: e.clientX,
      initialStartTime: block.startTime,
      initialDuration: block.duration,
    });
  };

  return (
    <section className="h-full w-full bg-studio-panel border-t border-studio-border flex flex-col select-none overflow-hidden">
      {/* Timeline Top Control Bar */}
      <div className="h-9 bg-studio-bg/70 border-b border-studio-border px-3 flex items-center justify-between text-xs shrink-0">
        {/* Left: Mode Tabs & Playback Transport Controls */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBottomTab('timeline')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                bottomTab === 'timeline'
                  ? 'bg-studio-elevated text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-studio-accent" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('manim')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                bottomTab === 'manim'
                  ? 'bg-studio-elevated text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Manim Engine</span>
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('logs')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                bottomTab === 'logs'
                  ? 'bg-studio-elevated text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              <span>Render Logs ({renderLogs.length})</span>
            </button>
          </div>

          <div className="h-4 w-px bg-studio-border" />

          {/* Transport Controls */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(0);
              }}
              title="Jump to Start (0.00s)"
              className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.max(0, currentTime - 0.1));
              }}
              title="Step Back (-0.10s)"
              className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
            >
              <StepBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              title={isPlaying ? 'Pause' : 'Play Timeline'}
              className="p-1 mx-0.5 rounded bg-studio-accent hover:bg-studio-accentHover text-white shadow-sm"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(Math.min(scene.duration, currentTime + 0.1));
              }}
              title="Step Forward (+0.10s)"
              className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
            >
              <StepForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentTime(scene.duration);
              }}
              title={`Jump to End (${scene.duration.toFixed(1)}s)`}
              className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <span className="font-mono text-[11px] text-studio-text ml-2 px-1.5 py-0.5 rounded bg-studio-surface border border-studio-border">
              {currentTime.toFixed(2)}s{' '}
              <span className="text-studio-subtle">/ {scene.duration.toFixed(1)}s</span>
            </span>
          </div>

          {/* Quick Add Animation to Selected Object */}
          {bottomTab === 'timeline' && primarySelectedObject && (
            <>
              <div className="h-4 w-px bg-studio-border" />
              <div className="flex items-center gap-1">
                <select
                  value={quickAnimType}
                  onChange={(e) => setQuickAnimType(e.target.value as ManimAnimationType)}
                  className="bg-studio-surface border border-studio-border rounded px-1.5 py-0.5 text-[11px] text-studio-text"
                >
                  {ANIMATION_CATALOG.map((a) => (
                    <option key={a.type} value={a.type}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    addAnimationForObject(
                      primarySelectedObject.id,
                      quickAnimType,
                      currentTime
                    );
                    setInspectorTab('animation');
                  }}
                  title={`Add ${quickAnimType} to "${primarySelectedObject.name}" at playhead (${currentTime.toFixed(2)}s)`}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-[11px] text-studio-text"
                >
                  <Plus className="w-3 h-3 text-studio-accent" />
                  <span>Add at Playhead</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: Selected Block Actions, Snap & Timeline Zoom */}
        {bottomTab === 'timeline' ? (
          <div className="flex items-center gap-2">
            {selectedAnimation && (
              <div className="flex items-center gap-1 mr-1">
                <span className="text-[10px] font-mono text-studio-muted hidden xl:inline">
                  {selectedAnimation.type}: {selectedAnimation.startTime.toFixed(2)}s →{' '}
                  {(selectedAnimation.startTime + selectedAnimation.duration).toFixed(2)}s
                </span>
                <button
                  type="button"
                  onClick={() => duplicateAnimationBlock(selectedAnimation.id)}
                  title="Duplicate Animation Block"
                  className="p-1 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-studio-muted hover:text-white"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteAnimationBlock(selectedAnimation.id)}
                  title="Delete Animation Block"
                  className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                <div className="h-4 w-px bg-studio-border mx-1" />
              </div>
            )}

            <button
              type="button"
              onClick={() => setSnapEnabled(!snapEnabled)}
              title="Toggle Timeline Snap (0.1s & Block Edges)"
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-colors ${
                snapEnabled
                  ? 'bg-studio-accent/15 border-studio-accent/50 text-studio-accent'
                  : 'bg-studio-surface border-studio-border text-studio-muted'
              }`}
            >
              <Magnet className="w-3 h-3" />
              <span>Snap</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTimelineZoom(pxPerSec - 15)}
                title="Zoom Out Timeline"
                className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[10px] text-studio-subtle w-14 text-center">
                {pxPerSec}px/s
              </span>
              <button
                type="button"
                onClick={() => setTimelineZoom(pxPerSec + 15)}
                title="Zoom In Timeline"
                className="p-1 rounded hover:bg-studio-surface text-studio-muted hover:text-white"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {bottomTab === 'logs' && (
              <>
                <div className="flex items-center bg-studio-bg p-0.5 rounded border border-studio-border text-[10px]">
                  {(['all', 'info', 'stdout', 'error'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLogFilter(lvl)}
                      className={`px-1.5 py-0.5 rounded uppercase transition-colors ${
                        logFilter === lvl
                          ? 'bg-studio-elevated text-white font-semibold'
                          : 'text-studio-muted hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = filteredLogs
                      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
                      .join('\n');
                    void navigator.clipboard?.writeText(text);
                    appendRenderLog('info', 'Copied render logs to clipboard.');
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated text-[11px] text-studio-muted hover:text-white border border-studio-border"
                >
                  <Copy className="w-3 h-3 text-sky-400" />
                  <span>Copy</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={clearRenderLogs}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated text-[11px] text-studio-muted hover:text-white border border-studio-border"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear Logs</span>
            </button>
          </div>
        )}
      </div>

      {/* TIMELINE TRACKS & RULER */}
      {bottomTab === 'timeline' && (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Track Headers */}
          <div className="w-60 border-r border-studio-border bg-studio-panel flex flex-col shrink-0">
            <div className="h-6 border-b border-studio-border px-2.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-studio-subtle">
              <span>Scene Tracks ({scene.tracks.length})</span>
              <span>Controls</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-studio-border/60">
              {scene.tracks.map((track) => {
                const isObjSelected = selectedObjectIds.includes(track.objectId);
                const targetObj = scene.objects.find((o) => o.id === track.objectId);
                return (
                  <div
                    key={track.id}
                    onClick={() => selectObject(track.objectId)}
                    className={`h-9 px-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isObjSelected
                        ? 'bg-studio-accent/15 text-white'
                        : 'hover:bg-studio-surface text-studio-text'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            targetObj?.properties.strokeColor ?? '#3b82f6',
                        }}
                      />
                      <span
                        className={`truncate font-medium ${
                          track.muted ? 'line-through text-studio-subtle' : ''
                        }`}
                      >
                        {track.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const defaultType: ManimAnimationType =
                            targetObj?.category === 'mathematics' ||
                            targetObj?.category === 'text'
                              ? 'Write'
                              : 'Create';
                          addAnimationForObject(track.objectId, defaultType);
                          setInspectorTab('animation');
                        }}
                        disabled={track.locked}
                        title="Add Animation Block to Track"
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-studio-accent disabled:opacity-30"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTrackMute(track.id);
                        }}
                        title={track.muted ? 'Unmute Track' : 'Mute Track'}
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                      >
                        {track.muted ? (
                          <VolumeX className="w-3 h-3 text-rose-400" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTrackLock(track.id);
                        }}
                        title={track.locked ? 'Unlock Track' : 'Lock Track'}
                        className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-white"
                      >
                        {track.locked ? (
                          <Lock className="w-3 h-3 text-amber-400" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scrollable Ruler + Track Lanes */}
          <div
            ref={lanesContainerRef}
            className="flex-1 overflow-auto relative bg-[#101318]"
          >
            <div style={{ width: `${timelineWidthPx}px` }} className="min-h-full relative">
              {/* Time Ruler (Click or Drag to Scrub Playhead) */}
              <div
                onMouseDown={handleRulerMouseDown}
                className="h-6 border-b border-studio-border bg-studio-panel/95 sticky top-0 z-10 cursor-ew-resize flex items-end"
              >
                {Array.from({ length: totalSeconds * 4 + 1 }, (_, idx) => {
                  const sec = idx * 0.25;
                  const isMajor = idx % 4 === 0;
                  const isHalf = idx % 2 === 0;
                  if (!isMajor && !isHalf && pxPerSec < 60) return null;
                  return (
                    <div
                      key={idx}
                      style={{ left: `${sec * pxPerSec}px` }}
                      className={`absolute bottom-0 border-l ${
                        isMajor
                          ? 'top-0 border-studio-border pl-1 flex items-center'
                          : isHalf
                            ? 'h-2.5 border-studio-border/60'
                            : 'h-1.5 border-studio-border/40'
                      }`}
                    >
                      {isMajor && (
                        <span className="text-[10px] font-mono text-studio-subtle">
                          {sec}s
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Track Lanes */}
              <div className="divide-y divide-studio-border/40">
                {scene.tracks.map((track) => {
                  const blocks = scene.animations.filter((a) => a.trackId === track.id);
                  return (
                    <div
                      key={track.id}
                      onClick={() => selectObject(track.objectId)}
                      className={`h-9 relative ${
                        track.muted ? 'opacity-45 bg-black/30' : ''
                      }`}
                    >
                      {blocks.map((block) => {
                        const meta = ANIMATION_CATALOG.find((m) => m.type === block.type);
                        const isSelected = block.id === selectedAnimationId;
                        const leftPx = block.startTime * pxPerSec;
                        const widthPx = Math.max(24, block.duration * pxPerSec);
                        const baseColor = meta?.color ?? '#3b82f6';

                        return (
                          <div
                            key={block.id}
                            onMouseDown={(e) =>
                              handleBlockMouseDown(e, block, track.locked)
                            }
                            style={{
                              left: `${leftPx}px`,
                              width: `${widthPx}px`,
                              backgroundColor: `${baseColor}38`,
                              borderColor: isSelected ? '#ffffff' : baseColor,
                            }}
                            className={`absolute top-1 bottom-1 rounded border px-2 flex items-center justify-between transition-shadow overflow-hidden group ${
                              track.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
                            } ${isSelected ? 'ring-1 ring-white/80 z-10' : ''}`}
                          >
                            {/* Left Duration Resize Handle */}
                            {!track.locked && (
                              <div
                                onMouseDown={(e) =>
                                  handleResizeLeftMouseDown(e, block, track.locked)
                                }
                                title="Drag to trim Start Time"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 z-20"
                              />
                            )}

                            {/* Start Keyframe Diamond */}
                            <div className="w-1.5 h-1.5 rotate-45 bg-white/80 shrink-0 mr-1" />

                            <div className="flex items-center gap-1 min-w-0 flex-1">
                              <span className="text-[11px] font-semibold text-white truncate">
                                {block.type}
                              </span>
                              {widthPx > 95 && (
                                <span className="text-[9px] font-mono px-1 rounded bg-black/30 text-white/75 truncate">
                                  {block.rateFunc}
                                </span>
                              )}
                            </div>

                            <span className="text-[10px] font-mono text-white/90 ml-1 shrink-0">
                              {block.duration.toFixed(1)}s
                            </span>

                            {/* End Keyframe Diamond */}
                            <div className="w-1.5 h-1.5 rotate-45 bg-white/80 shrink-0 ml-1" />

                            {/* Right Duration Resize Handle */}
                            {!track.locked && (
                              <div
                                onMouseDown={(e) =>
                                  handleResizeRightMouseDown(e, block, track.locked)
                                }
                                title="Drag to resize Duration"
                                className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 z-20"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Scene End Boundary Line */}
              <div
                style={{ left: `${scene.duration * pxPerSec}px` }}
                className="absolute top-0 bottom-0 w-px border-l border-dashed border-rose-500/50 pointer-events-none"
              />

              {/* Playhead Line & Interactive Handle */}
              <div
                style={{ left: `${currentTime * pxPerSec}px` }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setIsPlaying(false);
                  setDragState({ mode: 'scrub' });
                }}
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 cursor-ew-resize z-30"
              >
                <div className="w-3 h-3 bg-amber-400 rotate-45 -translate-x-[5px] -translate-y-1 rounded-[1px] shadow" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MANIM ENGINE DIAGNOSTICS & COMPILER PREVIEW PANEL */}
      {bottomTab === 'manim' && (
        <div className="flex-1 flex min-h-0 overflow-hidden divide-x divide-studio-border bg-[#0b0d10]">
          {/* Left: Environment Diagnostics Card */}
          <div className="w-80 p-3 overflow-y-auto space-y-3 text-xs shrink-0 bg-studio-panel/60">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Environment Diagnostics
              </span>
              <button
                type="button"
                onClick={handleRefreshDiagnostics}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-[11px] text-studio-text"
              >
                <RefreshCw className="w-3 h-3 text-studio-accent" />
                <span>Probe</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="p-2 rounded bg-studio-surface border border-studio-border space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-studio-text">Manim Community</span>
                  {envDiag?.manimAvailable ? (
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                      <CheckCircle2 className="w-3 h-3" /> Ready
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] text-amber-400 font-mono">
                      <AlertCircle className="w-3 h-3" /> Missing
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono text-studio-muted truncate">
                  {envDiag?.manimVersion ?? 'Not probed yet'}
                </div>
                {envDiag?.manimPath && (
                  <div className="text-[10px] font-mono text-studio-subtle truncate">
                    {envDiag.manimPath}
                  </div>
                )}
              </div>

              <div className="p-2 rounded bg-studio-surface border border-studio-border space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-studio-text">Python Runtime</span>
                  {envDiag?.pythonAvailable ? (
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                      <CheckCircle2 className="w-3 h-3" /> Ready
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] text-amber-400 font-mono">
                      <AlertCircle className="w-3 h-3" /> Missing
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono text-studio-muted truncate">
                  {envDiag?.pythonVersion ?? 'Not probed yet'}
                </div>
              </div>

              <div className="p-2 rounded bg-studio-surface border border-studio-border flex items-center justify-between">
                <span className="text-studio-text">MP4 Video Encoder (PyAV/FFmpeg)</span>
                <span className="text-[10px] font-mono text-emerald-400">Available</span>
              </div>

              <div className="p-2 rounded bg-studio-surface border border-studio-border flex items-center justify-between">
                <span className="text-studio-text">LaTeX Engine</span>
                <span className="text-[10px] font-mono text-sky-400">
                  {envDiag?.latexAvailable ? 'pdflatex Active' : 'Pango Text Fallback'}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Read-Only Compiled Manim Scene Instructions */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <div className="h-7 px-3 border-b border-studio-border bg-studio-panel/80 flex items-center justify-between text-[11px] shrink-0">
              <span className="font-mono text-studio-muted">
                Compiled Renderer Instructions • <strong className="text-white">{scene.name}</strong> (Read-Only Intermediate Output)
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(compiledManimScript);
                  appendRenderLog('info', 'Copied compiled Manim scene script to clipboard.');
                }}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-[10px] text-studio-text"
              >
                <Copy className="w-2.5 h-2.5 text-sky-400" />
                <span>Copy Script</span>
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-3 font-mono text-[11px] text-emerald-300/90 leading-relaxed select-text">
              {compiledManimScript}
            </pre>
          </div>
        </div>
      )}

      {/* RENDER LOGS PANEL */}
      {bottomTab === 'logs' && (
        <div className="flex-1 overflow-y-auto p-3 font-mono text-xs bg-[#0b0d10] space-y-1 select-text">
          {filteredLogs.length === 0 ? (
            <div className="text-studio-subtle">No matching render logs recorded.</div>
          ) : (
            filteredLogs.map((entry) => (
              <div key={entry.id} className="flex items-start gap-2 leading-relaxed">
                <span className="text-studio-subtle shrink-0">
                  [{new Date(entry.timestamp).toLocaleTimeString()}]
                </span>
                <span
                  className={`uppercase text-[10px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                    entry.level === 'error' || entry.level === 'stderr'
                      ? 'bg-rose-500/20 text-rose-400'
                      : entry.level === 'warn'
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-sky-500/20 text-sky-400'
                  }`}
                >
                  {entry.level}
                </span>
                <span className="text-studio-text break-all">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
};
