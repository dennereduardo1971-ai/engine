import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import { articulationOf, autoHit, soundName, soundOf } from '../catalog/sounds.ts';
import { clearTrack, patchAllTracks, patchHit, patchTrack, putHit, quantizeTrack, type TrackPatch } from '../domain/commands.ts';
import { hitAt, mainPattern, type Hit } from '../domain/project.ts';
import { stepSeconds, swingOf } from '../domain/timeline.ts';
import { useActions, useEscape, useStudio } from './context.ts';
import { Fader } from './Fader.tsx';
import type { PageView } from './Grid.tsx';
import { decibels, millis, panorama, percent, semitones, stepLabel } from './format.ts';
import { CloseIcon } from './icons.tsx';

interface Props {
  trackId: string;
  step: number | null;
  view: PageView;
  brush: string | undefined;
  panelRef: RefObject<HTMLElement | null>;
  onBrush: (articulation: string | undefined) => void;
  onSelect: (step: number | null) => void;
  onSwap: () => void;
  onClose: () => void;
}

const TABS = [
  ['toques', 'Toques'],
  ['som', 'Som'],
  ['balanco', 'Balanço'],
] as const;

/** Segundo nível de controle: tudo que é fino mora aqui, para a faixa escolhida. */
export function Adjust({ trackId, step, view, brush, panelRef, onBrush, onSelect, onSwap, onClose }: Props) {
  const [studio, { history }] = useStudio();
  useEscape(onClose);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('toques');
  const project = history.present;
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return null;
  const sound = soundOf(track.soundId);
  const name = soundName(track.soundId);
  const hits = mainPattern(project).events.filter((h) => h.trackId === trackId);
  const hit = step === null ? undefined : hits.find((h) => h.step === step);
  const stepMs = stepSeconds(project.bpm, project.stepsPerBeat) * 1000;

  const change = (patch: TrackPatch, key: string) => studio.edit((p) => patchTrack(p, trackId, patch), `${key}:${trackId}`);
  const tune = (patch: Partial<Hit>, key: string) => step !== null && studio.edit((p) => patchHit(p, trackId, step, patch), `${key}:${trackId}:${step}`);
  const hear = (h: Hit | undefined) => h && studio.state.playback !== 'tocando' && studio.previewTrack(trackId, h);
  const finishHit = () => {
    studio.endGesture();
    if (step !== null) hear(hitAt(studio.project, trackId, step));
  };
  const setArticulation = (id: string | undefined) => {
    onBrush(id);
    if (!hit || step === null) return;
    const articulation = id ?? autoHit(track.soundId, trackId, step).articulation;
    if (!articulation || articulation === hit.articulation) return;
    studio.edit((p) => patchHit(p, trackId, step, { articulation }));
    hear({ ...hit, articulation });
  };

  return (
    <section className="adjust" ref={panelRef} data-tab={tab} data-family={sound?.family} aria-label={`Ajustar ${name}`}>
      <header className="adjust-head">
        <button type="button" className="track-name" onClick={() => studio.previewTrack(trackId)} aria-label={`Ouvir ${name}`}>
          {name}
        </button>
        <button type="button" className="btn" onClick={onSwap}>Trocar som</button>
        <button type="button" className="btn" onClick={() => studio.removeTrack(trackId)}>Remover</button>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar ajuste"><CloseIcon /></button>
      </header>

      <div className="adjust-volume">
        <Fader label="Volume" value={track.gain} min={0} max={1} step={0.01} reset={sound?.gain ?? 0.6} text={percent(track.gain)} onChange={(gain) => change({ gain }, 'volume')} onEnd={studio.endGesture} />
      </div>

      <div className="tabs" role="tablist" aria-label="Tipo de ajuste">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      <div className="adjust-body">
        <div className="pane pane-toques">
          <h3 className="sr">Toques</h3>
          <Lane trackId={trackId} view={view} perBeat={project.stepsPerBeat} soundId={track.soundId} swing={track.swing} hits={hits} selected={step} brush={brush} onSelect={onSelect} onEnd={finishHit} />
          <div className="field pane-wide">
            <span className="field-label" id="art">{hit && step !== null ? `Toque do ${stepLabel(step, project.stepsPerBeat)}` : 'Próximas batidas. Escolha uma barra para ajustar o toque.'}</span>
            <div className="choice" role="group" aria-labelledby="art">
              <button type="button" aria-pressed={!hit && !brush} onClick={() => setArticulation(undefined)}>Automático</button>
              {sound?.articulations.map((a) => (
                <button key={a.id} type="button" aria-pressed={hit ? articulationOf(sound, hit.articulation).id === a.id : brush === a.id} onClick={() => setArticulation(a.id)}>
                  <kbd>{a.letter}</kbd>
                  {a.name}
                </button>
              ))}
            </div>
          </div>
          {/* Sempre na tela, com ou sem batida escolhida: o painel não pode crescer embaixo do dedo. */}
          <Fader label="Força" disabled={!hit} value={hit?.velocity ?? 0.8} min={0.05} max={1} step={0.01} reset={0.8} text={hit ? percent(hit.velocity) : '–'} onChange={(velocity) => tune({ velocity }, 'forca')} onEnd={finishHit} />
          <Fader label="Microtempo" disabled={!hit} value={hit?.offset ?? 0} min={-0.5} max={0.5} step={0.01} reset={0} text={hit ? millis((hit.offset ?? 0) * stepMs) : '–'} onChange={(offset) => tune({ offset }, 'micro')} onEnd={studio.endGesture} />
          <div className="field field-row">
            <span className="field-label" id="div">Subdivisão</span>
            <div className="choice choice-num" role="group" aria-labelledby="div">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" disabled={!hit} aria-pressed={!!hit && (hit.split ?? 1) === n} aria-label={`${n} ${n === 1 ? 'toque' : 'toques'} no passo`} onClick={() => tune({ split: n }, `div${n}`)}>{n}</button>
              ))}
            </div>
          </div>
          <div className="actions">
            <button type="button" className="btn" disabled={!hits.some((h) => h.offset)} onClick={() => studio.edit((p) => quantizeTrack(p, trackId))}>Alinhar à grade</button>
            <button type="button" className="btn" disabled={!hits.length} onClick={() => studio.edit((p) => clearTrack(p, trackId))}>Limpar faixa</button>
          </div>
        </div>

        <div className="pane pane-som">
          <h3 className="sr">Som</h3>
          <Fader label="Afinação" value={track.tune} min={-12} max={12} step={1} reset={0} text={semitones(track.tune)} onChange={(v) => change({ tune: v }, 'afinacao')} onEnd={() => (studio.endGesture(), hear(hits[0]))} />
          <Fader label="Grave" value={track.eq.low} min={-12} max={12} step={0.5} reset={0} text={decibels(track.eq.low)} onChange={(low) => change({ eq: { low } }, 'grave')} onEnd={studio.endGesture} />
          <Fader label="Médio" value={track.eq.mid} min={-12} max={12} step={0.5} reset={0} text={decibels(track.eq.mid)} onChange={(mid) => change({ eq: { mid } }, 'medio')} onEnd={studio.endGesture} />
          <Fader label="Agudo" value={track.eq.high} min={-12} max={12} step={0.5} reset={0} text={decibels(track.eq.high)} onChange={(high) => change({ eq: { high } }, 'agudo')} onEnd={studio.endGesture} />
          <Fader label="Panorama" value={track.pan} min={-1} max={1} step={0.02} reset={0} text={panorama(track.pan)} onChange={(pan) => change({ pan }, 'pan')} onEnd={studio.endGesture} />
          <Fader label="Sala" value={track.sends.reverb} min={0} max={1} step={0.01} reset={0} text={percent(track.sends.reverb)} onChange={(reverb) => change({ sends: { reverb } }, 'sala')} onEnd={studio.endGesture} />
          <Fader label="Eco" value={track.sends.delay} min={0} max={1} step={0.01} reset={0} text={percent(track.sends.delay)} onChange={(delay) => change({ sends: { delay } }, 'eco')} onEnd={studio.endGesture} />
        </div>

        <div className="pane pane-balanco">
          <h3 className="sr">Balanço</h3>
          <Fader label="Balanço" value={track.swing} min={0} max={1.5} step={0.01} reset={1} text={track.swing === 0 ? 'Reto' : percent(track.swing)} onChange={(swing) => change({ swing }, 'balanco')} onEnd={studio.endGesture} />
          <Fader label="Humanização" value={track.human} min={0} max={1} step={0.01} reset={0.35} text={percent(track.human)} onChange={(human) => change({ human }, 'humano')} onEnd={studio.endGesture} />
          <Fader label="Atraso" value={track.shiftMs} min={-30} max={30} step={1} reset={0} text={millis(track.shiftMs)} onChange={(shiftMs) => change({ shiftMs }, 'posicao')} onEnd={studio.endGesture} />
          <p className="note">100% é o balanço medido em solos de três pandeiristas.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => studio.edit((p) => patchAllTracks(p, { swing: track.swing, human: track.human }))}>Usar em todas as faixas</button>
          </div>
        </div>
      </div>
    </section>
  );
}

interface LaneProps {
  trackId: string;
  soundId: string;
  swing: number;
  view: PageView;
  perBeat: number;
  hits: Hit[];
  selected: number | null;
  brush: string | undefined;
  onSelect: (step: number) => void;
  onEnd: () => void;
}

/** Barras de força, uma por passo. Arrastar por cima desenha os acentos da frase. */
function Lane({ trackId, soundId, swing, view, perBeat, hits, selected, brush, onSelect, onEnd }: LaneProps) {
  const studio = useActions();
  const drawing = useRef(false);
  const byStep = new Map(hits.map((h) => [h.step, h]));

  const draw = (e: PointerEvent, first: boolean) => {
    const col = document.elementsFromPoint(e.clientX, e.clientY).find((x): x is HTMLElement => x instanceof HTMLElement && x.dataset.lane !== undefined)
      ?? [...e.currentTarget.querySelectorAll<HTMLElement>('[data-lane]')].find((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
    if (!col) return;
    const step = Number(col.dataset.lane);
    const r = col.getBoundingClientRect();
    const velocity = Math.round(Math.min(1, Math.max(0.05, 1 - (e.clientY - r.top) / r.height)) * 100) / 100;
    const has = hitAt(studio.project, trackId, step);
    if (first) onSelect(step);
    if (has) {
      // Só escolher não pode mudar a força: ela muda quando o dedo anda.
      if (!first) studio.edit((p) => patchHit(p, trackId, step, { velocity }), `acentos:${trackId}`);
    } else if (first) studio.edit((p) => putHit(p, { ...autoHit(soundId, trackId, step, brush), velocity }), `acentos:${trackId}`);
  };

  return (
    <div
      className="lane"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = true;
        draw(e, true);
      }}
      onPointerMove={(e) => drawing.current && Math.abs(e.movementY) + Math.abs(e.movementX) > 0 && draw(e, false)}
      onPointerUp={() => ((drawing.current = false), onEnd())}
      onPointerCancel={() => ((drawing.current = false), onEnd())}
    >
      {Array.from({ length: view.count / perBeat }, (_, b) => (
        <div className="beat" key={b}>
          {Array.from({ length: perBeat }, (_, i) => view.start + b * perBeat + i).map((s) => {
            const h = byStep.get(s);
            const sound = soundOf(soundId);
            const shift = h ? swingOf(s, perBeat, swing) + (h.offset ?? 0) : 0;
            return (
              <button key={s} type="button" className="lane-col" data-lane={s} data-selected={s === selected ? '' : undefined}
                aria-label={`${stepLabel(s, perBeat)}, ${h ? `força ${percent(h.velocity)}` : 'vazio'}`} onClick={(e) => e.detail === 0 && onSelect(s)}>
                {h && <span className="lane-bar" style={{ height: `${h.velocity * 100}%`, transform: `translateX(${shift * 100}%)` }}>{sound && <b>{articulationOf(sound, h.articulation).letter}</b>}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
