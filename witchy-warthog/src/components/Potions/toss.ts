// Throws a picture in an arc from one place to another. Drawn outside the page, so that no window cuts it off.
export const toss = (picture: string, from: DOMRect, to: DOMRect) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image = document.createElement('img');
  image.src = picture;
  image.alt = '';
  image.className = 'brew-tossed';
  document.body.append(image);
  const [startX, startY] = [from.left + from.width / 2, from.top + 24];
  const [endX, endY] = [to.left + to.width * (0.35 + Math.random() * 0.3), to.top + to.height / 2];
  const place = (x: number, y: number, rest: string) => `translate(${x}px, ${y}px) translate(-50%, -50%) ${rest}`;
  image.animate([
    { transform: place(startX, startY, 'scale(1)'), easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
    { transform: place((startX + endX) / 2, Math.min(startY, endY) - 70, 'scale(1.25) rotate(160deg)'), offset: 0.55, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
    { transform: place(endX, endY, 'scale(0.5) rotate(330deg)') },
  ], { duration: 620 }).finished.catch(() => {}).then(() => image.remove());
};
