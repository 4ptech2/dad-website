import { inr } from './fees.ts';
import type { Site } from './site-schema.ts';
import { stageOf } from './which-pages.ts';

/**
 * What {a name in curly brackets} turns into: some words, a question nobody has answered yet,
 * or null when it doesn't apply, in which case the line it is on is left out.
 */
export type Fact = string | { question: string } | null;

export type Facts = Record<string, Fact>;

const ask = (question: string) => ({ question });

/** Everything from site.yaml that the words may use. "page" adds what a Markdown page says about itself. */
export function factsFrom(site: Site, page: { version?: number } = {}): Facts {
  const open = stageOf(site.mode) === 'open';
  const { venue, contact, game, seatFee, rakeComparison, keep, legal, approvals, features, analytics } = site;
  const only = (when: boolean) => (when ? '' : null);

  return {
    name: site.name,
    'legal name': site.legalName,
    opening: site.openingText,

    // These only decide whether a line shows. They leave no words of their own.
    'before opening': only(!open),
    'once open': only(open),
    'with WhatsApp': only(features.whatsapp),
    'with the pixel': only(features.metaPixel),
    'without the pixel': only(!features.metaPixel),
    'with visitor counts': only(Boolean(analytics.cloudflareToken)),
    'with the comparison': only(features.rakeExample),
    'with games': only(game.others.length > 0),

    tables: numberWord(venue.tables),
    'table count': String(venue.tables),
    size: venue.sizeText,
    area: venue.areaText,
    // The exact place stays private until the club opens, even if it is filled in early.
    address: open ? venue.address : null,
    'map link': open ? venue.mapUrl : null,
    hours: open && venue.hours ? venue.hours.replace(/\.$/, '') : null,

    game: game.name,
    blinds: game.blinds,
    'buy-in': inr(game.buyIn),
    'other games': game.others.length > 0 ? listWords(game.others) : ask('Q6: which other games?'),

    'seat fee': inr(seatFee.amount),
    minutes: String(seatFee.minutes),
    'tax wording': seatFee.taxText ?? ask('Q5: whether prices include GST'),
    'example pot': inr(rakeComparison.pot),
    'rake percent': `${rakeComparison.percent}%`,
    'rake cap': inr(rakeComparison.cap),

    'unchecked kept': `${keep.uncheckedDays} days`,
    'declined kept': `${keep.declinedDays} days`,
    'others kept': `${keep.othersMonths} months`,
    'record kept': `${keep.recordMonths} months`,

    email: contact.email ?? ask('Q15: contact email'),
    person: contact.person ?? ask('who answers questions about people’s details, by name or role?'),
    llpin: legal.llpin ?? ask('Q16: LLPIN'),
    'registered office': legal.registeredOffice ?? ask('Q16: registered office'),
    'registration number': legal.dmRegistration ?? ask('registration number, once issued'),
    'legal review date': approvals.legalCopy ? dateWords(approvals.legalCopy.on) : ask('date of the lawyer’s review'),
    'privacy review date': approvals.privacyNotice ? dateWords(approvals.privacyNotice.on) : ask('date of the lawyer’s approval'),
    ...(page.version && { 'notice version': String(page.version) }),
  };
}

const listWords = (names: string[]) => new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(names);

function numberWord(n: number): string {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  return words[n] ?? String(n);
}

const dateWords = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
