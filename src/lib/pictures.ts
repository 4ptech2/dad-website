// All drawn for the club. docs/ASSETS.md says how.
import club1200 from '../assets/club-1200.avif?url';
import club1800 from '../assets/club-1800.avif?url';
import clubFallback from '../assets/club-1200.webp?url';
import tall780 from '../assets/hero-tall-780.avif?url';
import tall1170 from '../assets/hero-tall-1170.avif?url';
import tallFallback from '../assets/hero-tall-780.webp?url';
import wide1200 from '../assets/hero-wide-1200.avif?url';
import wide1800 from '../assets/hero-wide-1800.avif?url';
import wideFallback from '../assets/hero-wide-1200.webp?url';
import sign800 from '../assets/sign-800.avif?url';
import sign1200 from '../assets/sign-1200.avif?url';
import signFallback from '../assets/sign-800.webp?url';
import fee720 from '../assets/video-fee-720.avif?url';
import fee1080 from '../assets/video-fee-1080.avif?url';
import feeFallback from '../assets/video-fee-720.webp?url';
import visit720 from '../assets/video-visit-720.avif?url';
import visit1080 from '../assets/video-visit-1080.avif?url';
import visitFallback from '../assets/video-visit-720.webp?url';
import type { drawn } from './videos.ts';

/** The first picture is the one that has to be there at once, so phones get one that fits them. */
export const hero = {
  alt: 'A computer-made picture of a card room. A dealer and members, drawn only in brass outline, sit at a green table under a lamp of nine glowing tubes.',
  tall: { media: '(max-width: 999.98px)', sizes: '100vw', avif: `${tall780} 780w, ${tall1170} 1170w`, webp: tallFallback },
  wide: { media: '(min-width: 1000px)', sizes: '100vw', avif: `${wide1200} 1200w, ${wide1800} 1800w`, webp: `${wideFallback} 1200w` },
};

export const room = {
  alt: 'A computer-made picture of a green poker table. A dealer and members, drawn only in brass outline, sit around it in leather armchairs.',
  sizes: '(min-width: 1000px) 60vw, 100vw',
  avif: `${club1200} 1200w, ${club1800} 1800w`,
  webp: clubFallback,
};

export const sign = {
  alt: 'A computer-made picture of the spade logo and the club’s name as a lit brass sign on a dark wall.',
  sizes: '(min-width: 1000px) 50vw, 100vw',
  avif: `${sign800} 800w, ${sign1200} 1200w`,
  webp: signFallback,
};

const besideWords = '(min-width: 1000px) 400px, (min-width: 700px) 560px, 90vw';

/** What stands in for each video until it is ready, by the video's id. */
export const places: Record<(typeof drawn)[number], { alt: string; sizes: string; avif: string; webp: string }> = {
  'seat-fee': {
    alt: 'A dealer in a waistcoat, drawn in outline, at a card table. A clock on the wall marks 45 minutes.',
    sizes: besideWords,
    avif: `${fee720} 720w, ${fee1080} 1080w`,
    webp: feeFallback,
  },
  'first-visit': {
    alt: 'A host, drawn in outline, greets a guest with folded hands at the front desk. The spade logo is on the wall.',
    sizes: besideWords,
    avif: `${visit720} 720w, ${visit1080} 1080w`,
    webp: visitFallback,
  },
};
