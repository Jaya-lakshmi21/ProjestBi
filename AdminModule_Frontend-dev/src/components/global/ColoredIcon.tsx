import { useColoredSVG } from "../../utils/svgColorInjector";
import { useApp } from "../../context/AppContext";

interface ColoredIconProps {
    src: string;
    alt: string;
    className?: string;
    isDarkMode?: boolean; // Optional prop to override dark mode detection
    lightModeColor?: string; // Custom color for light mode
    darkModeColor?: string; // Custom color for dark mode
    [key: string]: any;
}

const ColoredIcon = ({ 
    src, 
    alt, 
    className, 
    isDarkMode: propIsDarkMode,
    lightModeColor,
    darkModeColor,
    ...props 
}: ColoredIconProps) => {
    const { isDarkMode: contextIsDarkMode } = useApp();
    
    // Use prop isDarkMode if provided, otherwise use context
    const isDarkMode = propIsDarkMode !== undefined ? propIsDarkMode : contextIsDarkMode;
    
    // Use custom colors if provided, otherwise use defaults
    const fillColor = isDarkMode 
        ? (darkModeColor || "#ffffff") 
        : (lightModeColor || "#262626");
    const strokeColor = isDarkMode 
        ? (darkModeColor || "#ffffff") 
        : (lightModeColor || "#262626");
    
    const { coloredSVG, isLoading } = useColoredSVG(src, {
        fill: fillColor,
        stroke: strokeColor
    });
    
    if (isLoading) {
        return <div className={`w-6 h-6 ${className || ''}`} {...props} />;
    }
    
    return (
        <img
            src={coloredSVG || src}
            alt={alt}
            className={className}
            {...props}
        />
    );
};

export default ColoredIcon;
