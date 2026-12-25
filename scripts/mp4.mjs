/**
 * Reads what a phone has to know about an MP4 video before it can play it. "read" gives one piece of the file:
 * read(start, length). Returns null for anything that isn't an MP4 video.
 */
export async function readMp4(read) {
  // The file is a row of boxes. One of them, "moov", describes the video. "mdat" holds the pictures and the sound.
  for (let at = 0, startsLate = false; ; ) {
    const [box] = boxes(await read(at, 16));
    if (!box || (at === 0 && box.name !== 'ftyp')) return null;
    if (box.name === 'moov') {
      const video = describe(await read(at, box.size));
      return video && { ...video, startsLate };
    }
    startsLate ||= box.name === 'mdat';
    at += box.size;
  }
}

function describe(file) {
  try {
    const [{ inside: moov }] = boxes(file);
    const header = find(moov, 'mvhd');
    const [scale, duration] = header[0] === 0 ? [header.readUInt32BE(12), header.readUInt32BE(16)] : [header.readUInt32BE(20), Number(header.readBigUInt64BE(24))];

    const tracks = boxes(moov).filter(({ name }) => name === 'trak').map(({ inside }) => ({
      kind: text(find(inside, 'mdia', 'hdlr'), 8),
      savedAs: text(find(inside, 'mdia', 'minf', 'stbl', 'stsd'), 12),
      shape: find(inside, 'tkhd'),
    }));
    const picture = tracks.find(({ kind }) => kind === 'vide');
    if (!picture) return null;

    // How to turn the picture, then its size. Phones film upright by turning a wide picture.
    const turn = picture.shape[0] === 0 ? 40 : 52;
    const size = [picture.shape.readUInt32BE(turn + 36) / 65536, picture.shape.readUInt32BE(turn + 40) / 65536];
    const [width, height] = picture.shape.readInt32BE(turn) === 0 ? size.reverse() : size;
    return { seconds: duration / scale, width, height, picture: picture.savedAs, sound: tracks.find(({ kind }) => kind === 'soun')?.savedAs };
  } catch {
    return null; // cut off, or not what it says it is
  }
}

/** Each box starts with its size and a name of four letters. */
function boxes(data) {
  const found = [];
  for (let at = 0; at + 8 <= data.length; ) {
    const long = data.readUInt32BE(at) === 1; // a size that needs more room comes after the name
    const start = long ? 16 : 8;
    const size = long ? Number(data.readBigUInt64BE(at + 8)) : data.readUInt32BE(at);
    if (size < start) break;
    found.push({ name: text(data, at + 4), size, inside: data.subarray(at + start, at + size) });
    at += size;
  }
  return found;
}

const find = (data, ...names) => names.reduce((inside, name) => boxes(inside).find((box) => box.name === name)?.inside, data);
const text = (data, at) => data.toString('latin1', at, at + 4);
