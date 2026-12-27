import { SOUNDS, type Sound } from './sounds.ts';

/** Apelidos que o músico ensinou neste aparelho: palavra → som. */
export type Nicknames = Record<string, string>;

/** Tira acento, hífen e repetição: "Tique-tique" e "tique" viram a mesma coisa. */
export function normalize(text: string): string {
  const words = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    // Quem escreve de ouvido troca x, ch, sh e tch; qu, k e c.
    .map((w) => w.replace(/tch|sch|sh|x/g, 'ch').replace(/k|qu(?=[ei])/g, 'c').replace(/(.)\1+/g, '$1'));
  return words.filter((w, i) => w !== words[i - 1]).join(' ');
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

function score(query: string, term: string, isName: boolean): number {
  const bonus = isName ? 5 : 0;
  if (term === query) return 100 + bonus;
  if (term.startsWith(query)) return 80 + bonus;
  if (term.split(' ').some((w) => w.startsWith(query))) return 70 + bonus;
  if (query.length >= 3 && term.includes(query)) return 50 + bonus;
  if (query.length >= 3 && query.split(' ').some((w) => w.length >= 3 && term.split(' ').includes(w))) return 45 + bonus;
  const slack = query.length >= 7 ? 2 : query.length >= 4 ? 1 : 0;
  return slack && Math.abs(term.length - query.length) <= slack && distance(query, term) <= slack ? 30 + bonus : 0;
}

/** Busca por nome, apelido ou onomatopeia. Texto vazio devolve tudo, na ordem do catálogo. */
export function searchSounds(text: string, learned: Nicknames = {}): Sound[] {
  const q = normalize(text);
  if (!q) return SOUNDS;
  return SOUNDS.map((sound, order) => {
    const taught = learned[q] === sound.id ? 120 : 0;
    const best = Math.max(taught, score(q, normalize(sound.name), true), ...sound.aliases.map((a) => score(q, normalize(a), false)));
    return { sound, order, best };
  })
    .filter((r) => r.best > 0)
    .sort((a, b) => b.best - a.best || a.order - b.order)
    .map((r) => r.sound);
}
