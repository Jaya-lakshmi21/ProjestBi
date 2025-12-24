// Date utility functions for backend usage

// Get Indian timezone offset (UTC+5:30)
const INDIAN_TIMEZONE_OFFSET = 5.5 * 60; // 5 hours 30 minutes in minutes

/**
 * Parse date string (YYYY-MM-DD) to Date object without timezone issues
 * Creates date at midnight in local timezone
 *
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {Date} Date object at 00:00:00 local time
 *
 * @example
 * const date = parseDateSafe('2024-01-15');
 * // Returns: Date object for 2024-01-15 00:00:00 (local time)
 */
export function parseDateSafe(dateString) {
  if (!dateString || typeof dateString !== 'string') {
    throw new Error('Invalid date string provided');
  }

  const [year, month, day] = dateString.split('-').map(Number);

  if (!year || !month || !day) {
    throw new Error(`Invalid date format: ${dateString}. Expected YYYY-MM-DD`);
  }

  // Create date at midnight local time (no timezone shift)
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Get date range for a specific day (start to end of day)
 *
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {{dayStart: Date, dayEnd: Date, nextDayStart: Date, nextDayEnd: Date}}
 *
 * @example
 * const range = getDayRange('2024-01-15');
 * // Returns: {
 * //   dayStart: 2024-01-15 00:00:00,
 * //   dayEnd: 2024-01-15 23:59:59,
 * //   nextDayStart: 2024-01-16 00:00:00,
 * //   nextDayEnd: 2024-01-16 23:59:59
 * // }
 */
export function getDayRange(dateString) {
  const dayStart = parseDateSafe(dateString);
  const dayEnd = new Date(dayStart.getTime() + 86400000 - 1); // End of day
  const nextDayStart = new Date(dayStart.getTime() + 86400000); // Next day start
  const nextDayEnd = new Date(nextDayStart.getTime() + 86400000); // Day after

  return {
    dayStart,
    dayEnd,
    nextDayStart,
    nextDayEnd,
  };
}

/**
 * Add days to a date
 *
 * @param {Date} date - Base date
 * @param {number} days - Number of days to add
 * @returns {Date} New date
 */
export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Format month key as YYYY-MM
 * @param {number} year - Full year (e.g., 2024)
 * @param {number} month - Month number (1-12)
 * @returns {string} Formatted month key (e.g., "2024-01")
 */
export function formatMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Calculate year and month for a given number of months in the past
 * @param {Date} fromDate - Base date to calculate from
 * @param {number} monthsAgo - Number of months in the past
 * @returns {{year: number, month: number, monthKey: string}} Year, month (1-12), and formatted key
 */
export function getMonthFromPast(fromDate, monthsAgo) {
  const monthsFromNow = fromDate.getMonth() - monthsAgo;
  const year = fromDate.getFullYear() + Math.floor(monthsFromNow / 12);
  const month = (((monthsFromNow % 12) + 12) % 12) + 1;
  const monthKey = formatMonthKey(year, month);

  return { year, month, monthKey };
}

/**
 * Get array of month keys for the last N months
 * @param {number} count - Number of months to retrieve (default: 12)
 * @param {Date} endDate - End date (default: today)
 * @returns {Array<{year: number, month: number, monthKey: string}>} Array of month data
 */
export function getLastNMonths(count = 12, endDate = new Date()) {
  const months = [];

  for (let i = count; i >= 1; i--) {
    const monthData = getMonthFromPast(endDate, i);
    months.push(monthData);
  }

  return months;
}

/**
 * Get previous month data from current month
 * @param {number} year - Current year
 * @param {number} month - Current month (1-12)
 * @returns {{year: number, month: number, monthKey: string}} Previous month data
 */
export function getPreviousMonth(year, month) {
  let prevMonth = month - 1;
  let prevYear = year;

  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear -= 1;
  }

  return {
    year: prevYear,
    month: prevMonth,
    monthKey: formatMonthKey(prevYear, prevMonth),
  };
}

// Create date in Indian timezone
export function createIndianDate(year, month, day, hours = 0, minutes = 0, seconds = 0) {
  // Create date in local timezone first
  const localDate = new Date(year, month - 1, day, hours, minutes, seconds);

  // Get timezone offset difference
  const localOffset = localDate.getTimezoneOffset();
  const indianOffset = INDIAN_TIMEZONE_OFFSET;
  const offsetDiff = (localOffset + indianOffset) * 60 * 1000;

  // Adjust for Indian timezone
  return new Date(localDate.getTime() + offsetDiff);
}

// Get billing period dates in Indian timezone (1st to 1st next month)
export function getBillingPeriodDates(targetMonth, targetYear) {
  // Start: 1st of target month at 00:00:00 IST
  const startOfMonth = createIndianDate(targetYear, targetMonth, 1, 0, 0, 0);

  // End: 1st of next month at 00:00:00 IST
  let nextMonth = targetMonth + 1;
  let nextYear = targetYear;
  if (nextMonth === 13) {
    nextMonth = 1;
    nextYear += 1;
  }
  const endOfMonth = createIndianDate(nextYear, nextMonth, 1, 0, 0, 0);

  return {
    startOfMonth,
    endOfMonth,
    nextMonth,
    nextYear,
  };
}

// Format timestamp for display (IST)
export function formatTimestamp(timestamp, options = {}) {
  if (!timestamp) return 'N/A';

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  const defaultOptions = {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  };

  const formatOptions = { ...defaultOptions, ...options };

  return date.toLocaleString('en-IN', formatOptions);
}

// Format date for display (IST)
export function formatDate(timestamp, options = {}) {
  if (!timestamp) return 'N/A';

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  const defaultOptions = {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  };

  const formatOptions = { ...defaultOptions, ...options };

  return date.toLocaleDateString('en-IN', formatOptions);
}

// Format time for display (IST)
export function formatTime(timestamp, options = {}) {
  if (!timestamp) return 'N/A';

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  const defaultOptions = {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  };

  const formatOptions = { ...defaultOptions, ...options };

  return date.toLocaleTimeString('en-IN', formatOptions);
}

// Format for database storage (UTC)
export function formatForDatabase(timestamp) {
  if (!timestamp) return null;

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  return date.toISOString();
}

// Format for billing display (user-friendly)
export function formatBillingDate(timestamp) {
  if (!timestamp) return 'N/A';

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
}

// utils/dateUtils.js
export function formatDbTimestampHumanReadable(timestamp) {
  if (!timestamp) return 'N/A';
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const day = date.getUTCDate();
  const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const year = date.getUTCFullYear();
  const hours = date.getUTCHours();
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const seconds = String(date.getUTCSeconds()).padStart(2, '0');
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const daySuffix = d => {
    if (d > 3 && d < 21) return 'th';
    switch (d % 10) {
      case 1:
        return 'st';
      case 2:
        return 'nd';
      case 3:
        return 'rd';
      default:
        return 'th';
    }
  };
  return `${day}${daySuffix(day)} ${month} ${year} ${String(hour12).padStart(
    2,
    '0'
  )}:${minutes}:${seconds} ${ampm}`;
}

// Format for events display
export function formatEventTimestamp(timestamp) {
  if (!timestamp) return 'N/A';

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

// Returns current date in YYYY-MM-DD format
export function getDateInYMDFormat(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Returns current date and time in YYYY-MM-DD HH:mm:ss format
export function getDateTime(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// Adds days to current date and returns YYYY-MM-DD
export function getBillPayDate(daysToAdd = 5) {
  const currentDate = new Date();
  const millisecondsToAdd = daysToAdd * 24 * 60 * 60 * 1000;
  const billPayDate = new Date(currentDate.getTime() + millisecondsToAdd);
  return getDateInYMDFormat(billPayDate);
}

// Formats a date as DD-MM-YYYY
export function formatDateDMY(date = new Date()) {
  const day = ('0' + date.getDate()).slice(-2);
  const month = ('0' + (date.getMonth() + 1)).slice(-2);
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

// Generates an invoice number with date and time
export function generateInvoiceNumber() {
  const prefix = 'INV';
  const now = new Date();
  const isoString = now.toISOString();
  const datePart = isoString.slice(0, 10).replace(/-/g, '');
  const timePart = isoString.slice(11, 19).replace(/:/g, '');
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${datePart.substring(2)}${timePart}${randomPart}`;
}

// Generates a bill number for a specific billing period
export function generateBillNumber(meterNumber, billingDate) {
  const year = billingDate.getFullYear();
  const month = String(billingDate.getMonth() + 1).padStart(2, '0');
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `BILL-${year}${month}-${meterNumber}-${randomPart}`;
}

// Convert consumer category enum to integer for tariff lookup
export function getCategoryInt(category) {
  const categoryMapping = {
    DOMESTIC: 0,
    SMALL_COMMERCIAL: 3, // Based on your tariff data
    LARGE_COMMERCIAL: 2,
    INDUSTRIAL: 1,
    AGRICULTURAL: 4,
    GOVERNMENT: 5,
  };

  if (typeof category === 'string') {
    return categoryMapping[category] || parseInt(category) || 0;
  }

  return category || 0;
}

// Get category name from integer
export function getCategoryName(categoryInt) {
  const categoryNames = {
    0: 'DOMESTIC',
    3: 'SMALL_COMMERCIAL', // Based on your tariff data
    2: 'LARGE_COMMERCIAL',
    1: 'INDUSTRIAL',
    4: 'AGRICULTURAL',
    5: 'GOVERNMENT',
  };

  return categoryNames[categoryInt] || 'UNKNOWN';
}

// Returns date in MM-YYYY format
export function getDateInMYFormat(date = new Date()) {
  // Handle string dates (YYYY-MM format)
  if (typeof date === 'string') {
    const parts = date.split('-');
    if (parts.length >= 2) {
      const month = parts[1];
      const year = parts[0];
      return `${month}-${year}`;
    }
  }

  // Handle Date objects
  if (date instanceof Date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}-${year}`;
  }

  // Fallback for other cases
  return '01-2024';
}

// Returns date in "DD-MMM" format (e.g., "15-Jan")
export function getDateInDDMMMFormat(date = new Date()) {
  // Handle string dates (YYYY-MM-DD format)
  if (typeof date === 'string') {
    const dateObj = new Date(date);
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = dateObj.toLocaleDateString('en-US', { month: 'short' });
    return `${day}-${month}`;
  }

  // Handle Date objects
  if (date instanceof Date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    return `${day}-${month}`;
  }

  // Fallback for other cases
  return date.toString();
}

// Returns date in "Month-YYYY" format (e.g., "January-2024")
export function getDateInMonthYearFormat(date = new Date()) {
  // Handle string dates (YYYY-MM format)
  if (typeof date === 'string') {
    const parts = date.split('-');
    if (parts.length >= 2) {
      const year = parts[0];
      const monthNum = parseInt(parts[1]) - 1; // Convert to 0-based month
      const month = new Date(2000, monthNum).toLocaleDateString('en-US', { month: 'long' });
      return `${month}-${year}`;
    }
  }

  // Handle Date objects
  if (date instanceof Date) {
    const month = date.toLocaleDateString('en-US', { month: 'long' });
    const year = date.getFullYear();
    return `${month}-${year}`;
  }

  // Fallback for other cases
  return date.toString();
}

/**
 * Format date for dashboard consumption display (e.g., "Aug 14", "Jul 11")
 * @param {Date|string} date - Date object or date string
 * @returns {string} Formatted date string like "Aug 14"
 */
export function formatDashboardDate(date = new Date()) {
  const dateObj = date instanceof Date ? date : new Date(date);

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  const month = monthNames[dateObj.getMonth()];
  const day = String(dateObj.getDate()).padStart(2, '0');

  return `${month} ${day}`;
}

/**
 * Get month names array for consistent usage across the application
 * @returns {Array<string>} Array of month abbreviations
 */
export function getMonthNames() {
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
}

/**
 * Format date for dashboard monthly consumption display (e.g., "Aug 2024", "Jul 2024")
 * @param {Date|string|Object} date - Date object, date string, or {month, year} object
 * @returns {string} Formatted month string like "Aug 2024"
 */
export function formatDashboardMonth(date = new Date()) {
  let month, year;

  if (typeof date === 'object' && date.month !== undefined && date.year !== undefined) {
    // Handle {month, year} object format
    month = date.month - 1; // Convert to 0-based month
    year = date.year;
  } else {
    // Handle Date objects or date strings
    const dateObj = date instanceof Date ? date : new Date(date);
    month = dateObj.getMonth();
    year = dateObj.getFullYear();
  }

  const monthNames = getMonthNames();
  return `${monthNames[month]} ${year}`;
}

// Fills missing dates in data for charts
export function fillMissingDatesDyno(dates, values, format = 'DD MMM, YYYY', type = 'day') {
  if (!dates || !values || dates.length === 0) {
    return { dates: [], values: [] };
  }

  const result = { dates: [], values: [] };

  // For now, return the original data
  // This function can be enhanced later for proper date filling
  result.dates = dates;
  result.values = values;

  return result;
}

// Generates a ticket number with prefix and sequential numbering
export function generateTicketNumber(count) {
  return `TCKT-${String(count + 1).padStart(4, '0')}`;
}

// Calculate RMD (Recorded Maximum Demand) percentage and penalties (GMR HT Billing Rules)
export function calculateRMDPenalties(recordedMaxDemand, contractedLoad) {
  const rmdPercentage = (recordedMaxDemand / contractedLoad) * 100;
  let energyMultiplier = 1.0;

  // Energy charge multipliers based on RMD percentage
  if (rmdPercentage > 100 && rmdPercentage <= 120) {
    // 100-120%: Normal energy charges
    energyMultiplier = 1.0;
  } else if (rmdPercentage > 120 && rmdPercentage <= 200) {
    // 120-200%: 1.15x energy charges
    energyMultiplier = 1.15;
  } else if (rmdPercentage > 200) {
    // 200%+: 1.20x energy charges
    energyMultiplier = 1.2;
  }

  return {
    rmdPercentage,
    energyMultiplier,
    hasPenalty: rmdPercentage > 100,
  };
}

// Calculate demand charges with RMD penalties (GMR HT Billing Rules)
export function calculateDemandCharges(
  contractedLoad,
  recordedMaxDemand,
  normalDemandRate,
  penaltyDemandRate
) {
  const contractedMinimumDemand = contractedLoad * 0.8; // CMD = 80% of CD
  const rmdPercentage = (recordedMaxDemand / contractedLoad) * 100;

  // BMD calculation based on RMD vs CMD
  let demandForBilling;
  if (recordedMaxDemand < contractedMinimumDemand) {
    // If RMD < CMD, then BMD = CMD
    demandForBilling = contractedMinimumDemand;
  } else {
    // If RMD > CMD, then BMD = RMD
    demandForBilling = recordedMaxDemand;
  }

  // Calculate demand charges based on RMD vs Contracted Demand (GMR HT Rules)
  let demandCharges;
  let normalDemandCharges = 0;
  let excessDemandCharges = 0;

  if (recordedMaxDemand <= contractedLoad) {
    // RMD <= Contracted Demand: Normal rate for entire BMD
    demandCharges = demandForBilling * normalDemandRate;
    normalDemandCharges = demandCharges;
  } else {
    // RMD > Contracted Demand: Entire BMD charged at penalty rate
    demandCharges = demandForBilling * penaltyDemandRate;
    normalDemandCharges = 0;
    excessDemandCharges = demandCharges;
  }

  return {
    demandCharges,
    demandForBilling,
    minBillingDemand: contractedMinimumDemand,
    rmdPercentage,
    normalDemandCharges,
    excessDemandCharges,
    contractedLoad,
    recordedMaxDemand,
    normalDemandRate,
    penaltyDemandRate,
  };
}

// ============================================
// DTR CONFIGURATION CONSTANTS
// ============================================

export const DTR_CAPACITY_THRESHOLDS = {
  OVERLOAD: 0.9,
  UNDERLOAD: 0.3,
  DAILY_MULTIPLIER: 24,
  MONTHLY_OVERLOAD: 0.5,
};

export const DTR_VOLTAGE_THRESHOLDS = {
  HT_FUSE_BLOWN: 180,
  LT_CURRENT_MIN: 0,
};

export const DTR_CURRENT_THRESHOLDS = {
  NEUTRAL_UNBALANCED: 15,
};

export const DTR_TIME_WINDOWS = {
  ONE_DAY_MS: 24 * 60 * 60 * 1000,
  THIRTY_MINS_MS: 30 * 60 * 1000,
};

// ============================================
// DTR HELPER METHODS
// ============================================

/**
 * Convert UTC timestamp to local IST time
 * @param {Date|string} utcDate - UTC date to convert
 * @returns {Date} Local date object
 */
export function convertUTCToLocal(utcDate) {
  const date = new Date(utcDate);
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  );
}

/**
 * Format date to Indian locale string
 * @param {Date} date - Date to format
 * @returns {string} Formatted date string (e.g., "10/09/2025, 02:30:45 PM")
 */
export function formatDateIndian(date) {
  return date.toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

/**
 * Determine communication status based on last reading time
 * @param {Date|string} lastReadingDate - Last communication date
 * @returns {string} 'Active' if < 24 hours ago, 'Inactive' otherwise
 */
export function getCommunicationStatus(lastReadingDate) {
  if (!lastReadingDate) return 'Inactive';
  const lastDate = new Date(lastReadingDate);
  const oneDayAgo = new Date(Date.now() - DTR_TIME_WINDOWS.ONE_DAY_MS);
  return lastDate > oneDayAgo ? 'Active' : 'Inactive';
}

/**
 * Get start and end of day for a given date
 * @param {Date} date - Reference date (default: today)
 * @returns {Object} { startOfDay, endOfDay }
 */
export function getStartEndOfDay(date = new Date()) {
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return { startOfDay, endOfDay };
}

/**
 * Get start and end of month for a given date
 * @param {Date} date - Reference date (default: today)
 * @returns {Object} { startOfMonth, endOfMonth }
 */
export function getStartEndOfMonth(date = new Date()) {
  const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  return { startOfMonth, endOfMonth };
}

/**
 * Get start and end of year for a given date
 * @param {Date} date - Reference date (default: today)
 * @returns {Object} { startOfYear, endOfYear }
 */
export function getStartEndOfYear(date = new Date()) {
  const startOfYear = new Date(Date.UTC(date.getFullYear(), 0, 1, 0, 0, 0));
  const endOfYear = new Date(Date.UTC(date.getFullYear(), 11, 31, 23, 59, 59));
  return { startOfYear, endOfYear };
}

/**
 * Calculate percentage with safe division
 * @param {number} numerator - Numerator value
 * @param {number} denominator - Denominator value
 * @returns {number} Percentage (0 if denominator is 0)
 */
export function calculatePercentage(numerator, denominator) {
  return denominator > 0 ? +((numerator / denominator) * 100).toFixed(2) : 0;
}

/**
 * Calculate capacity thresholds for a DTR
 * @param {number} capacity - DTR capacity in kVA
 * @returns {Object} { overloadThreshold, underloadThreshold, monthlyOverloadThreshold }
 */
export function calculateCapacityThresholds(capacity) {
  return {
    overloadThreshold:
      capacity * DTR_CAPACITY_THRESHOLDS.DAILY_MULTIPLIER * DTR_CAPACITY_THRESHOLDS.OVERLOAD,
    underloadThreshold:
      capacity * DTR_CAPACITY_THRESHOLDS.DAILY_MULTIPLIER * DTR_CAPACITY_THRESHOLDS.UNDERLOAD,
    monthlyOverloadThreshold:
      capacity *
      DTR_CAPACITY_THRESHOLDS.DAILY_MULTIPLIER *
      DTR_CAPACITY_THRESHOLDS.MONTHLY_OVERLOAD,
  };
}

/**
 * Check if LT fuse is blown on any phase
 * @param {Object} reading - Meter reading object
 * @returns {boolean} True if any current phase is 0
 */
export function isLTFuseBlown(reading) {
  if (!reading) return false;
  return (
    reading.currentR === DTR_VOLTAGE_THRESHOLDS.LT_CURRENT_MIN ||
    reading.currentY === DTR_VOLTAGE_THRESHOLDS.LT_CURRENT_MIN ||
    reading.currentB === DTR_VOLTAGE_THRESHOLDS.LT_CURRENT_MIN
  );
}

/**
 * Check if HT fuse is blown on any phase
 * @param {Object} reading - Meter reading object
 * @returns {boolean} True if any voltage < 180V
 */
export function isHTFuseBlown(reading) {
  if (!reading) return false;
  return (
    (reading.voltageR !== null && reading.voltageR < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN) ||
    (reading.voltageY !== null && reading.voltageY < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN) ||
    (reading.voltageB !== null && reading.voltageB < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN)
  );
}

/**
 * Check if meter has phase imbalance (high neutral current)
 * @param {Object} reading - Meter reading object
 * @returns {boolean} True if neutral current > threshold
 */
export function isPhaseUnbalanced(reading) {
  if (!reading) return false;
  return reading.neutralcurrent > DTR_CURRENT_THRESHOLDS.NEUTRAL_UNBALANCED;
}

/**
 * Convert seconds to HH:MM:SS format
 * @param {number} seconds - Total seconds
 * @returns {string} Formatted time (e.g., "14:30:45")
 */
export function formatSecondsToTime(seconds) {
  const h = Math.floor(seconds / 3600)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${h}:${m}:${s}`;
}


export function formatDateTimeDisplay(date) {
  if (!date) return null;

  // Convert string to Date object if needed
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  // Validate date
  if (isNaN(dateObj.getTime())) {
    console.error('Invalid date provided to formatDateTimeDisplay:', date);
    return null;
  }

  // Month names
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  // Extract date components using UTC to preserve the time as stored
  const day = String(dateObj.getUTCDate()).padStart(2, '0');
  const month = monthNames[dateObj.getUTCMonth()];
  const year = dateObj.getUTCFullYear();

  // Extract time components using UTC
  let hours = dateObj.getUTCHours();
  const minutes = String(dateObj.getUTCMinutes()).padStart(2, '0');
  const seconds = String(dateObj.getUTCSeconds()).padStart(2, '0');

  // Convert to 12-hour format with AM/PM
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 should be 12
  const hoursFormatted = String(hours).padStart(2, '0');

  return `${day} ${month} ${year} ${hoursFormatted}:${minutes}:${seconds} ${ampm}`;
}
