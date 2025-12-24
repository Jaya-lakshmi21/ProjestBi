import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';

interface ThemeContextType {  /*Total 60+ colors with comprehensive gradients*/
    theme: {
        // Primary brand colors
        colorPrimary: string;              // Main brand color (blue)
        colorPrimaryAlt: string;           // Alternative primary color
        colorPrimaryLight: string;         // Lighter shade of primary
        colorPrimaryDeep: string;          // Deep/dark primary variant
        colorPrimaryDeepLight: string;     // Light version of deep primary
        colorPrimaryTransparent: string;   // Transparent primary for overlays
        colorPrimaryBg: string;            // Primary background color
        colorPrimaryBgLight: string;       // Light primary background
        colorPrimaryLightest: string;      // Lightest primary shade
        
        // Secondary green brand colors
        colorSecondary: string;            // Secondary brand color (green)
        colorSecondaryLight: string;       // Light secondary color
        colorSecondaryPositive: string;    // Positive action color
        colorSecondaryLightestTransperent: string;
        
        // Text colors
        colorTextPrimary: string;          // Main text color
        colorTextSecondary: string;        // Secondary text color
        
        // Border colors
        colorPrimaryBorder: string;        // Primary border color
        
        // Status colors
        colorWarning: string;              // Warning/alert color
        colorWarningAlt: string;           // Alternative warning color
        colorDanger: string;               // Error/danger color
        colorDangerAlt: string;            // Alternative danger color
        colorDangerLight: string;          // Light danger color
        colorInfo: string;                 // Information color
        
        // Neutral colors
        colorNeutralDark: string;          // Dark neutral color
        colorNeutralDarker: string;        // Darker neutral color
        colorNeutralLightest: string;      // Lightest neutral color
        colorNeutral: string;              // Base neutral color
        colorNeutralLight: string;         // Light neutral color
        
        // Accent and special colors
        colorAccentLight: string;          // Light accent color
        colorIconHover: string;            // Icon hover filter
        
        // Shadow colors
        colorShadowPrimary: string;        // Primary shadow color
        colorShadowSecondary: string;      // Secondary shadow color

        // COMPREHENSIVE GRADIENT SYSTEM
        // Primary gradients
        colorPrimaryGradient: string;      // Primary gradient
        colorPrimaryGradientLight: string; // Light primary gradient
        colorPrimaryGradientDark: string;  // Dark primary gradient
        
        // Secondary gradients
        colorSecondaryGradient: string;    // Secondary gradient
        colorSecondaryGradientLight: string; // Light secondary gradient
        colorSecondaryGradientDark: string;  // Dark secondary gradient
        
        // Danger gradients
        colorDangerGradient: string;       // Danger gradient
        colorDangerGradientLight: string;  // Light danger gradient
        colorDangerGradientDark: string;   // Dark danger gradient
        
        // Warning gradients
        colorWarningGradient: string;      // Warning gradient
        colorWarningGradientLight: string; // Light warning gradient
        colorWarningGradientDark: string;  // Dark warning gradient
        
        // Neutral gradients
        colorNeutralGradient: string;      // Neutral gradient
        colorNeutralGradientLight: string; // Light neutral gradient
        colorNeutralGradientDark: string;  // Dark neutral gradient
        
        // Success gradients
        colorSuccessGradient: string;      // Success gradient
        colorSuccessGradientLight: string; // Light success gradient
        colorSuccessGradientDark: string;  // Dark success gradient
        
        // Info gradients
        colorInfoGradient: string;         // Info gradient
        colorInfoGradientLight: string;    // Light info gradient
        colorInfoGradientDark: string;     // Dark info gradient
        
        // Special gradients
        colorStatIconGradient: string;     // Statistics icon gradient
        colorBackgroundGradient: string;   // Background gradient
        colorCardGradient: string;         // Card gradient

        // Dark mode colors
        colorPrimaryDark: string;          // Darker shade of primary for emphasis
        colorPrimaryDarkLight: string;     // Light version of dark primary
        
        // Dark mode text colors
        colorDarkPrimary: string;          // Primary dark text color
        colorDarkSecondary: string;        // Secondary dark text color

        // Dark mode borders
        colorDarkBorder: string;           // Dark border color
        colorDarkBorderAlt: string;        // Alternative dark border color
        
        // Dark mode gradients
        colorPrimaryDarkGradient: string;  // Primary dark gradient
        colorSecondaryDarkGradient: string; // Secondary dark gradient
        colorDangerDarkGradient: string;   // Danger dark gradient
        colorWarningDarkGradient: string;  // Warning dark gradient
        colorNeutralDarkGradient: string;  // Neutral dark gradient

        // Additional utility colors
        colorBackgroundSecondary: string;
        colorPrimaryBorderAlt: string;
        colorSuccess: string;              // Success color
        colorSuccessLight: string;         // Light success color
        colorSuccessDark: string;          // Dark success color
    };
    updateTheme: (newTheme: Partial<ThemeContextType['theme']>) => void;
}

const defaultTheme = {
    // PRIMARY BRAND COLORS
    colorPrimary: 'rgba(22, 59, 124, 1)',
    colorPrimaryAlt: 'rgba(22, 59, 124, 1)',
    colorPrimaryLight: 'rgba(0, 92, 142, 1)',
    colorPrimaryDeep: 'rgba(32, 45, 89, 1)',
    colorPrimaryDeepLight: 'rgba(32, 45, 89, 0.05)',
    colorPrimaryDarkLight: 'rgba(6, 21, 45, 1)',
    colorPrimaryTransparent: 'rgba(22, 59, 124, 0.411)',
    colorPrimaryBg: 'rgba(239, 239, 239, 1)',
    colorPrimaryBgLight: 'rgba(220, 231, 236, 1)',
    colorPrimaryLightest: 'rgba(245, 248, 252, 1)',
    
    // SECONDARY BRAND COLORS
    colorSecondary: 'rgba(85, 181, 108, 1)',
    colorSecondaryLight: 'rgba(187, 225, 196, 1)',
    colorSecondaryPositive: 'rgba(2, 148, 71, 1)',
    colorSecondaryLightestTransperent: 'rgba(85, 181, 108, 0)',
    
    // TEXT COLORS
    colorTextPrimary: 'rgba(38, 38, 38, 1)',
    colorTextSecondary: 'rgba(126, 126, 126, 1)',
    colorDarkPrimary: 'rgba(71, 97, 137, 1)',
    colorDarkSecondary: 'rgba(71, 97, 137, 0.8)',
    
    // BORDER COLORS
    colorPrimaryBorder: 'rgb(233, 239, 255)',
    colorPrimaryBorderAlt: 'rgba(233, 239, 255, 1)',
    colorDarkBorder: 'rgba(9, 27, 59, 1)',
    colorDarkBorderAlt: 'rgba(9, 27, 59, 1)',
    
    // STATUS COLORS
    colorWarning: 'rgba(237, 140, 34, 1)',
    colorWarningAlt: 'rgba(255, 209, 8, 1)',
    colorWarningLight: 'rgba(255, 180, 0, 0.15)',
    colorDanger: 'rgba(220, 39, 44, 1)',
    colorDangerAlt: 'rgba(255, 124, 92, 1)',
    colorDangerLight: 'rgba(231, 45, 63, 0.1)',
    colorInfo: 'rgba(59, 130, 246, 1)',
    colorSuccess: 'rgba(34, 197, 94, 1)',
    colorSuccessLight: 'rgba(34, 197, 94, 0.15)',
    colorSuccessDark: 'rgba(21, 128, 61, 1)',
    
    // NEUTRAL COLORS
    colorNeutral: 'rgba(107, 114, 128, 1)',
    colorNeutralLight: 'rgba(156, 163, 175, 1)',
    colorNeutralDark: 'rgba(60, 60, 60, 1)',
    colorNeutralDarker: 'rgba(38, 38, 38, 1)',
    colorNeutralLightest: 'rgba(255, 255, 255, 1)',
    colorNeutralLightestTransperent: 'rgba(137, 137, 146, 1)',
    
    // ACCENT AND SPECIAL COLORS
    colorAccentLight: 'rgba(0, 209, 178, 0.05)',
    colorIconHover: 'brightness(0) saturate(100%) invert(15%) sepia(80%) saturate(1705%) hue-rotate(190deg) brightness(90%) contrast(105%)',
    
    // SHADOW COLORS
    colorShadowPrimary: 'rgba(220, 228, 239, 1)',
    colorShadowSecondary: 'rgba(220, 228, 239, 1)',
    colorBackgroundSecondary: 'rgba(245, 248, 252, 1)',
    
    // COMPREHENSIVE GRADIENT SYSTEM
    // Primary Gradients
    colorPrimaryGradient: 'linear-gradient(135deg, rgba(22, 59, 124, 1), rgba(0, 92, 142, 1))',
    colorPrimaryGradientLight: 'linear-gradient(135deg, rgba(22, 59, 124, 0.1), rgba(0, 92, 142, 0.1))',
    colorPrimaryGradientDark: 'linear-gradient(135deg, rgba(22, 59, 124, 0.8), rgba(0, 92, 142, 0.8))',
    
    // Secondary Gradients
    colorSecondaryGradient: 'linear-gradient(135deg, rgba(85, 181, 108, 1), rgba(34, 197, 94, 1))',
    colorSecondaryGradientLight: 'linear-gradient(135deg, rgba(85, 181, 108, 0.1), rgba(34, 197, 94, 0.1))',
    colorSecondaryGradientDark: 'linear-gradient(135deg, rgba(85, 181, 108, 0.8), rgba(34, 197, 94, 0.8))',
    
    // Danger Gradients
    colorDangerGradient: 'linear-gradient(135deg, rgba(220, 39, 44, 1), rgba(239, 68, 68, 1))',
    colorDangerGradientLight: 'linear-gradient(135deg, rgba(220, 39, 44, 0.1), rgba(239, 68, 68, 0.1))',
    colorDangerGradientDark: 'linear-gradient(135deg, rgba(220, 39, 44, 0.8), rgba(239, 68, 68, 0.8))',
    
    // Warning Gradients
    colorWarningGradient: 'linear-gradient(135deg, rgba(237, 140, 34, 1), rgba(251, 191, 36, 1))',
    colorWarningGradientLight: 'linear-gradient(135deg, rgba(237, 140, 34, 0.1), rgba(251, 191, 36, 0.1))',
    colorWarningGradientDark: 'linear-gradient(135deg, rgba(237, 140, 34, 0.8), rgba(251, 191, 36, 0.8))',
    
    // Neutral Gradients
    colorNeutralGradient: 'linear-gradient(135deg, rgba(107, 114, 128, 1), rgba(156, 163, 175, 1))',
    colorNeutralGradientLight: 'linear-gradient(135deg, rgba(107, 114, 128, 0.1), rgba(156, 163, 175, 0.1))',
    colorNeutralGradientDark: 'linear-gradient(135deg, rgba(107, 114, 128, 0.8), rgba(156, 163, 175, 0.8))',
    
    // Success Gradients
    colorSuccessGradient: 'linear-gradient(135deg, rgba(34, 197, 94, 1), rgba(16, 185, 129, 1))',
    colorSuccessGradientLight: 'linear-gradient(135deg, rgba(34, 197, 94, 0.1), rgba(16, 185, 129, 0.1))',
    colorSuccessGradientDark: 'linear-gradient(135deg, rgba(34, 197, 94, 0.8), rgba(16, 185, 129, 0.8))',
    
    // Info Gradients
    colorInfoGradient: 'linear-gradient(135deg, rgba(59, 130, 246, 1), rgba(99, 102, 241, 1))',
    colorInfoGradientLight: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(99, 102, 241, 0.1))',
    colorInfoGradientDark: 'linear-gradient(135deg, rgba(59, 130, 246, 0.8), rgba(99, 102, 241, 0.8))',
    
    // Special Gradients
    colorStatIconGradient: 'linear-gradient(0deg, rgb(187 225 196), rgba(22, 59, 124, 0))',
    colorBackgroundGradient: 'linear-gradient(135deg, rgba(245, 248, 252, 1), rgba(220, 231, 236, 1))',
    colorCardGradient: 'linear-gradient(135deg, rgba(255, 255, 255, 1), rgba(245, 248, 252, 1))',
    
    // DARK MODE COLORS
    colorPrimaryDark: 'rgba(4, 19, 40, 1)',
    
    // DARK MODE GRADIENTS
    colorPrimaryDarkGradient: 'linear-gradient(135deg, rgba(4, 19, 40, 1), rgba(22, 59, 124, 1))',
    colorSecondaryDarkGradient: 'linear-gradient(135deg, rgba(85, 181, 108, 0.8), rgba(34, 197, 94, 0.8))',
    colorDangerDarkGradient: 'linear-gradient(135deg, rgba(220, 39, 44, 0.8), rgba(239, 68, 68, 0.8))',
    colorWarningDarkGradient: 'linear-gradient(135deg, rgba(237, 140, 34, 0.8), rgba(251, 191, 36, 0.8))',
    colorNeutralDarkGradient: 'linear-gradient(135deg, rgba(107, 114, 128, 0.8), rgba(156, 163, 175, 0.8))',
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: Partial<ThemeContextType['theme']>;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children, initialTheme = {} }) => {
  const [theme, setTheme] = useState({
    ...defaultTheme,
    ...initialTheme,
  });

  const updateTheme = (newTheme: Partial<ThemeContextType['theme']>) => {
    setTheme(prev => ({
      ...prev,
      ...newTheme,
    }));
    Object.entries(newTheme).forEach(([key, value]) => {
      document.documentElement.style.setProperty(
        `--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`,
        value
      );
    });
  };

  // Initialize CSS variables on mount
  useEffect(() => {
    Object.entries(theme).forEach(([key, value]) => {
      document.documentElement.style.setProperty(
        `--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`,
        value
      );
    });
  }, []); // Empty dependency array - only run on mount

  return <ThemeContext.Provider value={{ theme, updateTheme }}>{children}</ThemeContext.Provider>;
};
