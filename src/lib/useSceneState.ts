import { useSyncExternalStore } from 'react';
import { sceneState, stageAtLeast, subscribe, type Stage } from './sceneState';

export function useStage(): Stage {
  return useSyncExternalStore(subscribe, () => sceneState.stage);
}

/** True from the detonation on: hero text, nav and scroll come alive. */
export function useIntroDone(): boolean {
  return useSyncExternalStore(subscribe, () => stageAtLeast('bang'));
}

export function useFormation(): number {
  return useSyncExternalStore(subscribe, () => sceneState.formation);
}

export function useParticleCount(): number {
  return useSyncExternalStore(subscribe, () => sceneState.particles);
}
