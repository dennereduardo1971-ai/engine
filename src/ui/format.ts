const signed = (v: number, unit: string) => (v === 0 ? `0${unit}` : `${v > 0 ? '+' : '−'}${Math.abs(v)}${unit}`);

export const percent = (v: number) => `${Math.round(v * 100)}%`;
export const decibels = (v: number) => signed(Math.round(v), ' dB');
export const millis = (v: number) => signed(Math.round(v), ' ms');
export const semitones = (v: number) => signed(v, ' st');
export const panorama = (v: number) => {
  const p = Math.round(v * 100);
  return p === 0 ? 'Centro' : `${Math.abs(p)} ${p < 0 ? 'E' : 'D'}`;
};

/** "tempo 2, divisão 3": como o leitor de tela anuncia um passo. */
export const stepLabel = (step: number, perBeat: number) => `tempo ${Math.floor(step / perBeat) + 1}, divisão ${(step % perBeat) + 1}`;

export function when(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? `hoje, ${time}` : `${d.toLocaleDateString('pt-BR')}, ${time}`;
}
