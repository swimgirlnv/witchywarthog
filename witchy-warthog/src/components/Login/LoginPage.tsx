import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import './LoginPage.css';
import { auth } from '../../firebaseConfig';
import { useAuthUser } from '../../profile/hooks';
import { returnPathOf } from '../../shareLinks';
import WeatherCredit from '../Backdrop/WeatherCredit';
import { useScene } from '../Backdrop/Backdrop';
import MagicCircle, { CRYSTAL_COUNT } from './MagicCircle';
import wizardArt from '../../assets/art/warthog-wizard.webp';

type Mode = 'signIn' | 'register' | 'reset';

// The circle's crystals light up as the form is filled in: three for the email, the rest for the password.
const litCrystals = (email: string, password: string, mode: Mode) => {
  const emailLit = /^\S+@\S+\.\S+$/.test(email) ? 3 : email.includes('@') ? 2 : email ? 1 : 0;
  if (mode === 'reset') return emailLit === 3 ? CRYSTAL_COUNT : emailLit;
  return emailLit + Math.min(CRYSTAL_COUNT - 3, Math.ceil(password.length / 1.5));
};

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('signIn');
  const [resetSentTo, setResetSentTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const user = useAuthUser();
  const returnPath = returnPathOf(useLocation().state);
  useScene('login');
  const isRegister = mode === 'register';

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setResetSentTo('');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetSentTo('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSentTo(email);
    } catch (err: any) {
      if (err?.code === 'auth/user-not-found') {
        // Same answer as for a real account, so the form doesn't reveal who has one.
        setResetSentTo(email);
      } else {
        setError(err?.code === 'auth/invalid-email'
          ? "That email address doesn't look right."
          : err?.code === 'auth/too-many-requests'
          ? 'Too many tries. Please wait a few minutes and try again.'
          : err?.code === 'auth/network-request-failed'
          ? "Couldn't connect. Check your internet and try again."
          : 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      // The page moves on by itself once Firebase reports the signed-in player.
    } catch (err: any) {
      const msg = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(err?.code)
        ? 'Invalid email or password.'
        : err?.code === 'auth/email-already-in-use'
        ? 'An account with this email already exists.'
        : err?.code === 'auth/weak-password'
        ? 'Password must be at least 6 characters.'
        : 'Something went wrong. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (user) return <Navigate to={returnPath} replace />;

  return (
    <main className="login-page">
      <div className="login-sparks" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => <i key={index} />)}
      </div>

      <div className="login-hero">
        <h1 className="login-game-title">Witchy Warthog</h1>
        <p className="login-tagline">A game of reagents, mana &amp; arcane glory</p>
        <div className="login-scene">
          <MagicCircle
            lit={loading ? CRYSTAL_COUNT : litCrystals(email, password, mode)}
            state={loading ? 'casting' : error ? 'failed' : 'idle'}
          />
          <img src={wizardArt} width="612" height="760" alt="" className="login-wizard" />
        </div>
      </div>

      <div className="login-card">
        {user === undefined ? <p className="login-hint" role="status">Checking your sign-in status…</p> : <>
          {mode !== 'reset' && (
            <div className="login-tabs" role="group" aria-label="Sign in or create an account">
              <button type="button" aria-pressed={!isRegister} onClick={() => switchMode('signIn')}>Sign in</button>
              <button type="button" aria-pressed={isRegister} onClick={() => switchMode('register')}>Create account</button>
            </div>
          )}

          <h2 className="login-heading">{mode === 'reset' ? 'Reset your password' : isRegister ? 'Join the coven' : 'Welcome back, wizard'}</h2>

          {mode !== 'reset' && returnPath.startsWith('/join/') && <p className="login-reason">Sign in or create an account to join your friend's game.</p>}
          {mode !== 'reset' && returnPath.startsWith('/friend/') && <p className="login-reason">Sign in or create an account to add your friend.</p>}

          <form className="login-form" onSubmit={mode === 'reset' ? handleReset : handleSubmit}>
            {mode === 'reset' && (
              <p className="login-hint">Enter your email and we'll send you a link to choose a new password.</p>
            )}
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                placeholder="wizard@realm.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            {mode !== 'reset' && (
              <div className="login-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  placeholder={isRegister ? 'At least 6 characters' : '••••••••'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                />
              </div>
            )}
            {mode === 'signIn' && (
              <button type="button" className="login-link-btn login-forgot-btn" onClick={() => switchMode('reset')}>
                Forgot password?
              </button>
            )}

            {error && <p className="login-error" role="alert">{error}</p>}
            {resetSentTo && (
              <p className="login-success" role="status">
                If {resetSentTo} has an account, a reset link is on its way. Check your spam folder if you don't see it.
              </p>
            )}

            <button className="login-submit-btn" type="submit" disabled={loading}>
              {loading ? 'Casting spell…' : mode === 'reset' ? (resetSentTo ? 'Send again' : 'Send reset link') : isRegister ? 'Create account' : 'Enter the realm'}
            </button>
          </form>

          {mode === 'reset' && (
            <button type="button" className="login-link-btn login-back-btn" onClick={() => switchMode('signIn')}>
              Back to sign in
            </button>
          )}
          {mode !== 'reset' && returnPath === '/join' && (
            <Link to="/first-game" className="login-first-game"><img src="/witchy-warthog-face-right.png" alt="" />Try your first game</Link>
          )}
        </>}
      </div>
      <WeatherCredit />
    </main>
  );
};

export default LoginPage;
