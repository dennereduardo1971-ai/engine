import { useEffect, useRef, type ReactNode } from 'react';
import { useEscape } from './context.ts';
import { CloseIcon } from './icons.tsx';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Botão principal, sempre visível no rodapé. */
  footer?: ReactNode;
  /**
   * "lado" sobe no celular e abre na lateral no computador; "alto" é igual, mas de altura fixa,
   * para o teclado do celular não cobrir a busca; "solto" é uma caixinha perto do topo.
   */
  place?: 'lado' | 'alto' | 'solto';
  closeLabel?: string;
  /** Só texto: a área rola pelo teclado mesmo sem botão dentro. */
  text?: boolean;
}

/** Painel por cima da grade. O transporte continua à mão; Esc fecha e devolve o foco a quem abriu. */
export function Sheet({ title, onClose, children, footer, place = 'lado', closeLabel = 'Fechar', text }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEscape(onClose);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current;
    first?.focus({ preventScroll: true });
    return () => opener?.isConnected ? opener.focus({ preventScroll: true }) : undefined;
  }, []);
  return (
    <section ref={ref} className={`sheet sheet-${place}${place === 'alto' ? ' sheet-lado' : ''}`} role="dialog" aria-label={title} tabIndex={-1}>
      <header className="sheet-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={closeLabel}>
          <CloseIcon />
        </button>
      </header>
      <div className="sheet-body" tabIndex={text ? 0 : undefined}>{children}</div>
      {footer && <footer className="sheet-foot">{footer}</footer>}
    </section>
  );
}
