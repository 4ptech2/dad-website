// Meta's pixel. Nothing in here runs before someone has pressed Allow: see cookie-choice.ts.
// Section 14 of the brief says what may be sent. Names, numbers, emails, areas and games never are.

type Fbq = {
  (...call: unknown[]): void;
  /** Meta's script adds this once it has loaded. Until then, calls wait in the queue. */
  callMethod?: (...call: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push?: Fbq;
};

let fbq: Fbq | undefined;
let on = false;

/** Loads Meta's script and counts this page, once. */
export function startPixel(id: string) {
  if (on) return;
  on = true;
  if (fbq) return fbq('consent', 'grant');

  // This part does what Meta's own snippet does.
  const calls: Fbq = Object.assign(
    (...call: unknown[]) => {
      if (calls.callMethod) calls.callMethod(...call);
      else calls.queue.push(call);
    },
    { queue: [], loaded: true, version: '2.0' },
  );
  calls.push = calls;
  Object.assign(window, { fbq: calls, _fbq: calls });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.append(script);

  fbq = calls;
  // Without this it reads buttons and page details by itself. It has to come before "init".
  fbq('set', 'autoConfig', false, id);
  fbq('init', id);
  fbq('track', 'PageView');
}

export function track(event: 'Contact' | 'Lead', data: Record<string, string>, about: { eventID?: string } = {}) {
  if (on) fbq?.('track', event, data, about);
}

/** Tells Meta's script to stop, and removes the cookies it set. */
export function stopPixel() {
  if (on) fbq?.('consent', 'revoke');
  on = false;

  // They are set for the widest address the browser accepts, so this tries each: www.club.in, club.in, in.
  const parts = location.hostname.split('.');
  const places = ['', ...parts.map((_, i) => `; domain=${parts.slice(i).join('.')}`)];
  for (const name of ['_fbp', '_fbc']) {
    for (const place of places) document.cookie = `${name}=; path=/; max-age=0${place}`;
  }
}
