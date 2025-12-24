import React from 'react';
import ColoredIcon from '@/components/global/ColoredIcon';

export interface InfoItem {
  icon?: string;
  text: string;
}

export interface ModalHeaderProps {
  icon?: string;
  iconBackground?: string;
  iconSize?: string;
  iconSizeClassName?: string;
  iconPadding?: string;
  iconClassName?: string;
  iconLightColor?: string;
  iconDarkColor?: string;
  title?: string;
  titleClassName?: string;
  subtitle?: string;
  subtitleClassName?: string;
  infoItems?: InfoItem[];
  infoItemClassName?: string;
  infoItemIconClassName?: string;
  infoItemTextClassName?: string;
  className?: string;
}

const calculateIconPadding = (iconSize: string): string => {
  const sizeMatch = iconSize.match(/w-(\d+)/);
  if (!sizeMatch) {
    return 'p-2.5';
  }

  const size = parseInt(sizeMatch[1], 10);

  if (size <= 8) {
    return 'p-1';
  } else if (size <= 10) {
    return 'p-1.5';
  } else if (size <= 12) {
    return 'p-2.5';
  } else if (size <= 14) {
    return 'p-3';
  } else if (size <= 16) {
    return 'p-3.5';
  } else if (size <= 20) {
    return 'p-4';
  } else if (size <= 24) {
    return 'p-5';
  } else {
    return 'p-6';
  }
};

const colorMap: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
  primary: '#163b7c',
  secondary: '#6b7280',
  success: '#10b981',
  danger: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

const parseIconColorFromClassName = (
  iconClassName: string
): { cleanedClassName: string; iconColor?: string } => {
  const iconColorMatch = iconClassName.match(/icon:(\w+)/);
  if (!iconColorMatch) {
    return { cleanedClassName: iconClassName };
  }

  const colorName = iconColorMatch[1].toLowerCase();
  const colorValue = colorMap[colorName];
  const cleanedClassName = iconClassName.replace(/icon:\w+/g, '').trim();

  return {
    cleanedClassName,
    iconColor:
      colorValue ||
      (colorName.startsWith('#') || colorName.startsWith('rgb') ? colorName : undefined),
  };
};

const ModalHeader: React.FC<ModalHeaderProps> = ({
  icon,
  iconBackground,
  iconSize,
  iconSizeClassName = '',
  iconPadding,
  iconClassName = '',
  iconLightColor,
  iconDarkColor,
  title,
  titleClassName = 'text-xl font-bold text-primary dark:text-white',
  subtitle,
  subtitleClassName = 'text-sm text-text-secondary dark:text-text-tertiary',
  infoItems = [],
  infoItemClassName = 'text-sm text-text-secondary dark:text-text-tertiary',
  infoItemIconClassName = 'w-4 h-4',
  infoItemTextClassName = '',
  className = '',
}) => {
  const baseClasses = 'flex items-center justify-center flex-shrink-0';

  const defaultIconSize = iconSize || 'w-12 h-12';
  const defaultIconBackground = iconBackground || 'bg-stat-icon-gradient';
  const defaultIconPadding = iconPadding || calculateIconPadding(defaultIconSize);

  const { cleanedClassName: cleanedIconClassName, iconColor: parsedIconColor } = iconClassName
    ? parseIconColorFromClassName(iconClassName)
    : { cleanedClassName: '', iconColor: undefined };

  const composedIconClasses = iconClassName
    ? cleanedIconClassName
      ? cleanedIconClassName
      : `${defaultIconSize} ${iconSizeClassName} ${defaultIconBackground} ${defaultIconPadding} rounded-lg`
    : `${defaultIconSize} ${iconSizeClassName} ${defaultIconBackground} ${defaultIconPadding} rounded-lg`;

  const finalIconColor = iconLightColor || parsedIconColor;
  const finalDarkIconColor = iconDarkColor || parsedIconColor;

  return (
    <div className={`flex ${className}`}>
      {icon && (
        <div className={`${baseClasses} ${composedIconClasses}`}>
          <ColoredIcon
            src={icon}
            alt={title || ''}
            className='w-full h-full object-contain'
            lightModeColor={finalIconColor}
            darkModeColor={finalDarkIconColor}
          />
        </div>
      )}
      <div className={`flex flex-col flex-1`}>
        {title && <h3 className={titleClassName}>{title}</h3>}
        {subtitle && <p className={subtitleClassName}>{subtitle}</p>}
        {infoItems && infoItems.length > 0 && (
          <div className={`flex flex-row flex-wrap items-center gap-3   `}>
            {infoItems.map((item, index) => (
              <div key={index} className={`flex items-center gap-1.5`}>
                {item.icon && (
                  <span className={`flex-shrink-0 ${infoItemIconClassName}`}>
                    <img src={item.icon} alt={item.text} className={`w-4 h-4 object-contain`} />
                  </span>
                )}
                <span className={`${infoItemClassName} ${infoItemTextClassName}`}>{item.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ModalHeader;
