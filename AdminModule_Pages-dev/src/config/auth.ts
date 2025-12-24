// Authentication configuration for GMR project
// This ensures unique token storage to avoid conflicts with other projects

export const AUTH_CONFIG = {
  // Unique token key for GMR project to avoid conflicts with other projects
  TOKEN_KEY: 'gmr_auth_token',
  USER_KEY: 'gmr_auth_user',
  APP_ID: 'GMR_HT'
} as const;

// Helper functions for token management
export const getStoredToken = (): string | null => {
  return localStorage.getItem(AUTH_CONFIG.TOKEN_KEY);
};

export const setStoredToken = (token: string): void => {
  localStorage.setItem(AUTH_CONFIG.TOKEN_KEY, token);
};

export const removeStoredToken = (): void => {
  localStorage.removeItem(AUTH_CONFIG.TOKEN_KEY);
};

export const getStoredUser = () => {
  const userStr = localStorage.getItem(AUTH_CONFIG.USER_KEY);
  return userStr ? JSON.parse(userStr) : null;
};

export const setStoredUser = (user: any): void => {
  localStorage.setItem(AUTH_CONFIG.USER_KEY, JSON.stringify(user));
};

export const removeStoredUser = (): void => {
  localStorage.removeItem(AUTH_CONFIG.USER_KEY);
};

export const clearAuthData = (): void => {
  removeStoredToken();
  removeStoredUser();
};

export const isAuthenticated = (): boolean => {
  const token = getStoredToken();
  return !!token;
};
