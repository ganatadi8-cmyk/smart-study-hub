/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiLogin,
  apiLogout,
  apiSignup,
  getStoredToken,
  loadProfile,
  setStoredToken,
} from '../services/api';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

function attachTokenHelper(profile, token) {
  if (!profile) return null;
  return {
    ...profile,
    uid: profile.uid || profile.id,
    emailVerified: profile.emailVerified !== false,
    getIdToken: async () => getStoredToken() || token,
  };
}

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let active = true;
    loadProfile(token)
      .then((profile) => {
        if (!active) return;
        setCurrentUser(attachTokenHelper(profile, token));
        setAuthError('');
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401 || error.status === 404) {
          setStoredToken('');
          setCurrentUser(null);
          setAuthError('');
        } else {
          setCurrentUser(null);
          setAuthError(error.message || 'Unable to load your account.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signup = async (email, password, name) => {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error('Please enter your full name.');
    const data = await apiSignup({ name: trimmedName, email, password });
    setStoredToken(data.token);
    const hydrated = attachTokenHelper(data.user, data.token);
    setCurrentUser(hydrated);
    setAuthError('');
    return data;
  };

  const login = async (email, password) => {
    const data = await apiLogin({ email, password });
    setStoredToken(data.token);
    const hydrated = attachTokenHelper(data.user, data.token);
    setCurrentUser(hydrated);
    setAuthError('');
    return data;
  };

  const logout = async () => {
    const token = getStoredToken();
    setStoredToken('');
    setCurrentUser(null);
    setAuthError('');
    await apiLogout(token);
  };

  const sendVerification = async () => {};
  const refreshVerification = async () => {
    const token = getStoredToken();
    if (!token) throw new Error('Please sign in first.');
    const profile = await loadProfile(token);
    const hydrated = attachTokenHelper(profile, token);
    setCurrentUser(hydrated);
    return Boolean(hydrated?.emailVerified);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        authError,
        signup,
        login,
        logout,
        sendVerification,
        refreshVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
