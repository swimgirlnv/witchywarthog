import React from 'react';
import wizardArt from '../../assets/art/warthog-wizard.webp';
import { useScene } from '../Backdrop/Backdrop';
import './JoinGame.css';
import './GameHall.css';

interface HallPageProps {
  title: string;
  subtitle: string;
  // The place behind the page.
  scene?: 'village' | 'valley' | 'study';
  // Shown beside the title, or below it on phones.
  aside?: React.ReactNode;
  // Uses more of a wide window, for pages with three columns.
  isWide?: boolean;
  // Hides everything but the title and the button that brings it back, to show the place behind it.
  isCleared?: boolean;
  children?: React.ReactNode;
}

// The frame that the join page, the lobby and the solo setup share.
const HallPage: React.FC<HallPageProps> = ({ title, subtitle, scene = 'village', aside, isWide, isCleared, children }) => {
  useScene(scene);
  return (
    <main className={`join-game hall ${isWide ? 'hall-wide' : ''} ${isCleared ? 'cleared' : ''}`}>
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
};

export default HallPage;
