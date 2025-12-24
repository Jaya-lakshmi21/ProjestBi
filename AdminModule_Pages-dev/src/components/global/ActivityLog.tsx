import React, { useEffect } from 'react';
import { formatTableDate } from '@/utils/dateFormat';
import VersionManager from '@/utils/VersionController';

// Interfaces
interface ActivityLogEntry {
    id: string | number;
    description: string;
    timestamp: string;
    status?: string;
    subText?: string;
    author?: string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

interface ActivityLogProps {
  title?: string;
  entries: ActivityLogEntry[];
  className?: string;
  maxHeight?: string;
  showScrollbar?: boolean;
  loading?: boolean;
  version?: string;
}

const ActivityLog: React.FC<ActivityLogProps> = ({
  title = 'Activity Log',
  entries,
  className = '',
  maxHeight = 'h-64',
  showScrollbar = true,
  loading = false,
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "activity-log-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  const formatDate = (dateString: string): string => {
    if (!dateString) return '';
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
        return 'bg-warning-alt text-warning border-warning-alt';
      case 'in progress':
        return 'bg-primary-lightest text-primary border-primary-lightest';
      case 'resolved':
        return 'bg-secondary-light text-secondary border-secondary-light';
      case 'closed':
        return 'bg-neutral-lightest text-neutral border-neutral-lightest';
      case 'escalated':
        return 'bg-danger-light text-danger border-danger-light';
      default:
        return 'bg-neutral-lightest text-neutral border-neutral-lightest';
    }
  };

  if (loading) {
    return (
      <section className={`bg-white rounded-lg border border-primary-border p-4 ${className}`}>
        <header>
          <h2 className='text-md font-semibold text-primary'>{title}</h2>
        </header>
        <div className={`${maxHeight} overflow-y-auto ${showScrollbar ? '' : 'scrollbar-hide'}`}>
          <div className='space-y-3'>
            {[1, 2, 3, 4].map(i => (
              <article key={i} className='animate-pulse'>
                <div className='bg-primary-lightest rounded-lg p-3'>
                  <div className='flex items-start justify-between'>
                    <div className='flex-1'>
                      <div className='h-3 bg-primary-bg-light rounded w-3/4 '></div>
                      <div className='h-2 bg-primary-bg-light rounded w-1/2'></div>
                    </div>
                    <div className='h-2 bg-primary-bg-light rounded w-24'></div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

    return (
        <section className={`bg-white rounded-lg border border-primary-border p-4 flex flex-col gap-4 ${className}`}>
            <header>
                <h2 className="text-md font-semibold text-primary">{title}</h2>
            </header>
            
            <div className={`${maxHeight} overflow-y-auto ${showScrollbar ? '' : 'scrollbar-hide'}`}>
                {!entries || entries.length === 0 ? (
                    <div className="text-center py-8">
                        <p className="text-secondary text-sm">No activity entries found</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {entries
                            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                            .map((entry) => (
                                <article key={entry.id} className="bg-primary-lightest rounded-lg p-3 hover:bg-primary-bg-light transition-colors duration-150">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1 min-w-0 gap-2 flex flex-col  ">
                                            <p className="text-sm font-medium text-primarytruncate">
                                                {entry.description}
                                            </p>
                                            
                                            {entry.status && (
                                                <div className="flex items-center space-x-2 ">
                                                    <span className="text-xs text-secondary">Status:</span>
                                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getStatusBadgeClasses(entry.status)}`}>
                                                        {entry.status}
                                                    </span>
                                                </div>
                                            )}
                                            
                                            {entry.subText && (
                                                <p className="text-xs text-secondary  ">
                                                    {entry.subText}
                                                </p>
                                            )}
                                            
                                            {entry.author && (
                                                <p className="text-xs text-secondary ">
                                                    by {entry.author}
                                                </p>
                                            )}
                                        </div>
                                        <div className="text-right text-xs text-secondary  flex-shrink-0">
                                            {entry.autoDateFormat ? formatTableDate(entry.timestamp) : formatDate(entry.timestamp)}
                                        </div>
                                    </div>
                                </article>
                            ))
                        }
                    </div>
                )}
            </div>
        </section>
    );
};

export default ActivityLog;
