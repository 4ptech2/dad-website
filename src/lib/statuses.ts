/** Where someone stands with the club, in the order it usually goes. */
export const statuses = ['new', 'contacted', 'approved', 'declined', 'withdrawn'] as const;
export type Status = (typeof statuses)[number];

export const statusName = (status: string) => status.charAt(0).toUpperCase() + status.slice(1);
