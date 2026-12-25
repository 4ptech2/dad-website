function cell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text; // a cell must never run as a formula
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The first character tells Excel the file is UTF-8, or it would spoil ₹ and accents. */
export const toCsv = (rows: unknown[][]) => '\uFEFF' + rows.map((row) => row.map(cell).join(',') + '\r\n').join('');
