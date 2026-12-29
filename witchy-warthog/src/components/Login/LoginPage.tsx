import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import './LoginPage.css';
import { auth } from '../../firebaseConfig';
import { useAuthUser } from '../../profile/hooks';
import { returnPathOf } from '../../shareLinks';

type Mode = 'signIn' | 'register' | 'reset';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('signIn');
  const [resetSentTo, setResetSentTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const user = useAuthUser();
  const returnPath = returnPathOf(useLocation().state);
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
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src="/witchy-warthog-face-right.png" alt="Witchy Warthog" className="login-mascot" />
          <h1 className="login-game-title">Witchy Warthog</h1>
          <p className="login-tagline">A game of reagents, mana & arcane glory</p>
        </div>

        <div className="login-divider" />

        {user === undefined ? <p className="login-hint" role="status">Checking your sign-in status…</p> : <>
        <h2 className="login-heading">{mode === 'reset' ? 'Reset Password' : isRegister ? 'Create Account' : 'Welcome Back'}</h2>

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
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
            </div>
          )}
          {mode === 'signIn' && (
            <button type="button" className="login-forgot-btn" onClick={() => switchMode('reset')}>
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
            {loading ? 'Casting spell…' : mode === 'reset' ? (resetSentTo ? 'Send Again' : 'Send Reset Link') : isRegister ? 'Create Account' : 'Enter the Realm'}
          </button>
        </form>

        <button className="login-toggle-btn" onClick={() => switchMode(mode === 'signIn' ? 'register' : 'signIn')}>
          {mode === 'reset' ? 'Back to sign in' : isRegister ? 'Already have an account? Sign in' : "New here? Create an account"}
        </button>
        </>}
      </div>
    </div>
  );
};

export default LoginPage;
