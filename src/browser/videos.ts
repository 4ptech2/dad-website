/**
 * Puts one large button over each video's still picture, and hands over to the browser's own controls once it is
 * tapped. Without this, those controls are there from the start, but some browsers make them hard to find.
 */
export function watchVideos() {
  const videos = [...document.querySelectorAll('video')];
  for (const video of videos) {
    const slot = video.closest('figure');
    const button = slot?.querySelector('button');
    const message = slot?.querySelector<HTMLElement>('[data-failed]');
    if (!button || !message) continue;

    const rest = (resting: boolean) => {
      button.hidden = !resting;
      video.controls = !resting;
    };
    slot?.classList.add('ready');
    rest(true);

    // Captions come with the first tap, like the sound. After that they are the visitor's to switch on or off.
    button.addEventListener('click', () => { for (const captions of video.textTracks) captions.mode = 'showing'; }, { once: true });

    button.addEventListener('click', () => {
      message.textContent = '';
      rest(false);
      video.focus();
      if (video.error) video.load(); // a video that has failed once doesn't try again by itself
      video.play().catch(() => {}); // the "error" event says what went wrong
    });

    video.addEventListener('error', () => {
      if (!button.hidden) return; // nobody is waiting for it
      const watching = document.activeElement === video;
      rest(true);
      if (watching) button.focus();
      message.textContent = message.dataset.failed ?? '';
    });

    video.addEventListener('play', () => {
      for (const other of videos) if (other !== video) other.pause();
    });
  }
}
