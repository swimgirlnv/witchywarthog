import React, { useEffect, useRef, useState } from 'react';
import './Magic.css';

// Floats "+3" or "−3" over a number when it changes. Put it in an element with position: relative.
const Change: React.FC<{ value: number }> = ({ value }) => {
  const last = useRef(value);
  const [change, setChange] = useState({ id: 0, amount: 0 });

  useEffect(() => {
    const amount = value - last.current;
    last.current = value;
    if (amount !== 0 && !document.hidden) setChange(({ id }) => ({ id: id + 1, amount }));
  }, [value]);

  if (change.amount === 0) return null;
  return (
    <b key={change.id} className={`ww-change ${change.amount > 0 ? 'up' : 'down'}`} aria-hidden="true">
      {change.amount > 0 ? `+${change.amount}` : `−${-change.amount}`}
    </b>
  );
};

export default Change;
