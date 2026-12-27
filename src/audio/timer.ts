/** Relógio de verificação num Worker, porque o navegador atrasa o setInterval da página. */
export class Timer {
  private stopFn: (() => void) | null = null;

  constructor(private readonly ms: number, private readonly fn: () => void) {}

  start() {
    if (this.stopFn) return;
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${this.ms})`], { type: 'text/javascript' }));
      const worker = new Worker(url);
      worker.onmessage = this.fn;
      // Página que proíbe Worker: volta ao setInterval.
      worker.onerror = () => {
        worker.terminate();
        if (this.stopFn) this.fallback();
      };
      this.stopFn = () => {
        worker.terminate();
        URL.revokeObjectURL(url);
      };
    } catch {
      this.fallback();
    }
  }

  private fallback() {
    const id = setInterval(this.fn, this.ms);
    this.stopFn = () => clearInterval(id);
  }

  stop() {
    this.stopFn?.();
    this.stopFn = null;
  }
}
