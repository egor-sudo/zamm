import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, getToken, setToken } from './api.js';
import { connectLive, disconnectLive, useLive } from './live.js';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Discover from './pages/Discover.jsx';
import Matches from './pages/Matches.jsx';
import Chat from './pages/Chat.jsx';
import Profile from './pages/Profile.jsx';
import Viewings from './pages/Viewings.jsx';
import Admin from './pages/Admin.jsx';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still loading
  const navigate = useNavigate();

  useEffect(() => {
    if (!getToken()) return setUser(null);
    api('/me').then(setUser).catch(() => { setToken(null); setUser(null); });
  }, []);

  const loggedIn = !!user;
  useEffect(() => {
    if (loggedIn && getToken()) connectLive(getToken());
    else disconnectLive();
  }, [loggedIn]);

  const signOut = () => { setToken(null); setUser(null); navigate('/'); };
  useLive((e) => {
    if (e.type === 'banned') signOut();
    if (e.type === 'household') api('/me').then(setUser).catch(() => {});
  });

  const ctx = {
    user,
    setUser,
    signIn({ token, user }) { setToken(token); setUser(user); },
    signOut,
    refresh: () => api('/me').then(setUser).catch(() => {}),
  };

  if (user === undefined) return <div className="splash"><span className="logo">zamm</span></div>;

  const isAdmin = user?.role === 'admin';
  const ready = user && user.missing.length === 0;
  const start = isAdmin ? '/admin' : ready ? '/discover' : '/onboarding';
  // Logged-in pages: no account -> login, unfinished profile -> onboarding, admin -> admin panel.
  const guard = (el) => (!user ? <Navigate to="/login" replace /> : isAdmin ? <Navigate to="/admin" replace /> : !ready ? <Navigate to="/onboarding" replace /> : <Layout>{el}</Layout>);
  const home = user ? <Navigate to={start} replace /> : null;

  return (
    <AuthCtx.Provider value={ctx}>
      <Routes>
        <Route path="/" element={home || <Landing />} />
        <Route path="/login" element={home || <Auth mode="login" />} />
        <Route path="/register" element={home || <Auth mode="register" />} />
        <Route path="/onboarding" element={!user ? <Navigate to="/login" replace /> : isAdmin ? <Navigate to="/admin" replace /> : <Onboarding />} />
        <Route path="/discover" element={guard(<Discover />)} />
        <Route path="/matches" element={guard(<Matches />)} />
        <Route path="/matches/:id" element={guard(<Chat />)} />
        <Route path="/viewings" element={guard(<Viewings />)} />
        <Route path="/profile" element={guard(<Profile />)} />
        <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthCtx.Provider>
  );
}
