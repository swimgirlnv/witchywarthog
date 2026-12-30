import './Village.css';

const COLORS = ['#e6ff9a', '#7ff06a', '#f0c040', '#ffb347', '#c9a4ff', '#ffffff'];

interface Shower {
  colors: string[];
  count: number;
  // How far the sparks fly, where 1 is out of the cauldron.
  reach: number;
}

// Drawn outside the page, so that the shower goes on while the next page opens and nobody has to wait for it.
const shootSparks = ({ left, top, width, height }: DOMRect, { colors, count, reach }: Shower) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shower = document.createElement('div');
  shower.className = 'cauldron-sparks';
  shower.setAttribute('aria-hidden', 'true');
  document.body.append(shower);

  const flights = Array.from({ length: count }, (_, index) => {
    const spark = document.createElement('i');
    const size = (4 + Math.random() * 9) * (0.5 + reach / 2);
    const color = colors[index % colors.length];
    spark.style.cssText = `left:${left + width * (0.2 + Math.random() * 0.6)}px;top:${top + height / 2}px;width:${size}px;height:${size}px;background:${color};box-shadow:0 0 ${size * 1.6}px ${color}`;
    shower.append(spark);
    const across = (Math.random() - 0.5) * 420 * reach;
    const up = (90 + Math.random() * 210) * reach;
    return spark.animate([
      { transform: 'translate(0, 0) scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
      { transform: `translate(${across * 0.65}px, ${-up}px) scale(1)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
      { transform: `translate(${across}px, ${120 * reach - up * 0.2}px) scale(0.2)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 700, delay: Math.random() * 140, fill: 'both' }).finished;
  });
  Promise.allSettled(flights).then(() => shower.remove());
};

export const erupt = (from: DOMRect) => shootSparks(from, { colors: COLORS, count: 46, reach: 1 });

// A handful, for something small.
export const glitter = (from: DOMRect, colors: string[]) => shootSparks(from, { colors, count: 12, reach: 0.35 });
