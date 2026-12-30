import type { GameState, Player } from '../../contexts/GameStateContext';
import { callName } from '../../names';
import { recapMoments, roundsPlayed } from '../../recap';
import { calculateFinalScores } from '../../scoring';
import forestArt from '../../assets/art/6kHA8Dd.webp';
import { fullName, kingdomOf } from '../Kingdom/kingdom';
import { momentArt } from './momentArt';

// Draws the recap as a picture that can be sent anywhere. Phones show it small, so the text is big.

const SITE = 'witchywarthog.vercel.app';
const WIDTH = 1080;
const EDGE = 60;
const GAP = 20;
const INNER = WIDTH - 2 * EDGE;
const HEADER_TEXT_X = EDGE + 220;
const ROW_HEIGHT = 66;
const CARD_WIDTH = (INNER - GAP) / 2;
const CARD_PAD = 22;
const CARD_ART = 84;
const TEXT_X = CARD_PAD + CARD_ART + 18;

const GOLD = '#f0c040';
const PALE = '#f6f0ff';
const DEFAULT_COLOR = '#5b2d8e';
const serif = (size: number) => `700 ${size}px Georgia, 'Times New Roman', serif`;
const sans = (size: number, weight = 500) => `${weight} ${size}px Inter, system-ui, Helvetica, Arial, sans-serif`;

// A picture that doesn't load is left out. Without permission from its site, one from elsewhere would block the export.
const loadImage = (url: string) => new Promise<HTMLImageElement | null>(resolve => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = url;
});

const drawFitted = (ctx: CanvasRenderingContext2D, image: HTMLImageElement | null | undefined, x: number, y: number, width: number, height: number, cover = false) => {
  if (!image) return;
  const scale = (cover ? Math.max : Math.min)(width / image.width, height / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
  ctx.restore();
};

const box = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, fill: string, line: string) => {
  ctx.beginPath();
  // Browsers from before 2023 don't have rounded corners.
  if (ctx.roundRect) ctx.roundRect(x, y, width, height, 16);
  else ctx.rect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = line;
  ctx.stroke();
};

interface Line { text: string; font: string; color: string; height: number }

const wrap = (ctx: CanvasRenderingContext2D, text: string, font: string, color: string, height: number, width: number): Line[] => {
  const words = text.split(' ');
  ctx.font = font;
  const widest = Math.max(...words.map(word => ctx.measureText(word).width));
  // A single word that is too wide, such as a long name, gets smaller letters.
  const fitted = widest > width ? font.replace(/(\d+)px/, (_, size) => `${Math.floor((size * width) / widest)}px`) : font;
  ctx.font = fitted;
  const lines: string[] = [];
  words.forEach(word => {
    const last = lines[lines.length - 1];
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  });
  return lines.map(line => ({ text: line, font: fitted, color, height }));
};

const drawLines = (ctx: CanvasRenderingContext2D, lines: Line[], x: number, top: number) => {
  let y = top;
  lines.forEach(({ text, font, color, height }) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + height / 2);
    y += height;
  });
};

const heightOf = (lines: Line[]) => lines.reduce((sum, { height }) => sum + height, 0);

export const drawRecap = async (state: GameState): Promise<Blob> => {
  const scores = calculateFinalScores(state);
  const moments = recapMoments(state);
  const colorOf = (player: Player) => kingdomOf(player.name)?.color ?? DEFAULT_COLOR;
  const [background, warthog, emblems, pictures] = await Promise.all([
    loadImage(forestArt),
    loadImage('/witchy-warthog-face-right.png'),
    Promise.all(scores.map(({ player }) => { const kingdom = kingdomOf(player.name); return kingdom ? loadImage(kingdom.emblem) : null; })),
    Promise.all(moments.map(moment => loadImage(momentArt(moment)))),
  ]);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const winners = scores.filter(({ rank }) => rank === 1).map(({ player }) => callName(player));
  const rounds = roundsPlayed(state);
  const header = [
    ...wrap(ctx, 'WITCHY WARTHOG', sans(28, 700), GOLD, 42, INNER),
    ...wrap(ctx, `${winners.join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!`, serif(58), '#fff', 66, WIDTH - EDGE - HEADER_TEXT_X),
    ...wrap(ctx, `After ${rounds} round${rounds === 1 ? '' : 's'} of magic`, sans(28), PALE, 44, INNER),
  ];
  const cards = moments.map(({ title, headline, detail, player }) => {
    const width = CARD_WIDTH - TEXT_X - CARD_PAD;
    return [
      ...wrap(ctx, title, sans(25, 700), GOLD, 34, width),
      ...wrap(ctx, headline, serif(36), '#fff', 44, width),
      ...wrap(ctx, detail, sans(25), PALE, 33, width),
      ...wrap(ctx, callName(player), sans(25, 700), '#ffe9a8', 36, width),
    ];
  });
  // Two to a row, both as tall as the taller one.
  const cardHeights = cards.map((_, index) => {
    const first = index - (index % 2);
    return Math.max(CARD_ART, ...cards.slice(first, first + 2).map(heightOf)) + 2 * CARD_PAD;
  });

  const headerHeight = Math.max(210, heightOf(header));
  const scoresTop = EDGE + headerHeight + 26;
  const cardsTop = scoresTop + scores.length * (ROW_HEIGHT + 10) + 24;
  const cardsHeight = cardHeights.filter((_, index) => index % 2 === 0).reduce((sum, height) => sum + height + GAP, 0);
  // Setting the size also clears the canvas and its settings, so this comes after measuring.
  canvas.width = WIDTH;
  canvas.height = Math.ceil(cardsTop + cardsHeight + 34 + EDGE);
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#1b1035';
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  drawFitted(ctx, background, 0, 0, WIDTH, canvas.height, true);
  ctx.fillStyle = 'rgba(27, 16, 53, 0.72)';
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, WIDTH - 10, canvas.height - 10);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, WIDTH - 40, canvas.height - 40);

  drawFitted(ctx, warthog, EDGE, EDGE + (headerHeight - 200) / 2, 200, 200);
  drawLines(ctx, header, HEADER_TEXT_X, EDGE + (headerHeight - heightOf(header)) / 2);

  scores.forEach(({ player, score, rank }, index) => {
    const y = scoresTop + index * (ROW_HEIGHT + 10);
    const middle = y + ROW_HEIGHT / 2;
    box(ctx, EDGE, y, INNER, ROW_HEIGHT, colorOf(player), rank === 1 ? GOLD : 'rgba(255, 255, 255, 0.35)');
    ctx.fillStyle = '#fff';
    ctx.font = sans(30, 700);
    ctx.fillText(`${rank}.`, EDGE + 22, middle);
    drawFitted(ctx, emblems[index], EDGE + 62, y + 7, 52, 52);
    const points = `${score.total} VP`;
    const pointsLeft = WIDTH - EDGE - 24 - ctx.measureText(points).width;
    ctx.fillText(points, pointsLeft, middle);
    // A long name gets smaller letters rather than running into the points.
    const name = fullName(player);
    const room = pointsLeft - 24 - (EDGE + 130);
    ctx.font = sans(Math.min(30, Math.floor((30 * room) / ctx.measureText(name).width)), 700);
    ctx.fillText(name, EDGE + 130, middle);
  });

  let top = cardsTop;
  cards.forEach((lines, index) => {
    const isRight = index % 2 === 1;
    // The last one takes the whole row when it has no neighbor.
    const width = !isRight && index === cards.length - 1 ? INNER : CARD_WIDTH;
    const x = EDGE + (isRight ? CARD_WIDTH + GAP : 0);
    box(ctx, x, top, width, cardHeights[index], 'rgba(36, 22, 70, 0.9)', colorOf(moments[index].player));
    drawFitted(ctx, pictures[index], x + CARD_PAD, top + CARD_PAD, CARD_ART, CARD_ART);
    drawLines(ctx, lines, x + TEXT_X, top + CARD_PAD);
    if (isRight || index === cards.length - 1) top += cardHeights[index] + GAP;
  });

  ctx.font = sans(28, 700);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(SITE, WIDTH / 2, canvas.height - EDGE - 10);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The picture could not be made.'))), 'image/png');
  });
};
