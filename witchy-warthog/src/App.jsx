import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import LoginPage from './components/Login/LoginPage';
import GameBoard from './components/GameBoard/GameBoard';
import { FlairProvider } from './components/Flair/FlairContext';
import GameChat from './components/Chat/GameChat';
import JoinGame from './components/JoinGame/JoinGame';
import DailyPage from './components/Daily/DailyPage';
import HolidayPage from './components/Holiday/HolidayPage';
import SoloSetup from './components/SoloSetup/SoloSetup';
import StoryPage from './components/Campaign/StoryPage';
import Backdrop from './components/Backdrop/Backdrop';
import LiveNotices from './components/LiveNotices';
import ProfilePage from './components/Profile/ProfilePage';
import FriendLinkPage from './components/Profile/FriendLinkPage';
import OwlPost from './components/OwlPost/OwlPost';
import ReplayPage from './components/Replay/ReplayPage';
import SpellbookKeeper from './components/Spellbook/SpellbookKeeper';
import SpellbookPage from './components/Spellbook/SpellbookPage';
import StatusKeeper from './components/Profile/StatusKeeper';
import SparkleTrail from './components/SparkleTrail/SparkleTrail';
import PotionEffects from './components/Potions/PotionEffects';
import SoloShare from './components/Watch/SoloShare';
import WatchPage from './components/Watch/WatchPage';
import FirstGamePage from './firstGame/FirstGamePage';
import { GameStateProvider } from './contexts/GameStateContext';
import './App.css'; // Import your global styles here

const App = () => {
  return (
    <GameStateProvider>
      <Router>
        <LiveNotices />
        <Backdrop>
          <Routes>
            <Route path="/game" element={<FlairProvider><GameBoard /><GameChat /><SoloShare /><SpellbookKeeper /></FlairProvider>} />
            <Route path="/watch/:friendId/:code" element={<WatchPage />} />
            <Route path="/replay/:id" element={<ReplayPage />} />
            <Route path="/join/:code?" element={<JoinGame />} />
            <Route path="/solo" element={<SoloSetup />} />
            <Route path="/story" element={<StoryPage />} />
            <Route path="/first-game" element={<FirstGamePage />} />
            <Route path="/holiday" element={<HolidayPage />} />
            <Route path="/daily" element={<DailyPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/:uid" element={<ProfilePage />} />
            <Route path="/spellbook" element={<SpellbookPage />} />
            <Route path="/spellbook/:uid" element={<SpellbookPage />} />
            <Route path="/friend/:code" element={<FriendLinkPage />} />
            <Route path="/" element={<LoginPage />} />
          </Routes>
        </Backdrop>
        <OwlPost />
        <StatusKeeper />
        <SparkleTrail />
        <PotionEffects />
      </Router>
    </GameStateProvider>
  );
};

export default App;


