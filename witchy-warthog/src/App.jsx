import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import LoginPage from './components/Login/LoginPage';
import GameBoard from './components/GameBoard/GameBoard';
import GameChat from './components/Chat/GameChat';
import JoinGame from './components/JoinGame/JoinGame';
import { GameStateProvider } from './contexts/GameStateContext';
import './App.css'; // Import your global styles here

const App = () => {
  return (
    <GameStateProvider>
      <Router>
        <Routes>
          <Route path="/game" element={<><GameBoard /><GameChat /></>} />
          <Route path="/join" element={<JoinGame />} />
          <Route path="/" element={<LoginPage />} />
        </Routes>
      </Router>
    </GameStateProvider>
  );
};

export default App;


