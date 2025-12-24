import { v4 as uuidv4 } from 'uuid';
import PaginationService from './Pagination.js';

/**
 * Canonical Response Utilities
 * Provides standardized success and error response formats across the application
 */
class ResponseUtils {
  /**
   * Generate canonical success response
   * @param {Object} params - Response parameters
   * @param {Object} params.data - Response data
   * @param {Object} params.meta - Metadata (pagination, etc.)
   * @param {string} params.message - Success message
   * @param {string} params.traceId - Optional trace ID
   * @returns {Object} Canonical success envelope
   */
  static success({ data = {}, meta = {}, message = 'Success', traceId = null }) {
    return {
      status: 'success',
      timestamp: new Date().toISOString(),
      traceId: traceId || uuidv4(),
      message,
      meta,
      data,
    };
  }

  /**
   * Generate canonical error response
   * @param {Object} params - Error parameters
   * @param {string} params.code - Error code
   * @param {string} params.message - Human-readable error message
   * @param {string} params.details - Optional detailed error information
   * @param {string} params.docsUrl - Optional documentation URL
   * @param {string} params.hint - Optional actionable hint
   * @param {Array} params.fieldErrors - Optional field-specific errors
   * @param {Object} params.errorMeta - Optional metadata (rate limits, retry info)
   * @param {string} params.traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static error({
    code = 'INTERNAL_SERVER_ERROR',
    message = 'An error occurred',
    details = null,
    docsUrl = null,
    hint = null,
    fieldErrors = [],
    errorMeta = {},
    traceId = null,
  }) {
    const errorResponse = {
      status: 'error',
      timestamp: new Date().toISOString(),
      traceId: traceId || uuidv4(),
      error: {
        code,
        message,
      },
    };

    if (details) errorResponse.error.details = details;
    if (docsUrl) errorResponse.error.docsUrl = docsUrl;
    if (hint) errorResponse.error.hint = hint;
    if (fieldErrors.length > 0) errorResponse.error.fieldErrors = fieldErrors;
    if (Object.keys(errorMeta).length > 0) errorResponse.error.meta = errorMeta;

    return errorResponse;
  }

  /**
   * Generate pagination metadata using PaginationService
   * @param {Object} params - Pagination parameters
   * @param {number} params.currentPage - Current page number
   * @param {number} params.pageSize - Items per page
   * @param {number} params.totalCount - Total number of items
   * @returns {Object} Pagination metadata
   */
  static paginationMeta({ currentPage, pageSize, totalCount }) {
    return {
      pagination: PaginationService.buildPaginationObject(currentPage, pageSize, totalCount),
    };
  }

  /**
   * Handle different error types and return appropriate error response
   * @param {Error} error - Error object
   * @param {string} context - Context where error occurred
   * @param {string} traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static handleError(error, context = 'Operation', traceId = null) {
    console.error(`${context} Error:`, {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      traceId: traceId || uuidv4(),
    });

    if (error.code === 'P2002') {
      return ResponseUtils.error({
        code: 'DUPLICATE_ENTRY',
        message: 'A record with this information already exists',
        details: error.message,
        hint: 'Please use unique values for the specified fields',
        traceId,
      });
    }

    if (error.code === 'P2025') {
      return ResponseUtils.error({
        code: 'NOT_FOUND',
        message: 'The requested resource was not found',
        details: error.message,
        hint: 'Please verify the ID and try again',
        traceId,
      });
    }

    if (error.code === 'P2003') {
      return ResponseUtils.error({
        code: 'FOREIGN_KEY_CONSTRAINT',
        message: 'Cannot perform this operation due to related records',
        details: error.message,
        hint: 'Please ensure all related records are properly configured',
        traceId,
      });
    }

    if (error.name === 'ValidationError') {
      return ResponseUtils.error({
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        details: error.message,
        fieldErrors: error.errors || [],
        hint: 'Please check the input fields and try again',
        traceId,
      });
    }

    if (error.name === 'UnauthorizedError' || error.code === 'UNAUTHORIZED') {
      return ResponseUtils.error({
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
        details: error.message,
        hint: 'Please provide valid authentication credentials',
        traceId,
      });
    }

    if (error.name === 'ForbiddenError' || error.code === 'FORBIDDEN') {
      return ResponseUtils.error({
        code: 'FORBIDDEN',
        message: 'Access denied',
        details: error.message,
        hint: 'You do not have permission to perform this action',
        traceId,
      });
    }

    return ResponseUtils.error({
      code: error.code || 'INTERNAL_SERVER_ERROR',
      message: error.message || 'An unexpected error occurred',
      details: process.env.NODE_ENV === 'development' ? error.stack : null,
      hint: 'Please try again later or contact support if the problem persists',
      traceId,
    });
  }

  /**
   * Validation error helper
   * @param {Array} fieldErrors - Array of field-specific errors
   * @param {string} message - General validation message
   * @param {string} traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static validationError(fieldErrors = [], message = 'Validation failed', traceId = null) {
    return ResponseUtils.error({
      code: 'VALIDATION_ERROR',
      message,
      fieldErrors,
      hint: 'Please check the highlighted fields and try again',
      traceId,
    });
  }

  /**
   * Not found error helper
   * @param {string} resource - Resource type that was not found
   * @param {string} identifier - Identifier used to search
   * @param {string} traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static notFound(resource = 'Resource', identifier = '', traceId = null) {
    return ResponseUtils.error({
      code: 'NOT_FOUND',
      message: `${resource} not found`,
      details: identifier
        ? `No ${resource.toLowerCase()} found with identifier: ${identifier}`
        : undefined,
      hint: `Please verify the ${resource.toLowerCase()} ID and try again`,
      traceId,
    });
  }

  /**
   * Bad request error helper
   * @param {string} message - Error message
   * @param {Object} params - Additional parameters
   * @param {string} params.details - Error details
   * @param {string} params.hint - Actionable hint
   * @param {Array} params.fieldErrors - Field-specific errors
   * @param {string} params.traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static badRequest({ message, details = null, hint = null, fieldErrors = [], traceId = null }) {
    return ResponseUtils.error({
      code: 'BAD_REQUEST',
      message,
      details,
      hint,
      fieldErrors,
      traceId,
    });
  }

  /**
   * Unauthorized error helper
   * @param {string} message - Error message
   * @param {string} traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static unauthorized(message = 'Authentication required', traceId = null) {
    return ResponseUtils.error({
      code: 'UNAUTHORIZED',
      message,
      hint: 'Please provide valid authentication credentials',
      traceId,
    });
  }

  /**
   * Forbidden error helper
   * @param {string} message - Error message
   * @param {string} traceId - Optional trace ID
   * @returns {Object} Canonical error envelope
   */
  static forbidden(message = 'Access denied', traceId = null) {
    return ResponseUtils.error({
      code: 'FORBIDDEN',
      message,
      hint: 'You do not have permission to perform this action',
      traceId,
    });
  }

  /**
   * Send success response via Express res object
   * @param {Object} res - Express response object
   * @param {Object} params - Response parameters
   * @param {number} params.statusCode - HTTP status code (default: 200)
   * @param {Object} params.data - Response data
   * @param {Object} params.meta - Metadata
   * @param {string} params.message - Success message
   * @param {string} params.traceId - Optional trace ID
   */
  static sendSuccess(
    res,
    { statusCode = 200, data = {}, meta = {}, message = 'Success', traceId = null }
  ) {
    const response = ResponseUtils.success({ data, meta, message, traceId });
    return res.status(statusCode).json(response);
  }

  /**
   * Send error response via Express res object
   * @param {Object} res - Express response object
   * @param {Object} params - Error parameters
   * @param {number} params.statusCode - HTTP status code (default: 500)
   * @param {string} params.code - Error code
   * @param {string} params.message - Error message
   * @param {string} params.details - Error details
   * @param {string} params.hint - Actionable hint
   * @param {Array} params.fieldErrors - Field errors
   * @param {Object} params.errorMeta - Error metadata
   * @param {string} params.traceId - Optional trace ID
   */
  static sendError(
    res,
    {
      statusCode = 500,
      code = 'INTERNAL_SERVER_ERROR',
      message = 'An error occurred',
      details = null,
      hint = null,
      fieldErrors = [],
      errorMeta = {},
      traceId = null,
    }
  ) {
    const response = ResponseUtils.error({
      code,
      message,
      details,
      hint,
      fieldErrors,
      errorMeta,
      traceId,
    });
    return res.status(statusCode).json(response);
  }

  /**
   * Handle async controller errors and send appropriate response
   * @param {Error} error - Error object
   * @param {Object} res - Express response object
   * @param {string} context - Context where error occurred
   * @param {string} traceId - Optional trace ID
   */
  static handleControllerError(error, res, context = 'Operation', traceId = null) {
    const errorResponse = ResponseUtils.handleError(error, context, traceId);

    let statusCode = 500;
    if (errorResponse.error.code === 'NOT_FOUND') statusCode = 404;
    else if (errorResponse.error.code === 'VALIDATION_ERROR') statusCode = 400;
    else if (errorResponse.error.code === 'BAD_REQUEST') statusCode = 400;
    else if (errorResponse.error.code === 'UNAUTHORIZED') statusCode = 401;
    else if (errorResponse.error.code === 'FORBIDDEN') statusCode = 403;
    else if (errorResponse.error.code === 'DUPLICATE_ENTRY') statusCode = 409;

    return res.status(statusCode).json(errorResponse);
  }
}

export default ResponseUtils;
