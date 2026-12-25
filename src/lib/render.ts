import { markdownToHtml } from 'satteri';

// Only finished pages can use this. The Markdown engine is a native program, so it runs while the site
// is being built and not on Cloudflare's servers.

/** Paragraphs, lists and tables from Markdown. */
export const toHtml = (markdown: string) => finish(markdownToHtml(markdown).html);

/** The same without a paragraph around it, for headings, labels and table cells. */
export const inlineHtml = (markdown: string) => toHtml(markdown).replace(/^<p>([\s\S]*)<\/p>\n$/, '$1');

function finish(html: string): string {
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
