import React from 'react';

interface StatusIndicatorProps {
  status?: 'active' | 'inactive' | 'online' | 'offline';
  color?: 'green' | 'red' | 'yellow' | 'blue';
  size?: 'sm' | 'md' | 'lg';
  blinking?: boolean;
  className?: string;
}

const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status = 'active',
  color,
  size = 'sm',
  blinking = true,
  className = '',
}) => {
  // Determine color based on status or explicit color prop
  const getColorClass = () => {
    if (color) {
      switch (color) {
        case 'green':
          return 'bg-secondary';
        case 'red':
          return 'bg-danger';
        case 'yellow':
          return 'bg-warning';
        case 'blue':
          return 'bg-primary';
        default:
          return 'bg-secondary';
      }
    }

    switch (status) {
      case 'active':
      case 'online':
        return 'bg-secondary';
      case 'inactive':
      case 'offline':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  };

  const getSizeClass = () => {
    switch (size) {
      case 'sm':
        return 'w-2 h-2';
      case 'md':
        return 'w-3 h-3';
      case 'lg':
        return 'w-4 h-4';
      default:
        return 'w-2 h-2';
    }
  };

  const colorClass = getColorClass();
  const sizeClass = getSizeClass();
  const animationClass = blinking ? 'blink' : '';

  return (
    <div
      className={`${sizeClass} ${colorClass} rounded-full ${animationClass} ${className}`}
      title={`Status: ${status}`}
    />
  );
};

export default StatusIndicator;
