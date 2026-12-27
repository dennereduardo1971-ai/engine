import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BASES, baseOf } from '../catalog/bases.ts';
import { CREDITS } from '../catalog/credits.ts';
import { searchSounds } from '../catalog/search.ts';
import { FAMILIES, soundName, soundOf, type Family, type Sound } from '../catalog/sounds.ts';
import { canAddTrack, setBpm } from '../domain/commands.ts';
import { BPM_MAX, BPM_MIN, nextName } from '../domain/project.ts';
import type { SavedProject } from '../storage/store.ts';
import { useStudio, type Panel } from './context.ts';
import { Fader } from './Fader.tsx';
import { when } from './format.ts';
import { MinusIcon, PlusIcon, SearchIcon } from './icons.tsx';
import { Sheet } from './Sheet.tsx';

interface PanelProps {
  onClose: () => void;
  onOpen: (p: Panel) => void;
}

/** Biblioteca: ouvir, adicionar ou trocar. Fica aberta para experimentar vários com a música andando. */
export function Library({ swap, onClose, onAdded }: { swap: string | null; onClose: () => void; onAdded: (trackId: string) => void }) {
  const [studio, { history, nicknames, recent }] = useStudio();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [heard, setHeard] = useState<{ id: string; art: number } | null>(null);
  const project = history.present;
  const full = !canAddTrack(project);
  const target = project.tracks.find((t) => t.id === (swap ?? picked));
  const choosing = !swap && full && !target;
  const found = searchSounds(query, nicknames);
  const unknown = query.trim().length > 1 && !found.length;

  const hear = (s: Sound) => {
    // Tocar de novo passa para a articulação seguinte.
    const art = heard?.id === s.id ? (heard.art + 1) % s.articulations.length : 0;
    setHeard({ id: s.id, art });
    studio.preview({ soundId: s.id, articulation: s.articulations[art]!.id });
  };
  const use = (s: Sound) => {
    if (unknown) studio.teach(query, s.id);
    if (target) studio.swapSound(target.id, s.id);
    else {
      const id = studio.addSound(s.id);
      if (id) onAdded(id);
    }
  };

  const row = (s: Sound) => (
    <li key={s.id} className="item" data-family={s.family}>
      <button type="button" className="item-main" onClick={() => hear(s)}>
        <span className="sr">Ouvir </span>
        <strong>{s.name}</strong>
        <small>{heard?.id === s.id ? `Ouvindo: ${s.articulations[heard.art]!.name.toLowerCase()}` : s.detail}</small>
      </button>
      <button type="button" className="btn" disabled={choosing || target?.soundId === s.id} onClick={() => use(s)} aria-label={`${target ? 'Trocar por' : 'Adicionar'} ${s.name}`}>
        {target ? (target.soundId === s.id ? 'Em uso' : 'Trocar') : 'Adicionar'}
      </button>
    </li>
  );
  const group = (title: string, list: Sound[]) => list.length > 0 && (
    <div key={title}>
      <h3>{title}</h3>
      <ul>{list.map(row)}</ul>
    </div>
  );

  return (
    <Sheet title={target ? `Trocar ${soundName(target.soundId)}` : 'Adicionar som'} onClose={onClose} place="alto">
      <label className="search">
        <SearchIcon />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} placeholder="Nome ou jeito de falar: tique, teco, tum" aria-label="Buscar som" enterKeyHint="search" autoComplete="off" />
      </label>
      {!swap && full && (
        <div className="field">
          <span className="field-label" id="qual">Oito faixas é o limite. Qual delas trocar?</span>
          <div className="choice" role="group" aria-labelledby="qual">
            {project.tracks.map((t) => (
              <button key={t.id} type="button" aria-pressed={picked === t.id} onClick={() => setPicked(t.id)}>{soundName(t.soundId)}</button>
            ))}
          </div>
        </div>
      )}
      {unknown ? (
        <>
          <p className="note">Ainda não conheço “{query.trim()}”. Escolha o som abaixo e eu guardo esse nome.</p>
          {group('Todos', searchSounds(''))}
        </>
      ) : query.trim() ? (
        <ul>{found.map(row)}</ul>
      ) : (
        <>
          {group('Recentes', recent.map(soundOf).filter((s): s is Sound => !!s))}
          {(Object.keys(FAMILIES) as Family[]).map((f) => group(FAMILIES[f], found.filter((s) => s.family === f)))}
        </>
      )}
    </Sheet>
  );
}

/** Bases de fábrica: tocar no nome ouve por cima; só "Usar em nova cópia" muda de projeto. */
export function Bases({ onClose }: { onClose: () => void }) {
  const [studio, { auditioning, history }] = useStudio();
  const [chosen, setChosen] = useState<string | null>(null);
  const cancel = () => {
    studio.cancelAudition();
    onClose();
  };
  const choose = (id: string, silent: boolean) => {
    setChosen(id);
    if (silent) studio.cancelAudition();
    else void studio.audition(id);
  };
  return (
    <Sheet title="Bases" onClose={cancel} closeLabel={auditioning ? 'Cancelar prévia e voltar' : 'Fechar'}>
      <ul>
        {BASES.map((b) => {
          const on = chosen === b.id;
          const silent = b.tracks.every((t) => !t.letters);
          return (
            <li key={b.id} className="item item-tall" data-on={on ? '' : undefined}>
              <button type="button" className="item-main" aria-expanded={on} onClick={() => choose(b.id, silent)}>
                {!silent && <span className="sr">Ouvir </span>}
                <strong>{b.name}</strong>
                <small>{auditioning?.baseId === b.id ? 'Ouvindo agora' : silent ? b.detail : `${b.detail} · ${b.bpm} BPM`}</small>
              </button>
              {on && (
                <button type="button" className="btn btn-main" onClick={() => void studio.useBase(b.id).then((ok) => ok && onClose())}>
                  Usar em nova cópia
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="note">{history.present.name} continua como está, em Mais, Meus projetos.</p>
    </Sheet>
  );
}

export function Projects({ onClose }: PanelProps) {
  const [studio, { history }] = useStudio();
  const [list, setList] = useState<SavedProject[] | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const load = () => studio.listProjects().then(setList, () => setList([]));
  useEffect(() => {
    let live = true;
    studio.listProjects().then((l) => live && setList(l), () => live && setList([]));
    return () => void (live = false);
  }, [studio]);
  return (
    <Sheet title="Meus projetos" onClose={onClose}>
      <div className="actions">
        <button type="button" className="btn" onClick={() => void studio.duplicate().then((ok) => ok && onClose())}>Duplicar este</button>
        <button type="button" className="btn" onClick={() => file.current?.click()}>Abrir arquivo</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void f.text().then((t) => studio.importText(t)).then((ok) => ok && onClose());
        }} />
      </div>
      {list?.length === 0 && <p className="note">Nada guardado ainda. A sua batida é salva sozinha depois da primeira mudança.</p>}
      <ul>
        {list?.map((p) => {
          const current = p.id === history.present.id;
          return (
            <li key={p.id} className="item" data-on={current ? '' : undefined}>
              <button type="button" className="item-main" onClick={() => void studio.openProject(p.id).then((ok) => ok && onClose())}>
                <span className="sr">Abrir </span>
                <strong>{p.name}</strong>
                <small>{[current ? 'Aberto agora' : null, baseOf(p.baseId)?.name, `${p.bpm} BPM`, p.named ? null : 'rascunho', when(p.savedAt)].filter(Boolean).join(' · ')}</small>
              </button>
              {!current && (confirming === p.id ? (
                <button type="button" className="btn btn-danger" onClick={() => void studio.removeProject(p.id).then(load)} aria-label={`Confirmar: excluir ${p.name}`}>Excluir mesmo</button>
              ) : (
                <button type="button" className="btn" onClick={() => setConfirming(p.id)} aria-label={`Excluir ${p.name}`}>Excluir</button>
              ))}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function SaveDialog({ onClose }: PanelProps) {
  const [studio, { named, history }] = useStudio();
  const [name, setName] = useState(named ? history.present.name : nextName([]));
  const touched = useRef(false);
  useEffect(() => {
    if (!named) void studio.savedNames().then((n) => !touched.current && setName(nextName(n)));
  }, [studio, named]);
  return (
    <Sheet title={named ? 'Mudar o nome' : 'Salvar'} onClose={onClose} place="solto">
      <form onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) void studio.saveAs(name).then((ok) => ok && onClose());
      }}>
        <label className="field">
          <span className="field-label">Nome</span>
          <input data-autofocus className="text" value={name} maxLength={60} onFocus={(e) => e.target.select()} onChange={(e) => { touched.current = true; setName(e.target.value); }} />
        </label>
        <div className="actions">
          <button type="submit" className="btn btn-main" disabled={!name.trim()}>Salvar neste aparelho</button>
        </div>
      </form>
    </Sheet>
  );
}

export function Tempo({ onClose }: PanelProps) {
  const [studio, { history }] = useStudio();
  const bpm = history.present.bpm;
  const taps = useRef<number[]>([]);
  const set = (v: number, gesture?: string) => studio.edit((p) => setBpm(p, v), gesture);
  const tap = () => {
    const now = performance.now();
    if (now - (taps.current.at(-1) ?? 0) > 2000) taps.current = [];
    taps.current = [...taps.current, now].slice(-8);
    const t = taps.current;
    if (t.length > 2) set((60000 * (t.length - 1)) / (t.at(-1)! - t[0]!), 'bater');
  };
  return (
    <Sheet title="Andamento" onClose={() => (studio.endGesture(), onClose())} place="solto">
      <div className="tempo">
        <button type="button" className="icon-btn" onClick={() => set(bpm - 1)} disabled={bpm <= BPM_MIN} aria-label="Um BPM a menos"><MinusIcon /></button>
        <output><b>{bpm}</b> BPM</output>
        <button type="button" className="icon-btn" onClick={() => set(bpm + 1)} disabled={bpm >= BPM_MAX} aria-label="Um BPM a mais"><PlusIcon /></button>
      </div>
      <Fader label="Andamento" value={bpm} min={BPM_MIN} max={BPM_MAX} step={1} reset={baseOf(history.present.baseId)?.bpm ?? 96} text={`${bpm}`} onChange={(v) => set(v, 'andamento')} onEnd={studio.endGesture} />
      <div className="actions">
        <button type="button" className="btn btn-tap" onPointerDown={tap} onKeyDown={(e) => e.key === 'Enter' && !e.repeat && tap()}>Bater o tempo</button>
      </div>
    </Sheet>
  );
}

export function More({ onClose, onOpen }: PanelProps) {
  const [studio, { history, named }] = useStudio();
  const item = (label: string, run: () => void, disabled = false) => (
    <li><button type="button" className="menu-item" disabled={disabled} onClick={run}>{label}</button></li>
  );
  const then = (run: () => void) => () => {
    run();
    onClose();
  };
  return (
    <Sheet title="Mais" onClose={onClose} place="solto">
      <ul className="menu">
        {item('Meus projetos', () => onOpen({ kind: 'projetos' }))}
        {item('Duplicar este projeto', then(() => void studio.duplicate()))}
        {named && item('Mudar o nome', () => onOpen({ kind: 'salvar' }))}
        {item('Baixar cópia', then(studio.download))}
        {item('Refazer', studio.redo, !history.future.length)}
        {item('Ajuda', () => onOpen({ kind: 'ajuda' }))}
        {item('Sobre os sons', () => onOpen({ kind: 'creditos' }))}
      </ul>
    </Sheet>
  );
}

const Line = ({ what, how }: { what: string; how: ReactNode }) => (
  <>
    <dt>{what}</dt>
    <dd>{how}</dd>
  </>
);

export function Help({ onClose }: PanelProps) {
  return (
    <Sheet title="Ajuda" onClose={onClose} text>
      <dl className="help">
        <Line what="Mudar a batida" how="Toque nos quadrados. Deslize de lado para marcar vários." />
        <Line what="Ajustar uma batida" how="Segure o quadrado. Sem soltar, suba ou desça para mudar a força." />
        <Line what="Ouvir um som" how="Toque no nome dele." />
        <Line what="Ler a grade" how="Altura é força. Deslocado para o lado é adiantado ou atrasado. A letra diz como o instrumento é tocado." />
        <Line what="Voltar um controle ao padrão" how="Toque duas vezes nele." />
        <Line what="No teclado" how="Espaço toca e pausa. Setas andam pela grade e Enter liga ou desliga. Ctrl+Z desfaz, Ctrl+Shift+Z refaz, Ctrl+S salva." />
        <Line what="Onde fica guardado" how="Só neste aparelho e neste navegador. Para levar a outro, use Mais, Baixar cópia." />
      </dl>
    </Sheet>
  );
}

export function Credits({ onClose }: PanelProps) {
  return (
    <Sheet title="Sobre os sons" onClose={onClose}>
      <p className="note">Instrumentos reais, gravados toque a toque. Os timbres ainda estão em avaliação.</p>
      {Object.values(CREDITS).map((c) => (
        <div key={c.name} className="credit">
          <h3>{c.name}</h3>
          <p>{c.authors}. {c.players && `${c.players}. `}</p>
          <p>{c.changes}</p>
          <p>
            <a href={c.url} target="_blank" rel="noreferrer">Gravações originais</a> · <a href={c.licenseUrl} target="_blank" rel="noreferrer">Licença {c.license}</a>
          </p>
        </div>
      ))}
    </Sheet>
  );
}

