import prisma from '../config/prisma.js';
import { getCommunicatingMeterIds } from '../models/CommCountDB.js';
import { appLogger } from '../utils/logger.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import ResponseUtils from '../utils/ResponseUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Track server start time for uptime calculation
const SERVER_START_TIME = Date.now();

// Track request count (in-memory, resets on restart)
let totalRequestCount = 0;
let externalApiCallCount = 0;

// Increment request counter (can be called from middleware)
export function incrementRequestCount() {
  totalRequestCount++;
}

// Increment external API call counter
export function incrementExternalApiCallCount() {
  externalApiCallCount++;
}

// Get request count
export function getRequestCount() {
  return totalRequestCount;
}

// Get external API call count
export function getExternalApiCallCount() {
  return externalApiCallCount;
}

/**
 * Get database size in GB
 */
async function getDatabaseSize() {
  try {
    const result = await prisma.$queryRaw`
      SELECT 
        pg_database.datname,
        pg_size_pretty(pg_database_size(pg_database.datname)) AS size,
        pg_database_size(pg_database.datname) AS size_bytes
      FROM pg_database
      WHERE datname = current_database()
    `;

    if (result && result.length > 0) {
      const sizeBytes = Number(result[0].size_bytes);
      const sizeGB = sizeBytes / (1024 * 1024 * 1024); // Convert to GB
      return parseFloat(sizeGB.toFixed(2));
    }
    return 0;
  } catch (error) {
    appLogger.error('Error getting database size:', error);
    return 0;
  }
}

/**
 * Get meter communication status
 */
async function getMeterCommunicationStatus() {
  try {
    // Get all active meters
    const activeMeters = await prisma.meters.findMany({
      where: {
        status: 'ACTIVE',
        isInUse: true,
      },
      select: {
        id: true,
      },
    });

    const totalMeters = activeMeters.length;
    const meterIds = activeMeters.map(m => m.id);

    // Get communicating meter IDs for today
    const { meterIds: communicatingMeterIds } = await getCommunicatingMeterIds();

    // Calculate communicating vs non-communicating
    const communicatingSet = new Set(communicatingMeterIds || []);
    const communicatingCount = meterIds.filter(id => communicatingSet.has(id)).length;
    const nonCommunicatingCount = totalMeters - communicatingCount;

    // Calculate health score
    const meterHealthScore = totalMeters > 0 
      ? parseFloat(((communicatingCount / totalMeters) * 100).toFixed(2))
      : 0;

    // Determine health status
    let meterHealthStatusText = 'Excellent';
    if (meterHealthScore < 70) {
      meterHealthStatusText = 'Critical';
    } else if (meterHealthScore < 85) {
      meterHealthStatusText = 'Poor';
    } else if (meterHealthScore < 95) {
      meterHealthStatusText = 'Good';
    }

    return {
      totalMeters,
      communicatingCount,
      nonCommunicatingCount,
      meterHealthScore,
      meterHealthStatusText,
    };
  } catch (error) {
    appLogger.error('Error getting meter communication status:', error);
    return {
      totalMeters: 0,
      communicatingCount: 0,
      nonCommunicatingCount: 0,
      meterHealthScore: 0,
      meterHealthStatusText: 'Unknown',
    };
  }
}

/**
 * Get server uptime in hours
 */
function getServerUptime() {
  const uptimeMs = Date.now() - SERVER_START_TIME;
  const uptimeHours = parseFloat((uptimeMs / (1000 * 60 * 60)).toFixed(2));
  return uptimeHours;
}

/**
 * Count lines in log file
 */
function countLogFileLines(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return 0;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    return content.split('\n').filter(line => line.trim().length > 0).length;
  } catch (error) {
    appLogger.error(`Error reading log file ${filePath}:`, error);
    return 0;
  }
}

/**
 * Get error and warning log counts
 */
function getLogCounts() {
  const logsDir = path.join(__dirname, '..', 'logs');
  const errorLogPath = path.join(logsDir, 'error.log');
  const warningLogPath = path.join(logsDir, 'warning.log');

  const errorLogs = countLogFileLines(errorLogPath);
  const warnings = countLogFileLines(warningLogPath);

  return {
    errorLogs,
    warnings,
  };
}

/**
 * Get system statistics
 */
export const getSystemStats = async (req, res) => {
  const startTime = Date.now();

  try {
    // Gather all statistics in parallel for better performance
    const [meterData, databaseSize, logCounts] = await Promise.all([
      getMeterCommunicationStatus(),
      getDatabaseSize(),
      Promise.resolve(getLogCounts()),
    ]);

    const serverUptime = getServerUptime();
    const loadingTime = parseFloat(((Date.now() - startTime) / 1000).toFixed(2));

    const stats = {
      meters: {
        total_meters: meterData.totalMeters,
        non_communicating: meterData.nonCommunicatingCount,
        meter_health_score: meterData.meterHealthScore,
        meter_health_status_text: meterData.meterHealthStatusText,
      },
      server_details: {
        total_uptime_hours: serverUptime,
        total_downtime_hours: 0, // Currently not tracked
        error_logs: logCounts.errorLogs,
        warnings: logCounts.warnings,
      },
      performance: {
        loading_time_sec: loadingTime,
        database_size_gb: databaseSize,
        total_requests: getRequestCount(),
        external_api_count: getExternalApiCallCount(),
      },
    };

    return ResponseUtils.sendSuccess(res, {
      data: stats,
      message: 'System statistics retrieved successfully',
    });
  } catch (error) {
    appLogger.error('Error fetching system statistics:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get System Stats');
  }
};

