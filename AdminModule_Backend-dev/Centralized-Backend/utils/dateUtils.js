// utils/dateUtils.js

/**
 * Parse timestamp as IST (treats time values as IST, not UTC)
 * Database stores IST time but marks it as UTC, so we need to interpret the values as IST
 * @param {Date|string} timestamp - Timestamp from database
 * @returns {Date} Date object with time interpreted as IST
 */
export const parseTimestampAsIST = (timestamp) => {
  const isoString = timestamp instanceof Date ? timestamp.toISOString() : timestamp.toString();
  const match = isoString.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);

  if (match) {
    const [, year, month, day, hour, minute, second] = match;
    return new Date(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
      parseInt(hour),
      parseInt(minute),
      parseInt(second)
    );
  }
  return new Date(timestamp);
};

/**
 * Calculate duration for active events (from event start to now)
 * Uses parseTimestampAsIST to handle timezone-aware calculation
 * @param {Date|string} eventStartTime - Event start timestamp
 * @returns {string} Formatted duration string (e.g., "2h 15m 30s")
 */
export const calculateActiveDuration = (eventStartTime) => {
  const eventStartDateIST = parseTimestampAsIST(eventStartTime);
  const nowLocal = new Date();

  const diffMs = Math.abs(nowLocal.getTime() - eventStartDateIST.getTime());

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const seconds = Math.floor((diffMs / 1000) % 60);

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
};

/**
 * Calculate duration between two dates and return as a human-readable string.
 * Handles timezone-aware calculation to ensure accurate duration.
 * @param {Date|string} start - Start datetime (in UTC)
 * @param {Date|string} end - End datetime (defaults to current UTC time)
 * @returns {string} - Duration like "2h 15m 30s"
 */
export const calcDuration = (start, end) => {
  // Convert start to Date object
  const startDate = start instanceof Date ? start : new Date(start);

  // If end is not provided, use current UTC time
  let endDate;
  if (end) {
    endDate = end instanceof Date ? end : new Date(end);
  } else {
    // Create a proper UTC timestamp for "now"
    endDate = new Date();
  }

  const startTime = startDate.getTime();
  const endTime = endDate.getTime();

  if (isNaN(startTime) || isNaN(endTime)) return 'Invalid date';

  // Calculate difference (no Math.abs - we want proper direction)
  let diff = endTime - startTime;

  // If diff is negative, something is wrong with the timestamps
  if (diff < 0) {
    console.warn('⚠️ Duration calculation: end time is before start time', {
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      diff,
    });
    diff = Math.abs(diff); // Fallback to absolute value
  }

  // Calculate time components correctly
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
};
