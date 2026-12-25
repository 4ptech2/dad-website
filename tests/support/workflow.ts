// Runs a file from .github/workflows/ on this machine: its real commands, and GitHub's own way of reading
// the ${{ }} parts. Of the ready-made actions, only the checkout does something here.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { data, Evaluator, Lexer, Parser } from '@actions/expressions';
import { parse } from 'yaml';

type Values = Record<string, unknown>;
type Step = { id?: string; name?: string; uses?: string; if?: string; run?: string; env?: Values; with?: Values };
type Job = { name?: string; needs?: string | string[]; if?: string; uses?: string; with?: Values; env?: Values; steps?: Step[] };
type Workflow = { on: { workflow_call?: { inputs?: Record<string, { default?: unknown }> } }; env?: Values; jobs: Record<string, Job> };
type Result = 'success' | 'failure' | 'skipped';

/** What GitHub knows when the workflow starts. */
export type Contexts = { github: Values; vars?: Values; secrets?: Values; inputs?: Values };
export type JobRun = { result: Result; log: string };
/** The folder that takes the place of GitHub's machine, and where the repository comes from. */
export type Where = { folder: string; repository: string; env: NodeJS.ProcessEnv };

const checkout = (repository: string, ref: string) => `
  git init --quiet .
  git remote add origin '${repository}'
  git fetch --quiet --depth 1 origin '${ref}'
  git checkout --quiet --detach FETCH_HEAD`;
const install = `ln -s '${process.cwd()}/node_modules' node_modules`;

const load = async (file: string): Promise<Workflow> => parse(await readFile(join('.github/workflows', file), 'utf8'));

/** The names of the jobs that would run if every job before them works. */
export async function jobsFor(file: string, contexts: Contexts): Promise<string[]> {
  const { jobs } = await load(file);
  return Object.entries(jobs).flatMap(([id, job]) => (applies(job.if, contexts, true) ? [job.name ?? id] : []));
}

/** Runs every job, one after the other, and returns them by name. */
export async function runWorkflow(file: string, contexts: Contexts, where: Where): Promise<Record<string, JobRun>> {
  const workflow = await load(file);
  const runs: Record<string, JobRun> = {};
  const results: Record<string, Result> = {};
  for (const [id, job] of Object.entries(workflow.jobs)) {
    const ready = [job.needs ?? []].flat().every((needed) => results[needed] === 'success');
    const run = applies(job.if, contexts, ready) ? await runJob(workflow, job, contexts, where) : { result: 'skipped' as const, log: '' };
    results[id] = run.result;
    runs[String(job.name ?? id)] = run;
  }
  return runs;
}

async function runJob(workflow: Workflow, job: Job, contexts: Contexts, where: Where): Promise<JobRun> {
  if (job.uses) {
    const file = job.uses.replace('./.github/workflows/', '');
    const { on } = await load(file);
    const defaults = Object.entries(on.workflow_call?.inputs ?? {}).map(([name, input]) => [name, input.default]);
    const inputs = { ...Object.fromEntries(defaults), ...job.with };
    const jobs = Object.values(await runWorkflow(file, { ...contexts, inputs }, where));
    return { result: jobs.some(({ result }) => result === 'failure') ? 'failure' : 'success', log: jobs.map(({ log }) => log).join('\n') };
  }

  // Every job gets a new machine.
  await rm(where.folder, { recursive: true, force: true });
  await mkdir(where.folder, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), 'runner-'));
  const file = (name: string) => join(temporary, name);
  const steps: Record<string, { outputs: Values }> = {};
  const kept: Values = {};
  let result: Result = 'success';
  let log = '';
  for (const step of job.steps ?? []) {
    const known = { ...contexts, steps };
    if (!applies(step.if, known, result === 'success')) continue;

    const text = (value: unknown) => String(value).replace(/\$\{\{(.*?)\}\}/gs, (_, expression) => evaluate(expression, known, result === 'success').coerceString());
    const isCheckout = step.uses?.startsWith('actions/checkout@');
    if (step.uses && !isCheckout) continue;
    const script = isCheckout ? checkout(where.repository, text(step.with?.ref ?? contexts.github.sha)) : step.run === 'npm ci' ? install : text(step.run);
    const environment = Object.entries({ ...workflow.env, ...job.env, ...step.env }).map(([name, value]) => [name, text(value)]);
    for (const name of ['env', 'output', 'summary']) await writeFile(file(name), '');
    await writeFile(file('step.sh'), script);
    const run = await start(['--noprofile', '--norc', '-eo', 'pipefail', file('step.sh')], {
      cwd: where.folder,
      env: {
        ...where.env,
        CI: 'true',
        GITHUB_ACTIONS: 'true',
        GITHUB_REPOSITORY: String(contexts.github.repository),
        GITHUB_SHA: String(contexts.github.sha),
        GITHUB_ENV: file('env'),
        GITHUB_OUTPUT: file('output'),
        GITHUB_STEP_SUMMARY: file('summary'),
        RUNNER_TEMP: temporary,
        ...kept,
        ...Object.fromEntries(environment),
      },
    });
    log += `\n## ${step.name ?? step.uses}\n${run.log}${await readFile(file('summary'), 'utf8')}`;
    if (!run.ok) result = 'failure';
    Object.assign(kept, await pairs(file('env')));
    if (step.id) steps[step.id] = { outputs: await pairs(file('output')) };
  }
  await rm(temporary, { recursive: true });
  return { result, log };
}

const pairs = async (path: string) =>
  Object.fromEntries((await readFile(path, 'utf8')).split('\n').flatMap((line) => (line ? [[line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]] : [])));

const start = (words: string[], where: { cwd: string; env: NodeJS.ProcessEnv }) =>
  new Promise<{ ok: boolean; log: string }>((done) => {
    const child = spawn('bash', words, where);
    let log = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (log += text));
    child.on('close', (status) => done({ ok: status === 0, log }));
  });

/** Whether a job or step runs. As on GitHub, everything before it must have worked unless it says otherwise. */
function applies(condition: string | undefined, contexts: Contexts, soFar: boolean): boolean {
  if (condition === undefined) return soFar;
  const expression = condition.replace(/^\s*\$\{\{(.*)\}\}\s*$/s, '$1');
  const answer = evaluate(expression, contexts, soFar);
  const isTrue = 'value' in answer ? Boolean(answer.value) : answer.kind !== data.Kind.Null;
  return isTrue && (soFar || /\b(always|failure|cancelled)\(/.test(expression));
}

function evaluate(expression: string, contexts: Contexts, soFar: boolean): data.ExpressionData {
  const answers = { success: soFar, failure: !soFar, always: true, cancelled: false };
  const functions = Object.entries(answers).map(([name, answer]) => ({ name, description: '', minArgs: 0, maxArgs: 0, call: () => new data.BooleanData(answer) }));
  const known = { vars: {}, secrets: {}, inputs: {}, ...contexts };
  const tree = new Parser(new Lexer(expression.trim()).lex().tokens, Object.keys(known), functions).parse();
  return new Evaluator(tree, JSON.parse(JSON.stringify(known), data.reviver), new Map(functions.map((each) => [each.name, each]))).evaluate();
}
