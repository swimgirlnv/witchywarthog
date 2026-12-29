import React from 'react';
import { circleSvg } from './circle';
import './Flair.css';

const MagicStar: React.FC<{ colors: string[] }> = ({ colors }) => (
  <span className="magic-star" aria-hidden="true" dangerouslySetInnerHTML={{ __html: circleSvg(colors) }} />
);

export default MagicStar;
