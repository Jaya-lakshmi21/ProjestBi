import React from 'react';
import { formatTableDate } from '@/utils/dateFormat';

// Interfaces
interface Activity {
    id: number;
    type: 'status' | 'assignment' | 'note' | 'attachment' | 'response' | 'escalation' | 'resolution' | 'comment';
    description: string;
    timestamp: string;
    author: string;
    status?: string;
    assignee?: string;
    note?: string;
    attachment?: string;
    priority?: string;
    department?: string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

interface ActivityLogCardProps {
  activities: Activity[];
  className?: string;
}

const ActivityLogCard: React.FC<ActivityLogCardProps> = ({ activities, className = '' }) => {
    const formatDate = (dateString: string): string => {
        if (!dateString) return '';
        if (activities[0]?.autoDateFormat) {
            return formatTableDate(dateString);
        }
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    };

  const getStatusBadgeClasses = (status: string): string => {
    switch (status?.toLowerCase()) {
      case 'open':
        return 'bg-warning-alt text-warning';
      case 'in progress':
        return 'bg-primary-lightest text-primary';
      case 'resolved':
        return 'bg-secondary-light text-secondary';
      case 'closed':
        return 'bg-neutral-lightest text-neutral';
      case 'escalated':
        return 'bg-danger-light text-danger';
      default:
        return 'bg-neutral-lightest text-neutral';
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow p-4 h-fit ${className}`}>
      <h2 className='text-lg font-semibold text-neutral-darker mb-4'>Activity Log</h2>

      <div className='relative h-64 overflow-y-auto'>
        {!activities || activities.length === 0 ? (
          <div className='space-y-3'>
            {/* Sample Activity Entry 1 */}
            <div className='bg-primary-lightest rounded-lg p-3'>
              <div className='flex items-start justify-between'>
                <div className='flex-1'>
                  <p className='text-xs font-medium text-neutral-darker mb-1'>Ticket created</p>
                  <div className='flex items-center space-x-2'>
                    <span className='text-xs text-neutral'>Status:</span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses('open')}`}
                    >
                      Open
                    </span>
                  </div>
                </div>
                <div className='text-right text-xs text-neutral ml-3'>07/14/2025, 05:24 PM</div>
              </div>
            </div>

            {/* Sample Activity Entry 2 */}
            <div className='bg-primary-lightest rounded-lg p-3'>
              <div className='flex items-start justify-between'>
                <div className='flex-1'>
                  <p className='text-xs font-medium text-neutral-darker'>
                    Ticket assigned to support team
                  </p>
                </div>
                <div className='text-right text-xs text-neutral ml-3'>07/14/2025, 05:24 PM</div>
              </div>
            </div>

            {/* Sample Activity Entry 3 */}
            <div className='bg-primary-lightest rounded-lg p-3'>
              <div className='flex items-start justify-between'>
                <div className='flex-1'>
                  <p className='text-xs font-medium text-neutral-darker mb-1'>
                    Initial description provided
                  </p>
                  <p className='text-xs text-neutral ml-3'>test the ticket</p>
                </div>
                <div className='text-right text-xs text-neutral ml-3'>07/14/2025, 05:24 PM</div>
              </div>
            </div>

            {/* Sample Activity Entry 4 */}
            <div className='bg-primary-lightest rounded-lg p-3'>
              <div className='flex items-start justify-between'>
                <div className='flex-1'>
                  <p className='text-xs font-medium text-neutral-darker mb-1'>
                    Status updated to In Progress
                  </p>
                  <div className='flex items-center space-x-2'>
                    <span className='text-xs text-neutral'>Status:</span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses('in progress')}`}
                    >
                      In Progress
                    </span>
                  </div>
                </div>
                <div className='text-right text-xs text-neutral ml-3'>07/15/2025, 05:24 PM</div>
              </div>
            </div>
          </div>
        ) : (
          <div className='space-y-3'>
            {activities
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .map(activity => (
                <div key={`activity-${activity.id}`} className='bg-primary-lightest rounded-lg p-3'>
                  <div className='flex items-start justify-between'>
                    <div className='flex-1'>
                      <p className='text-xs font-medium text-neutral-darker mb-1'>
                        {activity.description}
                      </p>
                      {activity.status && (
                        <div className='flex items-center space-x-2'>
                          <span className='text-xs text-neutral'>Status:</span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses(activity.status)}`}
                          >
                            {activity.status}
                          </span>
                        </div>
                      )}
                      {activity.note && (
                        <p className='text-xs text-neutral ml-3 mt-1'>{activity.note}</p>
                      )}
                    </div>
                    <div className='text-right text-xs text-neutral ml-3'>
                      {formatDate(activity.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityLogCard;
