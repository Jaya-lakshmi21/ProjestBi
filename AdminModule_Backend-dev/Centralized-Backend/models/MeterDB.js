import { PrismaClient } from '@prisma/client';
import { getDateInYMDFormat } from '../utils/utils.js';
import SearchService from '../services/SearchService.js';  // ← ADD THIS LINE

const prisma = new PrismaClient();

class MeterDB {
    static async getAllMeters() {
        try {
            const meters = await prisma.meters.findMany({
                include: {
                    locations: {
                        include: {
                            consumers: {
                                select: {
                                    id: true,
                                    name: true,
                                    consumerNumber: true
                                }
                            }
                        }
                    },
                    meter_configurations: true,
                    dtrs: {
                        select: {
                            id: true,
                            dtrNumber: true
                        }
                    },
                    meter_readings: {
                        orderBy: { readingDate: 'desc' },
                        take: 1,
                        select: {
                            readingDate: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            });
            return meters;
        } catch (error) {
            console.error('Error getting all meters:', error);
            throw error;
        }
    }

    static async findByMeterNumber(meterNumber) {
        try {
            const meter = await prisma.meters.findUnique({
                where: {meterNumber: meterNumber }, // Search by meterNumber instead of ID
                include: {
                    locations: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            address: true,
                            pincode: true,
                            latitude: true,
                            longitude: true
                        }
                    },
                    meter_configurations: true,
                    dtrs: {
                        select: {
                            id: true,
                            dtrNumber: true,
                            capacity: true,
                            type: true
                        }
                    },
                }
            });
            return meter;
        } catch (error) {
            console.error('Error finding meter by meter number:', error);
            throw error;
        }
    }

  static async findBySerialNumber(serialNumber) {
    try {
      const meter = await prisma.meters.findUnique({
        where: { serialNumber },
      });
      return meter;
    } catch (error) {
      console.error('Error finding meter by serial number:', error);
      throw error;
    }
  }

  // Create new meter
  static async create(meterData) {
    try {
      // Check if meter already exists
      const existingMeterBySerial = await this.findBySerialNumber(meterData.serialNumber);

      if (existingMeterBySerial) {
        throw new Error('Meter already exists with this serial number');
      }

      const newMeter = await prisma.meters.create({
        data: {
          meterNumber: meterData.meterNumber,
          serialNumber: meterData.serialNumber,
          manufacturer: meterData.manufacturer,
          model: meterData.model,
          type: meterData.type,
          phase: parseInt(meterData.phase),

          locationId: parseInt(meterData.locationId),
          installationDate: new Date(getDateInYMDFormat(new Date(meterData.installationDate))),
          dtrId: meterData.dtrId ? parseInt(meterData.dtrId) : null,
          status: 'ACTIVE',
          isInUse: true,
        },
      });

      return newMeter;
    } catch (error) {
      console.error('Error creating meter:', error);
      throw error;
    }
  }

  static async updateMeter(id, updateData) {
    try {
      const updatedMeter = await prisma.meters.update({
        where: { id: parseInt(id) },
        data: {
          ...updateData,
          updatedAt: new Date(),
        },
      });

      return updatedMeter;
    } catch (error) {
      console.error('Error updating meter:', error);
      throw error;
    }
  }

  static async deleteMeter(id) {
    try {
      const deletedMeter = await prisma.meters.update({
        where: { id: parseInt(id) },
        data: {
          status: 'DECOMMISSIONED',
          isInUse: false,
          decommissionDate: new Date(),
        },
      });
      return deletedMeter;
    } catch (error) {
      console.error('Error deleting meter:', error);
      throw error;
    }
  }

  static async getMeterStats() {
    try {
      const totalMeters = await prisma.meters.count();
      const makes = await prisma.meters.groupBy({
        by: ['manufacturer'],
        _count: { manufacturer: true },
      });
      const types = await prisma.meters.groupBy({
        by: ['type'],
        _count: { type: true },
      });

      // Get connection types from meter types since we don't have bills table
      const connectionTypes = await prisma.meters.groupBy({
        by: ['type'],
        _count: { type: true },
      });

      const connTypeCounts = {};
      connectionTypes.forEach((ct) => {
        if (ct.type) {
          connTypeCounts[ct.type] = ct._count.type;
        }
      });

      return {
        totalMeters,
        makes: makes.map((m) => ({ manufacturer: m.manufacturer, count: m._count.manufacturer })),
        types: types.map((t) => ({ type: t.type, count: t._count.type })),
        connectionTypes: connTypeCounts,
      };
    } catch (error) {
      console.error('MeterDB.getMeterStats: Database error:', error);
      throw error;
    }
  }

    static async getMeterView(meterId) {
        try {
            const meter = await prisma.meters.findUnique({
                where: { id: parseInt(meterId) },
                include: {
                    meter_configurations: true,
                    locations: true,
                    dtrs: true,
                }
            });
            if (!meter) throw new Error('Meter not found');
            return meter;
        } catch (error) {
            console.error(' MeterDB.getMeterView: Database error:', error);
            throw error;
        }
    }

    static async getMetersTable(page = 1, limit = 10, filters = {}, userLocationId = null) {
        try {
            const skip = (page - 1) * limit;
            const whereClause = await SearchService.buildDynamicSearch(filters.search, 'meters');

            const totalCount = await prisma.meters.count({ where: whereClause });

            const meters = await prisma.meters.findMany({
                where: whereClause,
                select: {
                    id: true,
                    meterNumber: true,
                    serialNumber: true,
                    manufacturer: true,
                    model: true,
                    type: true,
                    status: true,
                    createdAt: true,
                    locations: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            consumers: {
                                select: {
                                    id: true,
                                    name: true,
                                    consumerNumber: true
                                }
                            }
                        }
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit
            });

      const totalPages = Math.ceil(totalCount / limit);

            return {
                data: meters,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalCount,
                    limit,
                    hasNextPage: page < totalPages,
                    hasPrevPage: page > 1
                }
            };
        } catch (error) {
            console.error('MeterDB.getMetersTable: Database error:', error);
            throw error;
        }
    }

    static async getDataLoggersList() {
        try {
            const dataLoggers = await prisma.modems.findMany({
                where: {
                    meters: {
                        isNot: null
                    }
                },
                include: {
                    meters: {
                        select: {
                            id: true,
                            meterNumber: true,
                            serialNumber: true,
                            manufacturer: true,
                            model: true,
                            type: true,
                            status: true,
                            installationDate: true,
                            updatedAt: true,
                            consumers: {
                                select: {
                                    id: true,
                                    name: true,
                                    consumerNumber: true
                                }
                            },
                            locations: {
                                include: {
                                    consumers: {
                                        select: {
                                            id: true,
                                            name: true
                                        }
                                    }
                                },
                                select: {
                                    id: true,
                                    name: true,
                                    code: true,
                                    address: true,
                                    consumers: true
                                }
                            }
                        }
                    }
                },
                orderBy: { modem_id: 'desc' }
            });

      return dataLoggers;
    } catch (error) {
      console.error(' MeterDB.getDataLoggersList: Database error:', error);
      throw error;
    }
  }

  static async getMeterIdByLocationId(locationId) {
    try {
      const meter = await prisma.meters.findFirst({
        where: { locationId },
        select: { id: true },
      });

      return meter?.id || null;
    } catch (error) {
      console.error('MeterDB.getMeterIdByLocationId:', error);
      throw error;
    }
  }

  static async getMeterNumberByLocationId(locationId) {
    try {
      const meter = await prisma.meters.findFirst({
        where: { locationId },
        select: { meterNumber: true },
      });

      return meter?.meterNumber || null;
    } catch (error) {
      console.error('MeterDB.getMeterNumberByLocationId:', error);
      throw error;
    }
  }

  static async getLastCommunicationDate(meterId) {
    try {
      const latestReading = await prisma.meter_readings.findFirst({
        where: { meterId },
        select: { readingDate: true },
        orderBy: { readingDate: 'desc' },
      });

      return latestReading?.readingDate || null;
    } catch (error) {
      console.error('MeterDB.getLastCommunicationDate:', error);
      throw error;
    }
  }

    static async getMeterHistory(meterId) {
        try {
            const meter = await prisma.meters.findUnique({
                where: { id: parseInt(meterId) },
                include: {
                    locations: {
                        select: {
                            id: true,
                            name: true,
                            code: true
                        }
                    },
                    modems: true
                }
            });

      if (!meter) {
        throw new Error('Meter not found');
      }

      return {
        id: meter.id,
        meterNumber: meter.meterNumber,
        serialNumber: meter.serialNumber,
        manufacturer: meter.manufacturer,
        model: meter.model,
        type: meter.type,
        status: meter.status,
        installationDate: meter.installationDate,
        location: meter.location,
        modem: meter.modem,
      };
    } catch (error) {
      console.error(' MeterDB.getMeterHistory: Database error:', error);
      throw error;
    }
  }
}

export default MeterDB;
