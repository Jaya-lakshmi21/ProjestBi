import express from 'express';
import multer from 'multer';
import {
  getAllAssets,
  addAsset,
  bulkUploadAssets,
  bulkUploadFromExcel,
  bulkUploadFromFilePath,
  downloadTemplate,
  uploadExcelFile,
  testImportFromFile,
} from '../controllers/assetController.js';
import {
  validateAssetData,
  addAssetSchema,
  bulkUploadAssetsSchema,
} from '../validations/assetValidation.js';
import { populateUserFromCookies } from '../utils/cookieUtils.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });
router.use(populateUserFromCookies);

/**
 * @swagger
 * /api/assets:
 *   get:
 *     summary: Get all assets
 *     description: Retrieve a list of all assets
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Assets retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, getAllAssets);
/**
 * @swagger
 * /api/assets/download-template:
 *   get:
 *     summary: Download asset template
 *     description: Download Excel template for bulk asset upload
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Template file downloaded
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema:
 *               type: string
 *               format: binary
 */
router.get('/download-template', authenticateToken, downloadTemplate);

/**
 * @swagger
 * /api/assets:
 *   post:
 *     summary: Create a new asset
 *     description: Create a new asset. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - assetName
 *               - assetType
 *             properties:
 *               assetName:
 *                 type: string
 *                 example: "Transformer T-001"
 *               assetType:
 *                 type: string
 *                 example: "transformer"
 *               locationId:
 *                 type: string
 *                 example: "loc-123"
 *     responses:
 *       201:
 *         description: Asset created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       403:
 *         description: Forbidden - Insufficient permissions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
// Role-based: Only ADMIN or SUPER_ADMIN can manage assets
router.post(
  '/',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  validateAssetData(addAssetSchema),
  addAsset
);
/**
 * @swagger
 * /api/assets/bulk:
 *   post:
 *     summary: Bulk upload assets
 *     description: Upload multiple assets at once. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - assets
 *             properties:
 *               assets:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       200:
 *         description: Assets uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post(
  '/bulk',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  validateAssetData(bulkUploadAssetsSchema),
  bulkUploadAssets
);
/**
 * @swagger
 * /api/assets/bulk-upload:
 *   post:
 *     summary: Bulk upload from Excel
 *     description: Upload assets from Excel file. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               filePath:
 *                 type: string
 *                 example: "/path/to/file.xlsx"
 *     responses:
 *       200:
 *         description: Assets uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post(
  '/bulk-upload',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  bulkUploadFromExcel
);
/**
 * @swagger
 * /api/assets/bulk-upload-from-path:
 *   post:
 *     summary: Bulk upload from file path
 *     description: Upload assets from a file path. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - filePath
 *             properties:
 *               filePath:
 *                 type: string
 *                 example: "/path/to/file.xlsx"
 *     responses:
 *       200:
 *         description: Assets uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post(
  '/bulk-upload-from-path',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  bulkUploadFromFilePath
);
/**
 * @swagger
 * /api/assets/upload-excel:
 *   post:
 *     summary: Upload Excel file
 *     description: Upload an Excel file for asset import. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Excel file to upload
 *     responses:
 *       200:
 *         description: File uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post(
  '/upload-excel',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  upload.single('file'),
  uploadExcelFile
);
/**
 * @swagger
 * /api/assets/test-import:
 *   get:
 *     summary: Test import from file
 *     description: Test importing assets from file. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Import test completed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get(
  '/test-import',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  testImportFromFile
);

export default router;
