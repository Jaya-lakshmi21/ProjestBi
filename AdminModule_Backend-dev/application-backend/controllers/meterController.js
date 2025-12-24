import MeterDB from "../models/MeterDB.js";
import { getDateInYMDFormat } from "../utils/utils.js";

// Helper functions for data aggregation
function getDailyReadings(readings) {
  const today = new Date();
  const dailyData = [];

  // Group readings by date and get first reading of each day
  const dailyFirstReadings = new Map();

  readings.forEach((reading) => {
    if (reading.kWh !== null && reading.kWh !== undefined) {
      const dateStr = getDateInYMDFormat(reading.readingDate);

      // Only keep the first reading of each day (earliest timestamp)
      if (!dailyFirstReadings.has(dateStr)) {
        dailyFirstReadings.set(dateStr, {
          date: reading.readingDate, // readingDate is already a Date object from Prisma
          kWh: Number(reading.kWh),
          kW: Number(reading.kW || 0),
          timestamp: reading.readingDate,
        });
      }
    }
  });

  // Convert to sorted array by date
  const sortedDailyReadings = Array.from(dailyFirstReadings.values()).sort(
    (a, b) => a.date - b.date,
  );

  // Get last 7 days starting from Monday
  for (let i = 6; i >= 0; i--) {
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() - i);
    const targetDateStr = targetDate.toDateString();

    // Find current day and next day readings
    const targetDateYMD = getDateInYMDFormat(targetDate);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);
    const nextDateYMD = getDateInYMDFormat(nextDay);

    const currentDayReading = sortedDailyReadings.find(
      (r) => getDateInYMDFormat(r.date) === targetDateYMD,
    );
    const nextDayReading = sortedDailyReadings.find(
      (r) => getDateInYMDFormat(r.date) === nextDateYMD,
    );

    let kWhConsumption = 0;
    let avgKW = 0;

    if (currentDayReading && nextDayReading) {
      // Calculate consumption: next day first reading - current day first reading
      const consumption = nextDayReading.kWh - currentDayReading.kWh;
      kWhConsumption = consumption >= 0 ? consumption : 0;
      avgKW = currentDayReading.kW; // Use current day's kW reading
    } else if (currentDayReading) {
      // If no next day reading, use last reading of current day - first reading of current day
      const currentDayReadings = sortedDailyReadings.filter(
        (r) => getDateInYMDFormat(r.date) === targetDateYMD,
      );
      if (currentDayReadings.length > 1) {
        const lastReading = currentDayReadings[currentDayReadings.length - 1];
        const consumption = lastReading.kWh - currentDayReading.kWh;
        kWhConsumption = consumption >= 0 ? consumption : 0;
      } else {
        // Only one reading available, no consumption calculation possible
        kWhConsumption = 0;
      }
      avgKW = currentDayReading.kW;
    }

    dailyData.push({
      date: targetDate.toISOString(),
      kWh: Number(kWhConsumption.toFixed(3)),
      kW: Number(avgKW.toFixed(3)),
      label: targetDate.toLocaleDateString("en-US", { weekday: "short" }),
    });
  }

  return dailyData;
}

function getWeeklyReadings(readings) {
  const today = new Date();
  const weeklyData = [];

  // Get last 4 weeks, each week Monday to Sunday
  for (let i = 3; i >= 0; i--) {
    const weekEnd = new Date(today);
    weekEnd.setDate(today.getDate() - i * 7);

    // Find the previous Monday (start of week)
    const weekStart = new Date(weekEnd);
    const dayOfWeek = weekEnd.getDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // 0 = Sunday, 1 = Monday
    weekStart.setDate(weekEnd.getDate() - daysToMonday);

    const weekReadings = readings.filter((reading) => {
      const readingDate = new Date(reading.readingDate);
      return readingDate >= weekStart && readingDate <= weekEnd;
    });

    if (weekReadings.length > 0) {
      const totalKWh = weekReadings.reduce((sum, r) => sum + (r.kWh || 0), 0);
      const totalKW = weekReadings.reduce((sum, r) => sum + (r.kW || 0), 0);
      const avgKW = totalKW / weekReadings.length;

      weeklyData.push({
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString(),
        kWh: totalKWh,
        kW: avgKW,
        label: `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
      });
    } else {
      weeklyData.push({
        startDate: weekStart.toISOString(),
        endDate: weekEnd.toISOString(),
        kWh: 0,
        kW: 0,
        label: `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
      });
    }
  }

  return weeklyData;
}

function getMonthlyReadings(readings) {
  const today = new Date();
  const monthlyData = [];

  // Group readings by month and get first reading of each month
  const monthlyFirstReadings = new Map();

  readings.forEach((reading) => {
    if (reading.kWh !== null && reading.kWh !== undefined) {
      const readingDate = reading.readingDate; // Already a Date object from Prisma
      const monthKey = `${readingDate.getFullYear()}-${String(readingDate.getMonth()).padStart(2, "0")}`;

      // Only keep the first reading of each month (earliest timestamp)
      if (!monthlyFirstReadings.has(monthKey)) {
        monthlyFirstReadings.set(monthKey, {
          date: readingDate,
          kWh: Number(reading.kWh),
          kW: Number(reading.kW || 0),
          timestamp: reading.readingDate,
        });
      }
    }
  });

  // Convert to sorted array by month
  const sortedMonthlyReadings = Array.from(monthlyFirstReadings.values()).sort(
    (a, b) => a.date - b.date,
  );

  // Get all 12 months of the current year
  for (let month = 0; month < 12; month++) {
    const monthStart = new Date(today.getFullYear(), month, 1);
    const monthEnd = new Date(today.getFullYear(), month + 1, 0);
    const monthKey = `${today.getFullYear()}-${String(month).padStart(2, "0")}`;

    // Find current month and next month readings
    const currentMonthReading = sortedMonthlyReadings.find((r) => {
      const rMonth = `${r.date.getFullYear()}-${String(r.date.getMonth()).padStart(2, "0")}`;
      return rMonth === monthKey;
    });

    const nextMonth = month + 1;
    const nextMonthKey =
      nextMonth < 12
        ? `${today.getFullYear()}-${String(nextMonth).padStart(2, "0")}`
        : `${today.getFullYear() + 1}-00`;

    const nextMonthReading = sortedMonthlyReadings.find((r) => {
      const rMonth = `${r.date.getFullYear()}-${String(r.date.getMonth()).padStart(2, "0")}`;
      return rMonth === nextMonthKey;
    });

    let kWhConsumption = 0;
    let avgKW = 0;

    if (currentMonthReading && nextMonthReading) {
      // Calculate consumption: next month first reading - current month first reading
      const consumption = nextMonthReading.kWh - currentMonthReading.kWh;
      kWhConsumption = consumption >= 0 ? consumption : 0;
      avgKW = currentMonthReading.kW; // Use current month's kW reading
    } else if (currentMonthReading) {
      // If no next month reading, use last reading of current month - first reading of current month
      const currentMonthReadings = sortedMonthlyReadings.filter((r) => {
        const rMonth = `${r.date.getFullYear()}-${String(r.date.getMonth()).padStart(2, "0")}`;
        return rMonth === monthKey;
      });
      if (currentMonthReadings.length > 1) {
        const lastReading =
          currentMonthReadings[currentMonthReadings.length - 1];
        const consumption = lastReading.kWh - currentMonthReading.kWh;
        kWhConsumption = consumption >= 0 ? consumption : 0;
      } else {
        // Only one reading available, no consumption calculation possible
        kWhConsumption = 0;
      }
      avgKW = currentMonthReading.kW;
    }

    monthlyData.push({
      startDate: monthStart.toISOString(),
      endDate: monthEnd.toISOString(),
      kWh: Number(kWhConsumption.toFixed(3)),
      kW: Number(avgKW.toFixed(3)),
      label: monthStart.toLocaleDateString("en-US", { month: "short" }),
    });
  }

  return monthlyData;
}

export const getAllMeters = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const filters = {
      status:
        req.query.status && req.query.status !== "all"
          ? req.query.status
          : undefined,
      type:
        req.query.type && req.query.type !== "all" ? req.query.type : undefined,
      manufacturer:
        req.query.manufacturer && req.query.manufacturer !== "all"
          ? req.query.manufacturer
          : undefined,
      location:
        req.query.location && req.query.location !== "all"
          ? req.query.location
          : undefined,
      search: req.query.search,
    };
    const metersData = await MeterDB.getMetersTable(
      page,
      limit,
      filters,
      userLocationId,
    );
    const formatted = metersData.data.map((m, idx) => {
      const getCommunicationStatus = (meter) => {
        if (!meter.meter_readings || meter.meter_readings.length === 0) {
          return "Non-Communicating";
        }

        const today = new Date();
        const todayStart = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        );

        const hasTodayReading = meter.meter_readings.some((reading) => {
          const readingDate = new Date(reading.readingDate);
          return readingDate >= todayStart;
        });

        return hasTodayReading ? "Communicating" : "Non-Communicating";
      };

      const getLastCommunicationDate = (meter) => {
        if (!meter.meter_readings || meter.meter_readings.length === 0) {
          return "No Data";
        }
        const latestReading = meter.meter_readings[0];
        const readingDate = new Date(latestReading.readingDate);

        const day = String(readingDate.getDate()).padStart(2, "0");
        const month = String(readingDate.getMonth() + 1).padStart(2, "0");
        const year = readingDate.getFullYear();
        const hours = String(readingDate.getHours()).padStart(2, "0");
        const minutes = String(readingDate.getMinutes()).padStart(2, "0");

        return `${day}/${month}/${year}, ${hours}:${minutes}`;
      };

      return {
        sNo: (page - 1) * limit + idx + 1,
        consumerName: m.consumers?.name || m.locations?.consumers?.name || "NA",
        meterNo: m.meterNumber || "NA",
        location: m.locations?.name || "NA",
        communicationStatus: getCommunicationStatus(m),
        lastCommunicationDate: m.meter_readings?.[0]?.readingDate
          ? new Date(m.meter_readings[0].readingDate)
              .toISOString()
              .slice(0, 19)
              .replace("T", " ")
          : "No Data",
        actions: "View",
      };
    });
    res.json({
      success: true,
      data: formatted,
      pagination: metersData.pagination,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error fetching meters:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meters",
      error: error.message,
    });
  }
};

export const getMeterById = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);

    if (!meter) {
      return res.status(404).json({
        success: false,
        message: "Meter not found",
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return res.status(403).json({
        success: false,
        message:
          "Access denied: You can only access meters from your assigned location",
      });
    }

    // Format the response for frontend
    const formattedMeter = {
      id: meter.id,
      meterNumber: meter.meterNumber,
      serialNumber: meter.serialNumber,
      manufacturer: meter.manufacturer,
      model: meter.model,
      type: meter.type,
      phase: meter.phase,
      status: meter.status,
      installationDate: meter.installationDate,
      location: meter.locations?.name || "N/A",
      locationCode: meter.locations?.code || "N/A",
      currentReading: meter.meter_readings?.[0]?.kVAh || 0,
      lastReadingDate: meter.meter_readings?.[0]?.readingDate || null,
      dtrInfo: meter.dtrs
        ? {
            dtrNumber: meter.dtrs.dtrNumber,
            capacity: meter.dtrs.capacity,
            type: meter.dtrs.type,
          }
        : null,
      // Add meter configuration data
      meterConfig: meter.meter_configurations
        ? {
            ctRatio: meter.meter_configurations.ctRatio || "N/A",
            ptRatio: meter.meter_configurations.ptRatio || "N/A",
            adoptedCTRatio: meter.meter_configurations.adoptedCTRatio || "N/A",
            adoptedPTRatio: meter.meter_configurations.adoptedPTRatio || "N/A",
            mf: meter.meter_configurations.mf || "N/A",
          }
        : null,
      // Add consumer information if available (temporarily disabled due to bills relation issue)
      consumerInfo: null, // meter.bills?.[0]?.consumers ? {
      //     name: meter.bills[0].consumers.name || 'N/A',
      //     consumerNumber: meter.bills[0].consumers.consumerNumber || 'N/A'
      // } : null,
      // Add current and potential transformer info (disabled due to schema issues)
      currentTransformers: null, // meter.current_transformers || null,
      potentialTransformers: null, // meter.potential_transformers || null,
      // Add meter readings for different time ranges (Daily, Weekly, Monthly)
      meterReadings:
        meter.meter_readings?.length > 0
          ? meter.meter_readings
              .sort((a, b) => new Date(b.readingDate) - new Date(a.readingDate))
              .slice(0, 30) // Get more data for weekly/monthly calculations
              .reverse()
              .map((reading) => ({
                date: reading.readingDate,
                kWh: reading.kWh || 0,
                kW: reading.kW || 0,
                consumption: reading.consumption || 0,
              }))
          : [],

      // Add aggregated data for different time ranges
      meterReadingsAggregated:
        meter.meter_readings?.length > 0
          ? {
              daily: getDailyReadings(meter.meter_readings),
              weekly: getWeeklyReadings(meter.meter_readings),
              monthly: getMonthlyReadings(meter.meter_readings),
            }
          : null,
    };

    res.json({
      success: true,
      data: formattedMeter,
      message: "Meter retrieved successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error fetching meter:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meter",
      error: error.message,
    });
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

    res.status(201).json({
      success: true,
      data: newMeter,
      message: "Meter created successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error creating meter:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to create meter",
    });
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
        return res.status(403).json({
          success: false,
          message:
            "Access denied: You can only update meters from your assigned location",
        });
      }
    }

    const updatedMeter = await MeterDB.updateMeter(id, updateData);

    res.json({
      success: true,
      data: updatedMeter,
      message: "Meter updated successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error updating meter:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update meter",
      error: error.message,
    });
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
        return res.status(403).json({
          success: false,
          message:
            "Access denied: You can only delete meters from your assigned location",
        });
      }
    }

    const deletedMeter = await MeterDB.deleteMeter(id);

    res.json({
      success: true,
      data: deletedMeter,
      message: "Meter deleted successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("Error deleting meter:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete meter",
      error: error.message,
    });
  }
};

export const getMeterStats = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const stats = await MeterDB.getMeterStats(userLocationId);
    res.json({
      success: true,
      data: {
        totalMeters: stats.totalMeters,
        makes: stats.makes,
        types: stats.types,
        connectionTypes: stats.connectionTypes,
      },
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("❌ getMeterStats: Error fetching meter stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meter statistics",
      error: error.message,
    });
  }
};

export const getMeterView = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);
    if (!meter) {
      return res.status(404).json({
        success: false,
        message: "Meter not found",
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return res.status(403).json({
        success: false,
        message:
          "Access denied: You can only access meters from your assigned location",
      });
    }

    res.json({
      success: true,
      data: meter,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("❌ getMeterView: Error fetching meter:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meter",
      error: error.message,
    });
  }
};

export const getDataLoggersList = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const dataLoggers = await MeterDB.getDataLoggersList(userLocationId);

    // Helper function to check communication status based on today's readings
    const getCommunicationStatus = (meter) => {
      if (
        !meter ||
        !meter.meter_readings ||
        meter.meter_readings.length === 0
      ) {
        return "Non-Communicating";
      }

      const today = new Date();
      const todayStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

      // Check if any reading is from today
      const hasTodayReading = meter.meter_readings.some((reading) => {
        const readingDate = new Date(reading.readingDate);
        return readingDate >= todayStart;
      });

      return hasTodayReading ? "Communicating" : "Non-Communicating";
    };

    // Get the most recent reading date for last communication
    const getLastCommunicationDate = (meter) => {
      if (
        !meter ||
        !meter.meter_readings ||
        meter.meter_readings.length === 0
      ) {
        return "No Data";
      }
      const latestReading = meter.meter_readings[0];
      const readingDate = new Date(latestReading.readingDate);

      // Format manually to ensure consistency
      const day = String(readingDate.getDate()).padStart(2, "0");
      const month = String(readingDate.getMonth() + 1).padStart(2, "0");
      const year = readingDate.getFullYear();
      const hours = String(readingDate.getHours()).padStart(2, "0");
      const minutes = String(readingDate.getMinutes()).padStart(2, "0");

      return `${day}/${month}/${year}, ${hours}:${minutes}`;
    };

    const formatted = dataLoggers.map((logger, idx) => ({
      sNo: idx + 1,
      consumerName:
        logger.meter?.consumers?.name ||
        logger.meter?.locations?.consumers?.name ||
        "NA", // Consumer Name (direct or through location)
      meterNo: logger.meter?.meterNumber || "NA", // Meter No = meters.meterNumber
      location: logger.meter?.locations?.name || "NA", // Location = locations.name
      communicationStatus: getCommunicationStatus(logger.meter), // Real communication status based on today's readings
      lastCommunicationDate: logger.meter?.meter_readings?.[0]?.readingDate
        ? new Date(logger.meter.meter_readings[0].readingDate)
            .toISOString()
            .slice(0, 19)
            .replace("T", " ")
        : "No Data",
      actions: "View", // Actions column
    }));

    res.json({
      success: true,
      data: formatted,
      message: "Data loggers retrieved successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("❌ getDataLoggersList: Error fetching data loggers:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch data loggers",
      error: error.message,
    });
  }
};

export const getMeterHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const userLocationId = req.user?.locationId;

    const meter = await MeterDB.findByMeterNumber(id);

    if (!meter) {
      return res.status(404).json({
        success: false,
        message: "Meter not found",
      });
    }

    // Check if user has access to this meter based on location
    if (userLocationId && meter.locationId !== userLocationId) {
      return res.status(403).json({
        success: false,
        message:
          "Access denied: You can only access meters from your assigned location",
      });
    }

    // Helper function to check communication status based on today's readings
    const getCommunicationStatus = (meter) => {
      if (!meter.meter_readings || meter.meter_readings.length === 0) {
        return "Non-Communicating";
      }

      const today = new Date();
      const todayStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

      // Check if any reading is from today
      const hasTodayReading = meter.meter_readings.some((reading) => {
        const readingDate = new Date(reading.readingDate);
        return readingDate >= todayStart;
      });

      return hasTodayReading ? "Communicating" : "Non-Communicating";
    };

    // Get the most recent reading date for last communication
    const getLastCommunicationDate = (meter) => {
      if (!meter.meter_readings || meter.meter_readings.length === 0) {
        return "No Data";
      }
      const latestReading = meter.meter_readings[0];
      const readingDate = new Date(latestReading.readingDate);

      // Format manually to ensure consistency
      const day = String(readingDate.getDate()).padStart(2, "0");
      const month = String(readingDate.getMonth() + 1).padStart(2, "0");
      const year = readingDate.getFullYear();
      const hours = String(readingDate.getHours()).padStart(2, "0");
      const minutes = String(readingDate.getMinutes()).padStart(2, "0");

      return `${day}/${month}/${year}, ${hours}:${minutes}`;
    };

    // Format the data for the frontend table columns
    const formattedMeter = {
      slNo: 1,
      consumerName:
        meter.consumers?.name || meter.locations?.consumers?.name || "N/A", // Consumer Name (direct or through location)
      meterNo: meter.meterNumber || "N/A", // Meter No = meters.meterNumber
      location: meter.locations?.name || "N/A", // Location = locations.name
      communicationStatus: getCommunicationStatus(meter), // Real communication status based on today's readings
      lastCommunicationDate: meter.meter_readings?.[0]?.readingDate
        ? new Date(meter.meter_readings[0].readingDate)
            .toISOString()
            .slice(0, 19)
            .replace("T", " ")
        : "No Data",
      actions: "View", // Actions column
    };

    res.json({
      success: true,
      data: formattedMeter,
      message: "Meter details retrieved successfully",
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error("❌ getMeterHistory: Error fetching meter history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meter details",
      error: error.message,
    });
  }
};
