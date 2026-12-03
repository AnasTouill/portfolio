import { useSyncExternalStore } from 'react';
import { sceneState, subscribe } from './sceneState';

export function useIntroDone(): boolean {
  return useSyncExternalStore(subscribe, () => sceneState.introDone);
}

export function useSceneReady(): boolean {
  return useSyncExternalStore(subscribe, () => sceneState.ready);
}

export function useFormation(): number {
  return useSyncExternalStore(subscribe, () => sceneState.formation);
}

export function useParticleCount(): number {
  return useSyncExternalStore(subscribe, () => sceneState.particles);
}
