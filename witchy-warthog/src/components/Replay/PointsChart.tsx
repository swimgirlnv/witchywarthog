import React, { useEffect, useMemo, useRef, useState } from 'react';
import { callName } from '../../names';
import type { Player } from '../../contexts/GameStateContext';
import type { Step } from '../../replay/course';
import { kingdomOf, kingdomTint } from '../Kingdom/kingdom';
import { playerPicture } from '../Kingdom/portrait';

interface PointsChartProps {
  steps: Step[];
  at: number;
  onGo: (step: number) => void;
  viewerId: string;
  // The turns with a lesson.
  marked: number[];
  // The turn after which the winner stayed ahead.
  deciding?: number;
}

const HEIGHT = 170;
const TOP = 12;
const BOTTOM = 24;
const LEFT = 34;
// Room for the pictures at the ends of the lines.
const RIGHT = 40;
const PICTURE = 24;

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
};

// Moves the pictures apart when players finish close together.
const spread = (ends: { id: string; y: number }[]) => {
  const sorted = [...ends].sort((a, b) => a.y - b.y);
  sorted.forEach((end, index) => { if (index > 0) end.y = Math.max(end.y, sorted[index - 1].y + PICTURE); });
  const over = Math.max(0, (sorted[sorted.length - 1]?.y ?? 0) - (HEIGHT - PICTURE / 2));
  return Object.fromEntries(sorted.map(({ id, y }) => [id, y - over]));
};

const niceStep = (most: number) => [5, 10, 20, 25, 50, 100, 200].find(step => most / step <= 4) ?? 500;

// Everyone's points from turn to turn. Pick a turn on it to go there.
const PointsChart: React.FC<PointsChartProps> = ({ steps, at, onGo, viewerId, marked, deciding }) => {
  const { ref, width } = useWidth();
  const [hovered, setHovered] = useState<number | null>(null);
  const { players } = steps[steps.length - 1].state;
  const most = Math.max(10, ...steps.flatMap(({ points }) => Object.values(points)));
  const gap = niceStep(most);
  const x = (step: number) => LEFT + (step / (steps.length - 1)) * (width - LEFT - RIGHT);
  const y = (points: number) => HEIGHT - BOTTOM - (points / most) * (HEIGHT - BOTTOM - TOP);
  // Their own line goes on top.
  const ordered = [...players].sort((a, b) => Number(a.id === viewerId) - Number(b.id === viewerId));
  const last = steps[steps.length - 1].points;
  const pictures = spread(players.map(({ id }) => ({ id, y: y(last[id]) })));
  const rounds = useMemo(() => steps.flatMap(({ state, playerId }, step) =>
    (playerId && (step === 0 || steps[step - 1].state.turnNumber !== state.turnNumber) ? [{ step, round: state.turnNumber }] : [])), [steps]);
  const everyRound = Math.max(1, Math.ceil(rounds.length / Math.max(1, (width - LEFT - RIGHT) / 34)));

  const stepAt = (event: React.PointerEvent) => {
    const { left } = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - left - LEFT) / (width - LEFT - RIGHT);
    return Math.min(steps.length - 1, Math.max(0, Math.round(share * (steps.length - 1))));
  };
  const drag = (event: React.PointerEvent) => {
    const step = stepAt(event);
    setHovered(event.pointerType === 'mouse' ? step : null);
    if (event.buttons === 1) onGo(step);
  };
  const shown = hovered === null ? null : steps[hovered];
  const ranked = (step: Step) => [...players].sort((a, b) => step.points[b.id] - step.points[a.id]);
  const picture = (player: Player) => playerPicture(player);

  return (
    <div className="ww-replay-chart" ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          aria-hidden="true"
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); onGo(stepAt(event)); }}
          onPointerMove={drag}
          onPointerLeave={() => setHovered(null)}
        >
          {Array.from({ length: Math.floor(most / gap) + 1 }, (_, index) => index * gap).map(points => (
            <g key={points} className="ww-replay-grid">
              <line x1={LEFT} x2={width - RIGHT} y1={y(points)} y2={y(points)} />
              <text x={LEFT - 7} y={y(points) + 4} textAnchor="end">{points}</text>
            </g>
          ))}
          {rounds.filter((_, index) => index % everyRound === 0).map(({ step, round }) => (
            <text key={step} className="ww-replay-round" x={x(step)} y={HEIGHT - 6} textAnchor="middle">{round}</text>
          ))}
          {deciding !== undefined && <line className="ww-replay-deciding" x1={x(deciding)} x2={x(deciding)} y1={TOP} y2={HEIGHT - BOTTOM} />}
          {ordered.map(player => (
            <polyline
              key={player.id}
              className={`ww-replay-line ${player.id === viewerId ? 'own' : ''}`}
              style={{ stroke: kingdomOf(player.name)?.color }}
              points={steps.map(({ points }, step) => `${x(step)},${y(points[player.id])}`).join(' ')}
            />
          ))}
          {hovered !== null && hovered !== at && <line className="ww-replay-hover" x1={x(hovered)} x2={x(hovered)} y1={TOP} y2={HEIGHT - BOTTOM} />}
          <line className="ww-replay-now" x1={x(at)} x2={x(at)} y1={TOP} y2={HEIGHT - BOTTOM} />
          {marked.map(step => <circle key={step} className="ww-replay-mark" cx={x(step)} cy={y(steps[step].points[viewerId])} r={6} />)}
          <circle className="ww-replay-here" cx={x(at)} cy={y(steps[at].points[viewerId])} r={5} />
          {players.map(player => picture(player) && (
            <image key={player.id} href={picture(player)!.src} x={width - RIGHT + 10} y={pictures[player.id] - PICTURE / 2} width={PICTURE} height={PICTURE} />
          ))}
        </svg>
      )}
      {shown && (
        <div className="ww-replay-tip" style={{ left: Math.min(width - 190, Math.max(0, x(hovered!) + (x(hovered!) > width / 2 ? -200 : 12))) }}>
          <strong>{shown.playerId ? `Round ${shown.state.turnNumber}` : 'Final scores'}</strong>
          {ranked(shown).map(player => (
            <span key={player.id} {...kingdomTint(player.name)}><i />{callName(player)}<b>{shown.points[player.id]}</b></span>
          ))}
        </div>
      )}
      <table className="ww-visually-hidden">
        <caption>Victory points at the start of each round</caption>
        <thead><tr><th scope="col">Round</th>{players.map(player => <th key={player.id} scope="col">{callName(player)}</th>)}</tr></thead>
        <tbody>
          {rounds.map(({ step, round }) => (
            <tr key={step}><th scope="row">{round}</th>{players.map(({ id }) => <td key={id}>{steps[step].points[id]}</td>)}</tr>
          ))}
          <tr><th scope="row">End</th>{players.map(({ id }) => <td key={id}>{last[id]}</td>)}</tr>
        </tbody>
      </table>
    </div>
  );
};

export default PointsChart;
