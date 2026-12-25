// Cloudflare's databases (it calls them D1), through Cloudflare's own tool.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/** Runs one of the tool's commands for databases, and returns what it answers. */
export function d1(...words) {
  const tool = join(import.meta.dirname, '../node_modules/.bin/cf');
  // A pause can't wait for a database that doesn't answer.
  const { status, stdout, stderr, error } = spawnSync(tool, ['d1', ...words], { encoding: 'utf8', timeout: 60_000 });
  if (error?.code === 'ETIMEDOUT') throw new Error('Cloudflare’s databases did not answer within a minute');
  if (error) throw error;
  if (status === 0) return JSON.parse(stdout || 'null');

  const problem = stderr.split('\n').flatMap((line) => (line.startsWith('{"error"') ? [JSON.parse(line).error] : []))[0];
  if (problem?.status === 401 || problem?.status === 403) {
    throw new Error('The Cloudflare token may not use databases. Give it that permission: docs/SETUP.md, step 5 for Cloudflare');
  }
  // Some commands give the whole answer instead, with the reason somewhere inside.
  const reason = problem?.message.match(/"message": "((?:[^"\\]|\\.)*)"/)?.[1] ?? problem?.message ?? stderr.trim();
  throw new Error(`Cloudflare’s databases answered: ${reason || 'nothing'}`);
}

/** The ID of the database with exactly this name, if there is one. Cloudflare finds every name with these words in it. */
export const find = (name) => d1('list', '--name', name).find((database) => database.name === name)?.uuid;

/** Makes a database close to India, and returns its ID. */
export const create = (name) => d1('create', '--name', name, '--primary-location-hint', 'apac').uuid;

/** Runs SQL, and returns the rows of each statement. */
export const query = (id, sql) =>
  // The tool would take a comment at the start of the SQL ("--") for an option of its own.
  d1('query', id, '--body', JSON.stringify({ sql })).map(({ results }) => results);

/** SQL that adds the made-up people. */
export const people = new URL('preview-people.sql', import.meta.url);
