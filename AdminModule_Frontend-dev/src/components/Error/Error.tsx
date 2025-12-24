import React, { useState, useEffect } from 'react';
import { Squircle } from '@squircle-js/react';

interface ErrorProps {
  error?: boolean | string | null;
  title?: string;
  message?: boolean | string | null;
  visibleErrors?: string[];
  totalErrors?: number;
  onRetry?: () => void;
  onClick?: () => void;
  onClose?: () => void;
  showRetry?: boolean;
  className?: string;
  maxVisibleErrors?: number;
  failedApis?: Array<{
    id: string;
    name: string;
    retryFunction: () => Promise<void>;
    errorMessage: string;
  }>;
  onRetrySpecific?: (apiId: string) => void;
}

const Error: React.FC<ErrorProps> = ({
  error,
  message,
  visibleErrors,
  onRetry,
  onClick,
  showRetry = true,
  className = '',
  maxVisibleErrors = 3,
  failedApis = [],
  onRetrySpecific,
}) => {
  const [currentErrorIndex, setCurrentErrorIndex] = useState(0);
  const [internalErrors, setInternalErrors] = useState<string[]>([]);

  useEffect(() => {
    if (visibleErrors) {
      setInternalErrors(visibleErrors);
    }
  }, [visibleErrors]);

  const visibleErrorSlice = internalErrors.slice(
    currentErrorIndex,
    currentErrorIndex + maxVisibleErrors
  );
  const hasMultipleErrors = internalErrors.length > 1;

  useEffect(() => {
    setCurrentErrorIndex(0);
  }, [internalErrors.length]);

  if (!error && !message && (!visibleErrors || visibleErrors.length === 0)) {
    return null;
  }

  const handleRemoveError = (indexToRemove: number) => {
    const newErrors = internalErrors.filter((_, index) => index !== indexToRemove);
    setInternalErrors(newErrors);
    if (currentErrorIndex >= newErrors.length && currentErrorIndex > 0) {
      setCurrentErrorIndex(prev => Math.max(0, prev - 1));
    }
  };

  const handleRetrySpecific = (apiId: string) => {
    if (onRetrySpecific) {
      onRetrySpecific(apiId);
    }
  };

  return (
    <section className={`relative ${className}`} role='alert' aria-live='polite' aria-atomic='true'>
      <div className='relative'>
        {hasMultipleErrors &&
          visibleErrorSlice.slice(1).map((_, index) => {
            const cardIndex = index + 1;
            const offset = cardIndex * 3;
            return (
              <Squircle
                cornerRadius={20}
                cornerSmoothing={1}
                className='absolute border border-red-200 bg-red-50 opacity-40'
                key={`background-${cardIndex}`}
                style={{
                  top: `-${offset}px`,
                  left: `${offset}px`,
                  right: `${offset}px`,
                  bottom: `${offset}px`,
                  zIndex: 5 - cardIndex,
                }}
              ></Squircle>
            );
          })}

        <Squircle
          cornerRadius={25}
          cornerSmoothing={1}
          className='relative z-10 flex items-center p-4 border text-warning border-warning-light bg-custom-warning'
        >
          <div className='flex items-center w-full'>
            <div className='flex items-start flex-1 gap-3'>
              <figure className='flex-shrink-0 w-5 h-5 text-warning' aria-hidden='true'>
                <img src='icons/error.svg' alt='Error icon' className='w-full h-full' />
              </figure>
              <div className='flex flex-col'>
                {hasMultipleErrors ? (
                  <p className='text-sm leading-tight mt-0.5 text-warning'>
                    {visibleErrorSlice[0] || 'An error occurred'}
                  </p>
                ) : (
                  <p className='text-sm leading-tight'>
                    {visibleErrorSlice[0] || 'An error occurred'}
                  </p>
                )}
              </div>
            </div>

            <div className='flex items-center gap-3'>
              {failedApis.length > 0 && onRetrySpecific ? (
                <div
                  onClick={() =>
                    handleRetrySpecific(failedApis[currentErrorIndex]?.id || failedApis[0].id)
                  }
                  className='flex items-center gap-2 text-sm font-medium cursor-pointer hover:bg-red-100 px-2 py-1 rounded transition-colors'
                >
                  <img src='icons/refresh.svg' alt='Retry' className='w-4 h-4' />
                  <p>Retry {failedApis[currentErrorIndex]?.name || failedApis[0].name}</p>
                </div>
              ) : (
                showRetry &&
                (onRetry || onClick) &&
                failedApis.length === 0 && (
                  <div
                    onClick={onRetry || onClick}
                    className='flex items-center gap-2 text-sm font-medium cursor-pointer hover:bg-red-100 px-2 py-1 rounded transition-colors'
                  >
                    <img src='icons/refresh.svg' alt='Retry' className='w-4 h-4' />
                    <p>Retry</p>
                  </div>
                )
              )}

              <div
                onClick={() => handleRemoveError(0)}
                className='p-1 h-6 w-6 text-sm hover:bg-red-100 rounded-full font-medium cursor-pointer flex items-center justify-center transition-colors duration-200'
              >
                <img src='icons/close.svg' alt='Close' className='w-4 h-4' />
              </div>
            </div>
          </div>
        </Squircle>
      </div>
    </section>
  );
};

export default Error;
