// Keep automation hooks out of the published bundle and compiled files on disk.
import { context } from 'esbuild';

const build = await context({
  entryPoints: ['src/main.js'],
  define: { 'import.meta.hoptownTest': 'true' },
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2020',
  outdir: 'dist',
  entryNames: 'game',
  chunkNames: 'chunks/[name]-[hash]',
  write: false,
});
const { port } = await build.serve({ servedir: '.', host: '127.0.0.1', port: 8123 });
console.log('Local browser test server listening on port', port);
