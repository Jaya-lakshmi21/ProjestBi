import ConsumerDB from '../models/ConsumerDB.js';
import MeterDB from '../models/MeterDB.js';
import { getServices } from '../services/index.js';
import SearchService from '../services/SearchService.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getAllMeters = async (req, res) => {
    try {
        const userLocationId = req.user?.locationId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;

        const metersData = await MeterDB.getAllMeters();

        const formatted = metersData.map((m, idx) => {
            const getCommunicationStatus = (meter) => {
                if (!meter.meter_readings || meter.meter_readings.length === 0) {
                    return 'Non-Communicating';
                }

                const today = new Date();
                const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

                const hasTodayReading = meter.meter_readings.some(reading => {
                    const readingDate = new Date(reading.readingDate);
                    return readingDate >= todayStart;
                });

                return hasTodayReading ? 'Communicating' : 'Non-Communicating';
            };

            return {
                sNo: idx + 1,
                consumerName: m.consumers?.name || m.locations?.consumers?.name || 'NA',
                meterNo: m.meterNumber || 'NA',
                location: m.locations?.name || 'NA',
                communicationStatus: getCommunicationStatus(m),
                lastCommunicationDate: m.meter_readings?.[0]?.readingDate ?
                    new Date(m.meter_readings[0].readingDate).toISOString().slice(0, 19).replace('T', ' ') : 'No Data',
                actions: 'View'
            };
        });

        let filteredData = formatted;
        if (search && search.trim()) {
            filteredData = SearchService.filterInMemory(
                formatted,
                search,
                ['consumerName', 'meterNo', 'location']
            );
        }

        const totalCount = filteredData.length;
        const skip = (page - 1) * limit;
        const paginatedData = filteredData.slice(skip, skip + limit);

        const finalData = paginatedData.map((item, idx) => ({
            ...item,
            sNo: skip + idx + 1
        }));

        return ResponseUtils.sendSuccess(res, {
            data: finalData,
            meta: {
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalCount / limit),
                    totalCount,
                    limit,
                    hasNextPage: page < Math.ceil(totalCount / limit),
                    hasPrevPage: page > 1
                },
                userLocation: userLocationId,
                filteredByLocation: !!userLocationId
            },
            message: 'Meters retrieved successfully'
        });
    } catch (error) {
        console.error('Error fetching meters:', error);
        return ResponseUtils.handleControllerError(error, res, 'Get All Meters');
    }
};

export const getMeterById = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);

    if (!meter) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Meter not found',
        hint: 'Please verify the meter ID and try again',
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return ResponseUtils.sendError(res, {
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Access denied: You can only access meters from your assigned location',
        hint: 'This meter belongs to a different location than your assigned location',
      });
    }

    // === Derive communication status like getAllMeters ===
    const getCommunicationStatus = meter => {
      if (!meter.meter_readings || meter.meter_readings.length === 0) {
        return 'Non-Communicating';
      }

      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      const hasTodayReading = meter.meter_readings.some(reading => {
        const readingDate = new Date(reading.readingDate);
        return readingDate >= todayStart;
      });

      return hasTodayReading ? 'Communicating' : 'Non-Communicating';
    };

    const communicationStatus = getCommunicationStatus(meter);

    // === Instead of DB status, set Active/Inactive ===
    const derivedStatus = communicationStatus === 'Communicating' ? 'Active' : 'Inactive';

    // Format the response for frontend
    const formattedMeter = {
      id: meter.id,
      meterNumber: meter.meterNumber,
      serialNumber: meter.serialNumber,
      manufacturer: meter.manufacturer,
      model: meter.model,
      type: meter.type,
      phase: meter.phase,
      status: derivedStatus, // <<-- changed here
      communicationStatus, // optional: include for clarity
      installationDate: meter.installationDate,
      location: meter.locations?.name || 'N/A',
      locationCode: meter.locations?.code || 'N/A',
      consumerUid: meter.consumers?.uid || null,
      currentReading: meter.meter_readings?.[0]?.kVAh || 0,
      lastReadingDate: meter.meter_readings?.[0]?.readingDate || null,
      dtrInfo: meter.dtrs
        ? {
            dtrNumber: meter.dtrs.dtrNumber,
            capacity: meter.dtrs.capacity,
            type: meter.dtrs.type,
          }
        : null,
      meterConfig: meter.meter_configurations
        ? {
            ctRatio: meter.meter_configurations.ctRatio || 'N/A',
            ptRatio: meter.meter_configurations.ptRatio || 'N/A',
            adoptedCTRatio: meter.meter_configurations.adoptedCTRatio || 'N/A',
            adoptedPTRatio: meter.meter_configurations.adoptedPTRatio || 'N/A',
            mf: meter.meter_configurations.mf || 'N/A',
          }
        : null,
      consumerInfo: null,
      currentTransformers: null,
      potentialTransformers: null,
      meterReadings:
        meter.meter_readings?.length > 0
          ? meter.meter_readings
              .sort((a, b) => new Date(b.readingDate) - new Date(a.readingDate))
              .slice(0, 30)
              .reverse()
              .map(reading => ({
                date: reading.readingDate,
                kWh: reading.kWh || 0,
                kW: reading.kW || 0,
                consumption: reading.consumption || 0,
              }))
          : [],
      dailyConsumption:
        meter.meter_readings?.length > 0
          ? await ConsumerDB.getDailyConsumption(meter.id, false)
          : [],
    };

    return ResponseUtils.sendSuccess(res, {
      data: formattedMeter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching meter:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Meter By ID');
  }
};

export const createMeter = async (req, res) => {
  try {
    const meterData = req.validatedData;
    const userLocationId = req.user?.locationId;

    // Assign user's location to the new meter if available
    if (userLocationId) {
      meterData.locationId = userLocationId;
    }

        const newMeter = await MeterDB.create(meterData);

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: newMeter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter created successfully',
    });
  } catch (error) {
    console.error('Error creating meter:', error);
    return ResponseUtils.handleControllerError(error, res, 'Create Meter');
  }
};

export const updateMeter = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const userLocationId = req.user?.locationId;

    // Check if user has access to this meter based on location
    if (userLocationId) {
      const existingMeter = await MeterDB.findByMeterNumber(id);
      if (existingMeter && existingMeter.locationId !== userLocationId) {
        return ResponseUtils.sendError(res, {
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'Access denied: You can only update meters from your assigned location',
          hint: 'This meter belongs to a different location than your assigned location',
        });
      }
    }

        const updatedMeter = await MeterDB.updateMeter(id, updateData);

    return ResponseUtils.sendSuccess(res, {
      data: updatedMeter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter updated successfully',
    });
  } catch (error) {
    console.error('Error updating meter:', error);
    return ResponseUtils.handleControllerError(error, res, 'Update Meter');
  }
};

export const deleteMeter = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    // Check if user has access to this meter based on location
    if (userLocationId) {
      const existingMeter = await MeterDB.findByMeterNumber(id);
      if (existingMeter && existingMeter.locationId !== userLocationId) {
        return ResponseUtils.sendError(res, {
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'Access denied: You can only delete meters from your assigned location',
          hint: 'This meter belongs to a different location than your assigned location',
        });
      }
    }

        const deletedMeter = await MeterDB.deleteMeter(id);

    return ResponseUtils.sendSuccess(res, {
      data: deletedMeter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting meter:', error);
    return ResponseUtils.handleControllerError(error, res, 'Delete Meter');
  }
};

export const getMeterStats = async (req, res) => {
    try {
        const userLocationId = req.user?.locationId;
        const stats = await MeterDB.getMeterStats(userLocationId);
        return ResponseUtils.sendSuccess(res, {
            data: {
                totalMeters: stats.totalMeters,
                makes: stats.makes,
                types: stats.types,
                connectionTypes: stats.connectionTypes
            },
            meta: {
                userLocation: userLocationId,
                filteredByLocation: !!userLocationId
            },
            message: 'Meter statistics retrieved successfully'
        });
    } catch (error) {
        console.error('❌ getMeterStats: Error fetching meter stats:', error);
        return ResponseUtils.handleControllerError(error, res, 'Get Meter Stats');
    }
};

export const getMeterView = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);
    if (!meter) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Meter not found',
        hint: 'Please verify the meter ID and try again',
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return ResponseUtils.sendError(res, {
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Access denied: You can only access meters from your assigned location',
        hint: 'This meter belongs to a different location than your assigned location',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: meter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter view retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getMeterView: Error fetching meter:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Meter View');
  }
};

export const getDataLoggersList = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const dataLoggers = await MeterDB.getDataLoggersList(userLocationId);

    // Helper function to check communication status based on today's readings
    const getCommunicationStatus = meter => {
      if (!meter || !meter.meter_readings || meter.meter_readings.length === 0) {
        return 'Non-Communicating';
      }

      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      // Check if any reading is from today
      const hasTodayReading = meter.meter_readings.some(reading => {
        const readingDate = new Date(reading.readingDate);
        return readingDate >= todayStart;
      });

      return hasTodayReading ? 'Communicating' : 'Non-Communicating';
    };

    // Get the most recent reading date for last communication
    const getLastCommunicationDate = meter => {
      if (!meter || !meter.meter_readings || meter.meter_readings.length === 0) {
        return 'No Data';
      }
      const latestReading = meter.meter_readings[0];
      const readingDate = new Date(latestReading.readingDate);

      // Format manually to ensure consistency
      const day = String(readingDate.getDate()).padStart(2, '0');
      const month = String(readingDate.getMonth() + 1).padStart(2, '0');
      const year = readingDate.getFullYear();
      const hours = String(readingDate.getHours()).padStart(2, '0');
      const minutes = String(readingDate.getMinutes()).padStart(2, '0');

      return `${day}/${month}/${year}, ${hours}:${minutes}`;
    };

    const formatted = dataLoggers.map((logger, idx) => ({
      sNo: idx + 1,
      consumerName:
        logger.meter?.consumers?.name || logger.meter?.locations?.consumers?.name || 'NA', // Consumer Name (direct or through location)
      meterNo: logger.meter?.meterNumber || 'NA', // Meter No = meters.meterNumber
      location: logger.meter?.locations?.name || 'NA', // Location = locations.name
      communicationStatus: getCommunicationStatus(logger.meter), // Real communication status based on today's readings
      lastCommunicationDate: logger.meter?.meter_readings?.[0]?.readingDate
        ? new Date(logger.meter.meter_readings[0].readingDate)
            .toISOString()
            .slice(0, 19)
            .replace('T', ' ')
        : 'No Data',
      actions: 'View', // Actions column
    }));

    return ResponseUtils.sendSuccess(res, {
      data: formatted,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Data loggers retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getDataLoggersList: Error fetching data loggers:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Data Loggers List');
  }
};

export const getMeterHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);

    if (!meter) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Meter not found',
        hint: 'Please verify the meter ID and try again',
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return ResponseUtils.sendError(res, {
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Access denied: You can only access meters from your assigned location',
        hint: 'This meter belongs to a different location than your assigned location',
      });
    }

    // Helper function to check communication status based on today's readings
    const getCommunicationStatus = meter => {
      if (!meter.meter_readings || meter.meter_readings.length === 0) {
        return 'Non-Communicating';
      }

      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      // Check if any reading is from today
      const hasTodayReading = meter.meter_readings.some(reading => {
        const readingDate = new Date(reading.readingDate);
        return readingDate >= todayStart;
      });

      return hasTodayReading ? 'Communicating' : 'Non-Communicating';
    };

    // Get the most recent reading date for last communication
    const getLastCommunicationDate = meter => {
      if (!meter.meter_readings || meter.meter_readings.length === 0) {
        return 'No Data';
      }
      const latestReading = meter.meter_readings[0];
      const readingDate = new Date(latestReading.readingDate);

      // Format manually to ensure consistency
      const day = String(readingDate.getDate()).padStart(2, '0');
      const month = String(readingDate.getMonth() + 1).padStart(2, '0');
      const year = readingDate.getFullYear();
      const hours = String(readingDate.getHours()).padStart(2, '0');
      const minutes = String(readingDate.getMinutes()).padStart(2, '0');

      return `${day}/${month}/${year}, ${hours}:${minutes}`;
    };

    // Format the data for the frontend table columns
    const formattedMeter = {
      slNo: 1,
      consumerName: meter.consumers?.name || meter.locations?.consumers?.name || 'N/A', // Consumer Name (direct or through location)
      meterNo: meter.meterNumber || 'N/A', // Meter No = meters.meterNumber
      location: meter.locations?.name || 'N/A', // Location = locations.name
      communicationStatus: getCommunicationStatus(meter), // Real communication status based on today's readings
      lastCommunicationDate: meter.meter_readings?.[0]?.readingDate
        ? new Date(meter.meter_readings[0].readingDate).toISOString().slice(0, 19).replace('T', ' ')
        : 'No Data',
      actions: 'View', // Actions column
    };

    return ResponseUtils.sendSuccess(res, {
      data: formattedMeter,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Meter details retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getMeterHistory: Error fetching meter history:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Meter History');
  }
};

/**
 * Get consumption data by meterId using consumption_source field
 * GET /api/meters/:id/consumption
 * Query params: startDate, endDate (optional - defaults to last 30 days)
 */
export const getMeterConsumption = async (req, res) => {
  try {
    const meterId = parseInt(req.params.id);

    if (isNaN(meterId)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid meter ID',
        hint: 'Please provide a valid numeric meter ID',
      });
    }

    // Get date range from query params or default to last 30 days
    const endDate = req.query.endDate || new Date().toISOString().split('T')[0];
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);
    const startDate = req.query.startDate || defaultStartDate.toISOString().split('T')[0];

    // Get services
    const { meterConfig, consumption } = getServices();

    // Get consumption source for this meter
    const consumptionSource = await meterConfig.getConsumptionSourceField(meterId);

    if (!consumptionSource) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumption source not configured for this meter',
        details: { meterId },
        hint: 'Please configure consumption_source field in the meters table',
      });
    }

    // Calculate consumption using ConsumptionService
    const consumptionData = await consumption.calculate(startDate, endDate, meterId);

    return ResponseUtils.sendSuccess(res, {
      data: {
        meterId,
        consumptionSource,
        period: {
          startDate,
          endDate,
        },
        consumptionData,
      },
      message: 'Meter consumption retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getMeterConsumption: Error fetching meter consumption:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Meter Consumption');
  }
};
