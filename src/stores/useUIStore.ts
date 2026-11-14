import { create } from 'zustand';

export type LeftSidebarTab = 'library' | 'scenes' | 'explorer';
export type CenterViewportMode = 'canvas' | 'split' | 'preview';
export type BottomPanelTab = 'timeline' | 'manim' | 'logs';
export type InspectorTab = 'object' | 'animation' | 'scene';

export interface UIState {
  // Panel dimensions (in pixels)
  leftSidebarWidth: number;
  rightSidebarWidth: number;
  bottomPanelHeight: number;

  // Panel collapse states
  leftSidebarCollapsed: boolean;
  rightSidebarCollapsed: boolean;
  bottomPanelCollapsed: boolean;

  // Active tabs & modes
  leftSidebarTab: LeftSidebarTab;
  centerViewportMode: CenterViewportMode;
  bottomPanelTab: BottomPanelTab;
  inspectorTab: InspectorTab;

  // Modals
  projectSettingsModalOpen: boolean;
  exportModalOpen: boolean;
  shortcutsModalOpen: boolean;

  // Canvas viewport settings
  canvasZoom: number;
  canvasPanX: number;
  canvasPanY: number;
  showGrid: boolean;
  snapToGrid: boolean;
  gridStep: number;
  showAlignmentGuides: boolean;

  // Timeline settings
  timelineZoomPxPerSec: number;

  // Actions
  setLeftSidebarWidth: (width: number) => void;
  setRightSidebarWidth: (width: number) => void;
  setBottomPanelHeight: (height: number) => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleBottomPanel: () => void;
  setLeftSidebarTab: (tab: LeftSidebarTab) => void;
  setCenterViewportMode: (mode: CenterViewportMode) => void;
  setBottomPanelTab: (tab: BottomPanelTab) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setProjectSettingsModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setCanvasZoom: (zoom: number) => void;
  setCanvasPan: (panX: number, panY: number) => void;
  resetCanvasViewport: () => void;
  toggleShowGrid: () => void;
  toggleSnapToGrid: () => void;
  setTimelineZoom: (pxPerSec: number) => void;
}

export const useUIStore = create<UIState>((set) => ({
  leftSidebarWidth: 290,
  rightSidebarWidth: 320,
  bottomPanelHeight: 250,

  leftSidebarCollapsed: false,
  rightSidebarCollapsed: false,
  bottomPanelCollapsed: false,

  leftSidebarTab: 'library',
  centerViewportMode: 'canvas',
  bottomPanelTab: 'timeline',
  inspectorTab: 'object',

  projectSettingsModalOpen: false,
  exportModalOpen: false,
  shortcutsModalOpen: false,

  canvasZoom: 1.0,
  canvasPanX: 0,
  canvasPanY: 0,
  showGrid: true,
  snapToGrid: true,
  gridStep: 0.5,
  showAlignmentGuides: true,

  timelineZoomPxPerSec: 80,

  setLeftSidebarWidth: (width) =>
    set({ leftSidebarWidth: Math.max(220, Math.min(480, Math.round(width))) }),
  setRightSidebarWidth: (width) =>
    set({ rightSidebarWidth: Math.max(240, Math.min(520, Math.round(width))) }),
  setBottomPanelHeight: (height) =>
    set({ bottomPanelHeight: Math.max(150, Math.min(480, Math.round(height))) }),

  toggleLeftSidebar: () =>
    set((state) => ({ leftSidebarCollapsed: !state.leftSidebarCollapsed })),
  toggleRightSidebar: () =>
    set((state) => ({ rightSidebarCollapsed: !state.rightSidebarCollapsed })),
  toggleBottomPanel: () =>
    set((state) => ({ bottomPanelCollapsed: !state.bottomPanelCollapsed })),

  setLeftSidebarTab: (tab) => set({ leftSidebarTab: tab, leftSidebarCollapsed: false }),
  setCenterViewportMode: (mode) => set({ centerViewportMode: mode }),
  setBottomPanelTab: (tab) => set({ bottomPanelTab: tab, bottomPanelCollapsed: false }),
  setInspectorTab: (tab) => set({ inspectorTab: tab, rightSidebarCollapsed: false }),
  setProjectSettingsModalOpen: (open) => set({ projectSettingsModalOpen: open }),
  setExportModalOpen: (open) => set({ exportModalOpen: open }),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),

  setCanvasZoom: (zoom) =>
    set({ canvasZoom: Number(Math.max(0.25, Math.min(4.0, zoom)).toFixed(2)) }),
  setCanvasPan: (panX, panY) => set({ canvasPanX: Math.round(panX), canvasPanY: Math.round(panY) }),
  resetCanvasViewport: () => set({ canvasZoom: 1.0, canvasPanX: 0, canvasPanY: 0 }),

  toggleShowGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleSnapToGrid: () => set((state) => ({ snapToGrid: !state.snapToGrid })),
  setTimelineZoom: (pxPerSec) =>
    set({ timelineZoomPxPerSec: Math.max(30, Math.min(240, Math.round(pxPerSec))) }),
}));
