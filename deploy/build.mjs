import { copyFile, cp, lstat, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build, transform } from 'esbuild';

const site = process.argv.includes('--site');
const outdir = site ? '_site/dist' : 'dist';

await rm(site ? '_site' : join(outdir, 'chunks'), { recursive: true, force: true });
await build({
  entryPoints: ['src/main.js'],
  define: { 'import.meta.hoptownTest': 'false' },
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2020',
  outdir,
  entryNames: 'game',
  chunkNames: 'chunks/[name]-[hash]',
  minify: true,
  sourcemap: false,
  legalComments: 'none',
});

if (site) {
  const { code: css } = await transform(await readFile('style.css', 'utf8'), {
    loader: 'css',
    minify: true,
  });
  await Promise.all([
    copyFile('index.html', '_site/index.html'),
    writeFile('_site/style.css', css),
    cp('assets', '_site/assets', {
      recursive: true,
      filter: async source => {
        const entry = await lstat(source);
        return entry.isDirectory() || (entry.isFile() && /\.(?:webp|png|glb(?:\.gz)?)$/.test(source));
      },
    }),
    cp('fonts', '_site/fonts', {
      recursive: true,
      filter: async source => {
        const entry = await lstat(source);
        return entry.isDirectory() || (entry.isFile() && /(?:\.woff2|\/LICENSE\.txt)$/.test(source));
      },
    }),
  ]);
}
