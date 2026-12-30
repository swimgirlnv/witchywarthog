import React, { useEffect, useState } from 'react';
import valleyArt from '../../assets/art/Db4bw2e.webp';
import { towerFor } from '../../profile/tower';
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
    <path className="tower-window" d="M-5 8V-2a5 6 0 0 1 10 0V8z" style={{ animationDelay: `${delay}s` }} />
    <path className="tower-frame" d="M-5 8V-2a5 6 0 0 1 10 0V8zM0-8V8M-5 1H5" />
  </g>
);

const Bricks: React.FC<{ y: number; half: number; odd: boolean }> = ({ y, half, odd }) => (
  <path className="tower-bricks" d={odd
    ? `M${CENTER - half + 6} ${y + 9}h11M${CENTER + half - 20} ${y + 18}h12`
    : `M${CENTER - half + 9} ${y + 19}h12M${CENTER + half - 18} ${y + 9}h10`} />
);

const Floor: React.FC<{ floor: number; isNew: boolean; delay: number }> = ({ floor, isNew, delay }) => {
  const y = topOf(floor);
  const half = halfWidth(floor);
  const middle = y + FLOOR_HEIGHT / 2 + 1;
  return (
    <g className={isNew ? 'tower-new' : undefined} style={{ animationDelay: `${delay}s` }}>
      <rect className="tower-stone" x={CENTER - half} y={y} width={half * 2} height={FLOOR_HEIGHT} />
      <rect className="tower-shade" x={CENTER + half * 0.45} y={y} width={half * 0.55} height={FLOOR_HEIGHT} />
      <Bricks y={y} half={half} odd={floor % 2 === 1} />
      <rect className="tower-ledge" x={CENTER - half - 3} y={y + FLOOR_HEIGHT - 4} width={half * 2 + 6} height="5" rx="2" />
      {floor % 2 === 1
        ? <Window x={CENTER} y={middle - 1} delay={-floor * 1.7} />
        : <><Window x={CENTER - half / 2} y={middle - 1} size={0.85} delay={-floor * 1.3} /><Window x={CENTER + half / 2} y={middle - 1} size={0.85} delay={-floor * 2.1} /></>}
    </g>
  );
};

const Flag: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path className="tower-pole" d="M0 6V-26" />
    <path className="tower-flag" d="M1-25q9-5 17 0t15-1l-6 7 6 7q-7 5-15 1t-17 0z" />
  </g>
);

const Dragon: React.FC = () => (
  <g className="dragon">
    <path className="dragon-tail" d="M14-8q24 6 26 26 0 14-12 14" />
    <path className="dragon-tip" d="M30 26l-9 6 9 7z" />
    <path className="dragon-wing" d="M8-26q10-32 40-36-8 10-6 18-10 0-12 9-9-1-12 9z" />
    <path className="dragon-body" d="M-14 0q-6-26 8-34 18-4 24 14 4 14-4 20z" />
    <path className="dragon-belly" d="M-12-2q-4-18 4-26 8 10 4 26z" />
    <path className="dragon-body" d="M-6-30q-4-10 0-18-14 4-26-1-7-3-6-9 1-5 8-5 4-10 16-10 16 1 18 17 1 16-4 26z" />
    <path className="dragon-horn" d="M-10-72l4-12 5 13zM0-68l9-9 0 13z" />
    <circle className="dragon-eye" cx="-14" cy="-61" r="3.4" />
    <circle className="dragon-pupil" cx="-15" cy="-61" r="1.7" />
    <path className="dragon-line" d="M-32-51q9 4 17 0" />
    <path className="dragon-feet" d="M-14 1h12M2 1h12" />
    <g className="dragon-fire"><path d="M-40-53q-20-10-34 3 12-1 14 3-7 0-10 5 17 2 30-6z" /><path className="hot" d="M-40-52q-10-4-18 1 6 0 8 3 5 0 10-2z" /></g>
  </g>
);

const Turret: React.FC<{ side: -1 | 1; y: number; children: React.ReactNode }> = ({ side, y, children }) => (
  <g transform={`translate(${CENTER + side * 60} ${y})`}>
    <path className="tower-ledge" d="M-17 40h34l-8 13q-9 9-18 0z" />
    <rect className="tower-stone" x="-15" y="0" width="30" height="42" />
    <rect className="tower-shade" x="6" y="0" width="9" height="42" />
    <Window x={0} y={22} size={0.85} delay={side * 2} />
    {children}
  </g>
);

const Crystals: React.FC<{ y: number }> = ({ y }) => (
  <g className="tower-crystals">
    {[[-104, 0, '#6fdcff'], [98, -46, '#ff9ad5'], [-88, -92, '#c79bff'], [106, 52, '#5ff0a0']].map(([x, dy, color], index) => (
      <path key={color} d="M0-13L7 0 0 13-7 0zM-7 0H7M0-13V13" fill={color as string} transform={`translate(${CENTER + Number(x)} ${y + Number(dy)})`} style={{ animationDelay: `${-index * 1.3}s` }} />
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
    <div className="tower-view" style={{ '--tower': color } as React.CSSProperties}>
      <img src={valleyArt} alt="" />
      <svg viewBox={`${CENTER - width / 2} ${500 - height} ${width} ${height}`} role="img" aria-label={describe(renown)}>
        <path className="tower-hill" d="M-600 510V500Q-100 440 200 462T1000 500V510z" />
        {has.crystals && <Crystals y={(roofY + GROUND) / 2 - 20} />}
        {has.leftTurret && (
          <Turret side={-1} y={turretY}>
            <path className="tower-roof" d="M-21 3L0-40 21 3Q0 9-21 3z" />
            <path className="tower-roof-shade" d="M0-40L21 3Q12 6 4 7z" />
            <Flag x={0} y={-42} />
          </Turret>
        )}
        <g>
          <path className="tower-stone" d={`M${CENTER - 54} ${GROUND}L${CENTER - 46} ${topOf(0)}H${CENTER + 46}L${CENTER + 54} ${GROUND}Q${CENTER} ${GROUND + 8} ${CENTER - 54} ${GROUND}z`} />
          <path className="tower-shade" d={`M${CENTER + 26} ${GROUND + 2}L${CENTER + 22} ${topOf(0)}H${CENTER + 46}L${CENTER + 54} ${GROUND}z`} />
          <path className="tower-bricks" d={`M${CENTER - 44} ${GROUND - 34}h13M${CENTER - 47} ${GROUND - 12}h14M${CENTER + 27} ${GROUND - 24}h14`} />
          <path className="tower-door" d={`M${CENTER - 11} ${GROUND + 3}V${GROUND - 20}a11 12 0 0 1 22 0V${GROUND + 3}z`} />
          <circle className="tower-knob" cx={CENTER + 6} cy={GROUND - 9} r="1.8" />
        </g>
        {upper.map(floor => <Floor key={floor} floor={floor} isNew={floor >= before} delay={dropDelay(floor - before)} />)}
        <g key={floors} className={floors > before ? 'tower-new' : undefined} style={{ animationDelay: `${dropDelay(floors - before)}s` }}>
          {has.flag && <Flag x={CENTER} y={roofY - ROOF_HEIGHT} />}
          <path className="tower-roof" d={`M${CENTER - roofHalf} ${roofY + 4}Q${CENTER - 14} ${roofY - 22} ${CENTER} ${roofY - ROOF_HEIGHT}Q${CENTER + 14} ${roofY - 22} ${CENTER + roofHalf} ${roofY + 4}Q${CENTER} ${roofY + 13} ${CENTER - roofHalf} ${roofY + 4}z`} />
          <path className="tower-roof-shade" d={`M${CENTER} ${roofY - ROOF_HEIGHT}Q${CENTER + 14} ${roofY - 22} ${CENTER + roofHalf} ${roofY + 4}Q${CENTER + 26} ${roofY + 9} ${CENTER + 14} ${roofY + 9}Q${CENTER + 10} ${roofY - 26} ${CENTER} ${roofY - ROOF_HEIGHT}z`} />
          <Window x={CENTER} y={roofY - 17} size={0.7} delay={-3} />
        </g>
        {/* In front of the tower, because the dragon spreads a wing over it. */}
        {has.rightTurret && (
          <Turret side={1} y={turretY - 10}>
            <path className="tower-stone" d="M-19 2V-10h8v5h7v-5h8v5h7v-5h8V2z" />
            {has.dragonEgg && (
              <g className="dragon-egg">
                <path className="nest" d="M-15-8q15 10 30 0l-3 7h-24z" />
                <path className="egg" d="M0-34q11 6 11 18 0 9-11 9t-11-9q0-12 11-18z" />
                <path className="egg-spots" d="M-5-20h.1M4-25h.1M3-14h.1" />
              </g>
            )}
            {has.dragon && <g transform="translate(0 -8) scale(-1 1)"><Dragon /></g>}
          </Turret>
        )}
        <g className="tower-mushrooms">
          <path className="stem" d="M128 474v-9M268 474v-12M140 476v-6" />
          <path className="cap" d="M118 466q10-15 20 0zM256 463q12-18 24 0zM134 471q6-9 12 0z" />
        </g>
      </svg>
    </div>
  );
};

export default Tower;
