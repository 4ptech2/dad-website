import { toE164 } from './phone.ts';

/**
 * Whether a text seems to hold an Aadhaar number (12 digits) or a PAN (like ABCDE1234F). The site never
 * keeps those, not even in the club's own notes: section 3.5 of the brief.
 */
export function holdsIdNumber(text: string): boolean {
  if (/\b[a-z]{5}\d{4}[a-z]\b/i.test(text)) return true;
  return (text.match(/(?<![\d+])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g) ?? []).some((digits) => !toE164(digits));
}
