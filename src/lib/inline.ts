/**
 * Short words as HTML, for headings, labels and table cells. Everything shows as it was typed, apart from
 * links, which start with / for our own pages or with https:// for others: [privacy notice](/privacy).
 */
export function inlineHtml(text: string): string {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return markUp(escaped.replace(/\[([^[\]]+)\]\((\/(?!\/)[\w/#-]*|https:\/\/[^\s"()]+)\)/g, '<a href="$2">$1</a>'));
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
