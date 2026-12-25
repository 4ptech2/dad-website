// Takes the place of GitHub's own "gh" in the tests: see github.ts. It understands "gh api <address>" with
// the options that the workflows use, and nothing else.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { method: { type: 'string' }, jq: { type: 'string' }, silent: { type: 'boolean' }, 'raw-field': { type: 'string', multiple: true, default: [] } },
});
const place = (name) => join(process.env.STAND_IN, name);
const git = (...words) => spawnSync('git', ['--git-dir', place('site.git'), ...words]).status === 0;

const [path, question] = positionals[1].replace(/^repos\/[^/]+\/[^/]+\//, '').split('?');
const fields = Object.fromEntries(values['raw-field'].map((field) => field.split('=')));
const method = values.method ?? (values['raw-field'].length > 0 ? 'POST' : 'GET');
if (method !== 'GET') appendFileSync(place('changes'), `${[method, path, ...values['raw-field']].join(' ')}\n`);

const tag = path.match(/^git\/refs?\/(tags\/.+)$/)?.[1];
if (tag && method === 'GET') {
  if (git('rev-parse', '--verify', `refs/${tag}`)) answer({ ref: `refs/${tag}` });
  else refuse(404, 'Not Found');
} else if (tag && method === 'DELETE') {
  if (!git('rev-parse', '--verify', `refs/${tag}`)) refuse(422, 'Reference does not exist');
  else if (!git('update-ref', '-d', `refs/${tag}`)) refuse(500, 'Something went wrong');
} else if (path === 'git/refs' && method === 'POST') {
  if (git('rev-parse', '--verify', fields.ref)) refuse(422, 'Reference already exists');
  else if (!git('update-ref', fields.ref, fields.sha)) refuse(422, 'Object does not exist');
  else answer({ ref: fields.ref });
} else if (path === 'actions/workflows/checks.yml/runs' && question === 'branch=main&event=push&status=success&per_page=1') {
  answer({ workflow_runs: existsSync(place('passed')) ? [{ head_sha: readFileSync(place('passed'), 'utf8') }] : [] });
} else if (path !== 'actions/workflows/checks.yml/dispatches') {
  refuse(500, `The stand-in has no answer to ${method} ${positionals[1]}`);
}

function answer(body) {
  if (values.silent) return;
  const text = JSON.stringify(body);
  process.stdout.write(values.jq ? spawnSync('jq', ['--raw-output', values.jq], { input: text, encoding: 'utf8' }).stdout : text);
}

function refuse(status, message) {
  answer({ message, status: String(status) });
  console.error(`gh: ${message} (HTTP ${status})`);
  process.exitCode = 1;
}
