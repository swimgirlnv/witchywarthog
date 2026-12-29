/* eslint-env node */
// Serves the app for shared game and friend links, with a link preview for message apps.
// Message apps don't run the page's code, so the preview has to be in the HTML itself.
// Previews show only what is already in the link, never who is in a game.
import { readFileSync } from 'node:fs';

const PREVIEWS = {
  game: {
    title: code => `Join my game: ${code}`,
    description: 'Claim your kingdom and battle for arcane glory.',
    image: '/share-game.jpg',
    imageAlt: 'A warthog wizard in front of a glowing magic circle',
  },
  friend: {
    title: code => `Add me as a friend: ${code}`,
    description: 'Every wizard needs allies. Tap to send a friend request.',
    image: '/share-friend.jpg',
    imageAlt: 'Two warthog wizards meeting at a glowing magic circle',
  },
};

const escapeHtml = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const addPreview = (html, { kind, code, origin }) => {
  const preview = PREVIEWS[kind];
  const cleaned = String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!preview || !cleaned) return html;

  const title = preview.title(cleaned);
  const tags = `<title>${title}</title>
    <meta name="robots" content="noindex" />
    <meta name="description" content="${preview.description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Witchy Warthog" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${preview.description}" />
    <meta property="og:image" content="${escapeHtml(origin + preview.image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${preview.imageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />`;
  return html.replace(/<!-- share:start -->[\s\S]*<!-- share:end -->/, () => tags);
};

export default function handler(request, response) {
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const { kind, code } = request.query;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  response.status(200).send(addPreview(html, { kind, code, origin: `https://${request.headers.host}` }));
}
