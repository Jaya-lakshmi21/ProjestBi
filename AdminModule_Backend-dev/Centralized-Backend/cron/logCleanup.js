import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const logsDir = path.join(__dirname, '..', 'logs');
const RETENTION_DAYS = 5;

// Pre-compiled regex for timestamp format matching
const TIMESTAMP_REGEX = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

// Log files to process
const LOG_FILES = ['error.log', 'warning.log', 'exceptions.log', 'rejections.log'];

/**
 * Parse timestamp from log entry
 * Supports: "YYYY-MM-DD HH:mm:ss" and ISO formats
 */
function parseTimestamp(timestamp) {
  if (!timestamp || typeof timestamp !== 'string') return null;

  try {
    // Handle space-separated format: "YYYY-MM-DD HH:mm:ss"
    if (TIMESTAMP_REGEX.test(timestamp)) {
      const date = new Date(timestamp.replace(' ', 'T'));
      if (!isNaN(date.getTime())) return date;
    }

    // Try ISO format or other standard formats
    const date = new Date(timestamp);
    return !isNaN(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}

/**
 * Calculate retention threshold date (start of day, N days ago)
 */
function getRetentionThreshold(retentionDays) {
  const threshold = new Date();
  threshold.setDate(threshold.getDate() - retentionDays);
  threshold.setHours(0, 0, 0, 0);
  return threshold;
}

/**
 * Check if a log entry is expired based on its timestamp
 */
function isLogEntryExpired(logEntry, retentionThreshold) {
  try {
    const logObj = typeof logEntry === 'string' ? JSON.parse(logEntry) : logEntry;
    const timestamp = logObj?.timestamp;

    // Missing timestamp = expired (safer to remove)
    if (!timestamp) return true;

    const logDate = parseTimestamp(timestamp);
    if (!logDate) return true; // Invalid date = expired

    // Normalize log date to start of day for comparison
    const logDateStart = new Date(logDate);
    logDateStart.setHours(0, 0, 0, 0);

    return logDateStart < retentionThreshold;
  } catch {
    // Parse error = keep entry (safer)
    return false;
  }
}

/**
 * Clean up a single log file by removing expired entries
 */
function cleanupLogFile(filePath, retentionDays) {
  const result = {
    success: false,
    removed: 0,
    kept: 0,
    message: '',
  };

  try {
    // Early returns for edge cases
    if (!fs.existsSync(filePath)) {
      return { ...result, success: true, message: 'File does not exist' };
    }

    const fileContent = fs.readFileSync(filePath, 'utf8');
    if (!fileContent.trim()) {
      return { ...result, success: true, message: 'File is empty' };
    }

    // Calculate retention threshold once
    const retentionThreshold = getRetentionThreshold(retentionDays);

    // Process lines efficiently
    const lines = fileContent.split('\n').filter((line) => line.trim());
    if (lines.length === 0) {
      return { ...result, success: true, message: 'No log entries found' };
    }

    // Filter expired entries
    const validLines = lines.filter((line) => {
      const isExpired = isLogEntryExpired(line, retentionThreshold);
      if (isExpired) {
        result.removed++;
        return false;
      }
      result.kept++;
      return true;
    });

    // Write cleaned content back
    const cleanedContent = validLines.length > 0 ? validLines.join('\n') + '\n' : '';
    fs.writeFileSync(filePath, cleanedContent, 'utf8');

    result.success = true;
    result.message = `Cleaned ${path.basename(filePath)}`;
    return result;
  } catch (error) {
    result.message = `Error cleaning ${path.basename(filePath)}: ${error.message}`;
    result.error = error;
    return result;
  }
}

/**
 * Main cleanup function - removes log entries older than retention period
 * @param {PrismaClient} prisma - Prisma client (required by cron handler pattern)
 */
export async function cleanupOldLogs(prisma) {
  const startTime = Date.now();

  try {

    const results = [];
    let totalRemoved = 0;
    let totalKept = 0;

    // Process all log files
    for (const logFile of LOG_FILES) {
      const filePath = path.join(logsDir, logFile);
      const result = cleanupLogFile(filePath, RETENTION_DAYS);

      results.push({ file: logFile, ...result });

      if (result.success) {
        totalRemoved += result.removed;
        totalKept += result.kept;
      }
    }

    const duration = Date.now() - startTime;

    // Log summary
    logger.logInfo('Log cleanup completed', {
      retentionDays: RETENTION_DAYS,
      totalRemoved,
      totalKept,
      duration: `${duration}ms`,
      results: results.map((r) => ({
        file: r.file,
        removed: r.removed,
        kept: r.kept,
        success: r.success,
      })),
    });

    return {
      success: true,
      totalRemoved,
      totalKept,
      duration,
      results,
    };
  } catch (error) {
    logger.logError(error, {
      context: 'logCleanup',
      retentionDays: RETENTION_DAYS,
      duration: `${Date.now() - startTime}ms`,
    });
    throw error;
  }
}

export default cleanupOldLogs;
