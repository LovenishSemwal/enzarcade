'use client';
import { useState } from 'react';
import { useAuth, useToast } from '@/context/AppProviders';
import { login as apiLogin } from '@/lib/api';

export default function LoginModal({ open, mode = 'login', onClose }) {
  const [tab, setTab] = useState(mode);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const { setUser } = useAuth();
  const { showToast } = useToast();

  if (!open) return null;

  const doLogin = async (provider) => {
    try {
      const res = await apiLogin({ email, provider });
      setUser(res.user);
      showToast(provider ? `Logged in with ${provider} ✓` : 'Logged in successfully ✓');
      onClose?.();
    } catch (e) {
      showToast('Login failed: ' + e.message);
    }
  };

  return (
    <div className="modal-bg open" onClick={(e) => { if (e.target.classList.contains('modal-bg')) onClose?.(); }}>
      <div className="modal">
        <button className="close icon-btn" onClick={onClose}>✕</button>
        <h3>{tab === 'login' ? 'Welcome back' : 'Join Enz Arcade'}</h3>
        <p className="sub">
          {tab === 'login'
            ? 'Log in to continue to Enz Arcade'
            : 'Create a free account to play, follow devs & jam'}
        </p>
        <div className="tabs">
          <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>Log In</button>
          <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>Sign Up</button>
        </div>
        <div>
          <div className="form-row">
            <label>Email or Username</label>
            <input className="inp" placeholder="you@enzdev.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="form-row">
            <label>Password</label>
            <input className="inp" type="password" placeholder="••••••••" value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => doLogin()}>
            Continue
          </button>
          <div className="divider">or continue with</div>
          <div className="oauth-row">
            <button className="btn btn-ghost" onClick={() => doLogin('Google')}>🔵 Google</button>
            <button className="btn btn-ghost" onClick={() => doLogin('GitHub')}>⚫ GitHub</button>
          </div>
        </div>
      </div>
    </div>
  );
}
