import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ALL_CHAPTERS, BOOK_SIZE, PAGES, QUEST_CHAPTER, collectedIn, collectedTotal, firstPageOf, isCollected, type BookPage, type Chapter, type Spellbook,
} from '../../profile/spellbook';
import { WILD, schools } from '../../cardLists/schools';
import { playSound } from '../../sound/sound';
import { art, icon } from '../ui/art';
import { painted } from '../ui/painted';
import BookCard from './BookCard';

const NARROW = window.matchMedia('(max-width: 760px)');
const STILL = window.matchMedia('(prefers-reduced-motion: reduce)');
const watchNarrow = (listener: () => void) => {
  NARROW.addEventListener('change', listener);
  return () => NARROW.removeEventListener('change', listener);
};
// Phones show one page at a time.
const useOnePage = () => useSyncExternalStore(watchNarrow, () => NARROW.matches);

const SWIPE_PX = 45;
const CHAPTER_ICONS: Record<string, string> = { wizards: icon('recruit'), towers: icon('build'), treasures: icon('delve'), quests: painted('wax-plain')! };

const emblemOf = ({ id, school }: Chapter) =>
  school ? art([...schools, WILD].find(({ name }) => name === school)!.image) : CHAPTER_ICONS[id];

interface BookProps {
  book: Spellbook;
  owner: string;
  // Cards first played after this are new to whoever opens the book.
  seenAt: number;
}

const Book: React.FC<BookProps> = ({ book, owner, seenAt }) => {
  const isOnePage = useOnePage();
  // The page on show. With two pages side by side, it can be either of them.
  const [at, setAt] = useState(1);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  // New cards appear on the page once it lies flat, and only the first time.
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const place = useCallback((page: number) => (isOnePage ? page : page - (page % 2)), [isOnePage]);
  const isPage = useCallback((page: number) =>
    page >= 0 && page < PAGES.length && !(isOnePage && ['cover', 'blank'].includes(PAGES[page].kind)), [isOnePage]);

  const goTo = useCallback((page: number) => {
    const from = place(at);
    const to = place(page);
    if (from === to) return;
    playSound('page');
    setAt(to);
    setTurn(STILL.matches ? null : { from, to });
  }, [at, place]);

  const neighbor = useCallback((direction: 1 | -1) => {
    let page = place(at) + direction * (isOnePage ? 1 : 2);
    while (isOnePage && page > 0 && page < PAGES.length && !isPage(page)) page += direction;
    return isPage(page) ? page : null;
  }, [at, isOnePage, isPage, place]);
  const next = neighbor(1);
  const previous = neighbor(-1);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const page = event.key === 'ArrowRight' ? next : event.key === 'ArrowLeft' ? previous : null;
      if (page !== null) goTo(page);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goTo, next, previous]);

  // A window that gets wider or narrower halfway a turn has other pages.
  useEffect(() => { setTurn(null); }, [isOnePage]);

  const isNew = (id: string) => isCollected(book, id) && book[id] > seenAt;
  const current = place(at);
  const openPages = isOnePage ? [current] : [current, current + 1];

  // Leaving a page is what makes its new cards old.
  const lastOpen = useRef(openPages);
  useEffect(() => {
    const before = lastOpen.current;
    lastOpen.current = isOnePage ? [current] : [current, current + 1];
    const ids = before.flatMap(page => (PAGES[page]?.kind === 'cards' ? (PAGES[page] as { entries: { id: string }[] }).entries.map(({ id }) => id) : []));
    if (before[0] !== current && ids.length > 0) setShown(previousIds => new Set([...previousIds, ...ids]));
  }, [current, isOnePage]);

  const renderPage = (index: number, isFlat: boolean) => {
    const page: BookPage | undefined = PAGES[index];
    if (!page || page.kind === 'blank') return null;
    if (page.kind === 'cover') return <span className="book-endpaper"><img src={art(schools[0].image)} alt="" /></span>;
    if (page.kind === 'title') {
      return (
        <div className="book-title-page">
          <img src={painted('spellbook-closed')} alt="" />
          <h2>The Spellbook of <span>{owner}</span></h2>
          <p>{collectedTotal(book)} of {BOOK_SIZE} cards</p>
          <p>{collectedIn(book, QUEST_CHAPTER.entries)} of {QUEST_CHAPTER.entries.length} secret quests</p>
        </div>
      );
    }
    const { chapter, entries, isFirst } = page;
    const collected = collectedIn(book, chapter.entries);
    return (
      <div className={`book-cards ${chapter.entries.length === 1 ? 'single' : ''}`} style={{ '--emblem': `url("${emblemOf(chapter)}")` } as React.CSSProperties}>
        <header className={isFirst ? '' : 'continued'}>
          {isFirst && (
            <>
              <h2>{chapter.title}</h2>
              <span className={collected === chapter.entries.length ? 'complete' : ''}>{collected} of {chapter.entries.length}</span>
            </>
          )}
        </header>
        <ul>
          {entries.map(entry => {
            const appears = isNew(entry.id) && !shown.has(entry.id);
            return (
              <BookCard
                key={entry.id}
                entry={entry}
                playedAt={isCollected(book, entry.id) && (isFlat || !appears) ? book[entry.id] : undefined}
                isNew={appears}
              />
            );
          })}
        </ul>
      </div>
    );
  };

  const isForward = turn !== null && turn.to > turn.from;
  // Under the leaf that turns, the page being left stays on one side and the new page is already on the other.
  const under = turn === null
    ? openPages
    : isOnePage
      ? [isForward ? turn.to : turn.from]
      : isForward ? [turn.from, turn.to + 1] : [turn.to, turn.from + 1];
  const leaf = turn && (isOnePage
    ? { front: isForward ? turn.from : turn.to, back: null }
    : isForward ? { front: turn.from + 1, back: turn.to } : { front: turn.to + 1, back: turn.from });

  const paper = painted('spellbook-paper-sheet');
  const sheet = (page: number, side: string, isFlat: boolean) => (
    <section key={side} className={`book-page ${side}`} aria-hidden={!isFlat || undefined}>
      <img className="book-paper" src={paper} alt="" />
      {renderPage(page, isFlat)}
    </section>
  );

  return (
    <div className="spellbook">
      <nav className="book-tabs" aria-label="Chapters">
        {ALL_CHAPTERS.map(chapter => {
          const first = firstPageOf(chapter.id);
          const isOpen = openPages.some(page => { const shownPage = PAGES[page]; return shownPage.kind === 'cards' && shownPage.chapter === chapter; });
          const hasNew = chapter.entries.some(({ id }) => isNew(id) && !shown.has(id));
          return (
            <button
              key={chapter.id}
              type="button"
              className={`${isOpen ? 'open' : ''} ${hasNew && !isOpen ? 'has-new' : ''}`}
              aria-current={isOpen || undefined}
              aria-label={`${chapter.title}, ${collectedIn(book, chapter.entries)} of ${chapter.entries.length}${hasNew ? ', something new' : ''}`}
              title={chapter.title}
              onClick={() => { if (!isOpen) goTo(first); }}
            >
              <img src={emblemOf(chapter)} alt="" />
            </button>
          );
        })}
      </nav>
      <div
        className={`book ${isOnePage ? 'one-page' : ''}`}
        onPointerDown={event => { swipeStart.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY }; }}
        onPointerUp={event => {
          const start = swipeStart.current;
          swipeStart.current = null;
          if (!start) return;
          const moved = event.clientX - start.x;
          if (Math.abs(moved) < SWIPE_PX || Math.abs(moved) < 1.5 * Math.abs(event.clientY - start.y)) return;
          const page = moved < 0 ? next : previous;
          if (page !== null) goTo(page);
        }}
      >
        <img className="book-leather" src={painted(isOnePage ? 'spellbook-page-leather' : 'spellbook-open-leather')} alt="" />
        <div className="book-pages">
          {isOnePage
            ? sheet(under[0], 'only', turn === null)
            : <>{sheet(under[0], 'left', turn === null)}{sheet(under[1], 'right', turn === null)}</>}
          {leaf && turn && (
            <div
              key={`${turn.from}-${turn.to}`}
              className={`book-leaf ${isForward ? 'forward' : 'backward'}`}
              onAnimationEnd={event => { if (event.target === event.currentTarget) setTurn(null); }}
            >
              {sheet(leaf.front, isOnePage ? 'only front' : 'right front', false)}
              {leaf.back !== null && sheet(leaf.back, 'left back', false)}
            </div>
          )}
        </div>
        <button type="button" className="book-turn previous" aria-label="Previous page" disabled={previous === null} onClick={() => { if (previous !== null) goTo(previous); }}><i /></button>
        <button type="button" className="book-turn next" aria-label="Next page" disabled={next === null} onClick={() => { if (next !== null) goTo(next); }}><i /></button>
      </div>
    </div>
  );
};

export default Book;
