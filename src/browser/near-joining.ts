/**
 * Says whether the main button or the form is on the screen, now and whenever that changes. Anything fixed to
 * the bottom of the screen stays away from both.
 */
export function watchJoining(tell: (near: boolean) => void) {
  const places = document.querySelectorAll('#hero .button, #waitlist');
  if (places.length === 0) return tell(false);

  const inView = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) inView[isIntersecting ? 'add' : 'delete'](target);
    tell(inView.size > 0);
  });
  for (const place of places) observer.observe(place);
}
