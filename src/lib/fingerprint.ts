import { createHash } from 'node:crypto';

/** For a file's name, so that it changes with the file. Browsers and apps keep a file for as long as its name stays the same. */
export const fingerprint = (content: string | Buffer) => createHash('sha256').update(content).digest('hex').slice(0, 8);
