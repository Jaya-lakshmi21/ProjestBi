import LSDataDB from '../models/LSDataDB.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getConsumptionByDateRange = async (req, res) => {
    try {
        const { meterId, startDate, endDate } = req.query;

        if (!meterId || !startDate || !endDate) {
            return ResponseUtils.sendError(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'meterId, startDate, and endDate are required',
                hint: 'Please provide all required query parameters: meterId, startDate, and endDate',
            });
        }

        const data = await LSDataDB.getConsumptionByDateRange(
            parseInt(meterId),
            new Date(startDate),
            new Date(endDate)
        );

        return ResponseUtils.sendSuccess(res, {
            data: data,
            message: 'Consumption data retrieved successfully',
        });
    } catch (error) {
        return ResponseUtils.handleControllerError(error, res, 'Get Consumption By Date Range');
    }
};
