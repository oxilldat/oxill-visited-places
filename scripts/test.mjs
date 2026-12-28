import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
await build({ entryPoints: ['tests/core.test.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: '.test/core.cjs',
  alias: { obsidian: path.resolve('tests/obsidian-mock.ts') } });
const result = spawnSync(process.execPath, ['--test', '.test/core.cjs'], { stdio: 'inherit' });
await build({ entryPoints: ['tests/lifecycle.test.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: '.test/lifecycle.cjs',
  loader: { '.jpg': 'dataurl', '.css': 'empty' }, alias: { obsidian: path.resolve('tests/obsidian-mock.ts') },
  plugins: [{ name: 'modal-lifecycle', setup(bundler) { bundler.onResolve({ filter: /ui\/places-modal$/ }, () => ({ path: path.resolve('tests/modal-lifecycle-mock.ts') })); } }] });
const lifecycle = spawnSync(process.execPath, ['--test', '.test/lifecycle.cjs'], { stdio: 'inherit' });
process.exitCode = (result.status ?? 1) || (lifecycle.status ?? 1);

await build({entryPoints:['tests/render.test.ts'],bundle:true,platform:'node',format:'cjs',outfile:'.test/render.cjs',alias:{obsidian:path.resolve('tests/obsidian-mock.ts'),'maplibre-gl':path.resolve('tests/maplibre-mock.ts')}});
const render = spawnSync(process.execPath,['--test','.test/render.cjs'],{stdio:'inherit'});
process.exitCode = process.exitCode || (render.status ?? 1);
