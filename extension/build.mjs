// Construye la extensión en extension/dist: service worker + UI compartida (diag/dist) + manifest.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const aqui = dirname(fileURLToPath(import.meta.url));
const dist = join(aqui, 'dist');
const ui = join(aqui, '..', 'diag', 'dist');
if (!existsSync(join(ui, 'index.html'))) throw new Error('Falta diag/dist: ejecuta antes "npm run build -w diag"');

rmSync(dist, { recursive: true, force: true });
await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    outDir: dist,
    emptyOutDir: false,
    target: 'es2022',
    lib: { entry: join(aqui, 'src', 'background.ts'), formats: ['es'], fileName: () => 'background.js' },
  },
});
cpSync(ui, join(dist, 'app'), { recursive: true });
cpSync(join(aqui, 'public'), dist, { recursive: true });

const manifest = JSON.parse(readFileSync(join(aqui, 'manifest.json'), 'utf8'));
// Versión de Chrome: solo números (1-4 grupos). CHOLLO_VERSION viene del workflow de Releases.
const version = (process.env.CHOLLO_VERSION || JSON.parse(readFileSync(join(aqui, '..', 'package.json'), 'utf8')).version).replace(/[^\d.]/g, '');
manifest.version = version;
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));
mkdirSync(dist, { recursive: true });
console.log(`Extensión ${version} construida en ${dist}`);
