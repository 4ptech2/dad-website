// What JavaScript adds to the form: each answer is checked when someone leaves it, and the form is sent
// without leaving the page. Without it, the browser and the server do the checking.
import { checks, type Field, fields } from '../lib/entry.ts';
import { withLinks } from '../lib/inline.ts';
import { botCheck } from './bot-check.ts';
import { remember } from './remember.ts';

const form = document.querySelector<HTMLFormElement>('[data-form]');
if (form) improve(form);

function improve(form: HTMLFormElement) {
  const message = form.querySelector<HTMLElement>('[role="alert"]')!;
  const button = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const last = button.parentElement!;
  const top = message.previousElementSibling!;
  const buttonWords = button.textContent;
  const bots = botCheck(form.querySelector<HTMLElement>('[data-bot-check]')!);
  const box = (name: Field) => form.elements.namedItem(name) as HTMLInputElement;
  const boxes = fields.map(box).filter((each) => each.type !== 'checkbox');
  let saving = false;

  // Our own messages are clearer than the browser's.
  form.noValidate = true;
  const search = new URLSearchParams(location.search);
  for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const hidden = form.elements.namedItem(name) as HTMLInputElement;
    if (search.has(name)) hidden.value = search.get(name)!.slice(0, 100);
  }

  function isRight(name: Field): boolean {
    const { type, checked, value } = box(name);
    return checks[name](type === 'checkbox' && !checked ? '' : value);
  }

  /** Shows or hides the message under an answer. What is in use stays where it is on the screen, also after the form. */
  function mark(name: Field, text = '') {
    const line = document.getElementById(`${name}-error`)!;
    if (line.textContent === text) return;
    const inUse = document.activeElement;
    const before = inUse?.getBoundingClientRect().top ?? 0;

    line.textContent = text;
    line.hidden = !text;
    if (text) box(name).setAttribute('aria-invalid', 'true');
    else box(name).removeAttribute('aria-invalid');

    if (inUse) scrollBy(0, inUse.getBoundingClientRect().top - before);
  }

  function check(name: Field): boolean {
    const right = isRight(name);
    mark(name, right ? '' : document.getElementById(`${name}-error`)!.dataset.error);
    return right;
  }

  /** "Check the details marked below" belongs above them. Anything else belongs by the button. */
  function say(text = '', place: 'top' | 'button' = 'top') {
    if (place === 'top') top.after(message);
    else last.before(message);
    message.innerHTML = withLinks(text);
    message.hidden = !text;
  }

  // An answer is checked once someone has left it. If a finger or the mouse is down at that moment, the
  // check waits for it to lift: a message appearing just then would move what is being tapped.
  const left = new Set<Field>();
  let pressing = false;
  const checkLeft = () => {
    if (pressing) return;
    for (const name of left) {
      // Switching to another app also leaves a box, but only for a moment.
      if (document.activeElement !== box(name)) check(name);
    }
    left.clear();
  };
  addEventListener('pointerdown', () => (pressing = true), true);
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, () => {
      pressing = false;
      setTimeout(checkLeft);
    }, true);
  }
  form.addEventListener('focusout', ({ target }) => {
    const name = fields.find((each) => box(each) === target);
    if (!name || saving) return;
    left.add(name);
    setTimeout(checkLeft);
  });

  // A message goes the moment its answer is right.
  form.addEventListener('input', ({ target }) => {
    const name = fields.find((each) => box(each) === target);
    if (name && box(name).hasAttribute('aria-invalid') && isRight(name)) mark(name);
    if (!form.querySelector('[aria-invalid]')) say();
  });

  // On a phone, the key at the corner of the keyboard goes on to the next box. After the last one it
  // puts the keyboard away, because the tick boxes are still to come.
  if (matchMedia('(pointer: coarse)').matches) {
    boxes.forEach((each, i) => {
      const next = boxes[i + 1];
      each.enterKeyHint = next ? 'next' : 'done';
      each.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (next) next.focus();
        else each.blur();
      });
    });
  }

  function setSaving(now: boolean) {
    saving = now;
    button.textContent = now ? form.dataset.saving! : buttonWords;
    if (now) button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    const wrong = fields.filter((name) => !check(name));
    if (wrong.length > 0) return fix(wrong);

    say();
    setSaving(true);
    await bots.ready();
    const problem = await send();
    if (!problem) return;
    setSaving(false);
    bots.again();
    if (problem.errors) {
      for (const name of fields) mark(name, problem.errors[name]);
      fix(fields.filter((name) => problem.errors?.[name]));
    } else {
      say(problem.message ?? form.dataset.failed, 'button');
      message.scrollIntoView({ block: 'nearest' });
    }
  });

  function fix(wrong: Field[]) {
    say(form.dataset.fix);
    if (wrong[0]) box(wrong[0]).focus();
  }

  type Problem = { errors?: Partial<Record<Field, string>>; message?: string };

  /** Sends the form. When it is saved, the page changes and nothing comes back. */
  async function send(): Promise<Problem | null> {
    if (SITE_BUILD === 'offline') return { message: 'This offline copy can’t save entries.' };
    const tooLong = new AbortController();
    const timer = setTimeout(() => tooLong.abort(), 20_000);
    try {
      const answer = await fetch(form.action, {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>),
        signal: tooLong.signal,
      });
      if (!answer.ok) return (await answer.json()) as Problem;
      // Going back should not show one person's details to the next one with this phone.
      form.reset();
      // The next page counts the entry, if this person allows that: see cookie-choice.ts.
      if (document.querySelector('[data-cookies]')) remember('sessionStorage', 'joined', 'yes');
      location.assign('/welcome');
      return null;
    } catch {
      return {};
    } finally {
      clearTimeout(timer);
    }
  }

  // Coming back with the back button to a page that the browser kept as it was. A page that loads slowly
  // says "pageshow" too, but maybe not until someone has pressed the button.
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) setSaving(false);
  });
}
