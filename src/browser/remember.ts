// What this browser keeps for us. Some refuse to keep anything, and then the site has to work without it.

type Store = 'localStorage' | 'sessionStorage';

export function recall(store: Store, name: string): string | null {
  try {
    return window[store].getItem(name);
  } catch {
    return null;
  }
}

/** Keeps a value, or removes it when the value is null. */
export function remember(store: Store, name: string, value: string | null) {
  try {
    if (value === null) window[store].removeItem(name);
    else window[store].setItem(name, value);
  } catch {
    // Nothing on the site depends on it.
  }
}
