import type { Hit } from '../domain/project.ts';
import kitJson from './kit.json';

/** Uma tomada dentro do arquivo do som. `lead` é quanto tempo o ataque demora depois do início do recorte. */
export interface Take {
  at: number;
  dur: number;
  lead: number;
  gain: number;
  src: string;
}

interface KitSound {
  file: string;
  bytes: number;
  source: 'brid' | 'vcsl';
  /** Articulação → camadas de intensidade (da leve à forte) → tomadas. */
  articulations: Record<string, Take[][]>;
}

export const KIT = kitJson as unknown as { version: string; sampleRate: number; sounds: Record<string, KitSound> };

export interface Articulation {
  id: string;
  name: string;
  /** Letra que aparece na casa da grade. */
  letter: string;
}

/** Papel na roda. Define a cor da faixa e a ordem na biblioteca. */
export type Family = 'grave' | 'marcacao' | 'conversa' | 'desenho';

export const FAMILIES: Record<Family, string> = {
  grave: 'Graves',
  marcacao: 'Marcação',
  conversa: 'Conversa',
  desenho: 'Desenho',
};

export interface Sound {
  id: string;
  name: string;
  detail: string;
  family: Family;
  aliases: string[];
  gain: number;
  articulations: Articulation[];
  /** Articulações do mesmo grupo se cortam, como a mão que abafa a pele. */
  choke: 'todas' | 'cada' | 'nenhuma' | string[];
  /** O que uma casa recém-marcada recebe em cada passo: letra da articulação e força de 1 a 9. */
  auto: { letters: string; force: string };
}

const arts = (s: string): Articulation[] =>
  s.split(',').map((a) => {
    const [id, name, letter] = a.trim().split(':');
    return { id: id!, name: name!, letter: letter! };
  });

/** A força automática vem do que os músicos do BRID tocam em cada semicolcheia; ver docs/SONS.md. */
export const SOUNDS: Sound[] = [
  {
    id: 'surdo', name: 'Surdo', detail: 'Couro, 20 polegadas, maceta', family: 'grave', gain: 0.7, choke: 'todas',
    aliases: ['tum', 'tum tum', 'bum', 'bumbo', 'zabumba', 'marcação', 'grave', 'surdão', 'tambor grande', 'primeira', 'segunda', 'pulso'],
    articulations: arts('aberto:Aberto:A, abafado:Abafado:B, mao:Mão:M'), auto: { letters: 'BAAAAAAA', force: '56669666' },
  },
  {
    id: 'tanta', name: 'Tantã', detail: 'Couro, 12 polegadas, mão', family: 'grave', gain: 0.68, choke: 'todas',
    aliases: ['tan tan', 'tantan', 'tantã de corte', 'rebolo', 'grave', 'marcação', 'pagode', 'tambor de mão', 'tum'],
    articulations: arts('grave:Grave:G, tapa:Tapa:T, corpo:Corpo:C'), auto: { letters: 'TCCTGGGG', force: '75579667' },
  },
  {
    id: 'ganza', name: 'Ganzá', detail: 'Metal, som contínuo', family: 'marcacao', gain: 0.42, choke: 'todas',
    aliases: ['tique', 'tique tique', 'tic tic', 'tiqui', 'chocalho', 'chique chique', 'xique xique', 'chiado', 'rocar', 'shaker', 'maraca', 'caxixi', 'tch tch'],
    articulations: arts('frente:Frente:F, tras:Trás:T'), auto: { letters: 'FTFT', force: '9575' },
  },
  {
    id: 'chocalho', name: 'Chocalho de madeira', detail: 'Tique seco e curto', family: 'marcacao', gain: 0.42, choke: 'todas',
    aliases: ['tique', 'tique tique', 'tic tic', 'tiqui', 'ganzá de madeira', 'chique chique', 'xique xique', 'seco', 'shaker', 'maraca', 'caxixi', 'ovinho'],
    articulations: arts('frente:Frente:F, tras:Trás:T'), auto: { letters: 'FTFT', force: '9475' },
  },
  {
    id: 'madeira', name: 'Madeira', detail: 'Caixeta, estalo seco', family: 'marcacao', gain: 0.46, choke: 'nenhuma',
    aliases: ['tique', 'toque seco', 'toc', 'toc toc', 'tac', 'caixeta', 'bloco', 'bloco de madeira', 'woodblock', 'coquinho', 'coco', 'clave', 'estalo', 'seco'],
    articulations: arts('seca:Seca:S, aguda:Aguda:A'), auto: { letters: 'S', force: '8' },
  },
  {
    id: 'reco-reco', name: 'Reco-reco', detail: 'Metal, três molas', family: 'marcacao', gain: 0.44, choke: 'todas',
    aliases: ['reco', 'raspador', 'raspa', 'crec crec', 'mola', 'guiro', 'reque reque', 'cracachá'],
    articulations: arts('ida:Ida:I, volta:Volta:V'), auto: { letters: 'IVIVVIVIVIVIVVIV', force: '8585585858585585' },
  },
  {
    id: 'caixa', name: 'Caixa', detail: 'Esteira de aço, baquetas', family: 'marcacao', gain: 0.46, choke: 'todas',
    aliases: ['caixa de guerra', 'tarol', 'snare', 'esteira', 'rufo', 'bateria', 'tarola', 'pá'],
    articulations: arts('acento:Acento:A, leve:Leve:L'), auto: { letters: 'ALALLALALALALLAL', force: '9595595959595595' },
  },
  {
    id: 'pandeiro', name: 'Pandeiro', detail: 'Nylon, 11 polegadas', family: 'conversa', gain: 0.66, choke: ['polegar', 'abafado', 'tapa'],
    aliases: ['pandeirinho', 'platinela', 'soalha', 'tchi', 'tum tchi tchi', 'tambourine'],
    articulations: arts('polegar:Polegar:P, abafado:Abafado:B, tapa:Tapa:T, platinela:Platinela:L, ponta:Ponta:N'), auto: { letters: 'BNLNPLLB', force: '96899768' },
  },
  {
    id: 'pandeiro-couro', name: 'Pandeiro de couro', detail: 'Couro, 10 polegadas', family: 'conversa', gain: 0.62, choke: ['polegar', 'abafado', 'tapa'],
    aliases: ['pandeiro de choro', 'pandeiro antigo', 'platinela', 'choro', 'couro'],
    articulations: arts('polegar:Polegar:P, abafado:Abafado:B, tapa:Tapa:T, platinela:Platinela:L'), auto: { letters: 'BLLPPLLB', force: '96679667' },
  },
  {
    id: 'repique-mao', name: 'Repique de mão', detail: 'Nylon, 10 polegadas', family: 'conversa', gain: 0.56, choke: 'todas',
    aliases: ['repique', 'repique de anel', 'repinique de mão', 'pagode', 'tambor de mão'],
    articulations: arts('aberto:Aberto:A, tapa:Tapa:T, corpo:Corpo:C'), auto: { letters: 'TCAATAAA', force: '75867867' },
  },
  {
    id: 'repique', name: 'Repique', detail: 'Baqueta e mão, 12 polegadas', family: 'conversa', gain: 0.5, choke: 'todas',
    aliases: ['repinique', 'repique de baqueta', 'repique de escola', 'virada', 'chamada', 'bateria'],
    articulations: arts('baqueta:Baqueta:B, mao:Mão:M, aro:Aro:R'), auto: { letters: 'BBMB', force: '8669' },
  },
  {
    id: 'palma', name: 'Palma', detail: 'Roda e palma solo', family: 'conversa', gain: 0.5, choke: 'nenhuma',
    aliases: ['palmas', 'bater palma', 'clap', 'mãos', 'roda', 'plá'],
    articulations: arts('roda:Roda:R, solo:Solo:S'), auto: { letters: 'R', force: '8' },
  },
  {
    id: 'tamborim', name: 'Tamborim', detail: 'Nylon, baqueta e dedo', family: 'desenho', gain: 0.6, choke: 'todas',
    aliases: ['teleco teco', 'telecoteco', 'teco teco', 'teco', 'tac', 'carreteiro', 'tamborzinho'],
    articulations: arts('baqueta:Baqueta:B, dedo:Dedo:D'), auto: { letters: 'B', force: '8787' },
  },
  {
    id: 'agogo', name: 'Agogô', detail: 'Metal, duas campanas', family: 'desenho', gain: 0.44, choke: 'cada',
    aliases: ['sino', 'gã', 'campana', 'ferro', 'cowbell', 'blem', 'dim dom', 'ding dong'],
    articulations: arts('grave:Grave:G, agudo:Agudo:A'), auto: { letters: 'GGAAAGGGAAAAAGGG', force: '8787' },
  },
  {
    id: 'cuica', name: 'Cuíca', detail: 'Grave e aguda', family: 'desenho', gain: 0.46, choke: 'todas',
    aliases: ['gemido', 'ronco', 'choro', 'uhu', 'macaco', 'u u'],
    articulations: arts('grave:Grave:G, aguda:Aguda:A'), auto: { letters: 'GGAAGGAA', force: '8787' },
  },
];

const byId = new Map(SOUNDS.map((s) => [s.id, s]));

export const soundOf = (id: string): Sound | undefined => byId.get(id);

export const soundName = (id: string): string => byId.get(id)?.name ?? id;

export const articulationOf = (s: Sound, id: string | undefined): Articulation =>
  s.articulations.find((a) => a.id === id) ?? s.articulations[0]!;

export const byLetter = (s: Sound, letter: string): Articulation =>
  s.articulations.find((a) => a.letter === letter) ?? s.articulations[0]!;

/** Toque que uma casa vazia recebe ao ser marcada: depende do passo e do instrumento. */
export function autoHit(soundId: string, trackId: string, step: number, articulation?: string): Hit {
  const s = soundOf(soundId);
  if (!s) return { trackId, step, velocity: 0.8 };
  const { letters, force } = s.auto;
  return {
    trackId,
    step,
    velocity: Number(force[step % force.length]) / 10,
    articulation: articulation ?? byLetter(s, letters[step % letters.length]!).id,
  };
}

/** Articulação equivalente ao trocar de instrumento: a de mesmo nome, ou a que o novo som usaria naquele passo. */
export function translateHit(toSoundId: string, hit: Hit): string | undefined {
  const s = soundOf(toSoundId);
  if (!s) return hit.articulation;
  return s.articulations.some((a) => a.id === hit.articulation) ? hit.articulation : autoHit(toSoundId, hit.trackId, hit.step).articulation;
}

/** Quais articulações param de soar quando `articulation` é tocada. */
export function chokedBy(s: Sound, articulation: string): string[] {
  if (s.choke === 'todas') return s.articulations.map((a) => a.id);
  if (s.choke === 'cada') return [articulation];
  if (s.choke === 'nenhuma') return [];
  return s.choke.includes(articulation) ? s.choke : [];
}
