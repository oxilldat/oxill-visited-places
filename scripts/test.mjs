import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
await build({ entryPoints: ['tests/core.test.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: '.test/core.cjs',
  alias: { obsidian: path.resolve('tests/obsidian-mock.ts') } });
const result = spawnSync(process.execPath, ['--test', '.test/core.cjs'], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
