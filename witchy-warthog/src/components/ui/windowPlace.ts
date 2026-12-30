// Where a window is while it isn't in the middle of the screen. All sizes are in pixels.
export interface Point { left: number; top: number }
export interface Size { width: number; height: number }

const EDGE = 8;
// How much of a window's heading stays in reach at the sides.
const GRIP = 180;
// With less than this showing under its heading, a window is as good as tucked away.
const SLIVER = 70;

const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)));

// The heading always stays on the screen, so that the window can be dragged back.
export const keepInReach = (place: Point, windowWidth: number, headingHeight: number, screen: Size): Point => {
  const grip = Math.min(GRIP, windowWidth);
  return {
    left: between(place.left, grip - windowWidth, screen.width - grip),
    top: between(place.top, EDGE, screen.height - headingHeight),
  };
};

export const isSliver = (top: number, headingHeight: number, screen: Size) => screen.height - top - headingHeight < SLIVER;

// Whether enough of a window shows to notice what is new in it.
export const isMostlyInView = ({ left, top }: Point, { width, height }: Size, screen: Size) => {
  const shownWidth = Math.min(left + width, screen.width) - Math.max(left, 0);
  const shownHeight = Math.min(top + height, screen.height) - Math.max(top, 0);
  return shownWidth * shownHeight > width * height * 0.7;
};
