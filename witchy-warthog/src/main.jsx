import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { watchConnection } from './services/connection';
import { startSignInTimer } from './services/signIn';
import { watchForFirstClick } from './sound/sound';

watchConnection();
watchForFirstClick();

const render = () => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// An expired sign-in has to end before any page uses it.
startSignInTimer().catch(console.error).finally(render)
