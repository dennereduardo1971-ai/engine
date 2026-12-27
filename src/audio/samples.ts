import { KIT, articulationOf, soundOf, type Take } from '../catalog/sounds.ts';
import { pickTake } from '../domain/timeline.ts';

/** Sons embutidos na página (versão em arquivo único): caminho → base64. */
declare global {
  var BATUQUE_SONS: Record<string, string> | undefined;
}

const bytes = new Map<string, Promise<ArrayBuffer>>();

async function fetchBytes(file: string): Promise<ArrayBuffer> {
  const inline = globalThis.BATUQUE_SONS?.[file];
  if (inline) return Uint8Array.from(atob(inline), (c) => c.charCodeAt(0)).buffer;
  const r = await fetch(new URL(file, document.baseURI));
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  return r.arrayBuffer();
}

/** Baixa o arquivo de um som uma única vez. Falha não fica guardada, para dar nova tentativa. */
export function download(soundId: string): Promise<ArrayBuffer> {
  const file = KIT.sounds[soundId]?.file;
  if (!file) return Promise.reject(new Error(`Som ausente: ${soundId}`));
  let b = bytes.get(file);
  if (!b) {
    b = fetchBytes(file);
    bytes.set(file, b);
    b.catch(() => bytes.delete(file));
  }
  return b;
}

/** Sons decodificados para um contexto de áudio. Cada arquivo é decodificado uma vez. */
export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<void>>();

  constructor(private readonly ctx: BaseAudioContext) {}

  has(soundId: string) {
    return this.buffers.has(soundId);
  }

  get(soundId: string): AudioBuffer | undefined {
    return this.buffers.get(soundId);
  }

  /** Carrega o que falta e devolve os sons que falharam. */
  async load(soundIds: Iterable<string>): Promise<string[]> {
    const failed: string[] = [];
    await Promise.all(
      [...new Set(soundIds)].map(async (id) => {
        try {
          await this.loadOne(id);
        } catch {
          failed.push(id);
        }
      }),
    );
    return failed;
  }

  private loadOne(id: string): Promise<void> {
    if (this.buffers.has(id)) return Promise.resolve();
    let p = this.loading.get(id);
    if (!p) {
      // decodeAudioData consome o ArrayBuffer; a cópia preserva o original para outro contexto.
      p = download(id)
        .then((b) => this.ctx.decodeAudioData(b.slice(0)))
        .then((b) => void this.buffers.set(id, b))
        .finally(() => this.loading.delete(id));
      this.loading.set(id, p);
    }
    return p;
  }
}

/** Força leve usa a camada leve: muda o timbre, e não só o volume. */
export function layerFor(velocity: number, layers: number): number {
  return Math.min(layers - 1, Math.floor(velocity ** 1.2 * layers));
}

export function takeFor(soundId: string, articulation: string | undefined, velocity: number, trackId: string, ordinal: number): Take | undefined {
  const sound = soundOf(soundId);
  const layers = sound && KIT.sounds[soundId]?.articulations[articulationOf(sound, articulation).id];
  if (!layers?.length) return undefined;
  const takes = layers[layerFor(velocity, layers.length)]!;
  return takes[pickTake(trackId, ordinal, takes.length)];
}
