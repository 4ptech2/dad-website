import { expect, test } from 'vitest';
import { type Contexts, jobsFor } from '../support/workflow.ts';

const repository = 'made-up/site';
const ready = { CLOUDFLARE_ACCOUNT_ID: 'made up' };
const pullRequest = (from: string, actor = 'someone'): Contexts['github'] => ({
  event_name: 'pull_request',
  ref: 'refs/pull/7/merge',
  actor,
  repository,
  event: { number: 7, pull_request: { head: { repo: { full_name: from } } } },
});
const onBranch = (event_name: string, branch: string): Contexts['github'] => ({ event_name, ref: `refs/heads/${branch}`, actor: 'someone', repository, event: {} });

test.each<[string, Contexts['github'], Contexts['vars'], string[]]>([
  ['a pull request', pullRequest(repository), ready, ['Checks', 'Preview']],
  ['a pull request, before the accounts exist', pullRequest(repository), {}, ['Checks']],
  ['a pull request from somebody else’s copy', pullRequest('stranger/site'), ready, ['Checks']],
  ['an automatic update, which GitHub gives no secrets', pullRequest(repository, 'dependabot[bot]'), ready, ['Checks']],
  ['a change on main', onBranch('push', 'main'), ready, ['Checks', 'Preview', 'Publish']],
  ['a change on main, before the accounts exist', onBranch('push', 'main'), {}, ['Checks']],
  ['main, started by hand or by “Put the site back up”', onBranch('workflow_dispatch', 'main'), ready, ['Checks', 'Preview', 'Publish']],
  ['another branch, started by hand', onBranch('workflow_dispatch', 'an-idea'), ready, ['Checks']],
])('%s', async (_, github, vars, expected) => {
  expect(await jobsFor('checks.yml', { github, vars })).toEqual(expected);
});

test.each<[string, Contexts['github'], Contexts['vars'], string[]]>([
  ['a pull request', pullRequest(repository), ready, ['Remove preview']],
  ['one that never had a preview: no accounts yet', pullRequest(repository), {}, []],
  ['one that never had a preview: somebody else’s copy', pullRequest('stranger/site'), ready, []],
  ['one that never had a preview: an automatic update', pullRequest(repository, 'dependabot[bot]'), ready, []],
])('when it closes, %s', async (_, github, vars, expected) => {
  expect(await jobsFor('remove-preview.yml', { github, vars })).toEqual(expected);
});
