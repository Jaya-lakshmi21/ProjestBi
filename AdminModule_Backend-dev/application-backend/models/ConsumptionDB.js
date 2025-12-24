import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

class ConsumptionDB {
  static async createConsumptionRecord(consumptionData) {
    try {
      const newRecord = await prisma.consumption.create({
        data: {
          meterId: consumptionData.meterId,
          readingDatetime: new Date(consumptionData.readingDatetime),
          kwhImport: consumptionData.kwhImport
            ? parseFloat(consumptionData.kwhImport)
            : null,
          kwhExport: consumptionData.kwhExport
            ? parseFloat(consumptionData.kwhExport)
            : null,
          kvah: consumptionData.kvah ? parseFloat(consumptionData.kvah) : null,
          kvarhImport: consumptionData.kvarhImport
            ? parseFloat(consumptionData.kvarhImport)
            : null,
          kvarhExport: consumptionData.kvarhExport
            ? parseFloat(consumptionData.kvarhExport)
            : null,
          kwMD: consumptionData.kwMD ? parseFloat(consumptionData.kwMD) : null,
          kvaMD: consumptionData.kvaMD
            ? parseFloat(consumptionData.kvaMD)
            : null,
        },
        include: {
          meters: {
            select: {
              meterNumber: true,
              serialNumber: true,
            },
          },
        },
      });

      return newRecord;
    } catch (error) {
      console.error(
        "ConsumptionDB.createConsumptionRecord: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getConsumptionByMeter(
    meterId,
    startDate = null,
    endDate = null,
    limit = 100,
  ) {
    try {
      const whereClause = { meterId: parseInt(meterId) };

      if (startDate && endDate) {
        whereClause.readingDatetime = {
          gte: new Date(startDate),
          lte: new Date(endDate),
        };
      }

      const records = await prisma.consumption.findMany({
        where: whereClause,
        include: {
          meters: {
            select: {
              meterNumber: true,
              serialNumber: true,
            },
          },
        },
        orderBy: { readingDatetime: "desc" },
        take: limit,
      });

      return records;
    } catch (error) {
      console.error(
        "ConsumptionDB.getConsumptionByMeter: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getLatestConsumptionByMeter(meterId) {
    try {
      const latestRecord = await prisma.consumption.findFirst({
        where: { meterId: parseInt(meterId) },
        include: {
          meters: {
            select: {
              meterNumber: true,
              serialNumber: true,
            },
          },
        },
        orderBy: { readingDatetime: "desc" },
      });

      return latestRecord;
    } catch (error) {
      console.error(
        "ConsumptionDB.getLatestConsumptionByMeter: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getConsumptionStats(
    meterId = null,
    startDate = null,
    endDate = null,
  ) {
    try {
      const whereClause = {};

      if (meterId) {
        whereClause.meterId = parseInt(meterId);
      }

      if (startDate && endDate) {
        whereClause.readingDatetime = {
          gte: new Date(startDate),
          lte: new Date(endDate),
        };
      }

      const stats = await prisma.consumption.aggregate({
        where: whereClause,
        _count: { id: true },
        _avg: {
          kwhImport: true,
          kwhExport: true,
          kvah: true,
          kwMD: true,
          kvaMD: true,
        },
        _max: {
          kwhImport: true,
          kwMD: true,
          kvaMD: true,
        },
      });

      return stats;
    } catch (error) {
      console.error(
        "ConsumptionDB.getConsumptionStats: Database error:",
        error,
      );
      throw error;
    }
  }

  static async deleteConsumptionRecord(id) {
    try {
      const deletedRecord = await prisma.consumption.delete({
        where: { id: BigInt(id) },
      });

      return deletedRecord;
    } catch (error) {
      console.error(
        "ConsumptionDB.deleteConsumptionRecord: Database error:",
        error,
      );
      throw error;
    }
  }

  static async bulkCreateConsumptionRecords(records) {
    try {
      const formattedRecords = records.map((record) => ({
        meterId: record.meterId,
        readingDatetime: new Date(record.readingDatetime),
        kwhImport: record.kwhImport ? parseFloat(record.kwhImport) : null,
        kwhExport: record.kwhExport ? parseFloat(record.kwhExport) : null,
        kvah: record.kvah ? parseFloat(record.kvah) : null,
        kvarhImport: record.kvarhImport ? parseFloat(record.kvarhImport) : null,
        kvarhExport: record.kvarhExport ? parseFloat(record.kvarhExport) : null,
        kwMD: record.kwMD ? parseFloat(record.kwMD) : null,
        kvaMD: record.kvaMD ? parseFloat(record.kvaMD) : null,
      }));

      const result = await prisma.consumption.createMany({
        data: formattedRecords,
        skipDuplicates: true, // Skip records that would violate unique constraint
      });

      return result;
    } catch (error) {
      console.error(
        "ConsumptionDB.bulkCreateConsumptionRecords: Database error:",
        error,
      );
      throw error;
    }
  }
}

export default ConsumptionDB;
