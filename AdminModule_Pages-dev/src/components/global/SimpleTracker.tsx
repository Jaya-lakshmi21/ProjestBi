import React from "react";
import { formatTableDate } from "@/utils/dateFormat";

interface SimpleTrackerProps {
  className?: string;
  title?: string;
  showRemoveButton?: boolean;
  onRemoveComponent?: (componentId: string) => void;
  onComponentClick?: (componentId: string) => void;
  autoDateFormat?: boolean; // new prop for automatic date formatting
  // Pass the active components directly as props - no imports needed!
  activeComponents: Array<{
    id: string;
    name: string;
    value: any;
    label?: string;
  }>;
}

const SimpleTracker: React.FC<SimpleTrackerProps> = ({
  className = '',
  title = 'Active Filters',
  showRemoveButton = true,
  onRemoveComponent,
  onComponentClick,
  autoDateFormat = false,
  activeComponents = [],
}) => {
  // No imports needed - use passed components directly
  const displayComponents = activeComponents;

  if (displayComponents.length === 0) {
    return (
      <div
        className={`bg-background-secondary dark:bg-primary-dark-light border border-primary-border dark:border-dark-border rounded-lg p-4 ${className}`}
      >
        <div className='flex items-center justify-between mb-2'>
          <h3 className='text-sm font-medium text-text-primary dark:text-white'>{title}</h3>
        </div>
        <p className='text-sm text-text-secondary dark:text-gray-400 text-center py-4'>
          No active filters to display
        </p>
      </div>
    );
  }

  return (
    <div
      className={`bg-background-secondary dark:bg-primary-dark-light border border-primary-border dark:border-dark-border rounded-lg p-4 ${className}`}
    >
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-medium text-text-primary dark:text-white'>
          {title} ({displayComponents.length})
        </h3>
      </div>

      <div className='flex  gap-4'>
        {displayComponents.map(component => (
          <div
            key={component.id}
            className='flex items-center justify-between p-2 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg hover:bg-primary-lightest dark:hover:bg-primary-dark-light transition-colors duration-200'
          >
            <div
              className='flex items-center gap-2 flex-1 cursor-pointer'
              onClick={() => onComponentClick?.(component.id)}
            >
              <div className='w-2 h-2 bg-secondary rounded-full flex-shrink-0' />
              <div className='flex-1 min-w-0'>
                <p className='text-sm font-medium text-text-primary dark:text-white truncate'>
                  {component.name}
                </p>
                <div className="flex items-center gap-2">
                  <p className="text-xs text-text-secondary dark:text-gray-400">
                    {autoDateFormat ? formatTableDate(new Date()) : new Date().toLocaleTimeString()}
                  </p>
                  {component.value && (
                    <span className='text-xs bg-primary-lightest dark:bg-primary-dark-light text-primary dark:text-white px-2 py-0.5 rounded-full'>
                      {typeof component.value === 'string'
                        ? component.value
                        : JSON.stringify(component.value)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {showRemoveButton && (
              <button
                onClick={() => onRemoveComponent?.(component.id)}
                className='ml-2 p-1 hover:bg-danger/10 rounded-full transition-colors duration-200 group'
                title='Remove filter'
              >
                <svg
                  className='w-3 h-3 text-text-secondary dark:text-gray-400 group-hover:text-danger transition-colors duration-200'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  viewBox='0 0 24 24'
                >
                  <path strokeLinecap='round' strokeLinejoin='round' d='M6 18L18 6M6 6l12 12' />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default SimpleTracker;
