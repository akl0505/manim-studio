import React from 'react';
import { Sliders, Sparkles, Plus, Trash2, ArrowUp, ArrowDown, Copy, Play } from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { useActiveScene } from '../../hooks/useActiveScene';
import {
  ANIMATION_CATALOG,
  RATE_FUNCTION_OPTIONS,
} from '../../features/animation/animationCatalog';
import { evaluateRateFunc } from '../../features/animation/timelineEvaluator';
import type { ManimAnimationType, ManimRateFunc } from '../../types';

export const InspectorPanel: React.FC = () => {
  const inspectorTab = useUIStore((s) => s.inspectorTab);
  const setInspectorTab = useUIStore((s) => s.setInspectorTab);

  const updateObjectProperties = useProjectStore((s) => s.updateObjectProperties);
  const renameObject = useProjectStore((s) => s.renameObject);
  const reorderObject = useProjectStore((s) => s.reorderObject);
  const addAnimationForObject = useProjectStore((s) => s.addAnimationForObject);
  const duplicateAnimationBlock = useProjectStore((s) => s.duplicateAnimationBlock);
  const updateAnimationBlock = useProjectStore((s) => s.updateAnimationBlock);
  const deleteAnimationBlock = useProjectStore((s) => s.deleteAnimationBlock);
  const setCurrentTime = useProjectStore((s) => s.setCurrentTime);

  const { scene, selectedObjects, primarySelectedObject, selectedAnimation } =
    useActiveScene();

  const props = primarySelectedObject?.properties;

  const handleMatrixSizeChange = (newRows: number, newCols: number) => {
    if (!primarySelectedObject || !props) return;
    const clampedRows = Math.max(1, Math.min(5, newRows));
    const clampedCols = Math.max(1, Math.min(5, newCols));
    const current = props.matrixEntries ?? [
      ['1', '0'],
      ['0', '1'],
    ];

    const updated: string[][] = Array.from({ length: clampedRows }, (_, r) =>
      Array.from({ length: clampedCols }, (__, c) => current[r]?.[c] ?? (r === c ? '1' : '0'))
    );

    updateObjectProperties(primarySelectedObject.id, {
      matrixRows: clampedRows,
      matrixCols: clampedCols,
      matrixEntries: updated,
    });
  };

  const handleMatrixCellChange = (rowIdx: number, colIdx: number, value: string) => {
    if (!primarySelectedObject || !props?.matrixEntries) return;
    const next = props.matrixEntries.map((row, r) =>
      row.map((cell, c) => (r === rowIdx && c === colIdx ? value : cell))
    );
    updateObjectProperties(primarySelectedObject.id, { matrixEntries: next });
  };

  return (
    <aside className="h-full w-full bg-studio-panel border-l border-studio-border flex flex-col select-none overflow-hidden">
      {/* Inspector Header Tabs */}
      <div className="flex border-b border-studio-border bg-studio-bg/60 shrink-0">
        <button
          type="button"
          onClick={() => setInspectorTab('object')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium border-b-2 transition-colors ${
            inspectorTab === 'object'
              ? 'border-studio-accent text-white bg-studio-panel'
              : 'border-transparent text-studio-muted hover:text-studio-text'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Object</span>
        </button>
        <button
          type="button"
          onClick={() => setInspectorTab('animation')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium border-b-2 transition-colors ${
            inspectorTab === 'animation'
              ? 'border-studio-accent text-white bg-studio-panel'
              : 'border-transparent text-studio-muted hover:text-studio-text'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Animation</span>
        </button>
      </div>

      {/* OBJECT INSPECTOR */}
      {inspectorTab === 'object' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
          {!primarySelectedObject || !props ? (
            <div className="h-48 flex items-center justify-center text-center text-studio-subtle p-4">
              Select an object on the Canvas or in the Scene Tree to inspect and edit its Manim
              properties.
            </div>
          ) : (
            <>
              {/* Multi-Selection Banner */}
              {selectedObjects.length > 1 && (
                <div className="px-2.5 py-1.5 rounded bg-studio-accent/15 border border-studio-accent/40 text-[11px] text-studio-text flex items-center justify-between">
                  <span>{selectedObjects.length} objects selected</span>
                  <span className="text-[10px] text-studio-muted font-mono">
                    Primary: {primarySelectedObject.name}
                  </span>
                </div>
              )}

              {/* 1. Identity & Layer Z-Order */}
              <div className="space-y-2 pb-3 border-b border-studio-border">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Object Identity
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-studio-surface border border-studio-border font-mono text-[10px] text-studio-accent">
                      {primarySelectedObject.type}
                    </span>
                    <button
                      type="button"
                      onClick={() => reorderObject(primarySelectedObject.id, 'up')}
                      title="Bring Forward"
                      className="p-1 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-studio-muted hover:text-white"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderObject(primarySelectedObject.id, 'down')}
                      title="Send Backward"
                      className="p-1 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-studio-muted hover:text-white"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-studio-muted mb-1">Name</label>
                  <input
                    type="text"
                    value={primarySelectedObject.name}
                    onChange={(e) => renameObject(primarySelectedObject.id, e.target.value)}
                    className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
                  />
                </div>
              </div>

              {/* 2. Spatial Transform (X, Y, Z, Width, Height, Radius, Rotation, Scale) */}
              <div className="space-y-2.5 pb-3 border-b border-studio-border">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Transform (Manim Units)
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">Pos X</label>
                    <input
                      type="number"
                      step={0.1}
                      value={props.x}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          x: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">Pos Y</label>
                    <input
                      type="number"
                      step={0.1}
                      value={props.y}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          y: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">Pos Z</label>
                    <input
                      type="number"
                      step={0.1}
                      value={props.z}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          z: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">Width</label>
                    <input
                      type="number"
                      step={0.2}
                      min={0.1}
                      value={props.width}
                      onChange={(e) => {
                        const w = Math.max(0.1, Number(e.target.value));
                        updateObjectProperties(primarySelectedObject.id, {
                          width: w,
                          ...(primarySelectedObject.type === 'Circle' ||
                          primarySelectedObject.type === 'Dot'
                            ? { height: w, radius: Number((w / 2).toFixed(2)) }
                            : {}),
                        });
                      }}
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">Height</label>
                    <input
                      type="number"
                      step={0.2}
                      min={0.1}
                      value={props.height}
                      onChange={(e) => {
                        const h = Math.max(0.1, Number(e.target.value));
                        updateObjectProperties(primarySelectedObject.id, {
                          height: h,
                        });
                      }}
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">
                      Rotation (°)
                    </label>
                    <input
                      type="number"
                      step={5}
                      value={props.rotation}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          rotation: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                    />
                  </div>
                </div>

                {(props.radius !== undefined ||
                  primarySelectedObject.type === 'Circle' ||
                  primarySelectedObject.type === 'Dot' ||
                  primarySelectedObject.type === 'Arc' ||
                  primarySelectedObject.type === 'Angle') && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">Radius</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.05}
                        value={props.radius ?? props.width / 2}
                        onChange={(e) => {
                          const r = Math.max(0.05, Number(e.target.value));
                          updateObjectProperties(primarySelectedObject.id, {
                            radius: r,
                            width: Number((r * 2).toFixed(2)),
                            height: Number((r * 2).toFixed(2)),
                          });
                        }}
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">Scale X</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={props.scaleX}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            scaleX: Math.max(0.1, Number(e.target.value)),
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">Scale Y</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.1}
                        value={props.scaleY}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            scaleY: Math.max(0.1, Number(e.target.value)),
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Style & Appearance */}
              <div className="space-y-2.5 pb-3 border-b border-studio-border">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Style &amp; Appearance
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">
                      Fill Color
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={props.fillColor}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            fillColor: e.target.value,
                          })
                        }
                        className="w-6 h-6 rounded bg-transparent border border-studio-border cursor-pointer"
                      />
                      <input
                        type="text"
                        value={props.fillColor}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            fillColor: e.target.value,
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-[11px] font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">
                      Fill Opacity ({props.fillOpacity})
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={props.fillOpacity}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          fillOpacity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-studio-accent mt-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">
                      Stroke Color
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={props.strokeColor}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            strokeColor: e.target.value,
                          })
                        }
                        className="w-6 h-6 rounded bg-transparent border border-studio-border cursor-pointer"
                      />
                      <input
                        type="text"
                        value={props.strokeColor}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            strokeColor: e.target.value,
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-[11px] font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-0.5">
                      Stroke Width
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={props.strokeWidth}
                      onChange={(e) =>
                        updateObjectProperties(primarySelectedObject.id, {
                          strokeWidth: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Specialized Geometry Controls (Polygon / Arc / Angle / Line Endpoints) */}
              {(primarySelectedObject.type === 'Polygon' ||
                primarySelectedObject.type === 'Arc' ||
                primarySelectedObject.type === 'Angle' ||
                props.startPoint !== undefined) && (
                <div className="space-y-2.5 pb-3 border-b border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Geometry Parameters
                  </div>

                  {primarySelectedObject.type === 'Polygon' && (
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">
                        Polygon Sides ({props.sides ?? 6})
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={24}
                        step={1}
                        value={props.sides ?? 6}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            sides: Math.max(3, Math.min(24, Number(e.target.value))),
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  )}

                  {(primarySelectedObject.type === 'Arc' ||
                    primarySelectedObject.type === 'Angle') && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          Start Angle (°)
                        </label>
                        <input
                          type="number"
                          step={15}
                          value={props.startAngle ?? 0}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              startAngle: Number(e.target.value),
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          Sweep Angle (°)
                        </label>
                        <input
                          type="number"
                          step={15}
                          value={props.arcAngle ?? 90}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              arcAngle: Number(e.target.value),
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {props.startPoint && props.endPoint && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            Start X
                          </label>
                          <input
                            type="number"
                            step={0.25}
                            value={props.startPoint.x}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                startPoint: {
                                  ...props.startPoint!,
                                  x: Number(e.target.value),
                                },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            Start Y
                          </label>
                          <input
                            type="number"
                            step={0.25}
                            value={props.startPoint.y}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                startPoint: {
                                  ...props.startPoint!,
                                  y: Number(e.target.value),
                                },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            End X
                          </label>
                          <input
                            type="number"
                            step={0.25}
                            value={props.endPoint.x}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                endPoint: {
                                  ...props.endPoint!,
                                  x: Number(e.target.value),
                                },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            End Y
                          </label>
                          <input
                            type="number"
                            step={0.25}
                            value={props.endPoint.y}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                endPoint: {
                                  ...props.endPoint!,
                                  y: Number(e.target.value),
                                },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. Coordinate Systems & Axes (Axes, CoordinatePlane, NumberPlane, NumberLine) */}
              {(primarySelectedObject.type === 'Axes' ||
                primarySelectedObject.type === 'CoordinatePlane' ||
                primarySelectedObject.type === 'NumberPlane' ||
                primarySelectedObject.type === 'NumberLine') &&
                props.xRange && (
                  <div className="space-y-2.5 pb-3 border-b border-studio-border">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                      Coordinate Ranges &amp; Ticks
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          X Min
                        </label>
                        <input
                          type="number"
                          step={1}
                          value={props.xRange.min}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              xRange: { ...props.xRange!, min: Number(e.target.value) },
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          X Max
                        </label>
                        <input
                          type="number"
                          step={1}
                          value={props.xRange.max}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              xRange: { ...props.xRange!, max: Number(e.target.value) },
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          X Step
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          min={0.25}
                          value={props.xRange.step}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              xRange: {
                                ...props.xRange!,
                                step: Math.max(0.25, Number(e.target.value)),
                              },
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                    </div>

                    {props.yRange && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            Y Min
                          </label>
                          <input
                            type="number"
                            step={1}
                            value={props.yRange.min}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                yRange: { ...props.yRange!, min: Number(e.target.value) },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            Y Max
                          </label>
                          <input
                            type="number"
                            step={1}
                            value={props.yRange.max}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                yRange: { ...props.yRange!, max: Number(e.target.value) },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-studio-subtle mb-0.5">
                            Y Step
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            min={0.25}
                            value={props.yRange.step}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                yRange: {
                                  ...props.yRange!,
                                  step: Math.max(0.25, Number(e.target.value)),
                                },
                              })
                            }
                            className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-studio-text">
                        <input
                          type="checkbox"
                          checked={Boolean(props.showNumbers)}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              showNumbers: e.target.checked,
                            })
                          }
                          className="rounded accent-studio-accent"
                        />
                        <span>Numbers</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-studio-text">
                        <input
                          type="checkbox"
                          checked={Boolean(props.showTips)}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              showTips: e.target.checked,
                            })
                          }
                          className="rounded accent-studio-accent"
                        />
                        <span>Arrow Tips</span>
                      </label>
                      {primarySelectedObject.type !== 'NumberLine' && (
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-studio-text">
                          <input
                            type="checkbox"
                            checked={Boolean(props.showGrid)}
                            onChange={(e) =>
                              updateObjectProperties(primarySelectedObject.id, {
                                showGrid: e.target.checked,
                              })
                            }
                            className="rounded accent-studio-accent"
                          />
                          <span>Grid</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

              {/* 6. Interactive 2D Matrix Editor */}
              {primarySelectedObject.type === 'Matrix' && (
                <div className="space-y-2.5 pb-3 border-b border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Matrix Entries
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">Rows</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={props.matrixRows ?? 2}
                        onChange={(e) =>
                          handleMatrixSizeChange(Number(e.target.value), props.matrixCols ?? 2)
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">Columns</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={props.matrixCols ?? 2}
                        onChange={(e) =>
                          handleMatrixSizeChange(props.matrixRows ?? 2, Number(e.target.value))
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {(props.matrixEntries ?? []).map((row, rIdx) => (
                      <div key={rIdx} className="flex items-center gap-1.5">
                        {row.map((cell, cIdx) => (
                          <input
                            key={`${rIdx}_${cIdx}`}
                            type="text"
                            value={cell}
                            onChange={(e) => handleMatrixCellChange(rIdx, cIdx, e.target.value)}
                            className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-center font-mono text-xs text-studio-text focus:border-studio-accent focus:outline-none"
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7. Function Graph & Parametric Curve Formulas */}
              {(primarySelectedObject.type === 'FunctionGraph' ||
                primarySelectedObject.type === 'ParametricCurve') && (
                <div className="space-y-2.5 pb-3 border-b border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Curve Equation
                  </div>

                  {primarySelectedObject.type === 'FunctionGraph' && (
                    <>
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-1">
                          Function y = f(x)
                        </label>
                        <input
                          type="text"
                          value={props.functionExpression ?? 'np.sin(x)'}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              functionExpression: e.target.value,
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {['np.sin(x)', 'np.cos(x)', '0.25 * x^2 - 1', '0.15 * x^3 - x', 'np.exp(-x^2)'].map(
                          (preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                updateObjectProperties(primarySelectedObject.id, {
                                  functionExpression: preset,
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border font-mono text-[10px] text-studio-muted hover:text-white"
                            >
                              {preset}
                            </button>
                          )
                        )}
                      </div>
                    </>
                  )}

                  {primarySelectedObject.type === 'ParametricCurve' && (
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          x(t) Expression
                        </label>
                        <input
                          type="text"
                          value={props.parametricX ?? '2 * np.cos(t)'}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              parametricX: e.target.value,
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          y(t) Expression
                        </label>
                        <input
                          type="text"
                          value={props.parametricY ?? 'np.sin(2 * t)'}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              parametricY: e.target.value,
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono text-studio-text"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 8. Content: Text / LaTeX & Typography */}
              {(props.latexContent !== undefined || props.textContent !== undefined) && (
                <div className="space-y-2.5 pb-3 border-b border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Typography &amp; LaTeX
                  </div>

                  {props.latexContent !== undefined && (
                    <div className="space-y-1.5">
                      <label className="block text-[10px] text-studio-subtle">
                        LaTeX Expression
                      </label>
                      <textarea
                        rows={2}
                        value={props.latexContent}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            latexContent: e.target.value,
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded p-2 text-xs font-mono text-studio-text focus:outline-none focus:border-studio-accent"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: 'Fraction', tex: '\\frac{a}{b}' },
                          { label: 'Integral', tex: '\\int_{0}^{\\infty} f(x) dx' },
                          { label: 'Sum', tex: '\\sum_{n=1}^{\\infty} \\frac{1}{n^2}' },
                          { label: 'Sqrt', tex: '\\sqrt{x^2 + y^2}' },
                        ].map((snip) => (
                          <button
                            key={snip.label}
                            type="button"
                            onClick={() =>
                              updateObjectProperties(primarySelectedObject.id, {
                                latexContent: snip.tex,
                              })
                            }
                            className="px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-[10px] text-studio-muted hover:text-white"
                          >
                            +{snip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {props.textContent !== undefined && (
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-1">
                        Text Content
                      </label>
                      <textarea
                        rows={2}
                        value={props.textContent}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            textContent: e.target.value,
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded p-2 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">
                        Font Size
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={144}
                        step={2}
                        value={props.fontSize ?? 36}
                        onChange={(e) =>
                          updateObjectProperties(primarySelectedObject.id, {
                            fontSize: Math.max(10, Number(e.target.value)),
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    {props.fontFamily !== undefined && (
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-0.5">
                          Font Family
                        </label>
                        <select
                          value={props.fontFamily}
                          onChange={(e) =>
                            updateObjectProperties(primarySelectedObject.id, {
                              fontFamily: e.target.value,
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs"
                        >
                          <option value="Inter">Inter (Sans)</option>
                          <option value="Georgia">Georgia (Serif)</option>
                          <option value="JetBrains Mono">JetBrains Mono</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 9. Quick Add Animation to Timeline */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Add Animation to Timeline
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ANIMATION_CATALOG.map((anim) => (
                    <button
                      key={anim.type}
                      type="button"
                      onClick={() => {
                        addAnimationForObject(primarySelectedObject.id, anim.type);
                        setInspectorTab('animation');
                      }}
                      title={anim.description}
                      className="flex items-center justify-between px-2 py-1.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-left transition-colors"
                    >
                      <span className="text-[11px] font-medium text-studio-text truncate">
                        {anim.label}
                      </span>
                      <Plus className="w-3 h-3 text-studio-accent shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ANIMATION INSPECTOR */}
      {inspectorTab === 'animation' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
          {!selectedAnimation ? (
            <div className="h-48 flex items-center justify-center text-center text-studio-subtle p-4">
              Select an animation block on the Timeline to configure its timing, rate function, and
              Manim parameters.
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Header & Actions */}
              <div className="flex items-center justify-between pb-2.5 border-b border-studio-border">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Animation Inspector
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentTime(selectedAnimation.startTime)}
                    title="Jump Playhead to Animation Start"
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-studio-text text-[11px]"
                  >
                    <Play className="w-2.5 h-2.5 text-emerald-400" />
                    <span>Seek</span>
                  </button>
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
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[11px]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Block Label */}
              <div>
                <label className="block text-[10px] text-studio-subtle mb-1">
                  Animation Label
                </label>
                <input
                  type="text"
                  value={selectedAnimation.name}
                  onChange={(e) =>
                    updateAnimationBlock(selectedAnimation.id, { name: e.target.value })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs text-studio-text focus:outline-none focus:border-studio-accent"
                />
              </div>

              {/* Animation Type & Description */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-studio-subtle">Animation Type</label>
                <select
                  value={selectedAnimation.type}
                  onChange={(e) =>
                    updateAnimationBlock(selectedAnimation.id, {
                      type: e.target.value as ManimAnimationType,
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text"
                >
                  {ANIMATION_CATALOG.map((a) => (
                    <option key={a.type} value={a.type}>
                      {a.label} ({a.type})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-studio-muted leading-relaxed">
                  {
                    ANIMATION_CATALOG.find((a) => a.type === selectedAnimation.type)
                      ?.description
                  }
                </p>
              </div>

              {/* Target Object Selector */}
              <div>
                <label className="block text-[10px] text-studio-subtle mb-1">Target Object</label>
                <select
                  value={selectedAnimation.targetObjectId}
                  onChange={(e) => {
                    const newObjId = e.target.value;
                    const matchingTrack = scene.tracks.find((t) => t.objectId === newObjId);
                    updateAnimationBlock(selectedAnimation.id, {
                      targetObjectId: newObjId,
                      ...(matchingTrack ? { trackId: matchingTrack.id } : {}),
                    });
                  }}
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text"
                >
                  {scene.objects.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Timing: Start Time & Duration */}
              <div className="space-y-2 pt-2 border-t border-studio-border">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Timing &amp; Duration
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-1">
                      Start Time (s)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={selectedAnimation.startTime}
                      onChange={(e) =>
                        updateAnimationBlock(selectedAnimation.id, {
                          startTime: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-1">
                      Duration (s)
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={selectedAnimation.duration}
                      onChange={(e) =>
                        updateAnimationBlock(selectedAnimation.id, {
                          duration: Number(e.target.value),
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-studio-subtle mr-1">Presets:</span>
                  {[0.5, 1.0, 1.5, 2.0, 3.0].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() =>
                        updateAnimationBlock(selectedAnimation.id, { duration: dur })
                      }
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] border transition-colors ${
                        selectedAnimation.duration === dur
                          ? 'bg-studio-accent/20 border-studio-accent text-white'
                          : 'bg-studio-surface border-studio-border text-studio-muted hover:text-white'
                      }`}
                    >
                      {dur}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Rate / Easing Function + Curve Preview */}
              <div className="space-y-2 pt-2 border-t border-studio-border">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                  Rate / Easing Curve
                </label>
                <select
                  value={selectedAnimation.rateFunc}
                  onChange={(e) =>
                    updateAnimationBlock(selectedAnimation.id, {
                      rateFunc: e.target.value as ManimRateFunc,
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text"
                >
                  {RATE_FUNCTION_OPTIONS.map((rf) => (
                    <option key={rf.value} value={rf.value}>
                      {rf.label}
                    </option>
                  ))}
                </select>

                {/* Mini Easing Curve Plot */}
                <div className="h-14 w-full bg-studio-bg rounded border border-studio-border p-1.5 flex items-center justify-center">
                  <svg viewBox="0 0 120 40" className="w-full h-full overflow-visible">
                    <line x1={0} y1={36} x2={120} y2={36} stroke="#282e3a" strokeWidth={1} />
                    <line x1={0} y1={4} x2={120} y2={4} stroke="#282e3a" strokeWidth={0.5} strokeDasharray="2 2" />
                    <path
                      d={Array.from({ length: 33 }, (_, i) => {
                        const t = i / 32;
                        const y = evaluateRateFunc(selectedAnimation.rateFunc, t);
                        const px = t * 120;
                        const py = 36 - y * 32;
                        return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                      }).join(' ')}
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth={1.75}
                    />
                  </svg>
                </div>
              </div>

              {/* TYPE-SPECIFIC PARAMETERS */}
              {selectedAnimation.type === 'MoveTo' && (
                <div className="space-y-2 pt-2 border-t border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Move To Coordinates (Manim Units)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">
                        Target X
                      </label>
                      <input
                        type="number"
                        step={0.25}
                        value={selectedAnimation.parameters.targetX ?? 2}
                        onChange={(e) =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              targetX: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">
                        Target Y
                      </label>
                      <input
                        type="number"
                        step={0.25}
                        value={selectedAnimation.parameters.targetY ?? 0}
                        onChange={(e) =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              targetY: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-0.5">
                        Target Z
                      </label>
                      <input
                        type="number"
                        step={0.25}
                        value={selectedAnimation.parameters.targetZ ?? 0}
                        onChange={(e) =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              targetZ: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: 'Origin (0, 0)', x: 0, y: 0 },
                      { label: 'Left (-3, 0)', x: -3, y: 0 },
                      { label: 'Right (+3, 0)', x: 3, y: 0 },
                      { label: 'Top (0, +2.5)', x: 0, y: 2.5 },
                      { label: 'Bottom (0, -2.5)', x: 0, y: -2.5 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              targetX: preset.x,
                              targetY: preset.y,
                              targetZ: 0,
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border text-[10px] text-studio-muted hover:text-white"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedAnimation.type === 'Rotate' && (
                <div className="space-y-2 pt-2 border-t border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Rotation Parameters
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-1">
                      Angle (Degrees)
                    </label>
                    <input
                      type="number"
                      step={15}
                      value={selectedAnimation.parameters.angleDegrees ?? 90}
                      onChange={(e) =>
                        updateAnimationBlock(selectedAnimation.id, {
                          parameters: {
                            ...selectedAnimation.parameters,
                            angleDegrees: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[-180, -90, 45, 90, 180, 360].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              angleDegrees: deg,
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border font-mono text-[10px] text-studio-muted hover:text-white"
                      >
                        {deg > 0 ? `+${deg}°` : `${deg}°`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedAnimation.type === 'Scale' && (
                <div className="space-y-2 pt-2 border-t border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Scale Parameters
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-1">
                      Scale Multiplier
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      max={10}
                      step={0.1}
                      value={selectedAnimation.parameters.scaleFactor ?? 1.5}
                      onChange={(e) =>
                        updateAnimationBlock(selectedAnimation.id, {
                          parameters: {
                            ...selectedAnimation.parameters,
                            scaleFactor: Math.max(0.1, Number(e.target.value)),
                          },
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[0.5, 0.75, 1.25, 1.5, 2.0, 3.0].map((factor) => (
                      <button
                        key={factor}
                        type="button"
                        onClick={() =>
                          updateAnimationBlock(selectedAnimation.id, {
                            parameters: {
                              ...selectedAnimation.parameters,
                              scaleFactor: factor,
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-studio-surface hover:bg-studio-elevated border border-studio-border font-mono text-[10px] text-studio-muted hover:text-white"
                      >
                        {factor}×
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedAnimation.type === 'Transform' && (
                <div className="space-y-2 pt-2 border-t border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Transform Target Morph
                  </div>
                  <div>
                    <label className="block text-[10px] text-studio-subtle mb-1">
                      Morph Into Object
                    </label>
                    <select
                      value={selectedAnimation.parameters.targetObjectId ?? ''}
                      onChange={(e) =>
                        updateAnimationBlock(selectedAnimation.id, {
                          parameters: {
                            ...selectedAnimation.parameters,
                            targetObjectId: e.target.value || undefined,
                          },
                        })
                      }
                      className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text"
                    >
                      <option value="">(Default Morph Style)</option>
                      {scene.objects
                        .filter((o) => o.id !== selectedAnimation.targetObjectId)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.type})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}

              {(selectedAnimation.type === 'Indicate' ||
                selectedAnimation.type === 'Circumscribe') && (
                <div className="space-y-2 pt-2 border-t border-studio-border">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Emphasis Styling
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-studio-subtle mb-1">
                        Highlight Color
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={selectedAnimation.parameters.highlightColor ?? '#facc15'}
                          onChange={(e) =>
                            updateAnimationBlock(selectedAnimation.id, {
                              parameters: {
                                ...selectedAnimation.parameters,
                                highlightColor: e.target.value,
                              },
                            })
                          }
                          className="w-6 h-6 rounded bg-transparent border border-studio-border cursor-pointer"
                        />
                        <input
                          type="text"
                          value={selectedAnimation.parameters.highlightColor ?? '#facc15'}
                          onChange={(e) =>
                            updateAnimationBlock(selectedAnimation.id, {
                              parameters: {
                                ...selectedAnimation.parameters,
                                highlightColor: e.target.value,
                              },
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-[11px] font-mono"
                        />
                      </div>
                    </div>

                    {selectedAnimation.type === 'Indicate' && (
                      <div>
                        <label className="block text-[10px] text-studio-subtle mb-1">
                          Pulse Scale Factor
                        </label>
                        <input
                          type="number"
                          min={1.05}
                          max={3.0}
                          step={0.05}
                          value={selectedAnimation.parameters.indicateScaleFactor ?? 1.25}
                          onChange={(e) =>
                            updateAnimationBlock(selectedAnimation.id, {
                              parameters: {
                                ...selectedAnimation.parameters,
                                indicateScaleFactor: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-xs font-mono"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
