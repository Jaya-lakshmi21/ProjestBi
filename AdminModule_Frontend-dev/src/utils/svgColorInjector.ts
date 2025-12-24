import { useEffect, useState } from 'react';

export interface SVGColorOptions {
  fill?: string;
  stroke?: string;
  fillOpacity?: string;
  strokeOpacity?: string;
}

export const injectSVGColors = (svgContent: string, colors: SVGColorOptions): string => {
  let modifiedSVG = svgContent;

  // Check if this is a stroke-based icon (has stroke but no fill or fill="none")
  const isStrokeBased = modifiedSVG.includes('stroke=') && 
    (!modifiedSVG.includes('fill=') || modifiedSVG.includes('fill="none"'));

  // Replace fill colors
  if (colors.fill) {
    if (isStrokeBased) {
      // For stroke-based icons, set fill to "none" to avoid filling the shape
      modifiedSVG = modifiedSVG.replace(/fill="[^"]*"/g, `fill="none"`);
      modifiedSVG = modifiedSVG.replace(/fill=[^"\s>]+/g, `fill="none"`);
      // Add fill="none" to SVG root if no fill exists
      if (!modifiedSVG.includes('fill=')) {
        modifiedSVG = modifiedSVG.replace(/<svg([^>]*)>/, `<svg$1 fill="none">`);
      }
    } else {
      modifiedSVG = modifiedSVG.replace(/fill="[^"]*"/g, `fill="${colors.fill}"`);
      modifiedSVG = modifiedSVG.replace(/fill=[^"\s>]+/g, `fill="${colors.fill}"`);
      // Add fill to SVG root if no fill exists anywhere
      if (!modifiedSVG.includes('fill=')) {
        modifiedSVG = modifiedSVG.replace(/<svg([^>]*)>/, `<svg$1 fill="${colors.fill}">`);
      }
    }
  }

  // Replace stroke colors
  if (colors.stroke) {
    modifiedSVG = modifiedSVG.replace(/stroke="[^"]*"/g, `stroke="${colors.stroke}"`);
    modifiedSVG = modifiedSVG.replace(/stroke=[^"\s>]+/g, `stroke="${colors.stroke}"`);
  }

  // Replace fill opacity
  if (colors.fillOpacity) {
    modifiedSVG = modifiedSVG.replace(
      /fill-opacity="[^"]*"/g,
      `fill-opacity="${colors.fillOpacity}"`
    );
    modifiedSVG = modifiedSVG.replace(
      /fill-opacity=[^"\s>]+/g,
      `fill-opacity="${colors.fillOpacity}"`
    );
  }

  // Replace stroke opacity
  if (colors.strokeOpacity) {
    modifiedSVG = modifiedSVG.replace(
      /stroke-opacity="[^"]*"/g,
      `stroke-opacity="${colors.strokeOpacity}"`
    );
    modifiedSVG = modifiedSVG.replace(
      /stroke-opacity=[^"\s>]+/g,
      `stroke-opacity="${colors.strokeOpacity}"`
    );
  }

  return modifiedSVG;
};

export const fetchAndInjectSVGColors = async (
  svgPath: string,
  colors: SVGColorOptions
): Promise<string> => {
  try {
    const response = await fetch(svgPath);
    const svgContent = await response.text();
    return injectSVGColors(svgContent, colors);
  } catch (error) {
    console.error('Error fetching SVG:', error);
    return '';
  }
};

export const createColoredSVGDataURL = (svgContent: string, colors: SVGColorOptions): string => {
  const modifiedSVG = injectSVGColors(svgContent, colors);
  const encodedSVG = encodeURIComponent(modifiedSVG);
  return `data:image/svg+xml,${encodedSVG}`;
};

export const useColoredSVG = (svgPath: string, colors: SVGColorOptions) => {
  const [coloredSVG, setColoredSVG] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadColoredSVG = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(svgPath);
        const svgContent = await response.text();
        const dataURL = createColoredSVGDataURL(svgContent, colors);

        setColoredSVG(dataURL);
      } catch (err) {
        setError('Failed to load SVG');
        console.error('Error loading colored SVG:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadColoredSVG();
  }, [svgPath, colors.fill, colors.stroke, colors.fillOpacity, colors.strokeOpacity]);

  return { coloredSVG, isLoading, error };
};
