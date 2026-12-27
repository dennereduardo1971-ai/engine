import { createProject, createTrack, type Hit, type Project, type Track } from '../domain/project.ts';
import { byLetter, soundOf } from './sounds.ts';

interface BaseTrack {
  soundId: string;
  /** Letra da articulação em cada passo; ponto é pausa. */
  letters: string;
  /** X forte (0,9), x leve (0,55) ou a força de 1 a 9. */
  force: string;
  mix?: Partial<Pick<Track, 'gain' | 'pan' | 'sends' | 'eq' | 'tune'>>;
}

export interface Base {
  id: string;
  name: string;
  detail: string;
  bpm: number;
  tracks: BaseTrack[];
}

/** Bases de fábrica. Ninguém edita estas: abrir uma sempre cria uma cópia. */
export const BASES: Base[] = [
  {
    // Padrão de teste do plano (seção 03, V0.1). A letra da articulação é escolha nossa.
    id: 'samba-de-roda', name: 'Samba de roda', detail: 'Surdo, ganzá, pandeiro e tamborim', bpm: 96,
    tracks: [
      { soundId: 'surdo', letters: 'B...A...B...A...', force: 'x...X...x...X...' },
      { soundId: 'ganza', letters: 'F.T.F.T.F.T.F.T.', force: 'X.x.X.x.X.x.X.x.' },
      { soundId: 'pandeiro', letters: '..T..L.P..T..L.P', force: '..x..x.x..x..x.x' },
      { soundId: 'tamborim', letters: '...B..B..B..B..B', force: '...x..x..x..x..x' },
    ],
  },
  {
    // Transcrito dos solos S2-TT3-02-PA, S2-RP1-01-SA, S3-PD3-01-SA e S2-TB2-01-SA do BRID.
    id: 'samba-de-quintal', name: 'Samba de quintal', detail: 'Tantã, repique de mão, pandeiro, tamborim e ganzá', bpm: 92,
    tracks: [
      { soundId: 'tanta', letters: 'T.CTG..GT.CTG..G', force: '7.579..77.479..6' },
      { soundId: 'repique-mao', letters: 'TCAATA.ACTCCTAAC', force: '748669.947457794' , mix: { pan: -0.25 } },
      { soundId: 'pandeiro', letters: 'BNLNPLLBBNLBPLLN', force: '9689976886899677', mix: { pan: 0.2 } },
      { soundId: 'tamborim', letters: 'BDBDBBDB.BDBDBBD', force: '84946948.8484594', mix: { pan: -0.4, gain: 0.52 } },
      { soundId: 'ganza', letters: 'FTFTFTFTFTFTFTFT', force: '8475847584758475', mix: { pan: 0.35, gain: 0.38 } },
    ],
  },
  {
    // Pandeiro de S1-PD2-01-SA; linha do reco-reco de S2-RR3-01-SA. Surdo e caixeta são arranjo nosso.
    id: 'balanco-de-choro', name: 'Samba com balanço de choro', detail: 'Pandeiro de couro, surdo, reco-reco e madeira', bpm: 86,
    tracks: [
      { soundId: 'pandeiro-couro', letters: 'BLLPPLLBBLLPPLLB', force: '9667966796679667' },
      { soundId: 'surdo', letters: 'B..MA...B..MA..M', force: '6..59...6..59..5' },
      { soundId: 'reco-reco', letters: 'IVIVVIVIVIVIVVIV', force: '7474474747474474', mix: { gain: 0.36, pan: 0.3 } },
      { soundId: 'madeira', letters: 'S.S..S.S.S.S..S.', force: '6.5..6.5.6.5..6.', mix: { gain: 0.38, pan: -0.3 } },
    ],
  },
  {
    id: 'vazio', name: 'Começar vazio', detail: 'Os quatro sons do samba de roda, sem batidas', bpm: 96,
    tracks: ['surdo', 'ganza', 'pandeiro', 'tamborim'].map((soundId) => ({ soundId, letters: '', force: '' })),
  },
];

const FORCE: Record<string, number> = { X: 0.9, x: 0.55 };

export const baseOf = (id: string | undefined): Base | undefined => BASES.find((b) => b.id === id);

export function defaultTrack(soundId: string, patch: Partial<Track> = {}): Track {
  return createTrack(soundId, { gain: soundOf(soundId)?.gain ?? 0.6, ...patch });
}

/** Cópia editável de uma base. */
export function projectFromBase(baseId: string, name = 'Meu samba'): Project {
  const base = baseOf(baseId)!;
  const events: Hit[] = [];
  const tracks = base.tracks.map((bt, i) => {
    const track = defaultTrack(bt.soundId, { id: `t${i + 1}`, ...bt.mix });
    const sound = soundOf(bt.soundId)!;
    [...bt.letters].forEach((letter, step) => {
      if (letter === '.') return;
      const f = bt.force[step]!;
      events.push({ trackId: track.id, step, velocity: FORCE[f] ?? Number(f) / 10, articulation: byLetter(sound, letter).id });
    });
    return track;
  });
  return createProject({ name, baseId: base.id, bpm: base.bpm, tracks, patterns: [{ id: 'p1', steps: 16, events }] });
}
