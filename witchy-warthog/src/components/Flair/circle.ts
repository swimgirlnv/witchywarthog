const pointAt = (step: number) => {
  const angle = ((step * 3) % 7) / 7 * 2 * Math.PI - Math.PI / 2;
  return [100 + 78 * Math.cos(angle), 100 + 78 * Math.sin(angle)].map(value => value.toFixed(1));
};

// A seven-pointed star in a circle, one point for each school.
const STAR = `<polygon points="${Array.from({ length: 7 }, (_, step) => pointAt(step).join(',')).join(' ')}"/>`;

const coloredStar = (colors: string[]) => {
  const lines = Array.from({ length: 7 }, (_, step) => {
    const [[x1, y1], [x2, y2]] = [pointAt(step), pointAt(step + 1)];
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors[step % colors.length]}"/>`;
  });
  // The dark edge keeps the color readable on top of any school or kingdom.
  return `<g stroke="#150b28" stroke-opacity="0.75" stroke-width="8" stroke-linejoin="round">${STAR}</g><g stroke-width="4" stroke-linecap="round">${lines.join('')}</g>`;
};

// The colors only ever come from CIRCLE_STYLES. Without any, the star matches the rings.
export const circleSvg = (colors: string[]) =>
  `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="78"/><circle cx="100" cy="100" r="34"/>${colors.length > 0 ? coloredStar(colors) : STAR}</svg>`;
