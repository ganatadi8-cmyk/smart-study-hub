import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distIndexPath = path.join(rootDir, 'dist', 'index.html');
const ssrDir = path.join(rootDir, 'dist-ssr');
const ssrEntryPath = path.join(ssrDir, 'entry-server.js');

const { renderHomeHtml } = await import(pathToFileURL(ssrEntryPath).href);
const renderedHtml = renderHomeHtml();
const template = fs.readFileSync(distIndexPath, 'utf8');

if (!template.includes('<div id="root"></div>')) {
  throw new Error('Could not find <div id="root"></div> placeholder in dist/index.html');
}

const outputHtml = template.replace('<div id="root"></div>', `<div id="root">${renderedHtml}</div>`);
fs.writeFileSync(distIndexPath, outputHtml, 'utf8');
fs.rmSync(ssrDir, { recursive: true, force: true });
console.log('Prerendered home HTML into dist/index.html');
