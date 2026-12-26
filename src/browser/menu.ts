// The menu on a phone opens and closes by itself. This also closes it after a choice, a tap beside it, or Escape.
const menu = document.querySelector<HTMLDetailsElement>('header details');

if (menu) {
  addEventListener('click', ({ target }) => {
    const chosen = (target as Element).closest('a');
    if (chosen || !menu.contains(target as Element)) menu.open = false;
  });
  menu.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
  // Someone who moves on with the keyboard would otherwise walk behind it.
  menu.addEventListener('focusout', ({ relatedTarget }) => {
    if (relatedTarget && !menu.contains(relatedTarget as Element)) menu.open = false;
  });
}
