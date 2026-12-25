/** Short words as HTML, for headings, labels and table cells. */
export const inlineHtml = (text: string): string => markUp(withLinks(text));

/**
 * Everything shows as it was typed, apart from email addresses, and links, which start with / for our own pages
 * or with https:// for others: [privacy notice](/privacy).
 */
export function withLinks(text: string): string {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return escaped.replace(
    /\[([^[\]]+)\]\((\/(?!\/)[\w/#-]*|https:\/\/[^\s"()]+)\)|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    (found: string, words = found, address = `mailto:${found}`) => `<a href="${address}">${words}</a>`,
  );
}

/** Small things every text needs, added between the tags of finished HTML. */
export function markUp(html: string): string {
  return html
    .split(/(<[^>]*>)/)
    .map((part) =>
      part.startsWith('<')
        ? part
        : part
            // Open questions stand out on the preview. On the public site their lines are already gone.
            .replace(/\[\[[^\]]*\]\]/g, '<mark>$&</mark>')
            // A line may break after a dash, which would split "April–May".
            .replace(/[\p{L}\p{N}]+–[\p{L}\p{N}]+/gu, '<span class="keep">$&</span>'),
    )
    .join('');
}
