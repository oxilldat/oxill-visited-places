import * as esbuild from 'esbuild';
import fs from 'node:fs/promises';
const production = process.argv.includes('production');
const context = await esbuild.context({
  entryPoints: ['src/main.ts'], bundle: true, external: ['obsidian'], format: 'cjs',
  target: 'es2022', outfile: 'main.js', minify: production, sourcemap: !production, loader: { '.jpg': 'dataurl' },
  logLevel: 'info', plugins: [{ name: 'styles', setup(build) {
    build.onEnd(async result => { if (!result.errors.length) await fs.copyFile('main.css', 'styles.css'); });
  } }]
});
if (production) { await context.rebuild(); await context.dispose(); } else await context.watch();
