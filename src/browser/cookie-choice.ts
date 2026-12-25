// Asks before Meta's pixel may load, keeps the answer in this browser, and then passes on only what section 14
// of the brief allows: a page opened, an entry was saved, or someone tapped WhatsApp, phone or email.
import { watchJoining } from './near-joining.ts';
import { startPixel, stopPixel, track } from './pixel.ts';
import { recall, remember } from './remember.ts';

const question = document.querySelector<HTMLElement>('[data-cookies]');
if (question) ask(question);

function ask(question: HTMLElement) {
  const root = document.documentElement;
  const opener = document.querySelector<HTMLElement>('[data-cookie-choices]')!;
  const soFar = question.querySelector<HTMLElement>('[data-so-far]')!;
  const button = (answer: string) => question.querySelector<HTMLElement>(`[data-answer="${answer}"]`);
  const pixel = question.dataset.pixel;

  let near = true; // until watchJoining says otherwise
  let reopened = false;
  let latest: string | null = null; // for browsers that keep nothing
  // Read each time, because it may have been changed in another tab.
  const answer = () => recall('localStorage', 'cookies') ?? latest;

  function update() {
    if (SITE_BUILD === 'public' && answer() === 'allow' && pixel) {
      startPixel(pixel);
      // form.ts leaves this when an entry is saved. Taking it away makes sure the entry counts once.
      if (location.pathname === '/welcome' && recall('sessionStorage', 'joined')) {
        remember('sessionStorage', 'joined', null);
        track('Lead', {}, { eventID: crypto.randomUUID() });
      }
    }
    const show = reopened || (!answer() && !near);
    // While it only waits to be asked it keeps its size, so the page keeps room for it at the end.
    question.hidden = Boolean(answer()) && !reopened;
    question.classList.toggle('waiting', !show);
    root.classList.toggle('asking', show);
    measure();
  }

  /** Tells base.css how much of the screen the question can cover. */
  function measure() {
    if (question.hidden) root.style.removeProperty('--covered');
    else root.style.setProperty('--covered', `${question.offsetHeight + parseFloat(getComputedStyle(question).bottom)}px`);
  }

  question.addEventListener('click', ({ target }) => {
    const chosen = (target as Element).closest<HTMLElement>('[data-answer]')?.dataset.answer;
    if (!chosen) return;
    latest = chosen;
    remember('localStorage', 'cookies', chosen);
    if (chosen === 'refuse') {
      remember('sessionStorage', 'joined', null);
      stopPixel();
    }
    if (reopened) opener.focus();
    reopened = false;
    update();
  });

  opener.hidden = false;
  opener.addEventListener('click', () => {
    reopened = true;
    const words = button(answer() ?? '')?.textContent;
    soFar.hidden = !words;
    soFar.textContent = `${soFar.dataset.soFar} ${words}.`;
    update();
    question.focus();
  });

  addEventListener('click', ({ target }) => {
    const { protocol, hostname } = (target as Element).closest('a') ?? {};
    const method = protocol === 'mailto:' ? 'email' : protocol === 'tel:' ? 'phone' : hostname === 'wa.me' ? 'whatsapp' : null;
    if (method && answer() === 'allow') track('Contact', { method });
  });

  update();
  new ResizeObserver(measure).observe(question);
  watchJoining((now) => {
    near = now;
    update();
  });
  // Coming back with the back button shows the page as it was left, even if the answer has changed since.
  addEventListener('pageshow', ({ persisted }) => persisted && update());
}
