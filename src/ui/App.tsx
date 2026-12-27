import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { baseOf } from '../catalog/bases.ts';
import { canAddTrack } from '../domain/commands.ts';
import { mainPattern } from '../domain/project.ts';
import { Adjust } from './Adjust.tsx';
import { useStudio, type Panel } from './context.ts';
import { Grid, type PageView } from './Grid.tsx';
import { ChevronIcon, CloseIcon, MoreIcon, PauseIcon, PlayIcon, PlusIcon, RedoIcon, RewindIcon, UndoIcon } from './icons.tsx';
import { useWakeLock } from './useWakeLock.ts';
import { Bases, Credits, Help, Library, More, Projects, SaveDialog, Tempo } from './Panels.tsx';

/** Quantas casas cabem com alvo de toque decente. */
const cellsFor = (width: number) => (width >= 640 ? 16 : width >= 356 ? 8 : 4);
const INLINE_FROM = 1000;

function useWidth() {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setWidth(el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) * 2);
    measure();
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, width] as const;
}

const reveal = (trackId: string) => document.querySelector(`[data-track="${trackId}"]`)?.scrollIntoView({ block: 'nearest' });

/** Mantém no CSS a altura de um elemento fixo, para a grade nunca ficar escondida atrás dele. */
function useHeightVar(name: string, on: boolean, keepVisible?: string) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const el = ref.current;
    if (!on || !el) return void root.setProperty(name, '0px');
    const measure = () => {
      root.setProperty(name, `${el.offsetHeight}px`);
      if (keepVisible) reveal(keepVisible);
    };
    const o = new ResizeObserver(measure);
    o.observe(el);
    measure();
    return () => {
      o.disconnect();
      root.setProperty(name, '0px');
    };
  }, [name, on, keepVisible]);
  return ref;
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, button, a, [role=slider]');

export function App() {
  const [studio, state] = useStudio();
  const { history, playback, save, named, notice, touched, auditioning } = state;
  const project = history.present;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [page, setPage] = useState(0);
  const [brushes, setBrushes] = useState<Record<string, string | undefined>>({});
  const [mainRef, width] = useWidth();

  const adjusting = panel?.kind === 'ajustar' && project.tracks.some((t) => t.id === panel.trackId) ? panel : null;
  const headRef = useHeightVar('--head', true);
  const adjustRef = useHeightVar('--adjust', !!adjusting, adjusting?.trackId);

  const steps = mainPattern(project).steps;
  const count = Math.min(steps, cellsFor(width));
  const pages = Math.ceil(steps / count);
  const at = Math.min(page, pages - 1);
  const view: PageView = { start: at * count, count };
  const close = useCallback(() => setPanel(null), []);

  const show = useCallback((trackId: string) => requestAnimationFrame(() => reveal(trackId)), []);
  const adjust = useCallback((trackId: string, step: number | null) => {
    setPanel((p) => (step === null && p?.kind === 'ajustar' && p.trackId === trackId ? null : { kind: 'ajustar', trackId, step }));
  }, []);
  const swap = useCallback((trackId: string) => setPanel({ kind: 'sons', swap: trackId }), []);
  const brush = useCallback((trackId: string) => brushes[trackId], [brushes]);
  const onSave = useCallback(() => (named ? void studio.save() : setPanel({ kind: 'salvar' })), [named, studio]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (e.code === 'Space' && !mod && !typing(e.target)) studio.toggle();
      else if (mod && k === 'z' && !(e.target instanceof HTMLInputElement)) (e.shiftKey ? studio.redo : studio.undo)();
      else if (mod && k === 'y' && !(e.target instanceof HTMLInputElement)) studio.redo();
      else if (mod && k === 's') onSave();
      else return;
      e.preventDefault();
    };
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      studio.flushPending();
      studio.interrupt('A música parou quando a tela saiu de vista. Toque em Tocar para continuar.');
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [studio, onSave]);

  useEffect(() => {
    document.title = `${project.name} · Batuque Studio`;
  }, [project.name]);

  const playing = playback === 'tocando' || playback === 'preparando';
  useWakeLock(playback === 'tocando');
  const [status, brief] = { nada: ['', ''], salvando: ['Salvando', 'salvando'], salvo: ['Salvo neste aparelho', 'salvo'], falha: ['Falha ao salvar', 'não salvou'] }[save];
  const panelProps = { onClose: close, onOpen: setPanel };

  return (
    // Clique de mouse não prende o foco no botão, e Espaço continua sendo tocar e pausar.
    <div className="studio" data-side={panel?.kind === 'sons' || panel?.kind === 'bases' || panel?.kind === 'projetos' || panel?.kind === 'ajuda' || panel?.kind === 'creditos' ? '' : undefined}
      onMouseDown={(e) => (e.target as Element).closest('button') && e.preventDefault()}>
      <header className="top" ref={headRef}>
        <div className="top-id">
          <h1 className="brand">Batuque<span className="only-wide"> Studio</span></h1>
          <button type="button" className="project-name" onClick={() => setPanel({ kind: 'salvar' })} aria-label={`Projeto ${project.name}. Mudar o nome`}>{project.name}</button>
          <span className="save-status" data-bad={save === 'falha' ? '' : undefined}><span className="wide">{status}</span><span className="narrow" aria-hidden="true">{brief}</span></span>
        </div>
        <div className="transport">
          <button type="button" className="play" onClick={studio.toggle} data-busy={playback === 'preparando' ? '' : undefined}>
            {playing ? <PauseIcon /> : <PlayIcon />}
            <span>{playback === 'preparando' ? 'Preparando' : playing ? 'Pausar' : 'Tocar'}</span>
          </button>
          <button type="button" className="icon-btn" onClick={studio.rewind} aria-label="Início: voltar ao primeiro tempo" title="Início"><RewindIcon /></button>
          <button type="button" className="btn bpm" onClick={() => setPanel(panel?.kind === 'andamento' ? null : { kind: 'andamento' })} aria-label={`Andamento: ${project.bpm} BPM. Mudar`}><b>{project.bpm}</b> BPM</button>
          <button type="button" className="btn undo" onClick={studio.undo} disabled={!history.past.length} aria-label="Desfazer"><UndoIcon /><span>Desfazer</span></button>
          <button type="button" className="icon-btn redo" onClick={studio.redo} disabled={!history.future.length} aria-label="Refazer" title="Refazer"><RedoIcon /></button>
        </div>
        <div className="top-file">
          <button type="button" className="btn btn-quiet" onClick={onSave}>Salvar</button>
          <button type="button" className="btn btn-quiet" onClick={() => setPanel(panel?.kind === 'mais' ? null : { kind: 'mais' })} aria-expanded={panel?.kind === 'mais'}><MoreIcon /><span>Mais</span></button>
        </div>
      </header>

      <main ref={mainRef} data-inline={width >= INLINE_FROM ? '' : undefined}>
        <button type="button" className="base" onClick={() => setPanel({ kind: 'bases' })} aria-label={`Base: ${baseOf(project.baseId)?.name ?? 'Batida livre'}. Ouvir outras`}>
          {baseOf(project.baseId)?.name ?? 'Batida livre'} <ChevronIcon />
        </button>
        <Grid view={view} pages={pages} inline={width >= INLINE_FROM} open={adjusting} brush={brush} onPage={setPage} onAdjust={adjust} onSwap={swap} />
        <button type="button" className="btn add" onClick={() => setPanel({ kind: 'sons', swap: null })}>
          <PlusIcon /> {canAddTrack(project) ? 'Adicionar som' : 'Trocar um som'}
        </button>
        {!touched && !auditioning && <p className="hint">Toque nos quadrados para mudar a batida. Segure um deles para ajustar força e tempo.</p>}
      </main>

      {adjusting && (
        <Adjust key={adjusting.trackId} trackId={adjusting.trackId} step={adjusting.step} view={view} brush={brushes[adjusting.trackId]} panelRef={adjustRef}
          onBrush={(a) => setBrushes((b) => ({ ...b, [adjusting.trackId]: a }))}
          onSelect={(step) => setPanel({ kind: 'ajustar', trackId: adjusting.trackId, step })}
          onSwap={() => swap(adjusting.trackId)} onClose={close} />
      )}
      {panel?.kind === 'sons' && <Library key={panel.swap} swap={panel.swap} onClose={close} onAdded={show} />}
      {panel?.kind === 'bases' && <Bases onClose={close} />}
      {panel?.kind === 'projetos' && <Projects {...panelProps} />}
      {panel?.kind === 'salvar' && <SaveDialog {...panelProps} />}
      {panel?.kind === 'andamento' && <Tempo {...panelProps} />}
      {panel?.kind === 'mais' && <More {...panelProps} />}
      {panel?.kind === 'ajuda' && <Help {...panelProps} />}
      {panel?.kind === 'creditos' && <Credits {...panelProps} />}

      <div className="notice-area" role={notice?.tone === 'erro' ? 'alert' : 'status'}>
        {notice && (
          <div className="notice" data-tone={notice.tone}>
            <span>{notice.text}</span>
            {notice.action && <button type="button" className="link" onClick={() => { notice.action!.run(); if (studio.state.notice?.id === notice.id) studio.dismiss(); }}>{notice.action.label}</button>}
            <button type="button" className="icon-btn" onClick={studio.dismiss} aria-label="Fechar aviso"><CloseIcon /></button>
          </div>
        )}
      </div>
    </div>
  );
}
