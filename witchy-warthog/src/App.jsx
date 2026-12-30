import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import LoginPage from './components/Login/LoginPage';
import GameBoard from './components/GameBoard/GameBoard';
import { FlairProvider } from './components/Flair/FlairContext';
import GameChat from './components/Chat/GameChat';
import JoinGame from './components/JoinGame/JoinGame';
import SoloSetup from './components/SoloSetup/SoloSetup';
import Backdrop from './components/Backdrop/Backdrop';
import LiveNotices from './components/LiveNotices';
import ProfilePage from './components/Profile/ProfilePage';
import FriendLinkPage from './components/Profile/FriendLinkPage';
import OwlPost from './components/OwlPost/OwlPost';
import SparkleTrail from './components/SparkleTrail/SparkleTrail';
import { GameStateProvider } from './contexts/GameStateContext';
import './App.css'; // Import your global styles here

const App = () => {
  return (
    <GameStateProvider>
      <Router>
        <LiveNotices />
        <Backdrop>
          <Routes>
            <Route path="/game" element={<FlairProvider><GameBoard /><GameChat /></FlairProvider>} />
            <Route path="/join/:code?" element={<JoinGame />} />
            <Route path="/solo" element={<SoloSetup />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/:uid" element={<ProfilePage />} />
            <Route path="/friend/:code" element={<FriendLinkPage />} />
            <Route path="/" element={<LoginPage />} />
          </Routes>
        </Backdrop>
        <OwlPost />
        <SparkleTrail />
      </Router>
    </GameStateProvider>
  );
};

export default App;


