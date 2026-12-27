import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import type { Studio, StudioState } from '../app/studio.ts';

export const StudioContext = createContext<Studio | null>(null);

/** Só as ações. Não redesenha quando o estado muda. */
export function useActions(): Studio {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error('Falta o StudioContext');
  return studio;
}

export function useStudio(): [Studio, StudioState] {
  const studio = useActions();
  return [studio, useSyncExternalStore(studio.subscribe, studio.getState)];
}

/** Esc fecha o painel aberto, esteja o foco onde estiver. */
export function useEscape(close: () => void) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Painéis da tela. Só um fica aberto por vez. */
export type Panel =
  | { kind: 'ajustar'; trackId: string; step: number | null }
  | { kind: 'sons'; swap: string | null }
  | { kind: 'bases' | 'projetos' | 'salvar' | 'ajuda' | 'creditos' | 'andamento' | 'mais' };
