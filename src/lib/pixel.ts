import type { Site } from './site-schema.ts';
import type { Build } from './which-pages.ts';

/** The club's number at Meta, or null when nothing from Meta may load: in drafts, and wherever the brief says never. */
export function pixelId({ mode, features, analytics }: Site, build: Build): string | null {
  const isPublic = build === 'public' && (mode === 'waitlist' || mode === 'open');
  return isPublic && features.metaPixel ? analytics.metaPixelId : null;
}
