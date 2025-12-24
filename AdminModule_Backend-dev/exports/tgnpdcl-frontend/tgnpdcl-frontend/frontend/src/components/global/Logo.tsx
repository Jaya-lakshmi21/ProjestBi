import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  width?: number;
}

const Logo: React.FC<LogoProps> = ({ className = '', size = 'md', width }) => {
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-12 w-12',
    lg: 'h-16 w-16'
  };

  const customWidth = width ? `w-${width} h-${width}` : sizeClasses[size];

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className={`${customWidth} bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg`}>
        TGNPDCL
      </div>
    </div>
  );
};

export default Logo;
