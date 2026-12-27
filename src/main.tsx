import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Studio } from './app/studio.ts';
import { WebAudioEngine } from './audio/engine.ts';
import { renderProject } from './export/render.ts';
import { IndexedDbStore } from './storage/store.ts';
import { App } from './ui/App.tsx';
import { StudioContext } from './ui/context.ts';
import './ui/style.css';

const engine = new WebAudioEngine();
const studio = new Studio(engine, new IndexedDbStore());

/** Para diagnóstico em aparelho real e para os testes de navegador. Ver README. */
declare global {
  var batuque: { studio: Studio; engine: WebAudioEngine; renderProject: typeof renderProject };
}
globalThis.batuque = { studio, engine, renderProject };

// Armazenamento travado não pode segurar a tela: depois de um segundo, abre com a base.
await Promise.race([studio.restore(), new Promise((r) => setTimeout(r, 1000))]);

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <StudioContext value={studio}>
      <App />
    </StudioContext>
  </StrictMode>,
);
