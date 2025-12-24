import React from 'react';
import { Squircle } from '@squircle-js/react';
import Button from '@/components/global/Button';
import ColoredIcon from '@/components/global/ColoredIcon';

interface LoginCardProps {
  icon?: string;
  iconAlt?: string;
  iconColor?: string;
  title?: string;
  description?: string;
  features?: string[];
  buttonLabel?: string;
  onButtonClick?: () => void;
  className?: string;
}

const LoginCard: React.FC<LoginCardProps> = ({
  icon = 'icons/building.svg',
  iconAlt = 'Commercial Icon',
  iconColor = '#22c55e',
  title = 'Commercial',
  description = 'Access business portals, manage commercial properties, and handle enterprise operations.',
  features = ['Property Management', 'Tenant Services', 'Business Analytics'],
  buttonLabel = 'Enter Commercial Portal',
  onButtonClick,
  className = '',
}) => {
  return (
    <div
      className={className}
      style={{ filter: 'drop-shadow(0px 2px 2px var(--color-shadow-primary))' }}
    >
      <Squircle
        cornerRadius={24}
        cornerSmoothing={1}
        className='w-full bg-white dark:bg-primary-dark p-6'
      >
        <div className='flex flex-col gap-4'>
          {/* Icon */}
          <div className='flex justify-center'>
            <div
              className='w-16 h-16 rounded-full flex items-center justify-center'
              style={{
                background:
                  'linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(34, 197, 94, 0.2) 100%)',
              }}
            >
              <ColoredIcon
                src={icon}
                alt={iconAlt}
                className='w-8 h-8'
                lightModeColor={iconColor}
                darkModeColor={iconColor}
              />
            </div>
          </div>

          {/* Title */}
          <h3 className='text-xl font-semibold text-primary dark:text-white text-center'>
            {title}
          </h3>

          {/* Description */}
          <p className='text-sm text-text-secondary dark:text-text-tertiary text-center leading-relaxed'>
            {description}
          </p>

          {/* Features List */}
          <div className='flex flex-col gap-2'>
            {features.map((feature, index) => (
              <div key={index} className='flex items-center gap-2'>
                <div
                  className='w-2 h-2 rounded-full flex-shrink-0'
                  style={{ backgroundColor: iconColor }}
                />
                <span className='text-sm text-text-secondary dark:text-text-tertiary'>
                  {feature}
                </span>
              </div>
            ))}
          </div>

          {/* Button */}
          <div className='pt-2'>
            <Button
              label={buttonLabel}
              variant='primary'
              onClick={onButtonClick}
              className='w-full'
            />
          </div>
        </div>
      </Squircle>
    </div>
  );
};

export default LoginCard;
