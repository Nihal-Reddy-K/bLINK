import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const getInitialUser = () => {
  const token = localStorage.getItem('blink_token');
  const storedUser = localStorage.getItem('blink_user');
  if (token && storedUser) {
    try {
      return JSON.parse(storedUser);
    } catch {
      localStorage.removeItem('blink_token');
      localStorage.removeItem('blink_user');
    }
  }
  return null;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getInitialUser);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('blink_token')));
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('blink_theme') || 'dark');

  const clearSession = useCallback(() => {
    localStorage.removeItem('blink_token');
    localStorage.removeItem('blink_user');
    setUser(null);
  }, []);

  const syncPreferencesToLocalStorage = useCallback((prefs) => {
    if (!prefs) return;
    if (typeof prefs.defaultCameraOn === 'boolean') {
      localStorage.setItem('blink_setting_camera', String(prefs.defaultCameraOn));
    }
    if (typeof prefs.defaultMicOn === 'boolean') {
      localStorage.setItem('blink_setting_mic', String(prefs.defaultMicOn));
    }
    if (typeof prefs.waitingRoomEnabled === 'boolean') {
      localStorage.setItem('blink_setting_waitingroom', String(prefs.waitingRoomEnabled));
    }
    if (typeof prefs.notificationsEnabled === 'boolean') {
      localStorage.setItem('blink_setting_notifications', String(prefs.notificationsEnabled));
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    localStorage.setItem('blink_theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    const token = localStorage.getItem('blink_token');
    if (!token) {
      return;
    }

    let active = true;
    api
      .get('/users/profile')
      .then((response) => {
        if (!active) return;
        if (response.data.success) {
          const freshUser = response.data.user;
          setUser(freshUser);
          localStorage.setItem('blink_user', JSON.stringify(freshUser));
          syncPreferencesToLocalStorage(freshUser.preferences);
        } else {
          clearSession();
        }
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession, syncPreferencesToLocalStorage]);

  const login = async (username, password) => {
    try {
      const response = await api.post('/users/login', { username, password });
      if (response.data.success) {
        const { token, ...userData } = response.data;
        delete userData.success;
        localStorage.setItem('blink_token', token);
        localStorage.setItem('blink_user', JSON.stringify(userData));
        syncPreferencesToLocalStorage(userData.preferences);
        setUser(userData);
        return { success: true };
      }
      return { success: false, message: response.data.message || 'Login failed' };
    } catch (error) {
      const msg = error.response?.data?.message || 'Invalid username or password';
      return { success: false, message: msg };
    }
  };

  const register = async (name, username, password, avatar = 'avatar1') => {
    try {
      const response = await api.post('/users/register', { name, username, password, avatar });
      if (response.data.success) {
        const { token, ...userData } = response.data;
        delete userData.success;
        localStorage.setItem('blink_token', token);
        localStorage.setItem('blink_user', JSON.stringify(userData));
        syncPreferencesToLocalStorage(userData.preferences);
        setUser(userData);
        return { success: true };
      }
      return { success: false, message: response.data.message || 'Registration failed' };
    } catch (error) {
      const msg = error.response?.data?.message || 'Username already taken or invalid inputs';
      return { success: false, message: msg };
    }
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('blink_token')) {
        await api.post('/users/logout').catch(() => {});
      }
    } finally {
      clearSession();
    }
  };

  const updateProfile = async (name, avatar, preferences) => {
    try {
      const payload = {};
      if (typeof name === 'string') payload.name = name;
      if (typeof avatar === 'string' && avatar) payload.avatar = avatar;
      if (preferences && typeof preferences === 'object') payload.preferences = preferences;

      const response = await api.put('/users/profile', payload);
      if (response.data.success) {
        const updatedUser = response.data.user;
        setUser(updatedUser);
        localStorage.setItem('blink_user', JSON.stringify(updatedUser));
        syncPreferencesToLocalStorage(updatedUser.preferences);
        return { success: true };
      }
      return { success: false, message: response.data.message || 'Update failed' };
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to update profile';
      return { success: false, message: msg };
    }
  };

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const getProfileStats = useCallback(async () => {
    try {
      const response = await api.get('/users/profile');
      if (response.data.success) {
        return response.data;
      }
      return null;
    } catch (error) {
      console.error('Error fetching profile stats:', error);
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        themeMode,
        login,
        register,
        logout,
        updateProfile,
        toggleTheme,
        getProfileStats
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
