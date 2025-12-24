import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

class ConsumptionDB {
    static async createConsumptionRecord(consumptionData) {
        try {
            const newRecord = await prisma.snapshot_data.create({
                data: {
                    meterId: consumptionData.meterId,
                    snapshot_Time: new Date(consumptionData.snapshot_Time || consumptionData.snapshot_Time),
                    kWh_I: consumptionData.kWh_I ? parseFloat(consumptionData.kWh_I) : null,
                    kWh_E: consumptionData.kWh_E ? parseFloat(consumptionData.kWh_E) : null,
                    kVAh_I: consumptionData.kVAh_I ? parseFloat(consumptionData.kVAh_I) : null,
                    kVAh_E: consumptionData.kVAh_E ? parseFloat(consumptionData.kVAh_E) : null,
                    kVArh_Ld_I: consumptionData.kVArh_Ld_I ? parseFloat(consumptionData.kVArh_Ld_I) : null,
                    kVArh_Ld_E: consumptionData.kVArh_Ld_E ? parseFloat(consumptionData.kVArh_Ld_E) : null,
                    kVArh_Lg_I: consumptionData.kVArh_Lg_I ? parseFloat(consumptionData.kVArh_Lg_I) : null,
                    kVArh_Lg_E: consumptionData.kVArh_Lg_E ? parseFloat(consumptionData.kVArh_Lg_E) : null
                },
                include: {
                    meters: {
                        select: {
                            meterNumber: true,
                            serialNumber: true
                        }
                    }
                }
            });

            return newRecord;
        } catch (error) {
            console.error('ConsumptionDB.createConsumptionRecord: Database error:', error);
            throw error;
        }
    }

    static async getConsumptionByMeter(meterId, startDate = null, endDate = null, limit = 100) {
        try {
            const whereClause = { meterId: parseInt(meterId) };
            
            if (startDate && endDate) {
                whereClause.snapshot_Time = {
                    gte: new Date(startDate),
                    lte: new Date(endDate)
                };
            }

            const records = await prisma.snapshot_data.findMany({
                where: whereClause,
                include: {
                    meters: {
                        select: {
                            meterNumber: true,
                            serialNumber: true
                        }
                    }
                },
                orderBy: { snapshot_Time: 'desc' },
                take: limit
            });

            return records;
        } catch (error) {
            console.error('ConsumptionDB.getConsumptionByMeter: Database error:', error);
            throw error;
        }
    }

    static async getLatestConsumptionByMeter(meterId) {
        try {
            const latestRecord = await prisma.snapshot_data.findFirst({
                where: { meterId: parseInt(meterId) },
                include: {
                    meters: {
                        select: {
                            meterNumber: true,
                            serialNumber: true
                        }
                    }
                },
                orderBy: { snapshot_Time: 'desc' }
            });

            return latestRecord;
        } catch (error) {
            console.error('ConsumptionDB.getLatestConsumptionByMeter: Database error:', error);
            throw error;
        }
    }

    static async getConsumptionStats(meterId = null, startDate = null, endDate = null) {
        try {
            const whereClause = {};
            
            if (meterId) {
                whereClause.meterId = parseInt(meterId);
            }
            
            if (startDate && endDate) {
                whereClause.snapshot_Time = {
                    gte: new Date(startDate),
                    lte: new Date(endDate)
                };
            }

            const stats = await prisma.snapshot_data.aggregate({
                where: whereClause,
                _count: { id: true },
                _avg: {
                    kWh_I: true,
                    kWh_E: true,
                    kVAh_I: true,
                    kVAh_E: true,
                    kVArh_Ld_I: true,
                    kVArh_Ld_E: true,
                    kVArh_Lg_I: true,
                    kVArh_Lg_E: true
                },
                _max: {
                    kWh_I: true,
                    kWh_E: true,
                    kVAh_I: true,
                    kVAh_E: true
                }
            });

            return stats;
        } catch (error) {
            console.error('ConsumptionDB.getConsumptionStats: Database error:', error);
            throw error;
        }
    }

    static async deleteConsumptionRecord(id) {
        try {
            const deletedRecord = await prisma.snapshot_data.delete({
                where: { id: BigInt(id) }
            });

            return deletedRecord;
        } catch (error) {
            console.error('ConsumptionDB.deleteConsumptionRecord: Database error:', error);
            throw error;
        }
    }

    static async bulkCreateConsumptionRecords(records) {
        try {
            const formattedRecords = records.map(record => ({
                meterId: record.meterId,
                snapshot_Time: new Date(record.snapshot_Time || record.readingDatetime),
                kWh_I: record.kWh_I ? parseFloat(record.kWh_I) : null,
                kWh_E: record.kWh_E ? parseFloat(record.kWh_E) : null,
                kVAh_I: record.kVAh_I ? parseFloat(record.kVAh_I) : null,
                kVAh_E: record.kVAh_E ? parseFloat(record.kVAh_E) : null,
                kVArh_Ld_I: record.kVArh_Ld_I ? parseFloat(record.kVArh_Ld_I) : null,
                kVArh_Ld_E: record.kVArh_Ld_E ? parseFloat(record.kVArh_Ld_E) : null,
                kVArh_Lg_I: record.kVArh_Lg_I ? parseFloat(record.kVArh_Lg_I) : null,
                kVArh_Lg_E: record.kVArh_Lg_E ? parseFloat(record.kVArh_Lg_E) : null
            }));

            const result = await prisma.snapshot_data.createMany({
                data: formattedRecords,
                skipDuplicates: true // Skip records that would violate unique constraint
            });

            return result;
        } catch (error) {
            console.error('ConsumptionDB.bulkCreateConsumptionRecords: Database error:', error);
            throw error;
        }
    }
}

export default ConsumptionDB;
