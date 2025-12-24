import React from 'react';
import { Squircle } from '@squircle-js/react';

interface SquircleSectionProps {
  children?: React.ReactNode;
  cornerRadius?: number;
  cornerSmoothing?: number;
  className?: string;
  bg?: string;
  padding?: string;
  border?: boolean;
  borderColor?: string;
}

const SquircleSection: React.FC<SquircleSectionProps> = ({
  children,
  cornerRadius = 30,
  cornerSmoothing = 1,
  className = '',
  bg = 'bg-primary-lightest',
  padding = 'p-4',
  border = false,
  borderColor = 'border-primary-border dark:border-dark-border',
}) => {
  const borderClass = border ? `border ${borderColor}` : '';
  const combinedClassName = `${padding} ${bg} ${borderClass} ${className}`.trim();

  return (
    <Squircle
      cornerRadius={cornerRadius}
      cornerSmoothing={cornerSmoothing}
      className={combinedClassName}
    >
      {children}
    </Squircle>
  );
};

export default SquircleSection;
