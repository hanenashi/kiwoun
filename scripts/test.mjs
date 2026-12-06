import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const unitFiles = ['test_okounguts.js', 'test_club_directory.js']
  .map(name => path.join(root, 'tests', name)).filter(existsSync);
if (unitFiles.length) {
  const unit = spawnSync(process.execPath, ['--test', ...unitFiles], { cwd: root, stdio: 'inherit' });
  if (unit.error) console.error(unit.error.message);
  if (unit.status !== 0) process.exit(unit.status ?? 1);
}
const workspacePython = path.resolve(root, '../okoun-gateway/.venv/bin/python');
const python = process.env.KIWOUN_TEST_PYTHON || (existsSync(workspacePython) ? workspacePython : 'python3');
const result = spawnSync(python, ['-m', 'unittest', 'discover', '-s', 'tests', '-v'], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
