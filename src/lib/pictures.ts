import phone390 from '../assets/hero-phone-780.avif?url';
import phone585 from '../assets/hero-phone-1170.avif?url';
import phoneFallback from '../assets/hero-phone-780.webp?url';
import wide1200 from '../assets/hero-wide-1200.avif?url';
import wide1800 from '../assets/hero-wide-1800.avif?url';
import wideFallback from '../assets/hero-wide-1200.webp?url';
import roomPhone390 from '../assets/room-phone-780.avif?url';
import roomPhone585 from '../assets/room-phone-1170.avif?url';
import roomPhoneFallback from '../assets/room-phone-780.webp?url';
import roomWide1200 from '../assets/room-wide-1200.avif?url';
import roomWide1800 from '../assets/room-wide-1800.avif?url';
import roomWideFallback from '../assets/room-wide-1200.webp?url';

// Both pictures were made for the club. docs/ASSETS.md says how.
const wideScreens = '(min-width: 900px)';

/** The edge of one lamplit table. */
export const hero = {
  phone: { avif: `${phone390} 780w, ${phone585} 1170w`, webp: phoneFallback },
  wide: { media: wideScreens, avif: `${wide1200} 1200w, ${wide1800} 1800w`, webp: `${wideFallback} 1200w` },
};

/** The six tables from above. */
export const room = {
  phone: { avif: `${roomPhone390} 780w, ${roomPhone585} 1170w`, webp: roomPhoneFallback },
  wide: { media: wideScreens, avif: `${roomWide1200} 1200w, ${roomWide1800} 1800w`, webp: `${roomWideFallback} 1200w` },
};
