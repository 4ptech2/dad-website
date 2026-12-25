/** "words" is everything the captions say, and "end" the second at which the last of them leave the screen. */
export type Captions = { words: string; end: number; slip: { line: number; message: string } | null };

/** Reads a captions file (WebVTT), and finds the slips people make in one. */
export function readCaptions(file: string): Captions {
  const lines = file.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const fail = (line: number, message: string): Captions => ({ words: '', end: 0, slip: { line, message } });
  if (!/^WEBVTT(\s|$)/.test(lines[0]!)) return fail(1, 'The first line should be WEBVTT. If this was an .srt file, ask for the captions as a .vtt file.');

  const words: string[] = [];
  let end = 0;
  for (const [i, line] of lines.entries()) {
    if (!line.includes('-->')) continue;
    const [, from = '', to = ''] = line.trim().match(/^(\S+)\s+-->\s+(\S+)/) ?? [];
    const [appear, leave] = [inSeconds(from), inSeconds(to)];
    if (appear === null || leave === null) return fail(i + 1, 'Write the times like 00:01.500 --> 00:04.000, with a dot before the last three digits.');
    if (leave <= appear) return fail(i + 1, 'These words would leave before they appear. Check the two times.');

    const blank = lines.findIndex((each, j) => j > i && each.trim() === '');
    const said = lines.slice(i + 1, blank < 0 ? undefined : blank);
    if (said.length === 0) return fail(i + 1, 'There are no words under this line.');
    words.push(...said);
    end = Math.max(end, leave);
  }
  return words.length > 0 ? { words: words.join(' '), end, slip: null } : fail(1, 'There are no captions in this file yet.');
}

/** 75.5 for "01:15.500", and null for anything a browser wouldn't understand. */
function inSeconds(time: string): number | null {
  const [, hours = '0', minutes, seconds] = time.match(/^(?:(\d{2,}):)?([0-5]\d):([0-5]\d\.\d{3})$/) ?? [];
  return minutes && seconds ? Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) : null;
}
