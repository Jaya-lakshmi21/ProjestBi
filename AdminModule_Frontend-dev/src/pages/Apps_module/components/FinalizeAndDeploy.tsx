import React, { useState } from 'react';
import Button from '@components/global/Button';
import Modal from '@components/global/Modal';
import Spinner from '@/components/global/Spinner';

interface FinalizeAndDeployProps {
  formData: any;
  onEditStep: (stepIndex: number) => void;
  onSubmit: () => Promise<any>; // Updated to return a promise
  isSubmitting?: boolean;
  onInputChange?: (e: React.ChangeEvent<any> | { target: { name: string; value: any } }) => void;
  currentStep?: number;
  onBack?: () => void;
  appCredentials?: {
    appName: string;
    username: string;
    password: string;
  };
}

const FinalizeAndDeploy: React.FC<FinalizeAndDeployProps> = ({
  formData,
  onEditStep,
  onSubmit,
  onInputChange,
  currentStep = 1,
  onBack,
  appCredentials: propAppCredentials,
}) => {
  const [modalState, setModalState] = useState<'closed' | 'loading' | 'success' | 'error'>(
    'closed'
  );
  const [apiCredentials, setApiCredentials] = useState<any>(null);
  const [canClose, setCanClose] = useState(false); // delay close to prevent instant dismissal
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleSubmit = async () => {
    // Prevent double-click
    if (modalState === 'loading') return;

    try {
      // Take full control - set to loading state
      setModalState('loading');
      setCanClose(false);
      setErrorMessage('');

      // Record start time
      const startTime = Date.now();

      // Call the original onSubmit function and wait for it to complete
      const response = await onSubmit();

      // Store credentials from API response
      if (response && response.credentials) {
        setApiCredentials(response.credentials);
      }

      // Calculate remaining time to ensure at least 10 seconds of loading
      const elapsed = Date.now() - startTime;
      const minimumLoadingTime = 10000; // 10 seconds
      const remaining = minimumLoadingTime - elapsed;

      // Wait for remaining time if needed
      if (remaining > 0) {
        await new Promise(resolve => setTimeout(resolve, remaining));
      }

      // Transition to success state
      setModalState('success');
      setCanClose(false);

      // Allow close only after viewing the success message for 3 seconds
      setTimeout(() => setCanClose(true), 3000);
    } catch (error: any) {
      console.error('Error submitting form:', error);

      // Extract error message
      let message = 'Failed to create app. Please try again.';

      if (error?.message) {
        message = error.message;
      } else if (typeof error === 'string') {
        message = error;
      }

      setErrorMessage(message);
      setModalState('error');
      setCanClose(true); // Allow immediate close on error
    }
  };

  const handleCloseModal = () => {
    // Block ALL close attempts during loading or if not ready
    if (modalState === 'loading' || !canClose) return;

    setModalState('closed');
    setCanClose(false);
  };

  // Use credentials from API response, then props, then use exact form data
  const appCredentials = apiCredentials ||
    propAppCredentials || {
      appName: formData.appName || 'My App',
      username: formData.adminEmail || 'admin@example.com',
      password: formData.adminPassword || 'admin123', // This should come from your backend/API response
    };

  return (
    <div className=' bg-white dark:bg-primary-dark rounded-xl shadow p-6 md:p-8'>
      <h2 className='text-2xl font-bold text-main dark:text-white mb-1'>Terms & Conditions</h2>
      <p className='text-gray-600 dark:text-gray-300 mb-6'>
        Please review and accept the terms before completing your app configuration
      </p>
      <div className='space-y-6'>
        {/* App Basics & Admin Access in 2 columns */}
        <div className=' dark:bg-primary-dark-light border border-gray-200 dark:border-dark-border rounded-xl p-6 relative'>
          <div className='flex flex-col md:flex-row gap-4'>
            {/* App Basics Column */}
            <div className='flex-1 min-w-0'>
              <div className='flex justify-between items-start'>
                <div className='flex flex-col gap-4 w-full'>
                  <h3 className='text-sm font-semibold text-primary'>App Basics</h3>
                  <div className='space-y-2'>
                    <div className='flex flex-row justify-between w-full'>
                      <p>
                        <span className='font-medium text-gray-700 dark:text-gray-300'>
                          Categories:
                        </span>{' '}
                        {(formData.categories || []).length > 0
                          ? formData.categories.join(', ')
                          : 'Not specified'}
                      </p>
                      <p>
                        <span className='font-medium text-gray-700 dark:text-gray-300'>
                          Subdomain:
                        </span>{' '}
                        {formData.subdomain || 'Not specified'}
                      </p>
                    </div>

                    <div className='flex flex-row justify-between w-full'>
                      <p>
                        <span className='font-medium text-gray-700 dark:text-gray-300'>Name:</span>{' '}
                        {formData.appName || 'Not specified'}
                      </p>
                      <p>
                        <span className='font-medium text-gray-700 dark:text-gray-300'>
                          Location:
                        </span>{' '}
                        {formData.city && formData.state && formData.country
                          ? `${formData.city}, ${formData.state}, ${formData.country}`
                          : 'Not specified'}
                      </p>
                    </div>

                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Tariff Plans:
                      </span>{' '}
                      {(formData.tariffPlans || []).length > 0
                        ? formData.tariffPlans.join(', ')
                        : 'Not specified'}
                    </p>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={() => onEditStep(0)}
                  className='ml-4 p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors'
                  title='Edit Basics'
                >
                  <svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                    />
                  </svg>
                </button>
              </div>
            </div>
            {/* Admin Access Column */}
            <div className='flex-1 min-w-0'>
              <div className='flex justify-between items-start'>
                <div className='flex flex-col gap-4 w-full'>
                  <h3 className='text-sm font-semibold text-primary'>Admin Access</h3>
                  <div className='space-y-2'>
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>Name:</span>{' '}
                      {formData.adminFirstName && formData.adminLastName
                        ? `${formData.adminFirstName} ${formData.adminLastName}`
                        : 'Not specified'}
                    </p>
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>Email:</span>{' '}
                      {formData.adminEmail || 'Not specified'}
                    </p>
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>Phone:</span>{' '}
                      {formData.adminPhone || 'Not specified'}
                    </p>
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>Role:</span>{' '}
                      {formData.adminRole || 'Not specified'}
                    </p>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={() => onEditStep(1)}
                  className=' p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors'
                  title='Edit Admin'
                >
                  <svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Branding Review */}
        <div className=' dark:bg-primary-dark-light border border-gray-200 dark:border-dark-border rounded-xl p-6 relative'>
          <div className='flex justify-between items-start'>
            <div className='flex flex-col gap-4'>
              <h3 className='text-sm font-semibold text-primary'>Branding</h3>
              <div className='space-y-2'>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>Company:</span>{' '}
                  {formData.companyName || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>Website:</span>{' '}
                  {formData.companyWebsite || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>
                    Contact Email:
                  </span>{' '}
                  {formData.contactEmail || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>
                    Contact Phone:
                  </span>{' '}
                  {formData.contactPhone || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>
                    App Description:
                  </span>{' '}
                  {formData.appDescription || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>Timezone:</span>{' '}
                  {formData.timezone || 'Not specified'}
                </p>
                <p>
                  <span className='font-medium text-gray-700 dark:text-gray-300'>Currency:</span>{' '}
                  {formData.currency || 'Not specified'}
                </p>

                {/* Custom Colors Section */}
                <div className='mt-4'>
                  <p className='font-medium text-gray-700 dark:text-gray-300 mb-2'>
                    Custom Colors:
                  </p>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-2'>
                    {/* Main Page Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Page Background:
                      </span>
                      {formData.colorPrimaryBg ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryBg }}
                          />
                          {formData.colorPrimaryBg}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Card/Panel Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Card/Panel Background:
                      </span>
                      {formData.colorPrimaryBgLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryBgLight }}
                          />
                          {formData.colorPrimaryBgLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Section Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Section Background:
                      </span>
                      {formData.colorPrimaryLightest ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryLightest }}
                          />
                          {formData.colorPrimaryLightest}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Success Button Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Success Button Background:
                      </span>
                      {formData.colorSecondary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorSecondary }}
                          />
                          {formData.colorSecondary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Success Button Hover */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Success Button Hover:
                      </span>
                      {formData.colorSecondaryLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorSecondaryLight }}
                          />
                          {formData.colorSecondaryLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Success State Highlight */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Success State Highlight:
                      </span>
                      {formData.colorSecondaryPositive ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorSecondaryPositive }}
                          />
                          {formData.colorSecondaryPositive}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Success State Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Success State Background:
                      </span>
                      {formData.colorSecondaryPositiveLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorSecondaryPositiveLight }}
                          />
                          {formData.colorSecondaryPositiveLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Main Text Color */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Text Color:
                      </span>
                      {formData.colorTextPrimary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorTextPrimary }}
                          />
                          {formData.colorTextPrimary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Description Text Color */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Description Text Color:
                      </span>
                      {formData.colorTextSecondary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorTextSecondary }}
                          />
                          {formData.colorTextSecondary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Card/Section Border */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Card/Section Border:
                      </span>
                      {formData.colorPrimaryBorder ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryBorder }}
                          />
                          {formData.colorPrimaryBorder}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Warning/Alert Icon */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Warning/Alert Icon:
                      </span>
                      {formData.colorWarning ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorWarning }}
                          />
                          {formData.colorWarning}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Warning/Alert Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Warning/Alert Background:
                      </span>
                      {formData.colorWarningAlt ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorWarningAlt }}
                          />
                          {formData.colorWarningAlt}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Warning/Alert Highlight */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Warning/Alert Highlight:
                      </span>
                      {formData.colorWarningLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorWarningLight }}
                          />
                          {formData.colorWarningLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Error/Remove Button */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Error/Remove Button:
                      </span>
                      {formData.colorDanger ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDanger }}
                          />
                          {formData.colorDanger}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Error/Remove Hover */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Error/Remove Hover:
                      </span>
                      {formData.colorDangerAlt ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDangerAlt }}
                          />
                          {formData.colorDangerAlt}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Error/Remove Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Error/Remove Background:
                      </span>
                      {formData.colorDangerLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDangerLight }}
                          />
                          {formData.colorDangerLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Info/Notification Icon */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Info/Notification Icon:
                      </span>
                      {formData.colorInfo ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorInfo }}
                          />
                          {formData.colorInfo}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Neutral Text */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Neutral Text:
                      </span>
                      {formData.colorNeutralDark ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorNeutralDark }}
                          />
                          {formData.colorNeutralDark}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Neutral Subtext */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Neutral Subtext:
                      </span>
                      {formData.colorNeutralDarker ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorNeutralDarker }}
                          />
                          {formData.colorNeutralDarker}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Page/Panel Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Page/Panel Background:
                      </span>
                      {formData.colorNeutralLightest ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorNeutralLightest }}
                          />
                          {formData.colorNeutralLightest}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Highlight/Selection Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Highlight/Selection Background:
                      </span>
                      {formData.colorAccentLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorAccentLight }}
                          />
                          {formData.colorAccentLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Card Shadow */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Card Shadow:
                      </span>
                      {formData.colorShadowPrimary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorShadowPrimary }}
                          />
                          {formData.colorShadowPrimary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Panel Shadow */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Panel Shadow:
                      </span>
                      {formData.colorShadowSecondary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorShadowSecondary }}
                          />
                          {formData.colorShadowSecondary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Main Background (Dark Mode) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Background (Dark Mode):
                      </span>
                      {formData.colorPrimaryDark ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryDark }}
                          />
                          {formData.colorPrimaryDark}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Card/Panel Background (Dark) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Card/Panel Background (Dark):
                      </span>
                      {formData.colorPrimaryDarkLight ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorPrimaryDarkLight }}
                          />
                          {formData.colorPrimaryDarkLight}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Main Text (Dark) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Text (Dark):
                      </span>
                      {formData.colorDarkPrimary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDarkPrimary }}
                          />
                          {formData.colorDarkPrimary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Subtext (Dark) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Subtext (Dark):
                      </span>
                      {formData.colorDarkSecondary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDarkSecondary }}
                          />
                          {formData.colorDarkSecondary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Border (Dark Mode) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Border (Dark Mode):
                      </span>
                      {formData.colorDarkBorder ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ backgroundColor: formData.colorDarkBorder }}
                          />
                          {formData.colorDarkBorder}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Main Gradient Background */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Gradient Background:
                      </span>
                      {formData.colorPrimaryGradient ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ background: formData.colorPrimaryGradient }}
                          />
                          {formData.colorPrimaryGradient}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Main Gradient (Dark) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Main Gradient (Dark):
                      </span>
                      {formData.colorPrimaryDarkGradient ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ background: formData.colorPrimaryDarkGradient }}
                          />
                          {formData.colorPrimaryDarkGradient}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Panel Gradient (Dark) */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Panel Gradient (Dark):
                      </span>
                      {formData.colorGradientSecondary ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ background: formData.colorGradientSecondary }}
                          />
                          {formData.colorGradientSecondary}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {/* Statistics Icon Gradient */}
                    <p>
                      <span className='font-medium text-gray-700 dark:text-gray-300'>
                        Statistics Icon Gradient:
                      </span>
                      {formData.colorStatIconGradient ? (
                        <span className='inline-flex items-center gap-2 ml-2 px-2 py-1 bg-white dark:bg-primary-dark border border-gray-300 dark:border-dark-border rounded text-sm font-mono'>
                          <div
                            className='w-4 h-4 rounded border border-gray-300 dark:border-dark-border'
                            style={{ background: formData.colorStatIconGradient }}
                          />
                          {formData.colorStatIconGradient}
                        </span>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <button
              type='button'
              onClick={() => onEditStep(2)}
              className='ml-4 p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors'
              title='Edit Branding'
            >
              <svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Modules Review */}
        <div className='dark:bg-primary-dark-light border border-gray-200 dark:border-dark-border rounded-xl p-6 relative'>
          <div className='flex justify-between items-start'>
            <div className='flex flex-col gap-4 w-full'>
              <h3 className='text-sm font-semibold text-primary'>Modules</h3>
              <div className='space-y-2'>
                {(formData.modules || []).length > 0 ? (
                  (() => {
                    // Define parent-child relationships
                    const parentChildMap: Record<string, string[]> = {
                      dashboard: ['consumer_dashboard', 'dtr_dashboard'],
                      bills: ['prepaid', 'postpaid'],
                    };

                    // Process modules for display

                    // Helper: check if a module is a parent
                    const isParent = (module: string) => parentChildMap[module] !== undefined;

                    // Helper: check if a module is a child
                    const isChild = (module: string) => {
                      return Object.values(parentChildMap).some(children =>
                        children.includes(module)
                      );
                    };

                    // Helper: get parent of a child module
                    const getParent = (childModule: string) => {
                      for (const [parent, children] of Object.entries(parentChildMap)) {
                        if (children.includes(childModule)) return parent;
                      }
                      return null;
                    };

                    // Helper: get children of a parent module
                    const getChildren = (parentModule: string) =>
                      parentChildMap[parentModule] || [];

                    // Filter out children from top-level list if their parent is selected
                    const mainModules = (formData.modules || []).filter((module: string) => {
                      if (isChild(module)) {
                        const parent = getParent(module);
                        const shouldInclude = parent ? !formData.modules.includes(parent) : true;
                        return shouldInclude;
                      }
                      return true;
                    });

                    return (
                      <div className='space-y-1'>
                        {mainModules.map((module: string, index: number) => {
                          if (isParent(module)) {
                            const children = getChildren(module);
                            const selectedChildren = children.filter(child =>
                              formData.modules.includes(child)
                            );

                            return (
                              <div key={index}>
                                <div className='font-medium text-gray-700 dark:text-gray-300'>
                                  {module.charAt(0).toUpperCase() +
                                    module.slice(1).replace(/_/g, ' ')}
                                </div>
                                {/* Show sub-menus if selected */}
                                {selectedChildren.length > 0 && (
                                  <div className='ml-6 space-y-1'>
                                    {selectedChildren.map((child: string, childIndex: number) => (
                                      <div key={childIndex} className='flex items-center gap-2'>
                                        <span className='text-xs text-gray-500'>└─</span>
                                        <span className='text-sm text-gray-700 dark:text-gray-300'>
                                          {child.charAt(0).toUpperCase() +
                                            child.slice(1).replace(/_/g, ' ')}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          // Show child modules as main menu if their parent is not selected
                          if (isChild(module)) {
                            return (
                              <div key={index} className='text-sm text-gray-700 dark:text-gray-300'>
                                {module.charAt(0).toUpperCase() +
                                  module.slice(1).replace(/_/g, ' ')}
                              </div>
                            );
                          }

                          // Show other modules as main menu
                          return (
                            <div key={index} className='text-sm text-gray-700 dark:text-gray-300'>
                              {module.charAt(0).toUpperCase() + module.slice(1).replace(/_/g, ' ')}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()
                ) : (
                  <p className='text-gray-500'>No modules selected</p>
                )}
              </div>
            </div>

            <button
              type='button'
              onClick={() => onEditStep(3)}
              className='ml-4 p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors'
              title='Edit Modules'
            >
              <svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Terms & Conditions */}
        <div className='dark:bg-primary-dark-light border border-gray-200 dark:border-dark-border rounded-xl p-6'>
          <h3 className='text-sm font-semibold text-primary'>Terms & Conditions</h3>
          <div>
            <label className='flex items-center gap-2 text-sm font-medium text-main dark:text-white'>
              <input
                type='checkbox'
                name='termsAccepted'
                checked={formData.termsAccepted}
                onChange={onInputChange}
                className='w-4 h-4 accent-primary border-gray-300 dark:border-dark-border'
              />
              I accept the Terms & Conditions and Privacy Policy{' '}
              <span className='text-error'>*</span>
            </label>
            <p className='text-xs text-gray-500 mt-2'>
              By checking this box, you agree to our terms of service and privacy policy.
            </p>
          </div>
        </div>

        {/* Complete Configuration Button */}
        <div className='flex justify-between items-center pt-6'>
          {currentStep > 1 && <Button label='Previous' variant='secondary' onClick={onBack} />}
          <div className='ml-auto'>
            <Button
              label={modalState === 'loading' ? 'Completing...' : 'Complete Configuration'}
              variant='primary'
              onClick={handleSubmit}
              disabled={modalState === 'loading'}
            />
          </div>
        </div>
      </div>

      {/* Combined Loading, Success, and Error Modal */}
      <Modal
        isOpen={modalState === 'loading' || modalState === 'success' || modalState === 'error'}
        onClose={handleCloseModal} // Blocked during loading + by canClose guard
        showCloseIcon={false} // Never show built-in close - we show custom one only when ready
        backdropClosable={false} // Completely disable backdrop clicks
        size='md'
        className='border-0'
      >
        {modalState === 'loading' ? (
          // Loading Content
          <div className='text-center min-h-[200px] gap-2 flex flex-col justify-center items-center'>
            <Spinner size='md' />
            {/* Loading Message */}
            <h3 className='text-lg font-bold text-gray-900'>Generating your App</h3>
            {/* Subtitle */}
            <p className='text-gray-600 text-base'>
              Please wait while configuration is in progress
            </p>
          </div>
        ) : modalState === 'error' ? (
          // Error Content
          <div className='relative text-center flex flex-col gap-4 p-4'>
            {/* Custom Close Button - always show for errors */}
            {canClose && (
              <button
                onClick={handleCloseModal}
                className='absolute top-0 right-0 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-all duration-300 hover:scale-110 z-10'
                aria-label='Close modal'
              >
                <svg
                  className='w-4 h-4 text-gray-600'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M6 18L18 6M6 6l12 12'
                  />
                </svg>
              </button>
            )}

            {/* Error Icon */}
            <div className='mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center m-2'>
              <svg
                className='w-8 h-8 text-red-600'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M6 18L18 6M6 6l12 12'
                />
              </svg>
            </div>

            {/* Error Title */}
            <h2 className='text-2xl font-bold text-gray-900'>App Creation Failed</h2>

            {/* Error Message */}
            <div className='bg-red-50 border border-red-200 rounded-xl p-4'>
              <p className='text-red-800 text-sm'>{errorMessage}</p>
            </div>

            {/* Helpful Tips */}
            <div className='bg-gray-50 rounded-xl p-4 text-left'>
              <h3 className='font-semibold text-gray-900 mb-2'>Troubleshooting Tips:</h3>
              <ul className='text-sm text-gray-700 space-y-1 list-disc list-inside'>
                <li>Check if the backend server is running</li>
                <li>Verify all required fields are filled correctly</li>
                <li>Check browser console for detailed error logs</li>
                <li>Ensure you have a stable internet connection</li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className='flex gap-2 justify-center w-full'>
              <Button label='Close' variant='secondary' onClick={handleCloseModal} />
              <Button
                label='Try Again'
                variant='primary'
                onClick={() => {
                  setModalState('closed');
                  handleSubmit();
                }}
              />
            </div>
          </div>
        ) : modalState === 'success' ? (
          // Success Content
          <div className='relative text-center flex flex-col gap-4'>
            {/* Custom Close Button - Top Right - only show after delay */}
            {canClose && (
              <button
                onClick={handleCloseModal}
                className='absolute top-0 right-0 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-all duration-300 hover:scale-110 z-10'
                aria-label='Close modal'
              >
                <svg
                  className='w-4 h-4 text-gray-600'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M6 18L18 6M6 6l12 12'
                  />
                </svg>
              </button>
            )}

            {/* Success Icon */}
            <div className='mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center m-2'>
              <svg
                className='w-8 h-8 text-green-600'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M5 13l4 4L19 7'
                />
              </svg>
            </div>

            {/* Success Title */}
            <h2 className='text-3xl font-bold text-gray-900'>
              Your App has been successfully created!
            </h2>

            {/* App Details */}
            <div className='bg-gray-50 bg-opacity-80 rounded-xl p-4 flex flex-col gap-4'>
              <div>
                <h2 className='font-bold text-left'>Your Login Details</h2>
              </div>

              <div className='text-left flex flex-col gap-2'>
                <div className='flex gap-2 items-center'>
                  <h3 className='text-main'>App Name:</h3>
                  <span className='text-gray-900'>{appCredentials.appName}</span>
                </div>

                <div className='flex gap-2 items-center'>
                  <h3 className='text-main'>Username:</h3>
                  <span className='text-gray-900'>{appCredentials.username}</span>
                </div>

                <div className='flex gap-2 items-center'>
                  <h3 className='text-main'>Password:</h3>
                  <span className='text-gray-900'>{appCredentials.password}</span>
                </div>
              </div>
            </div>

            {/* Action Button */}
            <div className='flex justify-center w-full'>
              <Button
                label='Login Here'
                variant='primary'
                onClick={() => {
                  const webUrl = `${appCredentials.subdomain || formData.subdomain}`;
                  window.open(webUrl, '_blank');
                }}
              />
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default FinalizeAndDeploy;