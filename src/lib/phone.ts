/** Returns +<country><number>, or null if the number can't be right. */
export function toE164(typed: string): string | null {
  const s = typed.replace(/[\s().-]/g, '');
  if (/^0?[6-9]\d{9}$/.test(s)) return '+91' + s.slice(-10);
  if (/^(\+|00)?910?[6-9]\d{9}$/.test(s)) return '+91' + s.slice(-10);
  if (/^(\+|00)(?!91)[1-9]\d{7,14}$/.test(s)) return '+' + s.replace(/^(\+|00)/, '');
  return null;
}

/** For reading. Only Indian numbers are grouped, because every country does it differently. */
export const showPhone = (e164: string) =>
  e164.startsWith('+91') ? `+91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164;

/** For the CSV: no leading "+", so spreadsheets keep it as text. */
export const csvPhone = (e164: string) =>
  e164.startsWith('+91') ? showPhone(e164).slice(1) : e164.slice(1).replace(/^(\d{1,3})/, '$1 ');
