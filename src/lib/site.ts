import text from '../content/site.yaml?raw';
import { describeProblems, readSite } from './read-site.ts';

const { site: settings, problems } = readSite(text);
if (!settings) throw new Error(describeProblems(problems));

/** The checked settings from site.yaml. For pages and the server only: never send the whole of it to a browser. */
export const site = settings;
