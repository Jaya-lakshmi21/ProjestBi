import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import AssetDB from '../models/AssetDB.js';
import { generateCacheKey, getOrSet, invalidatePattern } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';
const prisma = new PrismaClient();

export const getAllAssets = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;

    // Cache assets (5 minutes TTL - hierarchical data doesn't change often)
    const cacheKey = generateCacheKey('assets:all', { locationId: userLocationId || 'all' });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const assets = await AssetDB.getAllAssets(userLocationId);
        return {
          data: assets,
          userLocation: userLocationId,
          filteredByLocation: !!userLocationId,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        userLocation: result.userLocation,
        filteredByLocation: result.filteredByLocation,
      },
      message: 'Hierarchical assets retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching hierarchical assets:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Assets');
  }
};

export const addAsset = async (req, res) => {
  try {
    // Use validated data from middleware
    const assetData = req.validatedData;
    const userLocationId = req.user?.locationId;

    // Assign user's location to the new asset if available
    if (userLocationId) {
      assetData.locationId = userLocationId;
    }

    const result = await AssetDB.addAsset(assetData);

    // Invalidate asset-related caches
    await invalidatePattern('assets:*');

    // Return appropriate response based on result status
    return ResponseUtils.sendSuccess(res, {
      data: result,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
        warning: result.status === 'warning',
      },
      message: result.message,
    });
  } catch (error) {
    console.error('Error adding asset:', error);
    return ResponseUtils.handleControllerError(error, res, 'Add Asset');
  }
};

export const bulkUploadAssets = async (req, res) => {
  try {
    // Use validated data from middleware
    const { assets } = req.validatedData;
    const userLocationId = req.user?.locationId;

    // Assign user's location to all assets if available
    if (userLocationId) {
      assets.forEach(asset => {
        asset.locationId = userLocationId;
      });
    }

    const result = await AssetDB.bulkUploadAssets(assets);

    // Invalidate asset-related caches
    await invalidatePattern('assets:*');

    return ResponseUtils.sendSuccess(res, {
      data: result,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: result.message,
    });
  } catch (error) {
    console.error('Error bulk uploading assets:', error);
    return ResponseUtils.handleControllerError(error, res, 'Bulk Upload Assets');
  }
};

export const bulkUploadFromExcel = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;

    // Check if file is uploaded
    if (!req.file) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'No file uploaded. Please attach an Excel file.',
        hint: 'Please upload an Excel file using the file upload field',
      });
    }

    // Read Excel file from memory
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0]; // first sheet
    const worksheet = workbook.Sheets[sheetName];

    // Convert Excel sheet to JSON
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    if (!jsonData || !Array.isArray(jsonData) || jsonData.length === 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Excel file is empty or invalid.',
        hint: 'Please ensure the Excel file contains data in the correct format',
      });
    }

    console.log('📊 Received Excel rows:', jsonData.length);

    // Use your existing DB method
    const results = await AssetDB.bulkUploadFromExcelData(jsonData, userLocationId);

    return ResponseUtils.sendSuccess(res, {
      data: {
        summary: results,
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: `Excel processed successfully. ${results.successful} successful, ${results.duplicates} duplicates, ${results.failed} failed.`,
    });
  } catch (error) {
    console.error('Error processing Excel file:', error);
    return ResponseUtils.handleControllerError(error, res, 'Bulk Upload Assets From Excel');
  }
};

// Download Excel template with location type names first + custom columns after
export const downloadTemplate = async (req, res) => {
  try {
    const customColumns = [
      'locationName',
      'locationCode',
      'latitude',
      'longitude',
      'consumerNumber',
      'consumerName',
      'email',
      'primaryPhone',
      'alternatePhone',
      'connectionType',
      'category',
      'sanctionedLoad',
      'connectionDate',
      'meterNumber',
      'serialNumber',
      'manufacturer',
      'model',
      'type',
      'phase',
      'status',
      'installationDate',
      'ctRation',
      'ptRation',
    ];

    const locationTypes = await prisma.location_types.findMany({ select: { name: true } });
    const locationTypeNames = locationTypes.map(lt => lt.name).filter(Boolean);

    // ✅ Location type names first, then custom columns
    const headers = [...locationTypeNames, ...customColumns];

    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename=bulk_upload_template.xlsx');
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.send(buffer);
  } catch (error) {
    console.error('Error generating template:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to generate template', error: error.message });
  }
};

// Upload Excel file (frontend -> backend)
export const uploadExcelFile = async (req, res) => {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: 'No file uploaded. Please attach an Excel file.' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    if (!jsonData || jsonData.length === 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Excel file is empty or invalid.',
        hint: 'Please ensure the Excel file contains data in the correct format',
      });
    }

    // Call the new hierarchical importer
    const results = await AssetDB.importHierarchyFromCustomExcelRows(jsonData);
    return ResponseUtils.sendSuccess(res, {
      data: results,
      message: 'Import completed',
    });
  } catch (error) {
    console.error('Error processing uploaded Excel file:', error);
    return ResponseUtils.handleControllerError(error, res, 'Import Hierarchy From Excel');
  }
};

// Test endpoint: reads Excel from hardcoded path and imports
export const testImportFromFile = async (req, res) => {
  try {
    const testFilePath = 'C:/Users/Pooja/Downloads/bulk_upload_template_code.xlsx';
    console.log('🧪 Testing import from:', testFilePath);

    if (!fs.existsSync(testFilePath)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: `Test file not found at: ${testFilePath}`,
        hint: 'Please ensure the test file exists at the specified path',
      });
    }

    const workbook = XLSX.readFile(testFilePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    if (!jsonData || jsonData.length === 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Test Excel file is empty or invalid.',
        hint: 'Please ensure the test Excel file contains data in the correct format',
      });
    }

    console.log('📊 Test file rows:', jsonData.length);
    console.log('🔎 Test file headers:', Object.keys(jsonData[0] || {}));

    // Call the importer
    const results = await AssetDB.importHierarchyFromCustomExcelRows(jsonData);

    return ResponseUtils.sendSuccess(res, {
      data: results,
      message: 'Test import completed',
    });
  } catch (error) {
    console.error('Error in test import:', error);
    return ResponseUtils.handleControllerError(error, res, 'Test Import Hierarchy');
  }
};

export const bulkUploadFromFilePath = async (req, res) => {
  try {
    // Resolve file path from query/body or default
    const inputPath =
      req.query.filePath ||
      req.body?.filePath ||
      'C:/Users/Pooja/Downloads/Testing_Location_type.xlsx';
    const filePath = path.resolve(inputPath);
    console.log('📂 File path:', filePath);

    if (!fs.existsSync(filePath)) {
      return res
        .status(400)
        .json({ success: false, message: `File not found at path: ${filePath}` });
    }

    // Read workbook and first sheet
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Convert sheet to JSON
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: null });
    console.log(`📊 Total rows (excluding header): ${jsonData.length}`);
    console.log('🔎 Sample row:', jsonData[0]);

    if (!jsonData.length) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Excel file is empty.',
        hint: 'Please ensure the Excel file contains data',
      });
    }

    // Call AssetDB method once for all rows
    const results = await AssetDB.bulkUploadLocationTypesFromExcelData(jsonData);

    return ResponseUtils.sendSuccess(res, {
      data: results,
      message: `Processed successfully. Created: ${results.successful}, Updated: ${results.updated}, Failed: ${results.failed}, Duplicates: ${results.duplicates}`,
    });
  } catch (error) {
    console.error('Error processing Excel file:', error);
    return ResponseUtils.handleControllerError(error, res, 'Bulk Upload Location Types From Excel');
  }
};
