import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASES, baseOf, projectFromBase } from '../src/catalog/bases.ts';
import { normalize, searchSounds } from '../src/catalog/search.ts';
import { KIT, SOUNDS, autoHit, chokedBy, soundOf, translateHit } from '../src/catalog/sounds.ts';
import { parseProject } from '../src/domain/parse.ts';
import { mainPattern } from '../src/domain/project.ts';

const names = (q: string, learned = {}) => searchSounds(q, learned).map((s) => s.id);

describe('kit de sons', () => {
  it('todo som do catálogo tem arquivo, articulações e origem registrada', () => {
    expect(Object.keys(KIT.sounds).sort()).toEqual(SOUNDS.map((s) => s.id).sort());
    for (const s of SOUNDS) {
      const k = KIT.sounds[s.id]!;
      expect(existsSync(`public/${k.file}`)).toBe(true);
      expect(statSync(`public/${k.file}`).size).toBe(k.bytes);
      expect(Object.keys(k.articulations).sort()).toEqual(s.articulations.map((a) => a.id).sort());
      const takes = Object.values(k.articulations).flat(2);
      for (const t of takes) {
        expect(t.src).toBeTruthy();
        expect(t.lead).toBeLessThan(0.07);
        expect(t.dur).toBeGreaterThan(0.05);
      }
    }
  });

  it('o kit inicial cabe em 2 MB', () => {
    const first = projectFromBase('samba-de-roda').tracks.reduce((n, t) => n + KIT.sounds[t.soundId]!.bytes, 0);
    expect(first).toBeLessThan(2_000_000);
  });

  it('letras de articulação não se repetem no mesmo som', () => {
    for (const s of SOUNDS) expect(new Set(s.articulations.map((a) => a.letter)).size).toBe(s.articulations.length);
  });
});

describe('busca', () => {
  it('“tique”, “chocalho” e “ganzá” acham a mesma família, com a madeira por perto', () => {
    for (const q of ['tique', 'tique-tique', 'Tic tic', 'chocalho', 'ganza', 'GANZÁ', 'ganzá', 'xique-xique', 'chique']) expect(names(q), q).toEqual(expect.arrayContaining(['ganza', 'chocalho']));
    expect(names('tique')).toContain('madeira');
    expect(names('ganzá')[0]).toBe('ganza');
  });

  it('entende nome de ouvido e erro de digitação', () => {
    expect(names('teleco')[0]).toBe('tamborim');
    expect(names('panderio')).toContain('pandeiro');
    expect(names('cuica')[0]).toBe('cuica');
    expect(names('tum')).toEqual(expect.arrayContaining(['surdo', 'tanta']));
    expect(names('repinique')).toContain('repique');
    expect(names('palmas')[0]).toBe('palma');
  });

  it('sem texto mostra tudo; sem resultado, nada', () => {
    expect(names('  ')).toHaveLength(SOUNDS.length);
    expect(names('saxofone')).toEqual([]);
  });

  it('aprende a palavra que o músico usa', () => {
    expect(names('chiquitim')).toEqual([]);
    expect(names('Chiquitim', { [normalize('chiquitim')]: 'chocalho' })[0]).toBe('chocalho');
  });
});

describe('bases', () => {
  it.each(BASES.map((b) => [b.id, b] as const))('%s: letras e forças batem passo a passo', (_, b) => {
    for (const t of b.tracks) {
      expect([0, 16]).toContain(t.letters.length);
      expect(t.force).toHaveLength(t.letters.length);
      const s = soundOf(t.soundId)!;
      [...t.letters].forEach((c, i) => {
        expect(c === '.').toBe(t.force[i] === '.');
        if (c !== '.') expect(s.articulations.map((a) => a.letter)).toContain(c);
      });
    }
    expect(parseProject(JSON.parse(JSON.stringify(projectFromBase(b.id))))).toMatchObject({ ok: true });
  });

  it('o samba de roda é o padrão escrito no plano', () => {
    const p = projectFromBase('samba-de-roda');
    const row = (soundId: string) => {
      const id = p.tracks.find((t) => t.soundId === soundId)!.id;
      return Array.from({ length: 16 }, (_, s) => mainPattern(p).events.find((e) => e.trackId === id && e.step === s)?.velocity).map((v) => (v === undefined ? '.' : v === 0.9 ? 'X' : v === 0.55 ? 'x' : '?')).join('');
    };
    expect(row('surdo')).toBe('x...X...x...X...');
    expect(row('ganza')).toBe('X.x.X.x.X.x.X.x.');
    expect(row('pandeiro')).toBe('..x..x.x..x..x.x');
    expect(row('tamborim')).toBe('...x..x..x..x..x');
    expect(p.bpm).toBe(96);
  });

  it('abrir a base duas vezes dá duas cópias independentes', () => {
    const a = projectFromBase('samba-de-roda');
    a.patterns[0]!.events.length = 0;
    expect(mainPattern(projectFromBase('samba-de-roda')).events.length).toBeGreaterThan(0);
    expect(baseOf('samba-de-roda')!.tracks).toHaveLength(4);
  });
});

describe('articulações', () => {
  it('casa nova recebe toque conforme o passo e o instrumento', () => {
    expect(autoHit('surdo', 't', 0).articulation).toBe('abafado');
    expect(autoHit('surdo', 't', 4)).toMatchObject({ articulation: 'aberto' });
    expect(autoHit('surdo', 't', 4).velocity).toBeGreaterThan(autoHit('surdo', 't', 0).velocity);
    expect(autoHit('pandeiro', 't', 12).articulation).toBe('polegar');
    expect(autoHit('pandeiro', 't', 0, 'tapa').articulation).toBe('tapa');
  });

  it('trocar de som usa a articulação de mesmo nome ou a natural do passo', () => {
    expect(translateHit('pandeiro-couro', { trackId: 't', step: 0, velocity: 1, articulation: 'tapa' })).toBe('tapa');
    expect(translateHit('surdo', { trackId: 't', step: 4, velocity: 1, articulation: 'tapa' })).toBe('aberto');
  });

  it('a mão corta a pele, mas não a platinela', () => {
    const p = soundOf('pandeiro')!;
    expect(chokedBy(p, 'tapa')).toContain('polegar');
    expect(chokedBy(p, 'platinela')).toEqual([]);
    expect(chokedBy(soundOf('agogo')!, 'grave')).toEqual(['grave']);
  });
});
