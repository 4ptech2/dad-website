import type { Site } from './site-schema.ts';

/** Opens a chat, or null while WhatsApp is switched off. */
export function whatsappLink({ features, contact }: Pick<Site, 'features' | 'contact'>): string | null {
  if (!features.whatsapp || !contact.whatsapp) return null;
  // Neutral wording, because WhatsApp restricts chats about real-money games (section 3.3 of the brief).
  return `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent('Hi, I have a question about Meridian Nine.')}`;
}

/** Where "Ask a question" leads: WhatsApp when that is on, an email otherwise, or null with no address yet. */
export function askLink(site: Pick<Site, 'features' | 'contact' | 'name'>): string | null {
  const { email } = site.contact;
  return whatsappLink(site) ?? (email && `mailto:${email}?subject=${encodeURIComponent(`A question about ${site.name}`)}`);
}
