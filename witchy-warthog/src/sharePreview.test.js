import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addPreview } from '../api/share.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const origin = 'https://example.com';

describe('addPreview', () => {
  it('puts the game code and picture in the preview', () => {
    const page = addPreview(html, { kind: 'game', code: 'abc123', origin });
    expect(page).toContain('property="og:title" content="Join my game: ABC123"');
    expect(page).toContain('property="og:image" content="https://example.com/share-game.jpg"');
    expect(page.match(/og:title/g)).toHaveLength(1);
    expect(page).toContain('<div id="root"></div>');
  });

  it('uses the friend preview for friend links', () => {
    const page = addPreview(html, { kind: 'friend', code: 'ABCD2345', origin });
    expect(page).toContain('Add me as a friend: ABCD2345');
    expect(page).toContain('/share-friend.jpg');
  });

  it('never puts markup from the link into the page', () => {
    const page = addPreview(html, { kind: 'game', code: '"><script>x', origin });
    expect(page).toContain('Join my game: SCRIPTX');
    expect(page).not.toContain('"><script>x');
  });

  it('leaves the page alone for a link it does not know', () => {
    expect(addPreview(html, { kind: 'other', code: 'ABC123', origin })).toBe(html);
  });
});
