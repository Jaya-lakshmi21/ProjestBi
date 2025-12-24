import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { syncFromParent } from '../store/slices/themeSlice';

export const useThemeSync = () => {
  const dispatch = useDispatch<AppDispatch>();
  const theme = useSelector((state: RootState) => state.theme);

  useEffect(() => {
    // Listen for postMessage events from parent app
    const handleParentMessage = (event: MessageEvent) => {
      if (event.data?.type === 'THEME_UPDATE') {
        dispatch(syncFromParent(event.data.payload));
      }
    };

    // Listen for localStorage changes for cross-window sync
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'parent-theme') {
        try {
          const parentTheme = JSON.parse(event.newValue || '{}');
          dispatch(syncFromParent(parentTheme));
        } catch (error) {
          console.error('Error parsing parent theme:', error);
        }
      }
    };

    window.addEventListener('message', handleParentMessage);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('message', handleParentMessage);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [dispatch]);

  return theme;
};
