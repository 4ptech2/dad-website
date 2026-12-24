import { expect, test } from 'vitest';
import { networkCode, networkOf } from '../../src/server/network.ts';

test('an IPv4 address counts by itself', () => {
  expect(networkOf('203.0.113.7')).toBe('203.0.113.7');
  expect(networkOf('::ffff:203.0.113.7')).toBe('203.0.113.7');
});

test('IPv6 addresses count by network, because one phone changes the second half all the time', () => {
  expect(networkOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2');
  expect(networkOf('2001:DB8:1:2::1')).toBe('2001:db8:1:2');
  expect(networkOf('2001:db8::1')).toBe('2001:db8:0:0');
  expect(networkOf('2001:0db8:0001:0002::')).toBe('2001:db8:1:2');
  expect(networkOf('::1')).toBe('0:0:0:0');
});

test('what is kept is a code that can’t be turned back into the address without the secret', async () => {
  const code = await networkCode('203.0.113.7', 'made-up secret');
  expect(code).toMatch(/^[A-Za-z0-9+/=]{20,}$/);
  expect(code).not.toContain('203');
  expect(await networkCode('203.0.113.7', 'made-up secret')).toBe(code);
  expect(await networkCode('203.0.113.8', 'made-up secret')).not.toBe(code);
  expect(await networkCode('203.0.113.7', 'another secret')).not.toBe(code);
});
