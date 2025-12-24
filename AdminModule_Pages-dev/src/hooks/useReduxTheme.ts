import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { setTheme, updateTokens, setParentControlled, syncFromParent } from '../store/slices/themeSlice';

export const useReduxTheme = () => {
  const dispatch = useDispatch<AppDispatch>();
  const theme = useSelector((state: RootState) => state.theme);

  return {
    // State selectors
    currentTheme: theme.currentTheme,
    tokens: theme.tokens,
    isParentControlled: theme.isParentControlled,
    lastUpdated: theme.lastUpdated,
    
    // Actions
    setTheme: (theme: 'light' | 'dark' | 'custom') => dispatch(setTheme(theme)),
    updateTokens: (tokens: Record<string, any>) => dispatch(updateTokens(tokens)),
    setParentControlled: (controlled: boolean) => dispatch(setParentControlled(controlled)),
    syncFromParent: (parentTheme: Partial<typeof theme>) => dispatch(syncFromParent(parentTheme)),
  };
};
