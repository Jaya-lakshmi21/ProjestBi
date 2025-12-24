import React from 'react';
import { Squircle } from '@squircle-js/react';
import Button from '@/components/global/Button';

interface AmenitieCardProps {
  name: string;
  status?: 'Available' | 'Booked' | 'Blocked' | 'Maintenance';
  location?: string;
  rules?: string;
  timeSlots?: {
    day: string;
    slots: string[];
  }[];
  onBookNow?: () => void;
  onEdit?: () => void;
  icon?: string;
  specificationsLabel?: string;
  rulesLabel?: string;
  bookNowLabel?: string;
  bookNowIcon?: string;
  priorityStatus?: 'high' | 'medium' | 'low';
  showEditIcon?: boolean;
  showPriorityStatus?: boolean;
}

const AmenitieCard: React.FC<AmenitieCardProps> = ({
  name,
  status,
  location,
  rules,
  timeSlots,
  onBookNow,
  onEdit,
  icon = 'icons/dashboard.svg',
  specificationsLabel = 'Specifications',
  rulesLabel = 'Rules:',
  bookNowLabel = 'Book Now',
  priorityStatus,
  showEditIcon = true,
  showPriorityStatus = true,
}) => {
  const getStatusBadgeClass = () => {
    switch (status) {
      case 'Available':
        return 'bg-secondary text-white';
      case 'Booked':
        return 'bg-warning text-white';
      case 'Blocked':
        return 'bg-danger text-white';
      case 'Maintenance':
        return 'bg-text-secondary text-white';
      default:
        return 'bg-secondary text-white';
    }
  };

  const getPriorityBadgeClass = () => {
    switch (priorityStatus?.toLowerCase()) {
      case 'high':
        return 'bg-danger dark:bg-danger-dark text-white border border-danger-border dark:border-danger-border-dark';
      case 'medium':
        return 'bg-warning dark:bg-warning-dark text-white border border-warning-border dark:border-warning-border-dark';
      case 'low':
        return 'bg-success dark:bg-success-dark text-white border border-success-border dark:border-success-border-dark';
      default:
        return '';
    }
  };

  return (
    <div className='relative w-full'>
      <Squircle
        cornerRadius={24}
        cornerSmoothing={1}
        className='bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border overflow-hidden shadow-sm'
      >
        <div className='p-6 space-y-4'>
          {/* Header Section */}
          <div className='flex items-start justify-between'>
            <div className='flex items-center gap-3'>
              {/* Icon */}
              <Squircle
                cornerRadius={8}
                cornerSmoothing={1}
                className='w-12 h-12 bg-stat-icon-gradient flex items-center justify-center p-2.5'
              >
                {icon ? (
                  <img src={icon} alt={name} className='w-7 h-7 object-contain' />
                ) : (
                  <svg
                    className='w-7 h-7 text-[#2196F3]'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth={2}
                      d='M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'
                    />
                  </svg>
                )}
              </Squircle>

              {/* Title and Status */}
              <div className='flex flex-col gap-2'>
                <h3 className='text-xl font-bold text-primary dark:text-white capitalize'>
                  {name}
                </h3>
                <div className='flex items-center gap-2 flex-wrap'>
                  {status && (
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium w-fit ${getStatusBadgeClass()}`}
                    >
                      {status}
                    </span>
                  )}
                  {showPriorityStatus && priorityStatus && showEditIcon && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${getPriorityBadgeClass()}`}
                    >
                      {priorityStatus}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Top Right Section - Edit Icon and/or Priority Status */}
            {((showEditIcon && onEdit) || (showPriorityStatus && priorityStatus)) && (
              <div className='flex items-center gap-2'>
                {showEditIcon && onEdit && (
                  <button
                    onClick={onEdit}
                    className='p-2 hover:bg-background-secondary dark:hover:bg-primary-dark rounded-lg transition-colors'
                    style={{
                      color: 'var(--color-primary, rgba(22, 59, 124, 1))',
                    }}
                    aria-label='Edit amenity'
                  >
                    <img
                      src='icons/edit.svg'
                      alt='Edit'
                      className='w-5 h-5'
                      style={{
                        filter:
                          'var(--color-icon-hover, brightness(0) saturate(100%) invert(15%) sepia(80%) saturate(1705%) hue-rotate(190deg) brightness(90%) contrast(105%))',
                      }}
                    />
                  </button>
                )}
                {showPriorityStatus && priorityStatus && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${getPriorityBadgeClass()}`}
                  >
                    {priorityStatus}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Location */}
          {location && (
            <p className='text-sm text-text-secondary dark:text-text-tertiary'>{location}</p>
          )}

          {/* Specifications Section */}
          {(rules || (timeSlots && timeSlots.length > 0)) && (
            <div className='space-y-3'>
              <h4 className='text-base font-semibold text-primary dark:text-white'>
                {specificationsLabel}
              </h4>

              <div className='space-y-2'>
                {/* Rules */}
                {rules && (
                  <Squircle
                    cornerRadius={12}
                    cornerSmoothing={1}
                    className='bg-background-secondary dark:bg-primary-dark p-3'
                  >
                    <div className='flex items-start justify-between gap-4'>
                      <span className='text-sm font-medium text-text-secondary dark:text-text-tertiary whitespace-nowrap'>
                        {rulesLabel}
                      </span>
                      <span className='text-sm text-primary dark:text-white text-right'>
                        {rules}
                      </span>
                    </div>
                  </Squircle>
                )}

                {/* Time Slots */}
                {timeSlots &&
                  timeSlots.map((timeSlot, index) => (
                    <Squircle
                      key={index}
                      cornerRadius={12}
                      cornerSmoothing={1}
                      className='bg-background-secondary dark:bg-primary-dark p-3'
                    >
                      <div className='flex items-start justify-between gap-4'>
                        <span className='text-sm font-medium text-text-secondary dark:text-text-tertiary whitespace-nowrap'>
                          {timeSlot.day}:
                        </span>
                        <span className='text-sm text-primary dark:text-white text-right'>
                          {timeSlot.slots.join(', ')}
                        </span>
                      </div>
                    </Squircle>
                  ))}
              </div>
            </div>
          )}

          {/* Book Now Button */}
          {onBookNow && (
            <div className='pt-2'>
              <Button
                label={bookNowLabel}
                variant='primary'
                onClick={onBookNow}
                className='w-full'
              />
            </div>
          )}
        </div>
      </Squircle>
    </div>
  );
};

export default AmenitieCard;
