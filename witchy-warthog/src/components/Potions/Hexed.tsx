import React from 'react';
import { CatHead } from '../Village/Cat';
import { Painted, painted } from '../ui/painted';
import './Hexed.css';

// What a potion does to a character, for everyone to see. Behind them, and in front of them.
const many = (count: number, item: (index: number) => React.ReactNode) => Array.from({ length: count }, (_, index) => item(index));
const bits = (picture: string, count: number) => many(count, index => <img key={index} src={painted(picture)} alt="" />);

const BEHIND: Record<string, React.ReactNode> = {
  rainbow: <i className="hex-arc" />,
  paws: many(6, index => <img key={index} src={painted('paw-print')} alt="" />),
};

const BEFORE: Record<string, React.ReactNode> = {
  ghost: <span className="hex-ghost"><img src={painted('hexed-ghost')} alt="" /></span>,
  butterflies: many(4, index => <span key={index}><img src={painted('cast-butterfly-pink')} alt="" /></span>),
  bubbles: bits('cast-bubble-green', 6),
  coins: bits('cast-coin-gold', 6),
  hiccup: <><img src={painted('cast-fire-ball')} alt="" /><em>Hic!</em></>,
  rainbow: many(3, index => <i key={index} className="hex-drip" />),
  paws: <svg className="hex-cat" viewBox="0 0 90 60"><Painted name="stroller-sitting" box={[-4, -4, 98, 66]} /><CatHead /></svg>,
  vintage: many(5, index => <i key={index} className="hex-dust" />),
};

interface Props {
  // The potion that works on them, if any.
  hexId?: string;
  // Only their familiar is here, so a frog sits beside it instead of being the wizard.
  isFamiliar?: boolean;
  children: React.ReactNode;
}

// Around a character. Everything is sized by --hex, about the height of the character.
const Hexed: React.FC<Props> = ({ hexId, isFamiliar = false, children }) => (
  <span className="hexed" data-hex={hexId}>
    {hexId && <span key={`${hexId}-behind`} className="hex-layer hex-behind" aria-hidden="true">{BEHIND[hexId]}</span>}
    <span className="hexed-body">{children}</span>
    {hexId && (
      <span key={hexId} className="hex-layer hex-before" aria-hidden="true">
        {BEFORE[hexId]}
        {isFamiliar && hexId === 'frog' && <span className="hex-toad"><img src={painted('hexed-frog')} alt="" /><img src={painted('hexed-hat')} alt="" /></span>}
      </span>
    )}
  </span>
);

export default Hexed;
