/**
 * The part of an address that stays the same for one connection. A phone on IPv6 changes the second
 * half of its address all the time, so only the first half counts.
 */
export function networkOf(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (v4) return v4;
  const [start = '', end] = ip.toLowerCase().split('::');
  const before = start.split(':').filter(Boolean);
  const after = end === undefined ? [] : end.split(':').filter(Boolean);
  const missing = Math.max(0, 8 - before.length - after.length);
  return [...before, ...Array<string>(missing).fill('0'), ...after]
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, ''))
    .join(':');
}

/** A code that is the same for the same network. Without the secret, nobody can work the address out from it. */
export async function networkCode(ip: string, secret: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const code = await crypto.subtle.sign('HMAC', key, text.encode(`network ${networkOf(ip)}`));
  return btoa(String.fromCharCode(...new Uint8Array(code).slice(0, 18)));
}
