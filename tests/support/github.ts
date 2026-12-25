// Stands in for the parts of GitHub that the workflows talk to: a real repository on this machine, and a small
// program, gh.mjs, that takes the place of "gh" and answers from it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const git = (folder: string, ...words: string[]) =>
  execFileSync('git', ['-c', 'user.name=Made up', '-c', 'user.email=made-up@example.com', '-c', 'push.negotiate=false', ...words], { cwd: folder, encoding: 'utf8' }).trim();

/** Puts the project in this folder on a GitHub of its own, in the folder "elsewhere". */
export function gitHubFor(project: string, elsewhere: string) {
  mkdirSync(join(elsewhere, 'bin'), { recursive: true });
  git(elsewhere, 'init', '--quiet', '--bare', '--initial-branch=main', 'site.git');
  git(project, 'init', '--quiet', '--initial-branch=main');
  git(project, 'remote', 'add', 'origin', join(elsewhere, 'site.git'));

  const program = fileURLToPath(new URL('gh.mjs', import.meta.url));
  writeFileSync(join(elsewhere, 'bin/gh'), `#!/bin/sh\nSTAND_IN='${elsewhere}' exec '${process.execPath}' '${program}' "$@"\n`, { mode: 0o755 });

  return {
    repository: `file://${join(elsewhere, 'site.git')}`,
    /** Put this first in PATH. */
    programs: join(elsewhere, 'bin'),
    /** Saves everything in the project as the newest version of main, and returns its ID. */
    push(message: string): string {
      git(project, 'add', '--all');
      git(project, 'commit', '--quiet', '--message', message);
      git(project, 'push', '--quiet', 'origin', 'main');
      return git(project, 'rev-parse', 'HEAD');
    },
    /** Which version last passed every check. */
    checksPassed: (version: string) => writeFileSync(join(elsewhere, 'passed'), version),
    tags: () => git(join(elsewhere, 'site.git'), 'tag', '--list'),
    /** Nobody can take the mark away until the function this returns is called. */
    holdTags() {
      const lock = join(elsewhere, 'site.git/refs/tags/paused.lock');
      writeFileSync(lock, '');
      return () => rmSync(lock);
    },
    /** Everything "gh" was asked to change, in order. */
    changes: () => readFileSync(join(elsewhere, 'changes'), 'utf8').split('\n').filter(Boolean),
  };
}
