import VersionManager from '@/utils/VersionController';
import React, { useEffect, useState } from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: string;
  showLogo?: boolean;
  className?: string;
  fullScreen?: boolean;
  showAsModal?: boolean;
  version?: string;
}

const Spinner: React.FC<SpinnerProps> = ({
  size = 'lg',
  color = 'rgba(85, 181, 108, 1)',
  showLogo = true,
  className = '',
  fullScreen = false,
  showAsModal = false,
  version: versionProp,
}) => {
  const [isModalActive, setIsModalActive] = useState(false);

  useEffect(() => {
    setIsModalActive(showAsModal);
  }, [showAsModal]);

  useEffect(() => {
    const componentName = 'spinner-component';
    const versionManager = VersionManager.getInstance();

    const versionToStore = versionProp || versionManager.getVersion(componentName) || '1.0.0';
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  const sizeConfig = {
    sm: {
      container: 'w-16 h-16',
      border: 'border-2',
      logo: 'w-12 h-12',
    },
    md: {
      container: 'w-24 h-24',
      border: 'border-3',
      logo: 'w-12 h-12',
    },
    lg: {
      container: 'w-40 h-40',
      border: 'border-4',
      logo: 'w-24 h-24',
    },
    xl: {
      container: 'w-48 h-48',
      border: 'border-4',
      logo: 'w-44 h-44',
    },
  };

  const currentSize = sizeConfig[size];

  const borderStyle = {
    borderColor: `${color} transparent transparent transparent`,
  };

  const LogoIcon = () => (
    <img
      src='images/bi-logo-latest.svg'
      alt='Logo'
      className={`absolute ${currentSize.logo} left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2`}
    />
  );

  const spinnerContent = (
    <div className={`relative ${currentSize.container} ${className}`}>
      <div
        className={`${currentSize.container} ${currentSize.border} rounded-full animate-spin`}
        style={borderStyle}
      />
      {showLogo && <LogoIcon />}
    </div>
  );

  if (isModalActive) {
    return (
      <section
        className='fixed inset-0 z-[100] overflow-y-auto transition-opacity duration-300 opacity-100'
        role='dialog'
        aria-modal='true'
      >
        <div className='fixed inset-0 transition-all duration-300 opacity-100' aria-hidden='true' />
        <main className='flex min-h-full items-center justify-center p-4 backdrop-blur-sm z-40 bg-white/40'>
          {spinnerContent}
        </main>
      </section>
    );
  }

  if (fullScreen) {
    return (
      <div className='fixed inset-0 bg-white z-50 flex items-center justify-center'>
        {spinnerContent}
      </div>
    );
  }

  return spinnerContent;
};

export default Spinner;
