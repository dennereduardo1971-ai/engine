import { useEffect } from 'react';

/** Mantém a tela acesa enquanto a música toca: com o violão na mão, ninguém encosta no celular. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let live = true;
    let lock: WakeLockSentinel | undefined;
    navigator.wakeLock.request('screen').then(
      (l) => (live ? (lock = l) : void l.release()),
      () => undefined, // Bateria fraca ou aba oculta: segue sem.
    );
    return () => {
      live = false;
      void lock?.release();
    };
  }, [on]);
}
