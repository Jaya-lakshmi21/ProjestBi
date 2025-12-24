import React, { createContext, useContext, useEffect, useState } from 'react';
import { forceLightMode as utilForceLightMode } from '../utils/forceLightMode';

interface AppContextType {
  isDarkMode: boolean;
  isSidebarCollapsed: boolean;
  toggleTheme: () => void;
  toggleSidebar: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export { AppContext };

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme');
    // Force light mode as default - only use dark if explicitly set to 'dark'
    return savedTheme === 'dark';
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const savedState = localStorage.getItem('sidebarCollapsed');
    return savedState ? JSON.parse(savedState) : false;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  // Initialize theme on mount - ensure light mode is set if no theme is saved
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (!savedTheme) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, []);

  // Force light mode initialization for sub-apps
  useEffect(() => {
    // Check if this is a sub-app (no saved theme preference)
    const savedTheme = localStorage.getItem('theme');
    if (!savedTheme) {
      // Force light mode for sub-apps
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDarkMode(false);
    }
  }, []);

  // Additional fix: Remove dark class on component mount if no explicit dark theme is set
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme !== 'dark') {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Immediate fix: Force light mode on mount
  useEffect(() => {
    // Clear any existing dark theme and force light mode
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      localStorage.setItem('theme', 'light');
      setIsDarkMode(false);
    }
    utilForceLightMode();
  }, []);

  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', JSON.stringify(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const toggleTheme = () => {
    setIsDarkMode(prev => !prev);
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev: boolean) => !prev);
  };

  return (
    <AppContext.Provider
      value={{
        isDarkMode,
        isSidebarCollapsed,
        toggleTheme,
        toggleSidebar,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

// Utility function to force light mode (useful for sub-apps)
export const forceLightMode = () => {
  utilForceLightMode();
};

export const useApp = (): AppContextType => {
  // Check for global context first (for federated components)
  const globalContext = (window as any).__FEDERATED_APP_CONTEXT__;
  if (globalContext) {
    try {
      const context = useContext(globalContext);
      if (context) {
        return context as AppContextType;
      }
    } catch (error) {
      console.warn('useApp: Error accessing global context:', error);
    }
  }

  // Fallback to local context
  try {
    const context = useContext(AppContext);
    if (context !== undefined) {
      return context;
    }
  } catch (error) {
    console.warn('useApp: Error accessing local context:', error);
  }

  // Provide fallback implementation for federated modules
  console.warn('useApp: AppProvider context not available, using fallback implementation');

  // Create a fallback implementation that uses localStorage directly
  const fallbackContext: AppContextType = {
    isDarkMode: (() => {
      try {
        const savedTheme = localStorage.getItem('theme');
        // Force light mode as default - only use dark if explicitly set to 'dark'
        return savedTheme === 'dark';
      } catch (error) {
        console.warn('useApp: Error reading theme from localStorage:', error);
        return false;
      }
    })(),
    isSidebarCollapsed: (() => {
      try {
        const savedState = localStorage.getItem('sidebarCollapsed');
        return savedState ? JSON.parse(savedState) : false;
      } catch (error) {
        console.warn('useApp: Error reading sidebar state from localStorage:', error);
        return false;
      }
    })(),
    toggleTheme: () => {
      try {
        const currentTheme = localStorage.getItem('theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        localStorage.setItem('theme', newTheme);

        if (newTheme === 'dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }

        // Force re-render by dispatching a custom event
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: newTheme } }));
      } catch (error) {
        console.warn('useApp: Error toggling theme:', error);
      }
    },
    toggleSidebar: () => {
      try {
        const currentState = localStorage.getItem('sidebarCollapsed');
        const newState = !(currentState ? JSON.parse(currentState) : false);
        localStorage.setItem('sidebarCollapsed', JSON.stringify(newState));

        // Force re-render by dispatching a custom event
        window.dispatchEvent(
          new CustomEvent('sidebarToggled', { detail: { collapsed: newState } })
        );
      } catch (error) {
        console.warn('useApp: Error toggling sidebar:', error);
      }
    },
  };

  return fallbackContext;
};
