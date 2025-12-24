import React from 'react';
import { Squircle } from '@squircle-js/react';
import ColoredIcon from '@/components/global/ColoredIcon';

export type UserRole = 'superadmin' | 'admin' | 'commercial' | 'residential';

interface RoleTileProps {
  role: UserRole;
  selected: boolean;
  onSelect: (role: UserRole) => void;
  disabled?: boolean;
}

interface RoleSelectionContainerProps {
  onSuperAdminSelect?: () => void;
  onAdminSelect?: () => void;
  onCommercialSelect?: () => void;
  onResidentialSelect?: () => void;
  selectedRole?:
    | 'super-admin'
    | 'admin'
    | 'superadmin'
    | 'Commercial'
    | 'Residential'
    | 'commercial'
    | 'residential'
    | string;
  className?: string;
  fullScreen?: boolean;
  logoIcon?: string;
  logoIconAlt?: string;
  logoIconColor?: string;
  logoIconClassName?: string;
  logoText?: string;
  logoTextClassName?: string;
  welcomeMessage?: string;
  welcomeMessageClassName?: string;
  containerClassName?: string;
  cardsContainerClassName?: string;
}

const roleConfig = {
  superadmin: {
    icon: 'icons/shield.svg',
    iconColor: '#000000',
    title: 'Super Admin',
    description: 'Full access to all data across Commercial & Residential',
    accentClass: 'tile-superadmin',
    iconBg: 'bg-superadmin/10',
    textColor: 'text-superadmin',
    checkBg: 'bg-superadmin',
  },
  admin: {
    icon: 'icons/admin.svg',
    iconColor: '#000000',
    title: 'Admin',
    description: 'Full access to all data across Commercial & Residential',
    accentClass: 'tile-admin',
    iconBg: 'bg-admin/10',
    textColor: 'text-admin',
    checkBg: 'bg-admin',
  },
  commercial: {
    icon: 'icons/shield.svg',
    iconColor: '#000000',
    title: 'Commercial',
    description: 'Manage Commercial dashboard and data',
    accentClass: 'tile-commercial',
    iconBg: 'bg-commercial/10',
    textColor: 'text-commercial',
    checkBg: 'bg-commercial',
  },
  residential: {
    icon: 'icons/admin.svg',
    iconColor: '#000000',
    title: 'Residential',
    description: 'Manage Residential dashboard and data',
    accentClass: 'tile-residential',
    iconBg: 'bg-residential/10',
    textColor: 'text-residential',
    checkBg: 'bg-residential',
  },
};

export function RoleTile({ role, selected, onSelect, disabled = false }: RoleTileProps) {
  const config = roleConfig[role];

  if (!config) {
    console.error(`Invalid role: ${role}. Valid roles are: ${Object.keys(roleConfig).join(', ')}`);
    return null;
  }

  return (
    <div
      className={`relative w-full ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      style={{ filter: 'drop-shadow(0px 2px 2px var(--color-shadow-primary))' }}
    >
      <Squircle
        cornerRadius={24}
        cornerSmoothing={1}
        className={`relative w-full min-h-[140px] bg-white dark:bg-primary-dark p-5 text-left transition-all duration-200 ${
          disabled ? '' : 'hover:shadow-lg'
        } ${config.accentClass} ${selected ? 'selected' : ''} ${disabled ? 'opacity-50' : ''}`}
        onClick={() => !disabled && onSelect(role)}
      >
        {/* Selection indicator */}
        <div
          className={`absolute right-4 top-4 h-6 w-6 rounded-full transition-all duration-200 ${
            selected ? '' : 'bg-gray-300 dark:bg-gray-600'
          }`}
          style={selected ? { backgroundColor: 'rgba(22, 59, 124, 1)', zIndex: 10 } : undefined}
        />

        {/* Content */}
        <div className='flex items-start gap-4'>
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors bg-stat-icon-gradient`}
          >
            <ColoredIcon
              src={config.icon}
              alt={config.title}
              className='h-6 w-6'
              lightModeColor={config.iconColor}
              darkModeColor={config.iconColor}
            />
          </div>

          <div className='min-w-0 flex-1 pt-1'>
            <h3 className='text-base font-semibold text-text-primary dark:text-white'>
              {config.title}
            </h3>
            <p className='mt-0.5 text-sm text-text-secondary dark:text-text-tertiary leading-relaxed'>
              {config.description}
            </p>
          </div>
        </div>

        {/* CTA hint */}
        <div
          className={`mt-4 flex items-center gap-1.5 text-sm font-medium transition-colors ${
            selected ? config.textColor : 'text-text-secondary dark:text-text-tertiary'
          }`}
        >
          <span>Continue as {config.title}</span>
          <span className='text-lg'>&gt;</span>
        </div>
      </Squircle>
    </div>
  );
}

const RoleSelection: React.FC<RoleSelectionContainerProps> = ({
  onSuperAdminSelect,
  onAdminSelect,
  onCommercialSelect,
  onResidentialSelect,
  selectedRole,
  className = '',
  fullScreen = true,
  logoIcon = 'icons/padlock.svg',
  logoIconAlt = 'Gate Icon',
  logoIconColor = '#22c55e',
  logoIconClassName = 'w-8 h-8',
  logoText = 'My-Gate',
  logoTextClassName = 'text-2xl font-bold text-text-primary dark:text-white',
  welcomeMessage = 'Welcome back — select your role',
  welcomeMessageClassName = 'text-3xl font-bold text-text-primary dark:text-white mb-8 text-center',
  containerClassName = 'bg-background-secondary dark:bg-primary-dark p-4',
  cardsContainerClassName = 'w-full max-w-xl grid grid-cols-1 md:grid-cols-2 gap-4',
}) => {
  // Normalize role value (handle both 'super-admin' and 'superadmin')
  const normalizedRole = selectedRole === 'super-admin' ? 'superadmin' : selectedRole;

  // Check if admin is selected to show Commercial/Residential cards
  const isAdminSelected = selectedRole === 'admin' || normalizedRole === 'admin';

  // Normalize Commercial/Residential values
  const normalizedSubRole =
    selectedRole === 'Commercial'
      ? 'commercial'
      : selectedRole === 'Residential'
        ? 'residential'
        : normalizedRole === 'commercial' || normalizedRole === 'residential'
          ? normalizedRole
          : undefined;

  const handleSuperAdminSelect = () => {
    onSuperAdminSelect?.();
  };

  const handleAdminSelect = () => {
    onAdminSelect?.();
  };

  const handleCommercialSelect = () => {
    onCommercialSelect?.();
  };

  const handleResidentialSelect = () => {
    onResidentialSelect?.();
  };

  return (
    <div
      className={`flex flex-col items-center justify-center w-full ${
        fullScreen ? 'min-h-screen' : 'min-h-full'
      } ${containerClassName} ${className}`}
    >
      <div className='mb-8'>
        <div className='flex items-center justify-center gap-2 mb-2'>
          <ColoredIcon
            src={logoIcon}
            alt={logoIconAlt}
            className={logoIconClassName}
            lightModeColor={logoIconColor}
            darkModeColor={logoIconColor}
          />
          <span className={logoTextClassName}>{logoText}</span>
        </div>
      </div>

      <h1 className={welcomeMessageClassName}>{welcomeMessage}</h1>

      <div className={cardsContainerClassName}>
        {isAdminSelected ? (
          <>
            <RoleTile
              role='commercial'
              selected={normalizedSubRole === 'commercial'}
              onSelect={handleCommercialSelect}
            />
            <RoleTile
              role='residential'
              selected={normalizedSubRole === 'residential'}
              onSelect={handleResidentialSelect}
            />
          </>
        ) : (
          <>
            <RoleTile
              role='superadmin'
              selected={normalizedRole === 'superadmin' || selectedRole === 'super-admin'}
              onSelect={handleSuperAdminSelect}
            />
            <RoleTile
              role='admin'
              selected={selectedRole === 'admin'}
              onSelect={handleAdminSelect}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default RoleSelection;
