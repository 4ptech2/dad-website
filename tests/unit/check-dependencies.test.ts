import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';

const check = (report: unknown) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/check-dependencies.mjs'], { input: typeof report === 'string' ? report : JSON.stringify(report), encoding: 'utf8' });
  return { status, log: stdout + stderr };
};
/** One entry of npm's report, as npm writes it. */
const problem = (id: string, severity: string, title = 'A made-up problem') => ({ source: 1, name: 'made-up', title, severity, url: `https://github.com/advisories/${id}`, range: '<2.0.0' });
const report = (...via: unknown[]) => ({ auditReportVersion: 2, vulnerabilities: { 'made-up': { name: 'made-up', severity: 'high', via } } });

test('nothing known is fine', () => {
  expect(check({ auditReportVersion: 2, vulnerabilities: {} })).toMatchObject({ status: 0 });
});

test.each(['high', 'critical'])('a problem rated %s stops the build, and is named', (severity) => {
  const { status, log } = check(report('another package', problem('GHSA-made-up-one', severity), problem('GHSA-made-up-two', 'moderate')));
  expect(status).toBe(1);
  expect(log).toContain('made-up: A made-up problem\n  https://github.com/advisories/GHSA-made-up-one');
  expect(log).not.toContain('GHSA-made-up-two');
});

test('smaller problems don’t', () => {
  expect(check(report(problem('GHSA-made-up-two', 'moderate'))).status).toBe(0);
});

test('nor do those that were looked at and can’t touch this site', () => {
  const { status, log } = check(report(problem('GHSA-42h4-gpjh-8xhf', 'high')));
  expect(status).toBe(0);
  expect(log).toContain('GHSA-42h4-gpjh-8xhf');
  expect(log, 'an exception that is no longer needed is mentioned').toContain('GHSA-67qx-9g9r-35qr');
});

test.each([['', 'nothing'], ['{"message":"request failed","error":{"code":"ECONNREFUSED"}}', 'an error'], ['<html>', 'something else']])(
  'when npm answers %j, a change can still go online',
  (answer) => {
    const { status, log } = check(answer);
    expect(status).toBe(0);
    expect(log).toContain('npm could not say');
  },
);
