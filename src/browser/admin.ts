// What the admin list can do beyond looking and searching. Nothing is shown as saved before the server says so.

const form = document.querySelector<HTMLFormElement>('[data-filter]')!;
const results = document.querySelector<HTMLElement>('[data-results]')!;
const notice = document.querySelector<HTMLElement>('[data-notice]')!;
const news = document.querySelector<HTMLElement>('[data-news]')!;

/** Something went wrong. "message" can be shown as it is, and "errors" belong to the boxes with those names. */
class Problem extends Error {
  errors: Record<string, string> = {};
}

const signInEnded = 'Your sign-in has ended.';

async function ask(address: string, body?: URLSearchParams): Promise<Response> {
  let answer: Response;
  try {
    // "keepalive" lets a note finish saving after the page is closed.
    answer = await fetch(address, { method: body ? 'POST' : 'GET', body, redirect: 'manual', keepalive: true });
  } catch {
    throw new Problem('There’s no connection right now. Try again in a moment.');
  }
  // Cloudflare sends people whose sign-in has ended off to sign in again.
  if (answer.type === 'opaqueredirect' || answer.status === 401 || answer.status === 403) {
    complain(signInEnded);
    throw new Problem(signInEnded);
  }
  if (notice.textContent?.startsWith(signInEnded)) complain('');
  return answer;
}

/** Asks for one change to one person. */
async function act(action: string, body: Record<string, string>): Promise<void> {
  const answer = await ask(`/api/admin/${action}`, new URLSearchParams(body));
  if (answer.ok) return;
  const { message, errors } = (await answer.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string> };
  const problem = new Problem(message ?? (errors ? '' : 'That didn’t work. Try again.'));
  problem.errors = errors ?? {};
  throw problem;
}

/** Runs something, and says so at the top of the list if it doesn't work. */
async function attempt(work: () => Promise<void>): Promise<boolean> {
  try {
    await work();
    complain('');
    return true;
  } catch (error) {
    complain(wordsOf(error));
    return false;
  }
}

function wordsOf(error: unknown): string {
  if (error instanceof Problem) return error.message;
  console.error(error);
  return 'That didn’t work. Reload the page and try again.';
}

function complain(message: string) {
  notice.textContent = message;
  notice.hidden = !message;
  if (message !== signInEnded) return;
  const link = Object.assign(document.createElement('a'), { href: '/admin', target: '_blank', textContent: 'Sign in again in a new tab' });
  notice.append(' ', link, ', then come back here. Nothing you typed is lost.');
}

// ---- Boxes that save by themselves: status and notes ----

type Saver = { save(): Promise<boolean>; isSaved(): boolean };
type Control = HTMLSelectElement | HTMLTextAreaElement;
const savers = new Map<Control, Saver>();

function keepSaved(control: Control, person: string): Saver {
  const state = document.getElementById(control.getAttribute('aria-describedby')!)!;
  let saved = control.value;
  let running: Promise<boolean> | undefined;

  const say = (message: string, isProblem = false) => {
    state.textContent = message;
    state.toggleAttribute('data-problem', isProblem);
  };

  /** One at a time, until the newest words are saved. Two at once could arrive in the wrong order. */
  async function run(): Promise<boolean> {
    while (control.value !== saved) {
      const value = control.value;
      say('Saving…');
      try {
        await act(control.dataset.save!, { id: person, [control.name]: value, before: saved });
      } catch (error) {
        const words = wordsOf(error);
        // A status goes back to what it really is. A note stays, because it would be lost.
        if (control instanceof HTMLSelectElement) control.value = saved;
        say(`Not saved. ${words}`, true);
        return false;
      }
      saved = value;
      say('Saved.');
    }
    return true;
  }

  return {
    save: () => (running ??= run().finally(() => (running = undefined))),
    isSaved: () => control.value === saved,
  };
}

/** Whether every box in this part of the page is saved now. */
async function saveAll(within: HTMLElement = results): Promise<boolean> {
  const all = await Promise.all([...savers].map(([control, { save }]) => (within.contains(control) ? save() : true)));
  return all.every(Boolean);
}

const pauses = new WeakMap<Control, ReturnType<typeof setTimeout>>();
results.addEventListener('input', ({ target }) => {
  if (!(target instanceof HTMLTextAreaElement)) return;
  clearTimeout(pauses.get(target));
  pauses.set(target, setTimeout(() => void savers.get(target)?.save(), 700));
});
results.addEventListener('change', async ({ target }) => {
  const control = target as Control;
  const saver = savers.get(control);
  if (!saver || !(await saver.save())) return;
  if (control instanceof HTMLSelectElement) {
    rowOf(control).querySelector('[data-status]')!.textContent = control.selectedOptions[0]!.text;
  }
});

// Leaving for another app or tab saves what was being typed. Coming back tries again what couldn't be saved.
document.addEventListener('visibilitychange', () => void saveAll());
addEventListener('beforeunload', (event) => {
  if ([...savers].some(([control, { isSaved }]) => control.isConnected && !isSaved())) event.preventDefault();
});

// ---- The list ----

const rowOf = (inside: Element) => inside.closest<HTMLElement>('[data-person]')!;

function prepare(row: HTMLElement) {
  for (const control of row.querySelectorAll<Control>('[data-save]')) savers.set(control, keepSaved(control, row.dataset.person!));
}

function forget(part: HTMLElement) {
  for (const control of savers.keys()) if (part.contains(control)) savers.delete(control);
}

const pageFrom = async (body: URLSearchParams) =>
  new DOMParser().parseFromString(await (await ask('/admin', body)).text(), 'text/html').querySelector<HTMLElement>('[data-results]')!;

function currentFilter(extra?: HTMLButtonElement | null): URLSearchParams {
  const body = new URLSearchParams(new FormData(form) as unknown as Record<string, string>);
  if (extra?.name) body.set(extra.name, extra.value);
  return body;
}

let newest = 0;

/** Shows the list for a filter. If several are asked for quickly, only the last one counts. */
async function show(filter = currentFilter()) {
  const mine = ++newest;
  results.setAttribute('aria-busy', 'true');
  await attempt(async () => {
    if (!(await saveAll())) throw new Problem('A note isn’t saved yet, so the list stays as it is.');
    const page = await pageFrom(filter);
    if (mine !== newest) return;
    forget(results);
    results.replaceChildren(...page.childNodes);
    results.querySelectorAll<HTMLElement>('[data-person]').forEach(prepare);
    const summary = results.querySelector<HTMLElement>('[data-summary]');
    news.textContent = summary?.textContent ?? '';
    // The button that asked for this list may be gone. The keyboard carries on from the top of the list.
    if (document.activeElement === document.body) summary?.focus();
    // Kept out of the address, but still there after the page reloads.
    history.replaceState({ filter: filter.toString() }, '');
  });
  if (mine === newest) results.removeAttribute('aria-busy');
}

async function showMore(button: HTMLButtonElement) {
  button.disabled = true;
  await attempt(async () => {
    const page = await pageFrom(currentFilter(button));
    const rows = [...page.querySelectorAll<HTMLElement>('[data-person]')];
    results.querySelector('[data-people]')!.append(...rows);
    rows.forEach(prepare);
    rows[0]?.querySelector('summary')!.focus();
    const more = page.querySelector('[data-more]');
    if (more) button.replaceWith(more);
    else button.remove();
  });
  button.disabled = false;
}

/** Shows one person again, still open, with what is in the list now. */
async function refresh(row: HTMLElement) {
  const page = await pageFrom(new URLSearchParams({ person: row.dataset.person!, review: results.querySelector('input[name="review"]') ? 'yes' : '' }));
  const fresh = page.querySelector<HTMLElement>('[data-person]');
  if (!fresh) return show();
  forget(row);
  row.replaceWith(fresh);
  prepare(fresh);
  fresh.querySelector('details')!.open = true;
  fresh.querySelector('summary')!.focus();
}

/** Takes someone out of the list on the screen, once they are out of the real one. */
async function takeOut(row: HTMLElement) {
  const next = row.nextElementSibling ?? row.previousElementSibling;
  forget(row);
  row.remove();
  if (!next) return show();
  next.querySelector('summary')!.focus();
  const count = results.querySelector<HTMLElement>('[data-count]')!;
  const left = Number(count.dataset.count) - 1;
  count.dataset.count = String(left);
  count.textContent = `${left} ${left === 1 ? 'person' : 'people'}`;
}

let canDownload = false;

/** The browser fetches the file by itself, and can't say here what went wrong. So whatever could go wrong is checked first. */
async function download(button: HTMLButtonElement) {
  await attempt(async () => {
    if (!(await saveAll())) throw new Problem('A note isn’t saved yet, so it would be missing from the file.');
    await ask('/api/admin/export');
    canDownload = true;
    button.click();
    canDownload = false;
  });
}

let typing: ReturnType<typeof setTimeout>;
form.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => void show(), 500);
});
form.addEventListener('submit', (event) => {
  const button = event.submitter as HTMLButtonElement | null;
  if (canDownload) return;
  event.preventDefault();
  clearTimeout(typing);
  if (button?.dataset.export !== undefined) void download(button);
  else if (button?.dataset.more !== undefined) void showMore(button);
  else void show(currentFilter(button));
});

// ---- Changes to one person ----

/** Shows what went wrong next to the button that was pressed, and gives the button back afterwards. */
async function change(button: HTMLButtonElement, work: () => Promise<void>) {
  const part = button.parentElement!;
  const message = part.querySelector<HTMLElement>('[role="alert"]')!;
  button.disabled = true;
  message.hidden = true;
  try {
    await work();
  } catch (error) {
    const errors = error instanceof Problem ? error.errors : {};
    message.textContent = wordsOf(error);
    message.hidden = !message.textContent;
    button.disabled = false;
    if (part instanceof HTMLFormElement) mark(part, errors);
  }
}

function mark(part: HTMLFormElement, errors: Record<string, string>) {
  const boxes = [...part.querySelectorAll<HTMLInputElement>('.box input')];
  for (const box of boxes) {
    const line = document.getElementById(box.getAttribute('aria-describedby')!)!;
    line.textContent = errors[box.name] ?? '';
    line.hidden = !errors[box.name];
    if (errors[box.name]) box.setAttribute('aria-invalid', 'true');
    else box.removeAttribute('aria-invalid');
  }
  boxes.find((box) => errors[box.name])?.focus();
}

const nameOf = (row: HTMLElement) => row.querySelector('[data-name]')!.textContent;

results.addEventListener('submit', (event) => {
  const part = event.target as HTMLFormElement;
  event.preventDefault();
  void change(part.querySelector<HTMLButtonElement>('[type="submit"]')!, async () => {
    const row = rowOf(part);
    await act('correct', { ...Object.fromEntries(new FormData(part)), id: row.dataset.person! });
    if (!(await saveAll(row))) throw new Problem('The details are saved, but the note isn’t yet.');
    await refresh(row);
    news.textContent = `The details of ${nameOf(row)} are saved.`;
  });
});

results.addEventListener('click', (event) => {
  const target = event.target as Element;
  if (target.closest('[data-all]')) {
    // Following the link would do the same, but could bring back the filter kept for a reload.
    event.preventDefault();
    for (const box of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')) box.value = '';
    void show(new URLSearchParams());
  }
  const button = target.closest('button');
  if (!button) return;
  if (button.dataset.copy) {
    void navigator.clipboard.writeText(button.dataset.copy).then(() => (button.textContent = 'Copied'));
  } else if (button.dataset.delete !== undefined) {
    void change(button, async () => {
      const row = rowOf(button);
      await act('erase', { id: row.dataset.person! });
      await takeOut(row);
      news.textContent = `${nameOf(row)} is deleted.`;
    });
  } else if (button.dataset.real !== undefined) {
    void change(button, async () => {
      const row = rowOf(button);
      if (!(await saveAll(row))) throw new Problem('The note isn’t saved yet.');
      await act('review', { id: row.dataset.person! });
      await takeOut(row);
      news.textContent = `${nameOf(row)} is on the waitlist.`;
    });
  }
});

// ---- Opening the page ----

results.querySelectorAll<HTMLElement>('[data-person]').forEach(prepare);
const before = (history.state as { filter?: string } | null)?.filter;
if (before) {
  const filter = new URLSearchParams(before);
  for (const [name, value] of filter) {
    const box = form.elements.namedItem(name);
    if (box instanceof HTMLInputElement || box instanceof HTMLSelectElement) box.value = value;
  }
  void show(filter);
}
