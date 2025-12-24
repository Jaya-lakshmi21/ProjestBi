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

  static validatePaginationParams(page, pageSize) {
    const validPage = Math.max(1, parseInt(page) || 1);
    const validPageSize = Math.max(1, Math.min(100, parseInt(pageSize) || 10));

    return {
      page: validPage,
      pageSize: validPageSize,
    };
  }

  static formatPaginationResponse(data, page, pageSize, totalCount) {
    return {
      data,
      pagination: this.buildPaginationObject(page, pageSize, totalCount),
    };
  }
}

export default PaginationService;
