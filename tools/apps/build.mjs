import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import Babel from '@babel/standalone';
import autoprefixer from 'autoprefixer';
import { build, transform } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '../..');
const check = process.argv.includes('--check');
const packaged = (path) => readFileSync(join(here, 'node_modules', path), 'utf8').replaceAll('\r\n', '\n');

const APPS = {
  'address-labels': {},
  'image-comparator': {},
  'kuji-calculator': {},
  'levanstein-visualizer': {},
  'marine-kanji-mastery': {},
  'otayori-check': {},
  'pdf-batch-filler': {
    theme: {
      colors: {
        surface: { 50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 700: '#334155', 800: '#1e293b', 900: '#0f172a' }
      }
    }
  },
  'snap-frame': {},
  'songwriter-codex': { icons: true },
  'video-censor': {}
};

const LIBRARIES = {
  'react.js': ['react/umd/react.production.min.js', 'react-dom/umd/react-dom.production.min.js'],
  'vexflow.js': ['vexflow/build/cjs/vexflow.js'],
  'tone.js': ['tone/build/Tone.js'],
  'Tone.js.LICENSE.txt': ['tone/build/Tone.js.LICENSE.txt'],
  'pdf.min.js': ['pdfjs-dist/build/pdf.min.js'],
  'pdf.worker.min.js': ['pdfjs-dist/build/pdf.worker.min.js'],
  'pdf-lib.min.js': ['pdf-lib/dist/pdf-lib.min.js'],
  'fontkit.umd.min.js': ['@pdf-lib/fontkit/dist/fontkit.umd.min.js']
};

const stale = [];
const built = new Map();
const text = (path) => built.get(normalize(path)) ?? readFileSync(join(site, path), 'utf8');
function put(path, content) {
  built.set(path, content);
  const file = join(site, path);
  if (existsSync(file) && readFileSync(file, 'utf8') === content) return;
  if (check) {
    stale.push(path);
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

// The same translation the browser did before. It turns `const` into `var`, and some sources read a name above its declaration.
const PRESETS = ['react', ['env', { modules: false }]];

const bundle = async (app, entry, output) => {
  const { outputFiles } = await build({
    entryPoints: [join(site, app, entry)],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2015',
    minify: true,
    charset: 'utf8',
    plugins: [{
      name: 'app-sources',
      setup(builder) {
        builder.onLoad({ filter: /\.jsx?$/ }, ({ path }) => ({
          contents: Babel.transform(readFileSync(path, 'utf8'), { presets: PRESETS, filename: relative(site, path) }).code,
          loader: 'js'
        }));
      }
    }]
  });
  put(`${app}/${output}`, `// Written by tools/apps from ${entry}\n${outputFiles[0].text}`);
};

const program = async (app) => {
  const source = readFileSync(join(site, app, 'app.jsx'), 'utf8');
  if (/^import /m.test(source)) return bundle(app, 'app.jsx', 'app.js');
  const translated = Babel.transform(source, { presets: PRESETS, filename: `${app}/app.jsx` }).code;
  const { code } = await transform(`'use strict';\n${translated}`, { format: 'iife', target: 'es2015', minify: true, charset: 'utf8' });
  put(`${app}/app.js`, `// Written by tools/apps from app.jsx\n${code}`);
};

const styles = async (app, theme = {}) => {
  const content = ['index.html', '*.jsx'].map((file) => join(site, app, file));
  const { css } = await postcss([tailwindcss({ content, theme: { extend: theme } }), autoprefixer()]).process('@tailwind base;@tailwind components;@tailwind utilities', { from: undefined });
  const { code } = await transform(css, { loader: 'css', minify: true, charset: 'utf8' });
  put(`${app}/tailwind.css`, code);
};

const icons = async (app) => {
  const used = [...readFileSync(join(site, app, 'app.jsx'), 'utf8').matchAll(/data-lucide="([a-z0-9-]+)"/g)].map(([, name]) => name);
  const names = [...new Set(used.map((name) => name.replace(/(^|-)([a-z0-9])/g, (_, _dash, letter) => letter.toUpperCase())))].sort();
  const { outputFiles } = await build({
    stdin: { contents: `import { createIcons, ${names.join(', ')} } from 'lucide';\nwindow.lucide = { createIcons: () => createIcons({ icons: { ${names.join(', ')} } }) };`, resolveDir: here },
    bundle: true,
    write: false,
    minify: true,
    format: 'iife'
  });
  put(`${app}/icons.js`, outputFiles[0].text);
};

// A browser keeps files for ten minutes under their address, so the address changes with the content.
const addresses = (app) => {
  const page = readFileSync(join(site, app, 'index.html'), 'utf8');
  const stamped = page.replace(/(src|href)="((?:\.\.\/lib\/)?[\w.-]+\.(?:js|css))(?:\?v=\w+)?"/g, (_, attribute, file) => {
    const version = createHash('sha256').update(text(join(app, file))).digest('hex').slice(0, 8);
    return `${attribute}="${file}?v=${version}"`;
  });
  put(`${app}/index.html`, stamped);
};

const licences = () =>
  [...new Set([...Object.values(LIBRARIES).flat(), 'lucide/', 'tailwindcss/'].map((path) => path.match(/^(@[^/]+\/)?[^/]+/)[0]))]
    .map((name) => {
      const { version, license } = JSON.parse(packaged(`${name}/package.json`));
      const file = readdirSync(join(here, 'node_modules', name)).find((entry) => /^licen[cs]e/i.test(entry));
      return `${name} ${version} (${license})\n\n${file ? packaged(`${name}/${file}`).trim() : `The package carries no licence text; its package.json names ${license}.`}\n`;
    })
    .join(`\n${'-'.repeat(72)}\n\n`);

for (const [file, parts] of Object.entries(LIBRARIES)) {
  put(`lib/${file}`, parts.map((part) => packaged(part).replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n')).join('\n'));
}
put('lib/LICENSES.txt', licences());
for (const [app, { theme, icons: hasIcons }] of Object.entries(APPS)) {
  await Promise.all([program(app), styles(app, theme), hasIcons && icons(app)]);
  addresses(app);
}
await bundle('mosaic', 'app.js', 'script.js');
addresses('mosaic');

if (stale.length) {
  console.error(`Not built from the current sources: ${stale.join(', ')}\nRun: npm run build (in ${relative(site, here)})`);
  process.exit(1);
}
console.log(check ? 'Everything is built from the current sources.' : `Built ${Object.keys(APPS).length} apps.`);
