import prisma from '../config/prisma.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { emitToAll } from '../sockets/index.js';
import ResponseUtils from '../utils/ResponseUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Tables that should be archived (daily data tables)
const ARCHIVABLE_TABLES = [
  'meter_readings',
  'tamper_events',
  'notifications',
  'prepaid_alerts',
  'billing_data',
  'ls_data',
  'snapshot_data',
  'dtr_readings',
  'escalation_notifications',
  'prepaid_transactions',
  'ht_fuse_incidents',
  'comm_count',
];

const ARCHIVE_SCHEMA = 'archive';
const DEFAULT_RETENTION_DAYS = 90; // Default: 3 months (90 days)

const TXT_FILES_DIRECTORY = process.env.TXT_FILES_DIRECTORY || process.cwd();

/**
 * Get the appropriate date column for a table
 * Priority: created_at/createdat > timestamp/reading_date/etc > updated_at/updatedat
 */
async function getDateColumn(tableName) {
  try {
    const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');

    // Find date column with priority order
    const dateColumns = await prisma.$queryRawUnsafe(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = '${sanitizedTableName}'
        AND data_type IN ('timestamp without time zone', 'timestamp with time zone', 'date', 'timestamp')
        AND column_name IN ('created_at', 'createdat', 'timestamp', 'updated_at', 'updatedat',
                            'reading_date', 'tamper_datetime', 'survey_date', 'snapshot_time',
                            'incident_start_time', 'bill_date')
      ORDER BY
        CASE column_name
          WHEN 'created_at' THEN 1
          WHEN 'createdat' THEN 1
          WHEN 'timestamp' THEN 2
          WHEN 'reading_date' THEN 2
          WHEN 'tamper_datetime' THEN 2
          WHEN 'survey_date' THEN 2
          WHEN 'snapshot_time' THEN 2
          WHEN 'incident_start_time' THEN 2
          WHEN 'bill_date' THEN 2
          WHEN 'updated_at' THEN 3
          WHEN 'updatedat' THEN 3
          ELSE 4
        END
      LIMIT 1
    `);

    if (dateColumns && dateColumns.length > 0) {
      return dateColumns[0].column_name;
    }

    // Fallback: find any timestamp/date column
    const anyDateColumn = await prisma.$queryRawUnsafe(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = '${sanitizedTableName}'
        AND data_type IN ('timestamp without time zone', 'timestamp with time zone', 'date', 'timestamp')
      ORDER BY ordinal_position
      LIMIT 1
    `);

    return anyDateColumn?.[0]?.column_name || null;
  } catch (error) {
    console.error(`Error finding date column for ${tableName}:`, error);
    return null;
  }
}

/**
 * Ensure archive schema exists, create if not
 */
async function ensureArchiveSchema() {
  await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS ${ARCHIVE_SCHEMA}`);
  console.log(`✓ Archive schema '${ARCHIVE_SCHEMA}' ensured`);
}

/**
 * Convert data to CSV format
 */
function convertToCSV(data, headers) {
  if (!data || data.length === 0) {
    return headers.join(',') + '\n';
  }

  // Create CSV header
  const csvRows = [headers.join(',')];

  // Convert each row to CSV
  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header] || '';
      // Escape commas and quotes in CSV
      if (
        typeof value === 'string' &&
        (value.includes(',') || value.includes('"') || value.includes('\n'))
      ) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    });
    csvRows.push(values.join(','));
  }

  return csvRows.join('\n');
}

/**
 * Export data that will be archived to CSV and save to file
 */
async function exportDataToFile(tableName, dateColumn, retentionDays, exportPath) {
  const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
  const sanitizedDateColumn = dateColumn.replace(/[^a-zA-Z0-9_]/g, '');

  const whereClause = `"${sanitizedDateColumn}" < NOW() - INTERVAL '${retentionDays} days'`;

  const columnsResult = await prisma.$queryRawUnsafe(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = '${sanitizedTableName}'
    ORDER BY ordinal_position
  `);

  const columns = columnsResult.map((col) => col.column_name);

  const dataResult = await prisma.$queryRawUnsafe(`
    SELECT * FROM public."${sanitizedTableName}"
    WHERE ${whereClause}
    ORDER BY "${sanitizedDateColumn}" ASC
  `);

  if (!dataResult || dataResult.length === 0) {
    return null;
  }

  const csvContent = convertToCSV(dataResult, columns);
  const fileName = `archive_${tableName}_${new Date().toISOString().split('T')[0]}.csv`;
  const filePath = path.join(exportPath, fileName);

  await fs.mkdir(exportPath, { recursive: true });
  await fs.writeFile(filePath, csvContent, 'utf8');

  return {
    tableName,
    fileName,
    filePath,
    rowCount: dataResult.length,
    columns: columns.length,
  };
}

/**
 * Ensure archive table exists, create if not
 */
async function ensureArchiveTable(tableName) {
  const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
  const sanitizedSchema = ARCHIVE_SCHEMA.replace(/[^a-zA-Z0-9_]/g, '');

  // Check if table exists
  const tableExists = await prisma.$queryRawUnsafe(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = '${sanitizedSchema}'
        AND table_name = '${sanitizedTableName}'
    )
  `);

  if (tableExists?.[0]?.exists) {
    console.log(`✓ Archive table '${sanitizedSchema}.${sanitizedTableName}' already exists`);
    return;
  }

  // Create archive table with same structure
  await prisma.$executeRawUnsafe(`
    CREATE TABLE ${sanitizedSchema}."${sanitizedTableName}"
    (LIKE public."${sanitizedTableName}" INCLUDING ALL)
  `);

  console.log(`✓ Created archive table '${sanitizedSchema}.${sanitizedTableName}'`);
}

/**
 * Archive old data from a single table
 * @param {string} tableName - Table name to archive
 * @param {string} dateColumn - Date column to use for filtering
 * @param {number} retentionDays - Number of days to retain (data older than this will be archived)
 */
async function archiveTable(tableName, dateColumn, retentionDays = DEFAULT_RETENTION_DAYS) {
  const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
  const sanitizedSchema = ARCHIVE_SCHEMA.replace(/[^a-zA-Z0-9_]/g, '');
  const sanitizedDateColumn = dateColumn.replace(/[^a-zA-Z0-9_]/g, '');

  const results = {
    table: tableName,
    dateColumn: dateColumn,
    rowsArchived: 0,
    rowsDeleted: 0,
  };

  // Use transaction for atomicity (all or nothing)
  await prisma.$transaction(async (tx) => {
    // Archive all data older than retentionDays
    const whereClause = `"${sanitizedDateColumn}" < NOW() - INTERVAL '${retentionDays} days'`;

    // Count rows to archive
    const countResult = await tx.$queryRawUnsafe(`
      SELECT COUNT(*)::int as count
      FROM public."${sanitizedTableName}"
      WHERE ${whereClause}
    `);

    const count = countResult[0]?.count || 0;

    if (count === 0) {
      console.log(`  → No old data to archive in ${tableName}`);
      return;
    }

    console.log(
      `  📊 Found ${count} rows to archive from ${tableName} (older than ${retentionDays} days)`
    );

    // Step 1: Copy old data to archive schema
    // Use SAVEPOINT to handle errors without aborting the entire transaction
    await tx.$executeRawUnsafe(`SAVEPOINT before_insert`);

    // Check if any rows already exist in archive for this date range
    const checkExistingQuery = `
      SELECT COUNT(*)::int as count
      FROM ${sanitizedSchema}."${sanitizedTableName}" a
      WHERE EXISTS (
        SELECT 1
        FROM public."${sanitizedTableName}" p
        WHERE ${whereClause}
        AND a."${sanitizedDateColumn}" = p."${sanitizedDateColumn}"
      )
    `;

    let existingCount = 0;
    try {
      const existingResult = await tx.$queryRawUnsafe(checkExistingQuery);
      existingCount = existingResult?.[0]?.count || 0;
    } catch (error) {
      // If check fails, proceed anyway
    }

    if (existingCount > 0) {
      console.log(
        `  → ${existingCount} rows already exist in archive for this date range, skipping`
      );
      await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT before_insert`);
      await tx.$executeRawUnsafe(`RELEASE SAVEPOINT before_insert`);
      return;
    }

    // Insert rows - use NOT EXISTS to prevent duplicates
    const insertQuery = `
      INSERT INTO ${sanitizedSchema}."${sanitizedTableName}"
      SELECT p.*
      FROM public."${sanitizedTableName}" p
      WHERE ${whereClause}
      AND NOT EXISTS (
        SELECT 1
        FROM ${sanitizedSchema}."${sanitizedTableName}" a
        WHERE a."${sanitizedDateColumn}" = p."${sanitizedDateColumn}"
      )
    `;

    let rowsInserted = 0;
    try {
      const insertResult = await tx.$executeRawUnsafe(insertQuery);
      rowsInserted = insertResult || 0;
      await tx.$executeRawUnsafe(`RELEASE SAVEPOINT before_insert`);
    } catch (error) {
      // If unique constraint error, rollback to savepoint and skip
      if (error.code === 'P2010' && error.meta?.code === '23505') {
        console.log(`  → Duplicate rows detected, they are already archived. Skipping.`);
        await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT before_insert`);
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT before_insert`);
        return;
      } else {
        // For other errors, rollback savepoint and rethrow
        await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT before_insert`);
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT before_insert`);
        throw error;
      }
    }

    if (rowsInserted === 0) {
      console.log(`  → All rows from ${tableName} already exist in archive, skipping delete`);
      return;
    }

    console.log(`  ✓ Inserted ${rowsInserted} new rows into archive`);

    // Step 2: Delete only the rows that exist in archive
    const deleteQuery = `
      DELETE FROM public."${sanitizedTableName}" p
      WHERE ${whereClause}
      AND EXISTS (
        SELECT 1
        FROM ${sanitizedSchema}."${sanitizedTableName}" a
        WHERE a."${sanitizedDateColumn}" = p."${sanitizedDateColumn}"
      )
    `;

    const deleteResult = await tx.$executeRawUnsafe(deleteQuery);
    const rowsDeleted = deleteResult || 0;

    results.rowsArchived = rowsInserted;
    results.rowsDeleted = rowsDeleted;

    console.log(`  ✓ Archived ${rowsInserted} rows, deleted ${rowsDeleted} rows from ${tableName}`);
  });

  return results;
}

/**
 * Recursively find all .xml files in a directory
 * @param {string} dir - Directory to scan
 * @param {string[]} fileList - Array to store found files
 */
async function findXmlFilesRecursive(dir, fileList = []) {
  try {
    const files = await fs.readdir(dir);

    for (const file of files) {
      const filePath = path.join(dir, file);
      try {
        const stat = await fs.stat(filePath);

        if (stat.isDirectory()) {
          await findXmlFilesRecursive(filePath, fileList);
        } else if (file.toLowerCase().endsWith('.xml')) {
          fileList.push(filePath);
        }
      } catch (error) {
        continue;
      }
    }
  } catch (error) {
    // Skip directories we can't access
  }

  return fileList;
}

/**
 * Delete .xml files older than retention days
 * @param {number} retentionDays - Number of days to retain (files older than this will be deleted)
 * @param {string} directory - Directory to scan for .xml files
 * @param {boolean} recursive - Whether to scan subdirectories recursively (default: false)
 */
async function deleteOldXmlFiles(
  retentionDays = DEFAULT_RETENTION_DAYS,
  directory = TXT_FILES_DIRECTORY,
  recursive = false,
  emitProgress = false
) {
  const results = {
    directory: directory,
    retentionDays: retentionDays,
    recursive: recursive,
    filesScanned: 0,
    filesDeleted: 0,
    filesSkipped: 0,
    errors: [],
    deletedFiles: [],
  };

  const currentDate = new Date().toISOString().split('T')[0];

  try {
    try {
      await fs.access(directory);
    } catch (error) {
      results.errors.push({ error: `Directory ${directory} does not exist` });
      return results;
    }

    let xmlFiles = [];

    if (recursive) {
      xmlFiles = await findXmlFilesRecursive(directory);
    } else {
      const files = await fs.readdir(directory);
      xmlFiles = files
        .filter((file) => file.toLowerCase().endsWith('.xml'))
        .map((file) => path.join(directory, file));
    }

    results.filesScanned = xmlFiles.length;

    if (xmlFiles.length === 0) {
      return results;
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    for (const filePath of xmlFiles) {
      try {
        const stats = await fs.stat(filePath);
        const fileDate = new Date(stats.mtime);
        const fileName = path.basename(filePath);
        const relativePath = path.relative(directory, filePath);
        const ageInDays = Math.floor((Date.now() - fileDate.getTime()) / (1000 * 60 * 60 * 24));

        if (fileDate < cutoffDate) {
          await fs.unlink(filePath);
          results.filesDeleted++;
          results.deletedFiles.push({
            fileName: fileName,
            filePath: relativePath,
            deletedAt: fileDate.toISOString(),
            ageInDays: ageInDays,
          });
        } else {
          results.filesSkipped++;
        }
      } catch (error) {
        results.errors.push({
          fileName: path.basename(filePath),
          filePath: filePath,
          error: error.message,
        });
      }
    }

    // Emit single completion message only if files were deleted
    if (emitProgress && results.filesDeleted > 0) {
      emitToAll('xml-cleanup-complete', {
        message: `XML files for the day ${currentDate} deleted successfully`,
        date: currentDate,
        filesDeleted: results.filesDeleted,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    results.errors.push({ error: error.message });
  }

  return results;
}

/**
 * Check if table exists
 */
async function tableExists(tableName) {
  const sanitizedTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
  const result = await prisma.$queryRawUnsafe(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = '${sanitizedTableName}'
    )
  `);
  return result?.[0]?.exists || false;
}

/**
 * Process a single table for archiving
 */
async function processTableForArchive(tableName, retentionDays, exportPath) {
  const result = {
    table: tableName,
    dateColumn: null,
    rowsArchived: 0,
    rowsDeleted: 0,
    exported: null,
    error: null,
  };

  if (!(await tableExists(tableName))) {
    result.error = 'Table does not exist';
    return result;
  }

  const dateColumn = await getDateColumn(tableName);
  if (!dateColumn) {
    result.error = 'No date column found';
    return result;
  }

  result.dateColumn = dateColumn;

  // Export to file if path provided
  if (exportPath) {
    try {
      result.exported = await exportDataToFile(tableName, dateColumn, retentionDays, exportPath);
    } catch (error) {
      result.error = `Export failed: ${error.message}`;
      return result;
    }
  }

  // Archive the data
  try {
    await ensureArchiveSchema();
    await ensureArchiveTable(tableName);
    const archiveResult = await archiveTable(tableName, dateColumn, retentionDays);
    result.rowsArchived = archiveResult.rowsArchived;
    result.rowsDeleted = archiveResult.rowsDeleted;
  } catch (error) {
    result.error = `Archive failed: ${error.message}`;
  }

  return result;
}

/**
 * Main archive function - Optimized
 * Default: Maintains 90 days data in public database, archives older data
 *
 * Query Parameters / Body:
 *   - months=4 : Number of months to retain (e.g., 4 months = 120 days)
 *   - days=120 : Direct days to retain (alternative to months)
 *   - exportPath=/path/to/save : Optional path to save CSV export files
 *
 * Examples:
 *   - Default: Archive data older than 90 days (keep last 90 days)
 *   - ?months=4 : Keep last 120 days, archive older data
 *   - ?days=60 : Keep last 60 days, archive older data
 *   - With export: { "days": 90, "exportPath": "D:/backups" }
 */
export const archiveOldData = async (req, res) => {
  const startTime = Date.now();

  const monthsParam = req.body?.months || req.query.months;
  const daysParam = req.body?.days || req.query.days;
  const exportPath = req.body?.exportPath || req.query.exportPath;

  let retentionDays = DEFAULT_RETENTION_DAYS;
  if (daysParam) {
    retentionDays = parseInt(daysParam, 10);
  } else if (monthsParam) {
    retentionDays = Math.round(parseFloat(monthsParam) * 30);
  }

  if (isNaN(retentionDays) || retentionDays < 1) {
    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid retention period. Please provide valid months or days (minimum 1 day).',
      hint: 'Please provide a valid number of days (minimum 1) or months',
    });
  }

  if (exportPath && !path.isAbsolute(exportPath)) {
    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Export path must be an absolute path.',
      hint: 'Please provide an absolute file system path (e.g., /path/to/directory or D:/backups)',
    });
  }

  const summary = {
    success: false,
    timestamp: new Date().toISOString(),
    retentionDays: retentionDays,
    retentionMonths: monthsParam ? parseFloat(monthsParam) : (retentionDays / 30).toFixed(1),
    exportPath: exportPath || null,
    tablesProcessed: 0,
    tablesSkipped: 0,
    totalRowsArchived: 0,
    totalRowsDeleted: 0,
    results: [],
    errors: [],
    duration: 0,
  };

  try {
    await ensureArchiveSchema();

    const tableResults = await Promise.allSettled(
      ARCHIVABLE_TABLES.map((tableName) =>
        processTableForArchive(tableName, retentionDays, exportPath)
      )
    );

    for (const [index, result] of tableResults.entries()) {
      const tableName = ARCHIVABLE_TABLES[index];

      if (result.status === 'fulfilled') {
        const tableResult = result.value;

        if (tableResult.error) {
          summary.tablesSkipped++;
          summary.errors.push({ table: tableName, error: tableResult.error });
        } else {
          summary.tablesProcessed++;
          summary.totalRowsArchived += tableResult.rowsArchived;
          summary.totalRowsDeleted += tableResult.rowsDeleted;
          summary.results.push({
            table: tableName,
            dateColumn: tableResult.dateColumn,
            rowsArchived: tableResult.rowsArchived,
            rowsDeleted: tableResult.rowsDeleted,
            exported: tableResult.exported,
          });
        }
      } else {
        summary.tablesSkipped++;
        summary.errors.push({ table: tableName, error: result.reason?.message || 'Unknown error' });
      }
    }

    summary.success = summary.errors.length === 0;
    summary.duration = ((Date.now() - startTime) / 1000).toFixed(2);

    const message = summary.success
      ? `Data archiving completed. Kept last ${retentionDays} days, archived older data.`
      : 'Data archiving completed with some errors';

    return ResponseUtils.sendSuccess(res, {
      data: summary,
      message,
    });
  } catch (error) {
    summary.success = false;
    summary.duration = ((Date.now() - startTime) / 1000).toFixed(2);
    summary.errors.push({ fatal: true, error: error.message });

    return ResponseUtils.sendError(res, {
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Data archiving failed',
      details: error.message,
      errorMeta: { summary },
    });
  }
};

/**
 * Standalone endpoint to clean old .xml files on the server
 * Uses directory from .env file (TXT_FILES_DIRECTORY) by default
 *
 * Query Parameters / Body:
 *   - days=90 : Number of days to retain (default: 90)
 *   - directory=/path/to/files : Optional directory override (uses .env if not provided)
 *   - recursive=true : Scan subdirectories recursively (default: false)
 */
export const cleanTxtFiles = async (req, res) => {
  const startTime = Date.now();

  const daysParam = req.body?.days || req.query.days;
  const retentionDays = daysParam ? parseInt(daysParam, 10) : DEFAULT_RETENTION_DAYS;

  if (isNaN(retentionDays) || retentionDays < 1) {
    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid retention period. Please provide valid days (minimum 1 day).',
      hint: 'Please provide a valid number of days (minimum 1)',
    });
  }

  const txtFilesDirectory = req.body?.directory || req.query.directory || TXT_FILES_DIRECTORY;

  if (!txtFilesDirectory) {
    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message:
        'Directory path not found. Please set TXT_FILES_DIRECTORY in .env file or provide directory parameter.',
      hint: 'Set TXT_FILES_DIRECTORY in your .env file or provide the directory parameter',
    });
  }

  const recursiveScan = req.body?.recursive === true || req.query.recursive === 'true';

  try {
    const result = await deleteOldXmlFiles(retentionDays, txtFilesDirectory, recursiveScan);
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    const message =
      result.errors.length === 0
        ? '.xml files cleanup completed successfully'
        : '.xml files cleanup completed with some errors';

    return ResponseUtils.sendSuccess(res, {
      data: {
        ...result,
        duration: duration,
        timestamp: new Date().toISOString(),
      },
      message,
    });
  } catch (error) {
    return ResponseUtils.sendError(res, {
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: '.xml files cleanup failed',
      details: error.message,
      errorMeta: {
        directory: txtFilesDirectory,
        retentionDays: retentionDays,
        duration: ((Date.now() - startTime) / 1000).toFixed(2),
      },
    });
  }
};

/**
 * Cron job wrapper for XML file cleanup
 * Runs automatically with default settings (90 days retention)
 * Emits real-time progress messages to UI via Socket.IO
 */
export async function cleanupXmlFilesCron() {
  try {
    const result = await deleteOldXmlFiles(
      DEFAULT_RETENTION_DAYS,
      TXT_FILES_DIRECTORY,
      false,
      true
    );
    console.log(
      `📁 XML files cleanup (cron): Scanned ${result.filesScanned}, Deleted ${result.filesDeleted}, Kept ${result.filesSkipped}`
    );
    return result;
  } catch (error) {
    console.error('❌ XML files cleanup (cron) failed:', error.message);
    emitToAll('xml-cleanup-error', {
      message: `❌ XML cleanup cron job failed: ${error.message}`,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
    throw error;
  }
}
