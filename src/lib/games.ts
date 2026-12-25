import type { Site } from './site-schema.ts';

/** What people can say they'd like to play. Empty while there is only one game, so nobody is asked. */
export const gameChoices = ({ game }: Pick<Site, 'game'>): string[] => (game.others.length > 0 ? [game.name, ...game.others] : []);
