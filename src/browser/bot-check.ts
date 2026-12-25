// Cloudflare Turnstile, which rarely asks people to do anything. If it is blocked or slow, the entry is
// sent without it, and the club looks at that entry by hand.

type Turnstile = {
  render(place: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
};

const script = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Loads the check once its place on the page is close to view. */
export function botCheck(place: HTMLElement) {
  const key = place.dataset.botCheck;
  let turnstile: Turnstile | undefined;
  let widget: string | undefined;
  let answered = () => {};
  let answer = new Promise<void>((done) => (answered = done));

  const load = () => {
    const tag = document.createElement('script');
    tag.src = script;
    tag.onerror = () => answered();
    tag.onload = () => {
      turnstile = (window as { turnstile?: Turnstile }).turnstile;
      widget = turnstile?.render(place, {
        sitekey: key,
        theme: 'dark',
        size: 'flexible',
        // Nothing shows unless it needs a person to do something.
        appearance: 'interaction-only',
        callback: () => answered(),
        'error-callback': () => (answered(), true),
        'unsupported-callback': () => answered(),
      });
    };
    document.head.append(tag);
  };

  if (key) {
    new IntersectionObserver(
      (entries, observer) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        load();
      },
      { rootMargin: '1200px 0px' },
    ).observe(place);
  } else {
    answered();
  }

  return {
    /** Waits for an answer, but never for long. */
    ready: () => Promise.race([answer, new Promise<void>((done) => setTimeout(done, 4000))]),
    /** Each answer works once, so another try needs a new one. */
    again() {
      if (!widget) return;
      answer = new Promise<void>((done) => (answered = done));
      turnstile?.reset(widget);
    },
  };
}
