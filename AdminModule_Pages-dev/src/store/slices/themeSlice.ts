import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ReduxThemeState {
  currentTheme: 'light' | 'dark' | 'custom';
  tokens: Record<string, any>;
  isParentControlled: boolean;
  lastUpdated: number;
}

const initialState: ReduxThemeState = {
  currentTheme: 'light',
  tokens: {},
  isParentControlled: false,
  lastUpdated: Date.now(),
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<'light' | 'dark' | 'custom'>) => {
      state.currentTheme = action.payload;
      state.lastUpdated = Date.now();
    },
    updateTokens: (state, action: PayloadAction<Record<string, any>>) => {
      state.tokens = { ...state.tokens, ...action.payload };
      state.lastUpdated = Date.now();
    },
    setParentControlled: (state, action: PayloadAction<boolean>) => {
      state.isParentControlled = action.payload;
    },
    syncFromParent: (state, action: PayloadAction<Partial<ReduxThemeState>>) => {
      if (state.isParentControlled) {
        state.currentTheme = action.payload.currentTheme || state.currentTheme;
        state.tokens = { ...state.tokens, ...action.payload.tokens };
        state.lastUpdated = Date.now();
      }
    },
  },
});

export const { setTheme, updateTokens, setParentControlled, syncFromParent } = themeSlice.actions;
export default themeSlice.reducer;
