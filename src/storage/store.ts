/** Projetos guardados neste aparelho, em IndexedDB. Nada sai daqui para a rede. */
import { parseProject, type ParseResult } from '../domain/parse.ts';
import type { Project } from '../domain/project.ts';
import type { Nicknames } from '../catalog/search.ts';

export interface SavedProject {
  id: string;
  name: string;
  baseId?: string;
  bpm: number;
  savedAt: number;
  /** Já recebeu nome do músico; antes disso é rascunho. */
  named: boolean;
}

interface Row extends SavedProject {
  /** Projeto como foi gravado; só vira `Project` depois de conferido. */
  data: unknown;
}

/** O que o estúdio precisa guardar. Outra implementação pode tomar o lugar do IndexedDB. */
export interface ProjectStore {
  /** Resolve só depois que a transação terminou de verdade. */
  save(p: Project, named: boolean): Promise<void>;
  list(): Promise<SavedProject[]>;
  open(id: string): Promise<(ParseResult & { named?: boolean }) | null>;
  remove(id: string): Promise<void>;
  last(): Promise<string | null>;
  nicknames(): Promise<Nicknames>;
  setNicknames(n: Nicknames): Promise<void>;
}

const DB = 'batuque-studio';

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Transação cancelada'));
  });

const result = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

export class IndexedDbStore implements ProjectStore {
  private db: Promise<IDBDatabase> | null = null;

  private open_(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('projects', { keyPath: 'id' });
        r.result.createObjectStore('settings');
      };
      r.onsuccess = () => {
        // Outra aba com versão nova do aplicativo precisa deste banco livre.
        r.result.onversionchange = () => {
          r.result.close();
          this.db = null;
        };
        resolve(r.result);
      };
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('Banco ocupado por outra aba'));
    });
    this.db.catch(() => (this.db = null));
    return this.db;
  }

  async save(p: Project, named: boolean) {
    const tx = (await this.open_()).transaction(['projects', 'settings'], 'readwrite');
    const row: Row = { id: p.id, name: p.name, bpm: p.bpm, savedAt: Date.now(), named, data: p };
    if (p.baseId) row.baseId = p.baseId;
    tx.objectStore('projects').put(row);
    tx.objectStore('settings').put(p.id, 'last');
    await done(tx);
  }

  async list() {
    const rows = await result<Row[]>((await this.open_()).transaction('projects').objectStore('projects').getAll());
    return rows.map(({ data: _, ...info }) => info).sort((a, b) => b.savedAt - a.savedAt);
  }

  async open(id: string) {
    const row = await result<Row | undefined>((await this.open_()).transaction('projects').objectStore('projects').get(id));
    return row ? { ...parseProject(row.data), named: row.named } : null;
  }

  async remove(id: string) {
    const tx = (await this.open_()).transaction('projects', 'readwrite');
    tx.objectStore('projects').delete(id);
    await done(tx);
  }

  private async setting<T>(key: string): Promise<T | undefined> {
    return result<T | undefined>((await this.open_()).transaction('settings').objectStore('settings').get(key));
  }

  async last() {
    return (await this.setting<string>('last')) ?? null;
  }

  async nicknames() {
    return (await this.setting<Nicknames>('nicknames')) ?? {};
  }

  async setNicknames(n: Nicknames) {
    const tx = (await this.open_()).transaction('settings', 'readwrite');
    tx.objectStore('settings').put(n, 'nicknames');
    await done(tx);
  }
}
