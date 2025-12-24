class PaginationService {
  static calculateSkip(page, pageSize) {
    return (page - 1) * pageSize;
  }

  static buildPaginationObject(page, pageSize, totalCount) {
    const totalPages = Math.ceil(totalCount / pageSize);

    return {
      currentPage: page,
      totalPages,
      totalCount,
      pageSize,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }

  /**
   * Validate and normalize pagination parameters
   * Supports both 'limit' and 'pageSize' query parameters for backward compatibility
   * @param {string|number} page - Page number (default: 1)
   * @param {string|number} pageSize - Items per page (supports 'limit' as alias, default: 10)
   * @returns {Object} Normalized pagination params { page, pageSize }
   */
  static validatePaginationParams(page, pageSize = null, limit = null) {
    const validPage = Math.max(1, parseInt(page) || 1);
    // Support both 'pageSize' and 'limit' for backward compatibility
    const sizeParam = pageSize || limit || 10;
    const validPageSize = Math.max(1, Math.min(100, parseInt(sizeParam) || 10));

    return {
      page: validPage,
      pageSize: validPageSize,
    };
  }

  /**
   * Format pagination response with data
   * @param {Array} data - Response data array
   * @param {number} page - Current page
   * @param {number} pageSize - Items per page
   * @param {number} totalCount - Total count of items
   * @returns {Object} Formatted response with data and pagination
   */
  static formatPaginationResponse(data, page, pageSize, totalCount) {
    return {
      data,
      pagination: this.buildPaginationObject(page, pageSize, totalCount),
    };
  }

  /**
   * Build skip (offset) value for database queries
   * @param {number} page - Current page number
   * @param {number} pageSize - Items per page
   * @returns {number} Skip/offset value for database queries
   */
  static getSkipValue(page, pageSize) {
    return this.calculateSkip(page, pageSize);
  }
}

export default PaginationService;
