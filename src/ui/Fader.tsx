import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Passo das setas do teclado. */
  step: number;
  /** Valor para onde o toque duplo volta. */
  reset: number;
  text: string;
  onChange: (v: number) => void;
  /** Fim do gesto: fecha a ação no Desfazer. */
  onEnd: () => void;
  /** Mostra só a barra, com o nome para leitor de tela. */
  bare?: boolean;
  disabled?: boolean;
}

/**
 * Controle de barra. Arrastar é relativo, então o valor nunca salta; tocar num ponto leva até ele;
 * tocar duas vezes volta ao padrão.
 */
export function Fader({ label, value, min, max, step, reset, text, onChange, onEnd, bare, disabled }: Props) {
  const drag = useRef<{ x: number; from: number; width: number; left: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const range = max - min;
  const at = (value - min) / range;
  const zero = min < 0 ? -min / range : 0;
  const put = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, from: value, width: r.width, left: r.left, moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < 4) return;
    d.moved = true;
    put(d.from + ((e.clientX - d.x) / d.width) * range);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved && e.type === 'pointerup') {
      const double = e.timeStamp - lastTap.current < 350;
      lastTap.current = double ? 0 : e.timeStamp;
      put(double ? reset : min + ((e.clientX - d.left) / d.width) * range);
    }
    onEnd();
  };
  const key = (e: KeyboardEvent) => {
    if (disabled) return;
    const big = Math.max(step, range / 10);
    const next = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, PageUp: value + big, PageDown: value - big, Home: min, End: max, Backspace: reset }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    put(next);
    onEnd();
  };

  return (
    <div
      className={bare ? 'fader fader-bare' : 'fader'}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value * 1000) / 1000}
      aria-valuetext={text}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      {!disabled && <span className="fader-fill" style={{ left: `${Math.min(at, zero) * 100}%`, width: `${Math.abs(at - zero) * 100}%` }} />}
      {!disabled && <span className="fader-line" style={{ left: `${at * 100}%` }} />}
      {!bare && <span className="fader-label">{label}</span>}
      <span className="fader-value">{text}</span>
    </div>
  );
}
