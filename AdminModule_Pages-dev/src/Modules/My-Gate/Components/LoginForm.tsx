import React, { useState } from 'react';
import InputText from '@/components/global/InputText';
import Button from '@/components/global/Button';
import Logo from '@/components/global/Logo';

interface LoginFormProps {
  onSubmit?: (data: { email: string; password: string }) => void;
  onForgotPassword?: () => void;
  onForgotPasswordSubmit?: (email: string) => void;
  onContactSupport?: () => void;
  loading?: boolean;
  forgotPasswordLoading?: boolean;
  error?: string;
  successMessage?: string;
}

const LoginForm: React.FC<LoginFormProps> = ({
  onSubmit,
  onForgotPassword,
  onForgotPasswordSubmit,
  onContactSupport,
  loading = false,
  forgotPasswordLoading = false,
  error,
  successMessage,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.({ email, password });
  };

  const handleForgotPasswordClick = () => {
    setShowForgotPassword(true);
    onForgotPassword?.();
  };

  const handleBackToLogin = () => {
    setShowForgotPassword(false);
    setForgotPasswordEmail('');
  };

  const handleForgotPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotPasswordEmail && onForgotPasswordSubmit) {
      onForgotPasswordSubmit(forgotPasswordEmail);
    }
  };

  if (showForgotPassword) {
    return (
      <div className='w-full max-w-md mx-auto bg-white dark:bg-primary-dark p-8 rounded-lg font-manrope'>
        <div className='flex flex-col gap-6'>
          <div className='flex justify-center mb-2'>
            <Logo width={56} />
          </div>
          <div className='flex flex-col gap-2'>
            <h1 className='text-2xl font-bold text-text-primary dark:text-white font-manrope'>
              Reset your password
            </h1>
            <p className='text-sm text-text-secondary dark:text-neutral font-manrope'>
              Enter your email address and we'll send you a link to reset your password.
            </p>
          </div>

          {error && (
            <div className='p-3 rounded-lg bg-danger-light dark:bg-danger/20 border border-danger dark:border-danger/50 font-manrope'>
              <p className='text-sm text-danger dark:text-danger-alt font-manrope'>{error}</p>
            </div>
          )}

          {successMessage && (
            <div className='p-3 rounded-lg bg-success-light dark:bg-success/20 border border-success dark:border-success/50 font-manrope'>
              <p className='text-sm text-success dark:text-success font-manrope'>
                {successMessage}
              </p>
            </div>
          )}

          <form onSubmit={handleForgotPasswordSubmit} className='flex flex-col gap-6'>
            <InputText
              type='email'
              label='Email address'
              placeholder='you@company.com'
              value={forgotPasswordEmail}
              onChange={e => setForgotPasswordEmail(e.target.value)}
              required
              name='forgotPasswordEmail'
              id='forgotPasswordEmail'
            />

            <div className='flex flex-col gap-3'>
              <Button
                type='submit'
                label='Send reset link'
                variant='primary'
                size='large'
                loading={forgotPasswordLoading}
                className='w-full'
              />

              <button
                type='button'
                onClick={handleBackToLogin}
                className='text-sm text-text-secondary dark:text-neutral hover:text-primary transition-colors cursor-pointer text-center font-manrope'
              >
                Back to login
              </button>
            </div>
          </form>

          <div className='text-center'>
            <p className='text-sm text-text-secondary dark:text-neutral font-manrope'>
              Need help?{' '}
              <button
                type='button'
                onClick={onContactSupport}
                className='font-semibold text-primary dark:text-white hover:text-primary-light transition-colors cursor-pointer font-manrope'
              >
                Contact support
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='w-full max-w-md mx-auto bg-white dark:bg-primary-dark p-8 rounded-lg font-manrope'>
      <div className='flex flex-col gap-6'>
        <div className='flex justify-center mb-2'>
          <Logo width={56} />
        </div>
        <div className='flex flex-col gap-2'>
          <h1 className='text-2xl font-bold text-text-primary dark:text-white font-manrope'>
            Sign in to your account
          </h1>
          <p className='text-sm text-text-secondary dark:text-neutral font-manrope'>
            Select a role to continue
          </p>
        </div>

        {error && (
          <div className='p-3 rounded-lg bg-danger-light dark:bg-danger/20 border border-danger dark:border-danger/50 font-manrope'>
            <p className='text-sm text-danger dark:text-danger-alt font-manrope'>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className='flex flex-col gap-6'>
          <InputText
            type='email'
            label='Email address'
            placeholder='you@company.com'
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            name='email'
            id='email'
          />

          <div className='flex flex-col gap-2'>
            <div className='flex items-center justify-between mb-1'>
              <label
                htmlFor='password'
                className='block text-sm font-medium text-text-primary dark:text-white font-manrope'
              >
                Password
              </label>
              <button
                type='button'
                onClick={handleForgotPasswordClick}
                className='text-sm text-text-secondary dark:text-neutral hover:text-primary transition-colors cursor-pointer font-manrope'
              >
                Forgot password?
              </button>
            </div>
            <div className='relative'>
              <input
                type={showPassword ? 'text' : 'password'}
                id='password'
                name='password'
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder='Enter your password'
                required
                className='w-full text-text-primary dark:text-white px-4 py-3 rounded-full border border-primary-border dark:border-dark-border text-sm font-light bg-white dark:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary placeholder-neutral dark:placeholder-neutral placeholder:font-normal disabled:opacity-50 disabled:cursor-not-allowed pr-12 font-manrope'
              />
              <button
                type='button'
                tabIndex={-1}
                onClick={() => setShowPassword(!showPassword)}
                className='absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 text-neutral hover:text-primary transition-colors'
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg className='w-5 h-5' fill='currentColor' viewBox='0 0 512 512'>
                    <g id='Layer_16' data-name='Layer 16'>
                      <path d='m419.72 419.72-327.46-327.45-.07-.08a19 19 0 0 0 -26.78 27l28.67 28.67a332.64 332.64 0 0 0 -88.19 89 34.22 34.22 0 0 0 0 38.38c59.97 88.76 155.04 140.76 250.11 140.11a271.6 271.6 0 0 0 90.46-15.16l46.41 46.41a19 19 0 0 0 26.94-26.79zm-163.72-55.98a107.78 107.78 0 0 1 -98.17-152.18l29.95 29.95a69.75 69.75 0 0 0 82.71 82.71l29.95 29.95a107.23 107.23 0 0 1 -44.44 9.57z' />
                      <path d='m506.11 236.81c-59.97-88.81-155.04-140.81-250.11-140.16a271.6 271.6 0 0 0 -90.46 15.16l46 46a107.78 107.78 0 0 1 142.63 142.63l63.74 63.74a332.49 332.49 0 0 0 88.2-89 34.22 34.22 0 0 0 0-38.37z' />
                      <path d='m256 186.26a69.91 69.74 0 0 0 -14.49 1.52l82.71 82.7a69.74 69.74 0 0 0 -68.22-84.22z' />
                    </g>
                  </svg>
                ) : (
                  <svg className='w-5 h-5' fill='currentColor' viewBox='0 0 519.643 519.643'>
                    <circle cx='259.823' cy='259.866' r='80' />
                    <path d='m511.673 237.706c-61.494-74.31-154.579-145.84-251.85-145.84-97.29 0-190.397 71.58-251.85 145.84-10.63 12.84-10.63 31.48 0 44.32 15.45 18.67 47.84 54.71 91.1 86.2 108.949 79.312 212.311 79.487 321.5 0 43.26-31.49 75.65-67.53 91.1-86.2 10.599-12.815 10.654-31.438 0-44.32zm-251.85-89.84c61.76 0 112 50.24 112 112s-50.24 112-112 112-112-50.24-112-112 50.24-112 112-112z' />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <Button
            type='submit'
            label='Select a role to continue'
            variant='primary'
            size='large'
            loading={loading}
            className='w-full'
          />
        </form>

        <div className='text-center'>
          <p className='text-sm text-text-secondary dark:text-neutral font-manrope'>
            Need help?{' '}
            <button
              type='button'
              onClick={onContactSupport}
              className='font-semibold text-primary dark:text-white hover:text-primary-light transition-colors cursor-pointer font-manrope'
            >
              Contact support
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
