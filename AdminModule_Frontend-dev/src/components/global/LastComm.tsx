import { formatTableDate } from '@/utils/dateFormat';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ColoredIcon from './ColoredIcon';

const formatTimeValue = (value?: string): string => {
  if (!value) {
    return new Date().toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  const trimmed = value.trim();

  // Handle HH:mm or HH:mm:ss formats
  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = timeMatch[2];
    if (!Number.isNaN(hours)) {
      const period = hours >= 12 ? 'PM' : 'AM';
      const normalizedHours = ((hours + 11) % 12) + 1;
      return `${normalizedHours}:${minutes} ${period}`;
    }
  }

  // Attempt to parse ISO strings or full date strings (avoid short numeric strings)
  if (trimmed.length > 5 && /[Tt\-\s/]/.test(trimmed)) {
    const isoDate = new Date(trimmed);
    if (!Number.isNaN(isoDate.getTime())) {
      return isoDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
      });
    }
  }

  return new Date().toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatDateValue = (value?: string): string | undefined => {
  if (!value) return undefined;

  const trimmed = value.trim();

  // If numeric timestamp string
  if (!Number.isNaN(Number(trimmed)) && trimmed.length > 0) {
    const timestamp = Number(trimmed);
    if (timestamp > 0) {
      const dateFromNumber = new Date(timestamp);
      if (!Number.isNaN(dateFromNumber.getTime())) {
        return dateFromNumber.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;

  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getValueByPath = (obj: any, path?: string): any => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, key) => acc?.[key], obj);
};

type PollingFetchResult =
  | string
  | {
      timestamp?: string;
      intervalsReceived?: number;
      delivered?: boolean;
    };

interface PollingConfig {
  enabled: boolean;
  endpoint?: string; // API endpoint URL (e.g., "/api/consumers/123")
  fieldPath?: string; // Path to timestamp field in response (e.g., "data.readingDate" or "readingDate")
  intervalsFieldPath?: string; // Path to intervalsReceived field in response
  deliveredFieldPath?: string; // Optional field for delivered status
  intervalMs?: number; // Polling interval in milliseconds (default: 60000)
  fetchFn?: () => Promise<PollingFetchResult>; // Custom fetch function for automatic polling
  manualFetchFn?: () => Promise<PollingFetchResult>; // Custom fetch function for manual triggers
  credentials?: RequestCredentials; // Fetch credentials option (default: "include")
}

const LastComm: React.FC<{
  label?: string;
  value?: string;
  lastSyncLabel?: string;
  lastSyncValue?: string;
  lastSync?: boolean;
  internalValue?: string;
  delayedValue?: string;
  dateValue?: string;
  internalIcon?: string;
  delayedIcon?: string;
  dateIcon?: string;
  internalTitle?: string; // Title for internal row
  delayedTitle?: string; // Title for delayed row
  dateTitle?: string; // Title for date row
  isUpdating?: boolean; // Control whether to show 2 or 3 rows
  description?: string;
  autoDateFormat?: boolean; // new prop for automatic date formatting
  intervalDuration?: string;
  intervalsReceived?: number;
  intervalsPerDay?: number;
  intervalLabel?: string;
  intervalIcon?: string;
  expectedIntervalMinutes?: number;
  lastIntervalTimestamp?: string; // Initial timestamp (used when polling is disabled or as fallback)
  delayIconColor?: string;
  pollingConfig?: PollingConfig; // Polling configuration for live updates
  signal?: number; // Signal value: 0, 1, or 2
  signalIcons?: [string, string, string]; // Array of 3 icon paths: [icon0, icon1, icon2]
  signalLabel?: string; // Label for signal display
  signalTitle?: string; // Title for signal display
}> = ({
  label,
  value,
  lastSyncLabel,
  lastSyncValue,
  lastSync,
  internalValue,
  delayedValue,
  dateValue,
  internalIcon,
  delayedIcon,
  dateIcon,
  internalTitle,
  delayedTitle,
  dateTitle,
  //   isUpdating,
  description,
  autoDateFormat = false,
  intervalDuration,
  intervalsReceived,
  intervalsPerDay = 96,
  intervalLabel = 'Intervals',
  intervalIcon = 'icons/time-quarter.svg',
  expectedIntervalMinutes = 15,
  lastIntervalTimestamp,
  delayIconColor = '#F97316',
  pollingConfig,
  signal,
  signalIcons,
  signalLabel,
  signalTitle,
}) => {
  // Internal state for polling-managed timestamp & interval count
  const [polledTimestamp, setPolledTimestamp] = useState<string | undefined>(lastIntervalTimestamp);
  const [polledIntervalsReceived, setPolledIntervalsReceived] = useState<number | undefined>(
    intervalsReceived
  );
  const [isManualTriggering, setIsManualTriggering] = useState(false);
  const isMountedRef = useRef(true);
  const isPollingRef = useRef(false);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const effectiveTimestamp = pollingConfig?.enabled ? polledTimestamp : lastIntervalTimestamp;
  const effectiveIntervalsReceived = pollingConfig?.enabled
    ? (polledIntervalsReceived ?? intervalsReceived)
    : intervalsReceived;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  const handlePollingResult = useCallback((result?: PollingFetchResult) => {
    if (!isMountedRef.current || result == null) return;

    if (typeof result === 'string') {
      setPolledTimestamp(result);
      return;
    }

    if (result.timestamp) {
      setPolledTimestamp(result.timestamp);
    }

    if (typeof result.intervalsReceived === 'number') {
      setPolledIntervalsReceived(result.intervalsReceived);
    }
  }, []);

  // Polling function
  const pollTimestamp = useCallback(
    async ({ force = false }: { force?: boolean } = {}) => {
      if (!pollingConfig?.enabled || !isMountedRef.current) return false;
      if (isPollingRef.current) {
        if (!force) {
          return false;
        }
        return false;
      }

      isPollingRef.current = true;

      try {
        // Use manualFetchFn for manual triggers if provided, otherwise fall back to fetchFn
        const fetchFunction =
          force && pollingConfig.manualFetchFn
            ? pollingConfig.manualFetchFn
            : pollingConfig.fetchFn;

        if (fetchFunction) {
          const customResult = await fetchFunction();
          handlePollingResult(customResult);
        } else if (pollingConfig.endpoint) {
          const response = await fetch(pollingConfig.endpoint, {
            credentials: pollingConfig.credentials || 'include',
          });

          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }

          const result = await response.json();
          const timestampFromResponse =
            getValueByPath(result, pollingConfig.fieldPath) ??
            result.data?.readingDate ??
            result.data?.lastIntervalTimestamp ??
            result.readingDate ??
            result.lastIntervalTimestamp ??
            result.data?.timestamp ??
            result.timestamp;

          const intervalsFromResponse =
            getValueByPath(result, pollingConfig.intervalsFieldPath) ?? undefined;

          handlePollingResult({
            timestamp: timestampFromResponse,
            intervalsReceived:
              typeof intervalsFromResponse === 'number' ? intervalsFromResponse : undefined,
          });
        }
        return true;
      } catch (error) {
        console.debug('[LastComm Polling] Failed to fetch timestamp:', error);
        return false;
      } finally {
        isPollingRef.current = false;
      }
    },
    [handlePollingResult, pollingConfig]
  );

  const handleManualTrigger = useCallback(async () => {
    if (!pollingConfig?.enabled || isManualTriggering) return;

    setIsManualTriggering(true);
    try {
      await pollTimestamp({ force: true });
    } finally {
      setIsManualTriggering(false);
    }
  }, [pollingConfig?.enabled, isManualTriggering, pollTimestamp]);
  useEffect(() => {
    if (!pollingConfig?.enabled) {
      setPolledTimestamp(lastIntervalTimestamp);
      setPolledIntervalsReceived(intervalsReceived);
      return;
    }

    const intervalMs = pollingConfig.intervalMs || 60_000;
    const initialTimeout = setTimeout(() => {
      void pollTimestamp();
    }, intervalMs);

    pollingIntervalRef.current = setInterval(() => {
      void pollTimestamp();
    }, intervalMs);

    return () => {
      clearTimeout(initialTimeout);
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [
    pollingConfig?.enabled,
    pollingConfig?.endpoint,
    pollingConfig?.fieldPath,
    pollingConfig?.intervalsFieldPath,
    pollingConfig?.intervalMs,
    pollTimestamp,
    lastIntervalTimestamp,
    intervalsReceived,
  ]);

  // Update polled values when props change and polling isn't providing overrides
  useEffect(() => {
    if (!pollingConfig?.enabled) {
      if (lastIntervalTimestamp !== polledTimestamp) {
        setPolledTimestamp(lastIntervalTimestamp);
      }
      if (intervalsReceived !== polledIntervalsReceived) {
        setPolledIntervalsReceived(intervalsReceived);
      }
    }
  }, [
    intervalsReceived,
    lastIntervalTimestamp,
    polledIntervalsReceived,
    polledTimestamp,
    pollingConfig?.enabled,
  ]);
  const expectedIntervalMs = useMemo(
    () => Math.max(1, expectedIntervalMinutes) * 60 * 1000,
    [expectedIntervalMinutes]
  );

  const parseDateInput = useCallback((input?: string): Date | undefined => {
    if (!input) return undefined;
    const trimmed = input.trim();
    const numeric = Number(trimmed);

    if (!Number.isNaN(numeric) && trimmed.length > 0) {
      const numericDate = new Date(numeric);
      if (!Number.isNaN(numericDate.getTime())) {
        return numericDate;
      }
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }

    return undefined;
  }, []);

  const lastIntervalDate = useMemo(
    () => parseDateInput(effectiveTimestamp ?? internalValue),
    [effectiveTimestamp, internalValue, parseDateInput]
  );

  const computeIntervalState = useCallback(() => {
    if (!lastIntervalDate) {
      return {
        countdownMs: expectedIntervalMs,
        delayMs: 0,
        isDelayed: false,
      };
    }

    const elapsed = Date.now() - lastIntervalDate.getTime();
    const countdownMs = expectedIntervalMs - elapsed;

    if (countdownMs > 0) {
      return {
        countdownMs,
        delayMs: 0,
        isDelayed: false,
      };
    }

    return {
      countdownMs: 0,
      delayMs: Math.abs(countdownMs),
      isDelayed: true,
    };
  }, [expectedIntervalMs, lastIntervalDate]);

  const [intervalState, setIntervalState] = useState(computeIntervalState);

  useEffect(() => {
    setIntervalState(computeIntervalState());
    const ticker = setInterval(() => {
      setIntervalState(computeIntervalState());
    }, 1000);

    return () => clearInterval(ticker);
  }, [computeIntervalState]);

  const formatHoursMinutes = useCallback((ms: number, ceil = false) => {
    if (ms <= 0) return '00:00';
    const totalMinutes = ceil ? Math.ceil(ms / 60000) : Math.floor(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = Math.max(0, totalMinutes % 60);
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }, []);

  const derivedInternalTitle = useMemo(() => {
    if (internalTitle) return internalTitle;
    const valueToFormat = pollingConfig?.enabled
      ? effectiveTimestamp || internalValue
      : internalValue;
    return formatTimeValue(valueToFormat);
  }, [internalTitle, internalValue, pollingConfig?.enabled, effectiveTimestamp]);

  const hasIntervals =
    typeof effectiveIntervalsReceived === 'number' &&
    effectiveIntervalsReceived >= 0 &&
    intervalsPerDay > 0;

  const normalizedIntervals = Math.max(0, effectiveIntervalsReceived ?? 0);
  const percentage = hasIntervals ? Math.round((normalizedIntervals / intervalsPerDay) * 100) : 0;
  const hasReachedDailyTarget = hasIntervals && normalizedIntervals >= intervalsPerDay;
  const countdownDisplay = intervalState.isDelayed
    ? '00:00'
    : intervalState.countdownMs > 0
      ? formatHoursMinutes(intervalState.countdownMs, true)
      : (intervalDuration ?? formatHoursMinutes(expectedIntervalMs, true));
  const delayDisplay =
    intervalState.delayMs > 0
      ? formatHoursMinutes(intervalState.delayMs)
      : (intervalDuration ?? formatHoursMinutes(expectedIntervalMs, true));

  const intervalBlock = hasIntervals ? (
    <div className='flex items-start  gap-2'>
      <div className='w-6 h-6 rounded-full flex items-center justify-center'>
        {intervalState.isDelayed ? (
          <ColoredIcon
            src={intervalIcon}
            alt='Interval Icon'
            className='w-full mt-3 h-full object-contain'
            lightModeColor={delayIconColor}
            darkModeColor={delayIconColor}
          />
        ) : (
          <img
            src={intervalIcon}
            alt='Interval Icon'
            className='w-full mt-3  h-full object-contain'
          />
        )}
      </div>
      <div className='flex flex-col leading-tight'>
        <span className='text-lg font-semibold'>
          <span
            className={
              intervalState.isDelayed ? 'text-warning' : 'text-positive dark:text-secondary'
            }
          >
            {countdownDisplay}
          </span>
          <span
            className={
              intervalState.isDelayed ? 'text-warning' : 'text-positive dark:text-secondary'
            }
          >
            {' '}
            ({percentage}%)
          </span>
        </span>
        <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
          {intervalLabel} ({normalizedIntervals}/{intervalsPerDay} Per Day)
        </span>
      </div>
    </div>
  ) : null;

  const internalIconAlt = useMemo(() => {
    if (typeof signal === 'number' && signal >= 0 && signal <= 2) {
      if (signalLabel) {
        return signalLabel;
      }
      if (signalTitle) {
        return signalTitle;
      }
      if (signalIcons?.[signal]) {
        return `Signal icon ${signalIcons[signal]}`;
      }
      return `Signal level ${signal}`;
    }
    return 'Internal Icon';
  }, [signal, signalIcons, signalLabel, signalTitle]);

  const displayLabel = label || description || 'Last Communication';
  const hasLastComm = label && value;
  const hasLastSync = lastSyncLabel && lastSyncValue;
  const derivedDateValue = useMemo(() => {
    if (!dateValue) return undefined;
    if (autoDateFormat) {
      return formatDateValue(dateValue) ?? dateValue;
    }
    return dateValue;
  }, [autoDateFormat, dateValue]);
  const defaultDateDisplay = useMemo(
    () =>
      formatDateValue(new Date().toISOString()) ??
      new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  // LastSync mode - show 2 or 3 rows based on isUpdating and delayed state
  if (lastSync) {
    const derivedInternalIcon = internalIcon || dateIcon || '/assets/images/last-comm-icon.svg';

    const internalBlock = (
      <div className='flex items-start  gap-2'>
        <div className='w-6 h-6 rounded-full  flex items-center justify-center'>
          {intervalState.isDelayed ? (
            <ColoredIcon
              src={derivedInternalIcon}
              alt={internalIconAlt}
              className='w-full mt-3 h-full object-contain'
              lightModeColor={delayIconColor}
              darkModeColor={delayIconColor}
            />
          ) : (
            <img
              src={derivedInternalIcon}
              alt={internalIconAlt}
              className='w-full mt-3 h-full object-contain'
            />
          )}
        </div>
        <div className='flex flex-col leading-tight'>
          <span
            className={`text-lg font-semibold ${
              intervalState.isDelayed ? 'text-warning dark:text-warning' : 'text-secondary'
            }`}
          >
            {derivedInternalTitle}
          </span>
          {dateTitle && (
            <span className='text-xs font-medium uppercase tracking-wide text-text-tertiary dark:text-text-tertiary/80'>
              {dateTitle}
            </span>
          )}
          <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
            {derivedDateValue ??
              (pollingConfig?.enabled && effectiveTimestamp
                ? formatDateValue(effectiveTimestamp)
                : dateValue) ??
              defaultDateDisplay}
          </span>
        </div>
      </div>
    );

    let delayedBlock: React.ReactNode = null;
    const shouldShowManualTrigger = intervalState.isDelayed || hasReachedDailyTarget;

    if (shouldShowManualTrigger) {
      delayedBlock = (
        <div className='flex items-start  gap-2'>
          <div className='w-6 h-6 rounded-full  flex items-center justify-center'>
            {intervalState.isDelayed ? (
              <ColoredIcon
                src={delayedIcon || 'icons/time-quarter.svg'}
                alt='Delayed Icon'
                className='w-full mt-3 h-full object-contain'
                lightModeColor={delayIconColor}
                darkModeColor={delayIconColor}
              />
            ) : (
              <img
                src={delayedIcon || 'icons/time-quarter.svg'}
                alt='Delay Icon'
                className='w-full mt-3 h-full object-contain'
              />
            )}
          </div>
          <div className='flex flex-col leading-tight'>
            <div className='flex items-center gap-2'>
              <span
                className={`text-lg font-semibold ${
                  intervalState.isDelayed ? 'text-warning dark:text-warning' : 'text-secondary'
                }`}
              >
                {delayDisplay}
              </span>
              <button
                type='button'
                onClick={handleManualTrigger}
                disabled={isManualTriggering || !pollingConfig?.enabled}
                className={`w-7 h-7 rounded-full flex items-center justify-center border border-warning/40 hover:bg-warning/10 transition ${
                  isManualTriggering ? 'opacity-70 pointer-events-none' : ''
                }`}
                aria-label='Trigger data refresh'
              >
                <img
                  src='icons/refresh.svg'
                  alt='Refresh Icon'
                  className={`w-4 h-4 object-contain ${isManualTriggering ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
            <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
              {delayedTitle || 'Delayed'}
            </span>
          </div>
        </div>
      );
    } else if (delayedValue) {
      delayedBlock = (
        <div className='flex items-start  gap-2'>
          <div className='w-6 h-6  rounded-full flex items-center justify-center'>
            <img
              src={delayedIcon || 'icons/time-quarter.svg'}
              alt='Delayed Icon'
              className='w-full mt-3 h-full object-contain'
            />
          </div>
          <div className='flex flex-col leading-tight'>
            <span className='text-lg font-semibold text-warning dark:text-warning'>
              {delayedValue}
            </span>
            <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
              {delayedTitle || 'Delayed'}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className='flex flex-wrap items-center gap-6'>
        {internalBlock}
        {intervalBlock}
        {delayedBlock}
      </div>
    );
  }

  // If no data at all, show nothing
  if (!hasLastComm && !hasLastSync) {
    return intervalBlock ? <div className='flex flex-col gap-2'>{intervalBlock}</div> : null;
  }

  // If we have both lastComm and lastSync data, show them in a column
  if (hasLastComm && hasLastSync) {
    return (
      <div className='flex flex-col gap-2'>
        {intervalBlock}
        <div className='flex flex-col gap-1'>
          <span className='text-sm text-text-tertiary'>
            {displayLabel}: {value}
          </span>
          <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
            {lastSyncLabel}:{' '}
            {autoDateFormat && lastSyncValue ? formatTableDate(lastSyncValue) : lastSyncValue}
          </span>
        </div>
      </div>
    );
  }

  // If we only have lastSync data, show only that
  if (hasLastSync && !hasLastComm) {
    return (
      <div className='flex flex-col gap-2'>
        {intervalBlock}
        <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
          {lastSyncLabel}:{' '}
          {autoDateFormat && lastSyncValue ? formatTableDate(lastSyncValue) : lastSyncValue}
        </span>
      </div>
    );
  }

  // If we only have lastComm data, show only that
  if (hasLastComm && !hasLastSync) {
    return (
      <div className='flex flex-col gap-2'>
        {intervalBlock}
        <span className='text-sm text-text-tertiary dark:text-text-tertiary'>
          {displayLabel}: {value}
        </span>
      </div>
    );
  }

  return intervalBlock ? <div className='flex flex-col gap-2'>{intervalBlock}</div> : null;
};

export default LastComm;
