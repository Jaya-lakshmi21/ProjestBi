import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { setTheme } from '../store/slices/themeSlice';
import { useApp } from '@context/AppContext';

export const ReduxContextBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dispatch = useDispatch<AppDispatch>();
  const reduxTheme = useSelector((state: RootState) => state.theme);
  const { isDarkMode, toggleTheme } = useApp();

  // Sync Redux → Context (when Redux changes, call toggleTheme)
  useEffect(() => {
    if (reduxTheme.currentTheme === 'dark' && !isDarkMode) {
      toggleTheme();
    } else if (reduxTheme.currentTheme === 'light' && isDarkMode) {
      toggleTheme();
    }
  }, [reduxTheme.currentTheme, isDarkMode, toggleTheme]);

  // Sync Context → Redux (when isDarkMode changes, dispatch setTheme)
  useEffect(() => {
    const currentReduxTheme = isDarkMode ? 'dark' : 'light';
    if (reduxTheme.currentTheme !== currentReduxTheme) {
      dispatch(setTheme(currentReduxTheme));
    }
  }, [isDarkMode, dispatch, reduxTheme.currentTheme]);

  return <>{children}</>;
};
