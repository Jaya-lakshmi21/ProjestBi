import { PrismaClient } from '@prisma/client';
import DashboardDB from './DashboardDB.js';
import { formatDbTimestampHumanReadable } from '../utils/utils.js';

const prisma = new PrismaClient();

class LSDataDB {
    static async getConsumptionByDateRange(meterId, startDate, endDate) {
        try {
            const data = await prisma.ls_data.findMany({
                where: {
                    meter_id: meterId,
                    survey_date: {
                        gte: startDate,
                        lte: endDate
                    }
                },
                select: {
                    interval_date_time: true,
                    kva_import: true,
                    kva_export: true
                },
                orderBy: {
                    interval_date_time: 'asc'
                }
            });

            // Reuse meter ID mapping logic from DashboardDB
            const kVAhI_set = new Set(DashboardDB.kVAhI_meterIds);
            const kVAhE_set = new Set(DashboardDB.kVAhE_meterIds);
            
            let kVAhField;
            if (kVAhI_set.has(meterId)) kVAhField = 'kva_import';
            else if (kVAhE_set.has(meterId)) kVAhField = 'kva_export';
            else kVAhField = 'kva_import'; // Default to import

            // Values are already consumption per interval (not cumulative)
            const result = data.map(item => ({
                dateTime: formatDbTimestampHumanReadable(item.interval_date_time),
                consumption: Number(item[kVAhField] || 0)
            }));

            return result;
        } catch (error) {
            throw error;
        }
    }
}

export default LSDataDB;
