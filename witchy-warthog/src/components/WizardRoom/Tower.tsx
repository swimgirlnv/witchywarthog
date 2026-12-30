import React, { useEffect, useState } from 'react';
import valleyArt from '../../assets/art/Db4bw2e.webp';
import { towerFor } from '../../profile/tower';
import { Painted, type Box } from '../ui/painted';
import './WizardRoom.css';

const GROUND = 470;
const CENTER = 200;
const BASE_HEIGHT = 46;
const FLOOR_HEIGHT = 27;
const ROOF_HEIGHT = 74;

const halfWidth = (floor: number) => 46 - floor * 1.4;
const topOf = (floor: number) => GROUND - BASE_HEIGHT - floor * FLOOR_HEIGHT;

const Window: React.FC<{ x: number; y: number; size?: number; delay?: number }> = ({ x, y, size = 1, delay = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <circle className="tower-glow" r="15" style={{ animationDelay: `${delay}s` }} />
    <path className="tower-sill" d="M-8 9V-2a8 9 0 0 1 16 0V9z" />
    <path className="tower-window" d="M-5 8V-2a5 6 0 0 1 10 0V8z" style={{ animationDelay: `${delay}s` }} />
    <path className="tower-frame" d="M-5 8V-2a5 6 0 0 1 10 0V8zM0-8V8M-5 1H5" />
  </g>
);

// The viewBox of each drawing in art/painted. They are drawn around the middle of what they stand on.
const FLOOR_BOX: Box = [-54, -3, 108, 36];
const ROOF_BOX: Box = [-64, -80, 128, 98];
const TURRET_BOX: Box = [-26, -16, 52, 76];
const EGG_BOX: Box = [-20, -40, 40, 44];
const DRAGON_BOX: Box = [-82, -92, 140, 142];
const MUSHROOM_BOX: Box = [-14, -14, 28, 26];

const Floor: React.FC<{ floor: number; isNew: boolean; delay: number }> = ({ floor, isNew, delay }) => {
  const y = topOf(floor);
  const half = halfWidth(floor);
  const middle = y + FLOOR_HEIGHT / 2 + 1;
  return (
    <g className={isNew ? 'tower-new' : undefined} style={{ animationDelay: `${delay}s` }}>
      <Painted name={`tower-floor-${floor % 2 === 1 ? 'odd' : 'even'}`} box={FLOOR_BOX} transform={`translate(${CENTER} ${y}) scale(${half / 46} 1)`} />
      {floor % 2 === 1
        ? <Window x={CENTER} y={middle - 1} delay={-floor * 1.7} />
        : <><Window x={CENTER - half / 2} y={middle - 1} size={0.85} delay={-floor * 1.3} /><Window x={CENTER + half / 2} y={middle - 1} size={0.85} delay={-floor * 2.1} /></>}
    </g>
  );
};

const roofFilter = (color: string) => `tower-roof-${color.slice(1)}`;

// The roofs and flags are painted in grays, and take their color from here.
const RoofColors: React.FC<{ color: string }> = ({ color }) => {
  const [red, green, blue] = [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16) / 255);
  // From ink, through the shade, to the color and its light.
  const steps = (channel: number, ink: number) => [ink, ink * 0.5 + channel * 0.3, channel * 0.85, channel * 0.7 + 0.3, channel * 0.3 + 0.7].map(value => value.toFixed(3)).join(' ');
  return (
    <filter id={roofFilter(color)} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="table" tableValues={steps(red, 0.05)} />
        <feFuncG type="table" tableValues={steps(green, 0.02)} />
        <feFuncB type="table" tableValues={steps(blue, 0.11)} />
      </feComponentTransfer>
    </filter>
  );
};

const Flag: React.FC<{ x: number; y: number; color: string }> = ({ x, y, color }) => (
  <g transform={`translate(${x} ${y})`}>
    <path className="tower-pole-ink" d="M0 6V-26" />
    <path className="tower-pole" d="M0 6V-26" />
    <g className="tower-flag"><Painted filter={`url(#${roofFilter(color)})`} name="tower-flag-cloth" box={[-4, -34, 42, 28]} /></g>
  </g>
);

const Dragon: React.FC = () => (
  <g className="dragon">
    <Painted name="dragon-tail" box={DRAGON_BOX} />
    <Painted className="dragon-wing" name="dragon-wing" box={DRAGON_BOX} />
    <Painted name="dragon-body" box={DRAGON_BOX} />
    <Painted className="dragon-fire" name="dragon-fire" box={DRAGON_BOX} />
  </g>
);

const Turret: React.FC<{ side: -1 | 1; y: number; children: React.ReactNode }> = ({ side, y, children }) => (
  <g transform={`translate(${CENTER + side * 60} ${y})`}>
    <Painted name="tower-turret-stone" box={TURRET_BOX} />
    <Window x={0} y={22} size={0.85} delay={side * 2} />
    {children}
  </g>
);

const Crystals: React.FC<{ y: number }> = ({ y }) => (
  <g className="tower-crystals">
    {([[-104, 0, 'blue', '#6fdcff'], [98, -46, 'pink', '#ff9ad5'], [-88, -92, 'purple', '#c79bff'], [106, 52, 'green', '#5ff0a0']] as const).map(([x, dy, name, color], index) => (
      <Painted key={name} name={`tower-crystal-${name}`} box={[-11, -17, 22, 34]} color={color} transform={`translate(${CENTER + x} ${y + dy})`} style={{ animationDelay: `${-index * 1.3}s` }} />
    ))}
  </g>
);

const describe = (renown: number) => {
  const { floors, has } = towerFor(renown);
  const extras = [has.flag && 'a flag', has.leftTurret && 'turrets', has.crystals && 'floating crystals', has.dragonEgg && 'a dragon egg', has.dragon && 'a dragon'].filter(Boolean);
  return `Tower with ${floors} ${floors === 1 ? 'floor' : 'floors'}${extras.length ? `, ${extras.join(', ')}` : ''}`;
};

// How tall the tower was when its owner last looked, so that new floors can drop in.
const useFloorsBefore = (floors: number, ownerUid?: string) => {
  const key = `ww-tower-${ownerUid}`;
  const [before] = useState(() => {
    try {
      const saved = ownerUid && localStorage.getItem(key);
      return saved ? Number(saved) : floors;
    } catch {
      return floors;
    }
  });
  useEffect(() => {
    if (!ownerUid) return;
    try {
      localStorage.setItem(key, String(floors));
    } catch {
      // Without storage, floors just don't drop in.
    }
  }, [floors, key, ownerUid]);
  return before;
};

interface TowerProps {
  renown: number;
  // The color of the roofs and flags.
  color?: string;
  // Only on a player's own profile.
  ownerUid?: string;
}

const Tower: React.FC<TowerProps> = ({ renown, color = '#7a45b8', ownerUid }) => {
  const { floors, has } = towerFor(renown);
  const before = useFloorsBefore(floors, ownerUid);
  // The base is the first floor.
  const upper = Array.from({ length: floors - 1 }, (_, index) => index + 1);
  // New floors land one by one, and the roof last, within about two seconds.
  const dropDelay = (order: number) => 0.4 + order * Math.min(0.35, 1.6 / Math.max(1, floors - before));
  const roofY = topOf(floors - 1);
  const roofHalf = halfWidth(floors - 1) + 9;
  const turretY = topOf(Math.max(1, Math.floor(floors / 2) + 1));
  // Steps back as the tower grows, so that a small one isn't lost in the view.
  const height = Math.min(500, Math.max(300, GROUND - roofY + ROOF_HEIGHT + 130));
  const width = height * 0.8;
  return (
    <div className="tower-view">
      <img src={valleyArt} alt="" />
      <svg viewBox={`${CENTER - width / 2} ${500 - height} ${width} ${height}`} preserveAspectRatio="xMidYMax meet" role="img" aria-label={describe(renown)}>
        <defs><RoofColors color={color} /></defs>
        <Painted name="tower-hill-grass" box={[-100, 436, 600, 70]} />
        {has.crystals && <Crystals y={(roofY + GROUND) / 2 - 20} />}
        {has.leftTurret && (
          <Turret side={-1} y={turretY}>
            <Flag x={0} y={-42} color={color} />
            <Painted filter={`url(#${roofFilter(color)})`} name="tower-spire-tiles" box={[-26, -46, 52, 56]} />
          </Turret>
        )}
        <Painted name="tower-base-stone" box={[-64, -54, 128, 68]} transform={`translate(${CENTER} ${GROUND})`} />
        {upper.map(floor => <Floor key={floor} floor={floor} isNew={floor >= before} delay={dropDelay(floor - before)} />)}
        <g key={floors} className={floors > before ? 'tower-new' : undefined} style={{ animationDelay: `${dropDelay(floors - before)}s` }}>
          {has.flag && <Flag x={CENTER} y={roofY - ROOF_HEIGHT} color={color} />}
          <Painted filter={`url(#${roofFilter(color)})`} name="tower-roof-tiles" box={ROOF_BOX} transform={`translate(${CENTER} ${roofY}) scale(${roofHalf / 55} 1)`} />
          <Window x={CENTER} y={roofY - 17} size={0.7} delay={-3} />
        </g>
        {/* In front of the tower, because the dragon spreads a wing over it. */}
        {has.rightTurret && (
          <Turret side={1} y={turretY - 10}>
            <Painted name="tower-turret-battlement" box={TURRET_BOX} />
            {has.dragonEgg && (
              <g className="dragon-egg">
                <Painted className="egg" name="tower-egg-egg" box={EGG_BOX} />
                <Painted name="tower-egg-nest" box={EGG_BOX} />
              </g>
            )}
            {has.dragon && <g transform="translate(0 -8) scale(-1 1)"><Dragon /></g>}
          </Turret>
        )}
        {([[128, 467, 0.9], [140, 474, 0.55], [268, 464, 1.05]] as const).map(([x, y, size]) => (
          <Painted key={x} name="tower-mushroom-red" box={MUSHROOM_BOX} transform={`translate(${x} ${y}) scale(${size})`} />
        ))}
      </svg>
    </div>
  );
};

export default Tower;
