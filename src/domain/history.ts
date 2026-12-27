/** Histórico da sessão. Cada passo guarda o projeto inteiro; as partes que não mudaram são compartilhadas. */

export const HISTORY_LIMIT = 50;

export interface History<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  /** Gesto em andamento: mudanças com a mesma chave viram uma ação só. */
  gesture?: string;
}

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

export function commit<T>(h: History<T>, next: T, gesture?: string): History<T> {
  if (Object.is(next, h.present)) return h;
  if (gesture !== undefined && gesture === h.gesture) return { ...h, present: next, future: [] };
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [], gesture };
}

/** Fim do arraste: a próxima mudança volta a ser uma ação nova. */
export const endGesture = <T>(h: History<T>): History<T> => (h.gesture === undefined ? h : { ...h, gesture: undefined });

export function undo<T>(h: History<T>): History<T> {
  const previous = h.past.at(-1);
  return previous === undefined ? h : { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...future] = h.future;
  return next === undefined ? h : { past: [...h.past, h.present], present: next, future };
}
