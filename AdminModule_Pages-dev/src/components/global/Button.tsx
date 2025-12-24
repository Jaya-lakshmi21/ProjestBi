import React, { useEffect } from 'react';
import VersionManager from '@/utils/VersionController';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  variant?:
    | 'primary'
    | 'secondary'
    | 'outline'
    | 'outlineSecondary'
    | 'primarysmall'
    | 'danger'
    | 'warning'
    | 'test'
    | 'asset'
    | 'success';
  size?: 'small' | 'medium' | 'large';
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  version?: string;
}

const Button = React.memo<ButtonProps>(
  ({
    label,
    onClick,
    disabled = false,
    variant = 'primary',
    size = 'medium',
    loading = false,
    className,
    children,
    icon,
    type = 'button',
    version: versionProp,
    ...props
  }) => {
    // Store component version from backend (using VersionManager)
    useEffect(() => {
      const componentName = "button-component";
      const versionManager = VersionManager.getInstance();
      
      const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
      versionManager.registerComponent(componentName, versionToStore);
    }, [versionProp]);

    /** Base classes */
    const baseClasses =
      'font-manrope whitespace-nowrap font-bold rounded-full cursor-pointer transition-all duration-300 ease-in-out flex justify-center items-center gap-2 border-1 w-fit disabled:cursor-not-allowed disabled:opacity-50';

    /** Size classes */
    const sizeClasses: Record<string, string> = {
      small: 'h-8 px-4 text-sm font-semibold',
      medium: 'h-11 px-8 text-base',
      large: 'h-14 px-10 text-lg',
    };

    /** Variant classes */
    const variantClasses: Record<string, string> = {
      primary:
        'bg-secondary text-white border-2 border-secondary hover:text-secondary hover:bg-transparent hover:border-secondary',
      secondary:
        'bg-primary text-white border-2 border-primary hover:text-primary hover:bg-transparent hover:border-primary',
      outline:
        'bg-background-secondary text-primary border border-background-secondary hover:bg-transparent ',
      outlineSecondary:
        'bg-transparent text-primary border-2 border-primary-border hover:bg-primary hover:text-white hover:border-text-secondary',
      primarysmall: 'bg-primary text-white border-2 border-primary h-8',
      danger:
        'bg-danger text-white border-2 border-danger hover:bg-transparent hover:border-danger-alt hover:text-danger active:bg-danger',
      warning:
        'bg-warning text-white border-2 border-warning hover:bg-white hover:text-warning  hover:border-warning',
      test: 'bg-primary-lightest text-secondary border-2 border-white hover:bg-secondary hover:text-white hover:border-secondary',
      asset:
        'bg-primary-lightest text-secondary border-2 border-primary-lightest hover:bg-white hover:text-secondary',
      success:
        'bg-secondary text-white border-2 border-secondary hover:bg-white hover:text-secondary',
    };

    /** Loading state */
    const loadingClasses = loading
      ? "relative text-transparent after:content-[''] after:absolute after:w-4 after:h-4 after:border-2 after:border-transparent after:border-t-current after:rounded-full after:animate-spin"
      : '';

    /** Final composed classes */
    const allClasses = [
      baseClasses,
      sizeClasses[size],
      variantClasses[variant],
      loadingClasses,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    const isDisabled = disabled || loading;

    return (
      <button type={type} className={allClasses} onClick={onClick} disabled={isDisabled} {...props}>
        {loading ? (
          <span className='sr-only'>Loading...</span>
        ) : (
          <>
            {icon && <span className='flex justify-center items-center min-w-6'>{icon}</span>}
            {children || label}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
