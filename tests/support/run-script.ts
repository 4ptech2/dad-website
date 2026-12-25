import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Runs one of the real commands in scripts/, in an empty folder holding only the files given. */
export function runScript(script: string, files: Record<string, string | Buffer>, environment: Record<string, string> = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'm9-'));
  try {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), content);
    }
    return spawnSync(process.execPath, [fileURLToPath(new URL(`../../scripts/${script}`, import.meta.url))], {
      cwd: folder,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_ACTIONS: '', ...environment },
    });
  } finally {
    rmSync(folder, { recursive: true });
  }
}
