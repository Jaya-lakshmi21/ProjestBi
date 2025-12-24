import React, { useEffect, useState } from 'react';
import { createColoredSVGDataURL } from '../../utils/svgColorInjector';

interface DynamicIconProps {
  src: string;
  color?: string;
  strokeColor?: string;
  fillOpacity?: string;
  strokeOpacity?: string;
  className?: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
  fallbackToMask?: boolean; // If true, falls back to CSS mask if SVG injection fails
}

const DynamicIcon: React.FC<DynamicIconProps> = ({
  src,
  color = '#6b7280',
  strokeColor,
  fillOpacity,
  strokeOpacity,
  className = '',
  alt = '',
  width = 32,
  height = 32,
  fallbackToMask = true,
}) => {
  const [coloredSVG, setColoredSVG] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [useMask, setUseMask] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadIcon = async () => {
      try {
        setIsLoading(true);
        setError(null);
        setUseMask(false);

        // Try SVG injection first
        const response = await fetch(src);
        if (!response.ok) {
          throw new Error(`Failed to fetch SVG: ${response.status}`);
        }

        const svgContent = await response.text();

        // Check if SVG has complex elements that might not work with mask
        const hasComplexElements = /<defs|<gradient|<pattern|<clipPath|<mask/i.test(svgContent);

        if (hasComplexElements || !fallbackToMask) {
          // Use SVG injection for complex SVGs
          const dataURL = createColoredSVGDataURL(svgContent, {
            fill: color,
            stroke: strokeColor,
            fillOpacity,
            strokeOpacity,
          });
          setColoredSVG(dataURL);
        } else {
          // Use CSS mask for simple SVGs (faster and more reliable)
          setUseMask(true);
        }
      } catch (err) {
        console.warn('SVG injection failed, falling back to CSS mask:', err);
        setUseMask(true);
        setError(null); // Don't show error if we can fallback
      } finally {
        setIsLoading(false);
      }
    };

    loadIcon();
  }, [src, color, strokeColor, fillOpacity, strokeOpacity, fallbackToMask]);

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-200 rounded ${className}`} style={{ width, height }} />
    );
  }

  // CSS Mask approach (fallback or for simple SVGs)
  if (useMask) {
    // Check if color is a Tailwind class or simple color name
    const isTailwindClass = color.startsWith('text-') || color.startsWith('bg-');
    const isSimpleColor =
      /^(primary|secondary|neutral|success|warning|danger|info|brand-green)(-light|-dark|-lightest|-darker)?$/.test(
        color
      );

    if (isTailwindClass) {
      // Use Tailwind class for background color
      const bgClass = color.startsWith('text-') ? color.replace('text-', 'bg-') : color;
      return (
        <div
          className={`${className} ${bgClass}`}
          style={{
            width,
            height,
            maskImage: `url(${src})`,
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
            WebkitMaskImage: `url(${src})`,
            WebkitMaskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
          }}
          role='img'
          aria-label={alt}
        />
      );
    } else if (isSimpleColor) {
      // Convert simple color names to bg- classes
      const bgClass = `bg-${color}`;
      return (
        <div
          className={`${className} ${bgClass}`}
          style={{
            width,
            height,
            maskImage: `url(${src})`,
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
            WebkitMaskImage: `url(${src})`,
            WebkitMaskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
          }}
          role='img'
          aria-label={alt}
        />
      );
    } else {
      // Use inline style for custom colors (RGBA, hex, etc.)
      return (
        <div
          className={className}
          style={{
            width,
            height,
            maskImage: `url(${src})`,
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
            WebkitMaskImage: `url(${src})`,
            WebkitMaskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            backgroundColor: color,
          }}
          role='img'
          aria-label={alt}
        />
      );
    }
  }

  // SVG Injection approach (for complex SVGs)
  if (error || !coloredSVG) {
    return (
      <div
        className={`bg-gray-100 rounded flex items-center justify-center ${className}`}
        style={{ width, height }}
      >
        <span className='text-xs text-gray-500'>?</span>
      </div>
    );
  }

  return <img src={coloredSVG} alt={alt} className={className} style={{ width, height }} />;
};

export default DynamicIcon;
