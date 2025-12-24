import React from 'react';

interface ChipProps {
  label: string;
  value?: string | number;
  className?: string;
  variant?: 'default' | 'primary' | 'secondary';
  onClick?: () => void;
  selected?: boolean;
}

const Chip: React.FC<ChipProps> = ({
  label,
  value,
  className = '',
  variant = 'default',
  onClick,
  selected = false,
}) => {
  const displayText = value !== undefined ? `${label}: ${value}` : label;

  const variantClasses = {
    default:
      'bg-white dark:bg-primary-dark border border-gray-200 dark:border-dark-border text-gray-700 dark:text-white',
    primary: 'bg-primary/10 border border-primary text-primary',
    secondary: 'bg-background-secondary border border-primary-border text-text-secondary',
  };

  const selectedClasses = selected
    ? 'ring-2 ring-primary ring-offset-2 dark:ring-offset-primary-dark'
    : '';

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center justify-center px-3 py-1 rounded-full cursor-pointer transition-all duration-200 ${
        onClick ? 'hover:scale-105 hover:shadow-md' : ''
      } ${variantClasses[variant]} ${selectedClasses} ${className}`}
    >
      <span className='text-xs font-normal'>{displayText}</span>
    </div>
  );
};

interface ChipData {
  label: string;
  value?: string | number;
  variant?: 'default' | 'primary' | 'secondary';
  className?: string;
  onClick?: () => void;
  selected?: boolean;
}

interface ChipGroupProps {
  chips: ChipData[];
  title?: string;
  className?: string;
  gap?: string;
}

const ChipGroup: React.FC<ChipGroupProps> = ({ chips, title, className = '', gap = 'gap-2' }) => {
  return (
    <div className={`flex flex-col ${className}`}>
      {title && (
        <label className='block text-sm font-medium text-text-primary dark:text-white mb-2'>
          {title}
        </label>
      )}
      <div className={`flex flex-wrap ${gap}`}>
        {chips.map((chip, index) => (
          <Chip
            key={index}
            label={chip.label}
            value={chip.value}
            variant={chip.variant}
            className={chip.className}
            onClick={chip.onClick}
            selected={chip.selected}
          />
        ))}
      </div>
    </div>
  );
};

export { ChipGroup };
export default Chip;
