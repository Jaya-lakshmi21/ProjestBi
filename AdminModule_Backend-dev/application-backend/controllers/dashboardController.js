import DashboardDB from "../models/DashboardDB.js";
import {
  getDateTime,
  getDateInYMDFormat,
  getDateInMYFormat,
  getDateInMonthYearFormat,
  fillMissingDatesDyno,
} from "../utils/utils.js";

export const getMainWidgets = async (req, res) => {
  try {
    const widgetsData = await DashboardDB.getMainWidgets();

    // Calculate dates for dailyStats and monthlyStats
    const now = new Date();
    const yesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
    );
    const dayBeforeYesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 2,
    );
    // For monthly stats: show previous month (August) and previous-previous month (July)
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousPreviousMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 2,
      1,
    );

    // Transform data to match frontend expectations exactly
    const consumerStats = {
      totalConsumers: widgetsData.totalConsumers,
      activeConsumers: widgetsData.activeUnits,
      inactiveConsumers: widgetsData.totalUnits - widgetsData.activeUnits,
      highUsageConsumers: widgetsData.heavyUsers,
      averageConsumption: widgetsData.threshold?.toFixed(2),
      //  highUsageThreshold: '1.93 kWh'
    };

    const dailyStats = {
      yesterdayConsumption: Number(
        widgetsData.yesterdayConsumption || 0,
      ).toFixed(2),
      dayBeforeYesterdayConsumption: Number(
        widgetsData.dayBeforeYesterdayConsumption || 0,
      ).toFixed(2),
      yesterdayTotalRevenue: Number(
        widgetsData.yesterdayTotalRevenue || 0,
      ).toFixed(2),
      dayBeforeYesterdayTotalRevenue: Number(
        widgetsData.dayBeforeYesterdayTotalRevenue || 0,
      ).toFixed(2),
      yesterdayDate: getDateInYMDFormat(yesterday),
      dayBeforeYesterdayDate: getDateInYMDFormat(dayBeforeYesterday),
    };

    const monthlyStats = {
      currentMonthConsumption: Number(
        widgetsData.previousMonthConsumption || 0,
      ).toFixed(2), // Previous month (August)
      previousMonthConsumption: Number(
        widgetsData.beforePreviousMonthConsumption || 0,
      ).toFixed(2), // Previous-previous month (July)
      currentMonthTotalRevenue: Number(
        widgetsData.previousMonthTotalRevenue || 0,
      ).toFixed(2), // Previous month revenue
      previousMonthTotalRevenue: Number(
        widgetsData.beforePreviousMonthTotalRevenue || 0,
      ).toFixed(2), // Previous-previous month revenue
      currentMonth: getDateInMYFormat(previousMonth), // Previous month (August)
      previousMonth: getDateInMYFormat(previousPreviousMonth), // Previous-previous month (July)
    };

    res.json({
      success: true,
      data: {
        consumerStats,
        dailyStats,
        monthlyStats,
      },
      message: "Dashboard widgets retrieved successfully",
    });
  } catch (error) {
    console.error("Error fetching dashboard widgets:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard widgets",
      error: error.message,
    });
  }
};

export const getMainGraphAnalytics = async (req, res) => {
  try {
    // Extract month parameters from query
    const { startMonth, endMonth, year } = req.query;

    const consumptionOnDaily =
      await DashboardDB.graphDashboardAnalytics("daily");
    const consumptionOnMonthly = await DashboardDB.graphDashboardAnalytics(
      "monthly",
      {
        startMonth: startMonth ? parseInt(startMonth) : null,
        endMonth: endMonth ? parseInt(endMonth) : null,
        year: year ? parseInt(year) : null,
      },
    );

    const { dailyxAxisData, dailysums } = consumptionOnDaily.reduce(
      (acc, item) => {
        acc.dailyxAxisData.push(item.consumption_date);
        acc.dailysums.push((item.total_consumption || 0).toFixed(2));
        return acc;
      },
      { dailyxAxisData: [], dailysums: [] },
    );

    const daily = fillMissingDatesDyno(
      dailyxAxisData,
      dailysums,
      "DD MMM, YYYY",
      "day",
    );

    const { monthlyxAxisData, monthlysums } = consumptionOnMonthly.reduce(
      (acc, item) => {
        acc.monthlyxAxisData.push(
          getDateInMonthYearFormat(item.consumption_month),
        );
        acc.monthlysums.push((item.total_consumption || 0).toFixed(2));
        return acc;
      },
      { monthlyxAxisData: [], monthlysums: [] },
    );

    const monthly = fillMissingDatesDyno(
      monthlyxAxisData,
      monthlysums,
      "DD MMM, YYYY",
      "month",
    );

    const dailyData = {
      xAxisData: daily.dates,
      sums: daily.values,
    };

    const monthlyData = {
      xAxisData: monthly.dates,
      sums: monthly.values,
    };

    // Data is now structured cleanly without redundancy

    // Debug logging for September 7th data
    const sep7Index = dailyData.xAxisData?.findIndex(
      (date) => date === "2025-09-07",
    );
    if (sep7Index !== -1 && sep7Index !== undefined) {
      console.log(`🔍 Backend Debug - Sep 7th Data:`);
      console.log(`   Index: ${sep7Index}`);
      console.log(`   Date: ${dailyData.xAxisData[sep7Index]}`);
      console.log(`   Sum: ${dailyData.sums[sep7Index]}`);
    }

    res.status(200).json({
      status: "success",
      data: {
        // Daily data - format for frontend
        daily: {
          xAxisData: dailyData.xAxisData || [],
          seriesData: [
            {
              name: "Daily kWh",
              data: dailyData.sums || [],
            },
          ],
        },
        // Monthly data - format for frontend
        monthly: {
          xAxisData: monthlyData.xAxisData || [],
          seriesData: [
            {
              name: "Monthly kWh",
              data: monthlyData.sums || [],
            },
          ],
        },
        // Chart configuration
        seriesColors: [
          "#3B82F6", // Blue for Daily
          "#10B981", // Green for Monthly
        ],
      },
    });
  } catch (error) {
    console.error("Error fetching graph analytics:", {
      error: error.message,
      stack: error.stack,
      timestamp: getDateTime(),
    });

    res.status(500).json({
      status: "error",
      message: "An error occurred while fetching graph analytics",
      errorId: error.code || "INTERNAL_SERVER_ERROR",
    });
  }
};

export const getLatestTamperEvents = async (req, res) => {
  try {
    const { limit, meterId, from, to, tamperType, tamperStatus } = req.query;
    const parsedLimit = limit
      ? Math.max(1, Math.min(100, parseInt(String(limit), 10) || 20))
      : 20;
    const options = {
      limit: parsedLimit,
      meterId: meterId ? Number(meterId) : undefined,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      tamperType: tamperType || undefined,
      tamperStatus: tamperStatus || undefined,
    };
    const events = await DashboardDB.getLatestTamperEvents(options);
    res.status(200).json({ success: true, data: events });
  } catch (error) {
    console.error("Error fetching latest tamper events:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch latest tamper events",
      error: error.message,
    });
  }
};

export const getMonthlyConsumption = async (req, res) => {
  try {
    // Extract month parameters from query
    const { startMonth, endMonth, year } = req.query;

    // Validate required parameters
    if (!startMonth || !year) {
      return res.status(400).json({
        success: false,
        message: "startMonth and year are required parameters",
      });
    }

    const monthParams = {
      startMonth: parseInt(startMonth),
      endMonth: endMonth ? parseInt(endMonth) : null,
      year: parseInt(year),
    };

    // Validate month range
    if (monthParams.startMonth < 1 || monthParams.startMonth > 12) {
      return res.status(400).json({
        success: false,
        message: "startMonth must be between 1 and 12",
      });
    }

    if (
      monthParams.endMonth &&
      (monthParams.endMonth < 1 || monthParams.endMonth > 12)
    ) {
      return res.status(400).json({
        success: false,
        message: "endMonth must be between 1 and 12",
      });
    }

    if (monthParams.endMonth && monthParams.endMonth < monthParams.startMonth) {
      return res.status(400).json({
        success: false,
        message: "endMonth must be greater than or equal to startMonth",
      });
    }

    const consumptionData = await DashboardDB.graphDashboardAnalytics(
      "monthly",
      monthParams,
    );

    // Transform data to match frontend expectations
    const { monthlyxAxisData, monthlysums } = consumptionData.reduce(
      (acc, item) => {
        acc.monthlyxAxisData.push(
          getDateInMYFormat(new Date(item.consumption_date + "-01")),
        );
        acc.monthlysums.push((item.total_consumption || 0).toFixed(2));
        return acc;
      },
      { monthlyxAxisData: [], monthlysums: [] },
    );

    const monthly = fillMissingDatesDyno(
      monthlyxAxisData,
      monthlysums,
      "DD MMM, YYYY",
      "month",
    );

    const monthlyData = {
      xAxisData: monthly.dates,
      sums: monthly.values,
    };

    res.json({
      success: true,
      data: {
        monthly: monthlyData,
        parameters: {
          startMonth: monthParams.startMonth,
          endMonth: monthParams.endMonth,
          year: monthParams.year,
        },
      },
    });
  } catch (error) {
    console.error(
      "❌ getMonthlyConsumption: Error fetching monthly consumption:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch monthly consumption data",
      error: error.message,
    });
  }
};

// Tariff-related methods
export const getTariffStructure = async (req, res) => {
  try {
    const { type, category } = req.query;

    // Convert category to null if not provided (to get all categories)
    const categoryParam = category !== undefined ? category : null;

    const tariffData = await DashboardDB.getTariffStructure(
      type,
      categoryParam,
    );

    // Return data in the required format as an array
    if (tariffData && Array.isArray(tariffData)) {
      res.json(tariffData);
    } else if (tariffData) {
      // Handle case where single tariff is returned (backward compatibility)
      res.json([tariffData]);
    } else {
      res.json([]); // Return empty array if no tariff found
    }
  } catch (error) {
    console.error(
      "❌ getTariffStructure: Error fetching tariff structure:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch tariff structure",
      error: error.message,
    });
  }
};

export const getTariffSlabRate = async (req, res) => {
  try {
    const { slabId, consumption } = req.query;

    if (!slabId) {
      return res.status(400).json({
        success: false,
        message: "slabId is required",
      });
    }

    const slabRate = await DashboardDB.getTariffSlabRate(
      parseInt(slabId),
      consumption ? parseFloat(consumption) : null,
    );

    res.json({
      success: true,
      data: slabRate,
      message: "Tariff slab rate retrieved successfully",
    });
  } catch (error) {
    console.error(
      "❌ getTariffSlabRate: Error fetching tariff slab rate:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch tariff slab rate",
      error: error.message,
    });
  }
};
