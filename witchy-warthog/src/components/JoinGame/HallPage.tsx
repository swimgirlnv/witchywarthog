import React from 'react';
import wizardArt from '../../assets/art/warthog-wizard.webp';
import './JoinGame.css';
import './GameHall.css';

interface HallPageProps {
  title: string;
  subtitle: string;
  // Shown beside the title, or below it on phones.
  aside?: React.ReactNode;
  children?: React.ReactNode;
}

// The frame that the join page, the lobby and the solo setup share.
const HallPage: React.FC<HallPageProps> = ({ title, subtitle, aside, children }) => (
  <main className="join-game hall">
    <div className="hall-content">
      <header className="hall-header">
        <div className="hall-brand">
          <img src={wizardArt} width="612" height="760" alt="" />
          <div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
        {aside}
      </header>
      {children}
    </div>
  </main>
);

export default HallPage;
