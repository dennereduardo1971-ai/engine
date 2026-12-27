import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { articulationOf, soundName, soundOf } from '../catalog/sounds.ts';
import { patchHit, patchTrack, putHit, removeHit } from '../domain/commands.ts';
import { hitAt, mainPattern, type Hit, type Track } from '../domain/project.ts';
import { swingOf } from '../domain/timeline.ts';
import { autoHit } from '../catalog/sounds.ts';
import { useActions, useStudio } from './context.ts';
import { Fader } from './Fader.tsx';
import { percent, stepLabel } from './format.ts';
import { MutedIcon, SpeakerIcon } from './icons.tsx';

export interface PageView {
  start: number;
  count: number;
}

interface CellProps {
  step: number;
  perBeat: number;
  soundId: string;
  hit: Hit | undefined;
  swing: number;
  name: string;
  tabbable: boolean;
  selected: boolean;
}

const Cell = memo(function Cell({ step, perBeat, soundId, hit, swing, name, tabbable, selected }: CellProps) {
  const sound = soundOf(soundId);
  const art = hit && sound ? articulationOf(sound, hit.articulation) : undefined;
  const shift = hit ? swingOf(step, perBeat, swing) + (hit.offset ?? 0) : 0;
  const state = hit ? `ligado${art ? `, ${art.name.toLowerCase()}` : ''}, força ${percent(hit.velocity)}` : 'desligado';
  return (
    <button
      type="button"
      className="cell"
      data-cell={step}
      data-odd={Math.floor(step / perBeat) % 2 ? '' : undefined}
      data-selected={selected ? '' : undefined}
      tabIndex={tabbable ? 0 : -1}
      aria-pressed={!!hit}
      aria-label={`${name}, ${stepLabel(step, perBeat)}, ${state}`}
    >
      {hit && (
        <span className="fill" style={{ height: `${36 + 64 * hit.velocity}%`, transform: `translateX(${Math.max(-0.48, Math.min(0.48, shift)) * 100}%)` }}>
          {Array.from({ length: hit.split ?? 1 }, (_, i) => (
            <i key={i} />
          ))}
          <b>{art?.letter ?? '•'}</b>
        </span>
      )}
    </button>
  );
});

interface RowProps {
  track: Track;
  hits: readonly Hit[];
  perBeat: number;
  view: PageView;
  focusStep: number;
  selectedStep: number | null;
  open: boolean;
  solo: 'este' | 'outro' | null;
  failed: boolean;
  inline: boolean;
  onAdjust: (trackId: string, step: number | null) => void;
  onSwap: (trackId: string) => void;
}

const sameHits = (a: readonly Hit[], b: readonly Hit[]) => a.length === b.length && a.every((h, i) => h === b[i]);

const Row = memo(
  function Row({ track, hits, perBeat, view, focusStep, selectedStep, open, solo, failed, inline, onAdjust, onSwap }: RowProps) {
    const studio = useActions();
    const sound = soundOf(track.soundId);
    const name = soundName(track.soundId);
    const beats = Array.from({ length: Math.ceil(view.count / perBeat) }, (_, b) => view.start + b * perBeat);
    const byStep = new Map(hits.map((h) => [h.step, h]));
    return (
      <li className="track" data-track={track.id} data-family={sound?.family} data-quiet={track.muted || solo === 'outro' ? '' : undefined} data-open={open ? '' : undefined}>
        <button type="button" className="track-name" onClick={() => studio.previewTrack(track.id)} aria-label={`Ouvir ${name}`}>
          {name}
        </button>
        <div className="track-tools">
          <button type="button" className="tool" aria-pressed={solo === 'este'} onClick={() => studio.toggleSolo(track.id)} aria-label={solo === 'este' ? 'Ouvir todos' : `Só este: ${name}`}>
            {solo === 'este' ? 'Ouvir todos' : 'Só este'}
          </button>
          <button
            type="button"
            className="tool tool-icon"
            aria-pressed={track.muted}
            aria-label={`${track.muted ? 'Ligar' : 'Silenciar'} ${name}`}
            title={track.muted ? 'Ligar' : 'Silenciar'}
            onClick={() => studio.edit((p) => patchTrack(p, track.id, { muted: !track.muted }))}
          >
            {track.muted ? <MutedIcon /> : <SpeakerIcon />}
          </button>
          {inline && (
            <Fader bare label={`Volume de ${name}`} value={track.gain} min={0} max={1} step={0.01} reset={sound?.gain ?? 0.6} text={percent(track.gain)}
              onChange={(gain) => studio.edit((p) => patchTrack(p, track.id, { gain }), `volume:${track.id}`)} onEnd={studio.endGesture} />
          )}
          <button type="button" className="tool" aria-expanded={open} onClick={() => onAdjust(track.id, null)} aria-label={`Ajustar ${name}`}>
            Ajustar
          </button>
        </div>
        {!sound || failed ? (
          <p className="track-problem">
            {sound ? 'Não carregou.' : 'Som ausente neste aparelho.'}
            {sound && (
              <button type="button" className="link" onClick={() => void studio.retry()}>
                Tentar de novo
              </button>
            )}
            <button type="button" className="link" onClick={() => onSwap(track.id)}>
              Trocar som
            </button>
          </p>
        ) : null}
        <div className="cells" role="group" aria-label={`Batidas de ${name}`} data-cells={track.id}>
          {beats.map((first) => (
            <div className="beat" key={first}>
              {Array.from({ length: Math.min(perBeat, view.start + view.count - first) }, (_, i) => first + i).map((step) => (
                <Cell key={step} step={step} perBeat={perBeat} soundId={track.soundId} hit={byStep.get(step)} swing={track.swing} name={name} tabbable={step === focusStep} selected={step === selectedStep} />
              ))}
            </div>
          ))}
        </div>
      </li>
    );
  },
  (a, b) => sameHits(a.hits, b.hits) && (Object.keys(a) as (keyof RowProps)[]).every((k) => k === 'hits' || Object.is(a[k], b[k])),
);

interface Gesture {
  mode: 'espera' | 'pintar' | 'forca' | 'fora';
  trackId: string;
  step: number;
  x: number;
  y: number;
  /** O gesto acende (true) ou apaga casas. */
  on: boolean;
  velocity: number;
  timer: ReturnType<typeof setTimeout>;
  last: number;
}

const HOLD_MS = 340;

/**
 * Tocar liga ou desliga. Deslizar de lado pinta várias casas. Segurar abre o ajuste daquela batida
 * e, sem soltar, subir ou descer muda a força. Com mouse, basta arrastar na vertical.
 */
function useCellGestures(root: RefObject<HTMLElement | null>, brush: (trackId: string) => string | undefined, onAdjust: (trackId: string, step: number) => void) {
  const studio = useActions();
  const gesture = useRef<Gesture | null>(null);
  const skipClick = useRef(false);
  const [bubble, setBubble] = useState<{ x: number; y: number; text: string } | null>(null);

  const cellOf = (target: EventTarget | null) => {
    const cell = (target as Element | null)?.closest?.<HTMLElement>('[data-cell]');
    const trackId = cell?.closest<HTMLElement>('[data-cells]')?.dataset.cells;
    return cell && trackId ? { trackId, step: Number(cell.dataset.cell) } : null;
  };

  // A página não pode rolar enquanto o dedo pinta ou muda a força; só um ouvinte nativo consegue impedir.
  useEffect(() => {
    const el = root.current;
    const stop = (e: TouchEvent) => {
      const m = gesture.current?.mode;
      if ((m === 'pintar' || m === 'forca') && e.cancelable) e.preventDefault();
    };
    el?.addEventListener('touchmove', stop, { passive: false });
    return () => el?.removeEventListener('touchmove', stop);
  }, [root]);

  const paint = (g: Gesture, step: number) => {
    if (step === g.last) return;
    g.last = step;
    const has = !!hitAt(studio.project, g.trackId, step);
    if (has === g.on) return;
    const soundId = studio.project.tracks.find((t) => t.id === g.trackId)?.soundId ?? '';
    studio.edit((p) => (g.on ? putHit(p, autoHit(soundId, g.trackId, step, brush(g.trackId))) : removeHit(p, g.trackId, step)), `pintar:${g.trackId}`);
  };

  const onPointerDown = (e: PointerEvent) => {
    skipClick.current = false;
    if (gesture.current) {
      // Segundo dedo: é zoom ou toque acidental, e o gesto em andamento morre.
      clearTimeout(gesture.current.timer);
      gesture.current.mode = 'fora';
      return;
    }
    const cell = cellOf(e.target);
    if (!cell || e.button !== 0) return;
    const hit = hitAt(studio.project, cell.trackId, cell.step);
    const g: Gesture = {
      ...cell, mode: 'espera', x: e.clientX, y: e.clientY, on: !hit, velocity: hit?.velocity ?? 0, last: -1,
      timer: setTimeout(() => {
        g.mode = 'forca';
        skipClick.current = true;
        navigator.vibrate?.(8);
        if (!hitAt(studio.project, g.trackId, g.step)) studio.toggleStep(g.trackId, g.step, brush(g.trackId));
        g.velocity = hitAt(studio.project, g.trackId, g.step)?.velocity ?? 0.8;
        onAdjust(g.trackId, g.step);
      }, HOLD_MS),
    };
    gesture.current = g;
  };

  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.mode === 'espera') {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        g.mode = 'pintar';
        paint(g, g.step);
      } else if (Math.abs(dy) > 8) g.mode = e.pointerType === 'mouse' && !g.on ? 'forca' : 'fora';
      if (g.mode !== 'espera') clearTimeout(g.timer);
    }
    if (g.mode === 'pintar') {
      const cell = cellOf(document.elementFromPoint(e.clientX, g.y));
      if (cell?.trackId === g.trackId) paint(g, cell.step);
    } else if (g.mode === 'forca') {
      const velocity = Math.round(Math.min(1, Math.max(0.05, g.velocity - dy / 160)) * 100) / 100;
      studio.edit((p) => patchHit(p, g.trackId, g.step, { velocity }), `forca:${g.trackId}:${g.step}`);
      setBubble({ x: e.clientX, y: e.clientY, text: `Força ${percent(velocity)}` });
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    clearTimeout(g.timer);
    gesture.current = null;
    setBubble(null);
    if (g.mode === 'espera') return;
    skipClick.current = g.mode !== 'fora' || e.pointerType === 'mouse';
    setTimeout(() => (skipClick.current = false), 60);
    studio.endGesture();
    const hit = hitAt(studio.project, g.trackId, g.step);
    if (g.mode === 'forca' && hit && studio.state.playback !== 'tocando') studio.previewTrack(g.trackId, hit);
  };

  const onClick = (e: MouseEvent) => {
    const cell = cellOf(e.target);
    if (!cell) return;
    if (skipClick.current) skipClick.current = false;
    else studio.toggleStep(cell.trackId, cell.step, brush(cell.trackId));
  };

  const onContextMenu = (e: MouseEvent) => {
    const cell = cellOf(e.target);
    if (!cell) return;
    e.preventDefault();
    if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') onAdjust(cell.trackId, cell.step);
  };

  return { bubble, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClick, onContextMenu } };
}

interface GridProps {
  view: PageView;
  pages: number;
  inline: boolean;
  open: { trackId: string; step: number | null } | null;
  brush: (trackId: string) => string | undefined;
  onPage: (page: number) => void;
  onAdjust: (trackId: string, step: number | null) => void;
  onSwap: (trackId: string) => void;
}

export function Grid({ view, pages, inline, open, brush, onPage, onAdjust, onSwap }: GridProps) {
  const [studio, { history, playback, cursor, solo, failed, auditioning }] = useStudio();
  const project = history.present;
  const { steps, events } = mainPattern(project);
  const perBeat = project.stepsPerBeat;
  const root = useRef<HTMLElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const [focusStep, setFocusStep] = useState(0);
  const pendingFocus = useRef<{ trackId: string; step: number } | null>(null);
  const { bubble, handlers } = useCellGestures(root, brush, onAdjust);

  const hitsByTrack = useMemo(() => {
    const m = new Map<string, Hit[]>();
    for (const h of events) {
      const list = m.get(h.trackId);
      if (list) list.push(h);
      else m.set(h.trackId, [h]);
    }
    return m;
  }, [events]);

  // O cursor anda por fora do React: marca as casas do passo atual e move a linha da régua.
  useEffect(() => {
    const el = root.current!;
    const bars = marks.current!;
    let frame = 0;
    let last = -1;
    const show = (pos: number | null) => {
      const step = pos === null ? -1 : Math.floor(pos) % steps;
      if (step !== last) {
        for (const c of el.querySelectorAll('[data-now]')) c.removeAttribute('data-now');
        if (step >= 0) for (const c of el.querySelectorAll(`[data-cell="${step}"]`)) c.setAttribute('data-now', '');
        last = step;
      }
      [...bars.querySelectorAll<HTMLElement>('[data-page]')].forEach((b) => {
        const first = Number(b.dataset.page) * view.count;
        const at = pos === null ? -1 : (pos - first) / view.count;
        b.toggleAttribute('data-on', at >= 0 && at < 1);
        b.style.setProperty('--at', String(Math.min(1, Math.max(0, at))));
      });
    };
    const loop = () => {
      show(studio.position());
      frame = requestAnimationFrame(loop);
    };
    if (auditioning) show(null);
    else if (playback === 'tocando') loop();
    else show(playback === 'pausado' ? cursor : null);
    return () => {
      cancelAnimationFrame(frame);
      show(null);
    };
  }, [studio, playback, cursor, auditioning, view.start, view.count, steps, project.tracks.length]);

  const focusCell = (trackId: string, step: number) => root.current?.querySelector<HTMLElement>(`[data-cells="${trackId}"] [data-cell="${step}"]`)?.focus();
  useEffect(() => {
    const f = pendingFocus.current;
    if (!f) return;
    pendingFocus.current = null;
    focusCell(f.trackId, f.step);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    const cell = (e.target as Element).closest<HTMLElement>('[data-cell]');
    const trackId = cell?.closest<HTMLElement>('[data-cells]')?.dataset.cells;
    if (!cell || !trackId) return;
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    const row = project.tracks.findIndex((t) => t.id === trackId) + dy!;
    const step = Number(cell.dataset.cell) + dx!;
    const next = project.tracks[row];
    if (!next || step < 0 || step >= steps) return;
    setFocusStep(step);
    const page = Math.floor(step / view.count);
    if (page === view.start / view.count) focusCell(next.id, step);
    else {
      // A casa ainda não existe na tela: recebe o foco depois de desenhada.
      pendingFocus.current = { trackId: next.id, step };
      onPage(page);
    }
  };

  const inView = focusStep >= view.start && focusStep < view.start + view.count ? focusStep : view.start;
  const beatsPerPage = view.count / perBeat;

  return (
    <section className="grid" ref={root} data-inline={inline ? '' : undefined} aria-label="Grade de batidas" onKeyDown={onKeyDown} {...handlers}>
      <div className="ruler" ref={marks}>
        {pages > 1 ? (
          <div className="pages" role="tablist" aria-label="Tempos">
            {Array.from({ length: pages }, (_, i) => {
              const from = i * beatsPerPage + 1;
              const active = i === view.start / view.count;
              return (
                <button key={i} type="button" role="tab" aria-selected={active} className="page" data-page={i} onClick={() => onPage(i)}>
                  {beatsPerPage > 1 ? `Tempos ${from}–${from + beatsPerPage - 1}` : `Tempo ${from}`}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="beats" data-page={0} aria-hidden="true">
            {Array.from({ length: beatsPerPage }, (_, b) => (
              <span key={b}>{b + 1}</span>
            ))}
          </div>
        )}
      </div>
      <ol className="tracks">
        {project.tracks.map((t) => (
          <Row
            key={t.id}
            track={t}
            hits={hitsByTrack.get(t.id) ?? NONE}
            perBeat={perBeat}
            view={view}
            focusStep={inView}
            selectedStep={open?.trackId === t.id ? open.step : null}
            open={open?.trackId === t.id}
            solo={solo ? (solo.trackId === t.id ? 'este' : 'outro') : null}
            failed={failed.has(t.soundId)}
            inline={inline}
            onAdjust={onAdjust}
            onSwap={onSwap}
          />
        ))}
      </ol>
      {bubble && (
        <output className="bubble" style={{ left: bubble.x, top: bubble.y }}>
          {bubble.text}
        </output>
      )}
    </section>
  );
}

const NONE: readonly Hit[] = [];
