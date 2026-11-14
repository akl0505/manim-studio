import { useMemo } from 'react';
import { useProjectStore } from '../stores';
import type { AnimationBlock, SceneModel, SceneObject } from '../types';

export interface ActiveSceneSnapshot {
  scene: SceneModel;
  selectedObjects: SceneObject[];
  primarySelectedObject: SceneObject | null;
  selectedAnimation: AnimationBlock | null;
}

export function useActiveScene(): ActiveSceneSnapshot {
  const project = useProjectStore((s) => s.project);
  const selectedObjectIds = useProjectStore((s) => s.selectedObjectIds);
  const selectedAnimationId = useProjectStore((s) => s.selectedAnimationId);

  return useMemo(() => {
    const activeScene =
      project.scenes.find((s) => s.id === project.activeSceneId) ?? project.scenes[0];

    if (!activeScene) {
      throw new Error('Invariant violation: Project must have at least one scene.');
    }

    const selectedObjects = activeScene.objects.filter((obj) =>
      selectedObjectIds.includes(obj.id)
    );
    const primarySelectedObject = selectedObjects[0] ?? null;
    const selectedAnimation =
      activeScene.animations.find((anim) => anim.id === selectedAnimationId) ?? null;

    return {
      scene: activeScene,
      selectedObjects,
      primarySelectedObject,
      selectedAnimation,
    };
  }, [project, selectedObjectIds, selectedAnimationId]);
}
