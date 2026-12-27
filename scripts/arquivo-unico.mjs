/**
 * Junta o build num único HTML, com os sons dentro. Abre sem servidor e sem internet:
 * serve para mostrar uma versão a alguém sem publicar nada.
 *
 *   npm run build && npm run arquivo-unico [destino.html]
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2] ?? 'dist/batuque-studio.html';
const read = (f) => readFileSync(`dist/${f}`, 'utf8');
const sounds = Object.fromEntries(readdirSync('dist/sons/roda-1').map((f) => [`sons/roda-1/${f}`, readFileSync(`dist/sons/roda-1/${f}`).toString('base64')]));

const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, f) => `<style>${read(f)}</style>`)
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="data:image/svg+xml;base64,${readFileSync('dist/icone.svg').toString('base64')}">`)
  .replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, f) => `<script>BATUQUE_SONS=${JSON.stringify(sounds)}</script>\n<script type="module">${read(f).replace(/<\/script/g, '<\\/script')}</script>`);

if (/(src|href)="\.\//.test(html)) throw new Error('Sobrou referência a arquivo de fora.');
writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1e6).toFixed(1)} MB`);
