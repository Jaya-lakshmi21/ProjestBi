import ConsumerDB from "../models/ConsumerDB.js";
import * as XLSX from "xlsx";

// Helper function to map form ID types to database enum values
const mapIdType = (formIdType) => {
  const idTypeMap = {
    aadhar: "AADHAR",
    pan: "PAN",
    passport: "PASSPORT",
    driver_license: "DRIVING_LICENSE",
    voter_id: "VOTER_ID",
  };
  return idTypeMap[formIdType] || "NATIONAL_ID";
};

export const getConsumersByDate = async (req, res) => {
  try {
    const { date, timeRange, seriesName, consumptionValue } = req.query;

    const consumersData = await ConsumerDB.getAllConsumers(1, 50, {});

    let consumersWithData = consumersData.data.map((consumer) => ({
      id: consumer.id.toString(),
      consumerNumber: consumer.consumerNumber,
      name: consumer.name,
      consumption: consumer.meters?.[0]?.meter_readings?.[0]?.kWh || 0, // Real consumption data from meter readings
      address: consumer.locations?.address || "N/A",
      status: consumer.status || "Active",
      meterNumber: consumer.meters?.[0]?.serialNumber || "N/A",
    }));

    if (consumptionValue) {
      const targetValue = parseFloat(consumptionValue);
      const tolerance = targetValue * 0.1; // 10% tolerance
      consumersWithData = consumersWithData.filter(
        (consumer) => Math.abs(consumer.consumption - targetValue) <= tolerance,
      );
    }

    res.json({
      success: true,
      data: consumersWithData,
      message: `Consumers for ${timeRange} data on ${date}`,
      pagination: {
        ...consumersData.pagination,
        totalCount: consumersWithData.length,
      },
    });
  } catch (error) {
    console.error(
      "getConsumersByDate: Error fetching consumers by date:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumers by date",
      error: error.message,
    });
  }
};

// Helper function to convert DD-MM-YYYY to YYYY-MM-DD
const convertDateFormat = (dateStr) => {
  if (!dateStr) return null;

  // Check if it's already in YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  // Convert DD-MM-YYYY to YYYY-MM-DD
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
    const [day, month, year] = dateStr.split("-");
    return `${year}-${month}-${day}`;
  }

  // If format is not recognized, return as is (let the database handle validation)
  return dateStr;
};

export const getAllConsumers = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status; // 'occupied' or 'vacant'
    const date = req.query.date ? req.query.date.trim() : "";

    const startDate = convertDateFormat(req.query.startDate);
    const endDate = convertDateFormat(req.query.endDate);

    const filters = {
      connectionType:
        req.query.connectionType && req.query.connectionType !== "all"
          ? req.query.connectionType
          : undefined,
      category:
        req.query.category && req.query.category !== "all"
          ? req.query.category
          : undefined,
      locationId:
        userLocationId ||
        (req.query.locationId && req.query.locationId !== "all"
          ? req.query.locationId
          : undefined),
      status: status, // Add status filter
      search: req.query.search, // Add search filter
      date: date, // Add date filter
      startDate: startDate, // Add startDate filter
      endDate: endDate, // Add endDate filter
    };

    const consumersData = await ConsumerDB.getAllConsumers(
      page,
      limit,
      filters,
    );

    // Process consumers with async operations
    const formatted = await Promise.all(
      consumersData.data.map(async (c, idx) => {
        let meterNumber = "NA";
        let reading = "NA";
        let consumption = "NA";

        if (status === "vacant") {
          meterNumber = c.meter_number || "NA";
          reading = c.final_reading ? c.final_reading.toString() : "NA";
          consumption = c.consumption ? c.consumption.toString() : "NA";
        } else {
          if (c.meters && c.meters.length > 0) {
            meterNumber = c.meters[0].meterNumber;
            if (
              c.meters[0].meter_readings &&
              c.meters[0].meter_readings.length > 0
            ) {
              const readings = c.meters[0].meter_readings;
              if (readings.length > 1) {
                const lastReading = readings[readings.length - 1].kWh || 0;
                const firstReading = readings[0].kWh || 0;

                const consumption = lastReading - firstReading;
                reading = consumption >= 0 ? consumption.toFixed(3) : "0.000";
              } else {
                reading = readings[0].kWh || "0.00";
              }
            }
          }
        }

        const sNo = (page - 1) * limit + idx + 1;

        return {
          sNo: (page - 1) * limit + idx + 1,
          serialNumber: (page - 1) * limit + idx + 1,
          uid: c.uid,
          consumerNumber: c.consumerNumber || c.consumer_number,
          name: c.name,
          meter: meterNumber,
          reading: reading,
          consumption: consumption,
        };
      }),
    );

    // Only filter by reading if both startDate and endDate are provided
    const finalData =
      startDate && endDate
        ? formatted.filter((f) => f.reading !== "NA" && Number(f.reading) !== 0)
        : formatted;

    res.json({
      success: true,
      data: finalData,
      pagination: consumersData.pagination,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
      status: status || "occupied",
      selectedDate: date,
      filters: {
        startDate: startDate,
        endDate: endDate,
        connectionType: filters.connectionType,
        category: filters.category,
        locationId: filters.locationId,
        search: filters.search,
      },
      message: `Consumers retrieved successfully (${status || "occupied"})`,
    });
  } catch (error) {
    console.error("getAllConsumers: Error fetching consumers:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumers",
      error: error.message,
    });
  }
};

export const getConsumerByNumber = async (req, res) => {
  try {
    const { identifier } = req.params;
    // Use the new method that can handle both UID and consumerNumber
    const consumer = await ConsumerDB.getConsumerByIdentifier(identifier);
    if (!consumer) {
      return res
        .status(404)
        .json({ success: false, message: "Consumer not found" });
    }

    const formattedData = await formatConsumerDetailResponse(consumer);

    res.json({
      success: true,
      data: formattedData,
    });
  } catch (error) {
    console.error(
      "getConsumerByNumber: Error fetching consumer details:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumer details",
      error: error.message,
    });
  }
};

export const getConsumerByMeterNumber = async (req, res) => {
  try {
    const { meterNumber } = req.params;
    const consumer = await ConsumerDB.getConsumerByMeterNumber(meterNumber);

    if (!consumer) {
      return res
        .status(404)
        .json({ success: false, message: "Consumer not found for this meter" });
    }

    const formattedData = await formatConsumerDetailResponse(consumer);

    res.json({
      success: true,
      data: formattedData,
    });
  } catch (error) {
    console.error(
      "getConsumerByMeterNumber: Error fetching consumer details:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumer details by meter number",
      error: error.message,
    });
  }
};

// Helper function to format consumer data for frontend
const formatConsumerDetailResponse = async (consumer) => {
  try {
    // Get associated meter data
    const meters = await ConsumerDB.getMetersByConsumer(consumer.id);
    const primaryMeter = meters && meters.length > 0 ? meters[0] : null;

    // Get location hierarchy for addresses
    let locationHierarchy = [];
    let formattedAddress = "N/A";

    try {
      if (consumer.locationId) {
        locationHierarchy = await ConsumerDB.getLocationHierarchy(
          consumer.locationId,
        );
        formattedAddress =
          ConsumerDB.formatLocationHierarchyAsAddress(locationHierarchy);
      } else {
        formattedAddress = "No location assigned";
      }
    } catch (hierarchyError) {
      console.error("Error getting location hierarchy:", hierarchyError);
      formattedAddress = "Error loading address";
    }

    // Get latest meter readings for real-time data
    let latestReading = null;
    let dailyConsumption = [];
    let monthlyConsumption = [];
    let yearlyConsumption = [];

    if (primaryMeter) {
      latestReading = await ConsumerDB.getLatestMeterReading(primaryMeter.id);
    }

    // Get consumption data for ALL meters of this consumer
    dailyConsumption = await ConsumerDB.getDailyConsumption(consumer.id, true);
    monthlyConsumption = await ConsumerDB.getMonthlyConsumption(
      consumer.id,
      true,
    );
    yearlyConsumption = await ConsumerDB.getYearlyConsumption(
      consumer.id,
      true,
    );

    // Get billing data
    const billingData = await ConsumerDB.getConsumerBillingData(consumer.id);
    const paymentHistory = await ConsumerDB.getPaymentHistory(consumer.id);
    const alerts = await ConsumerDB.getConsumerAlerts(consumer.id);

    // Helper function to format daily date range in readable format (e.g., "8 Jul - 8 Sep")
    const formatDailyDateRange = (startDate, endDate) => {
      if (!startDate || !endDate) return "No data available";

      const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        const day = date.getDate();
        const month = date.toLocaleDateString("en-US", { month: "short" });
        return `${day} ${month}`;
      };

      const start = formatDate(startDate);
      const end = formatDate(endDate);
      return `${start} - ${end}`;
    };

    // Helper function to format daily x-axis data without year (e.g., "8 Jul")
    const formatDailyXAxisData = (date) => {
      const dateObj = new Date(date);
      const day = dateObj.getDate();
      const month = dateObj.toLocaleDateString("en-US", { month: "short" });
      return `${day} ${month}`;
    };

    // Format chart data for different time ranges (matching frontend expectations)
    const chartData = {
      daily: {
        xAxisData: dailyConsumption.map((d) => formatDailyXAxisData(d.date)),
        originalDates: dailyConsumption.map((d) => d.date), // Keep original dates for clickable data
        seriesData: [
          {
            name: "Consumption (kWh)",
            data: dailyConsumption.map((d) => d.sum),
          },
        ],
        dateRange:
          dailyConsumption.length > 0
            ? formatDailyDateRange(
                dailyConsumption[0].date,
                dailyConsumption[dailyConsumption.length - 1].date,
              )
            : "No data available",
      },
      monthly: {
        xAxisData: monthlyConsumption.map((d) => d.month),
        seriesData: [
          {
            name: "Consumption (kWh)",
            data: monthlyConsumption.map((d) => d.sum),
          },
        ],
        dateRange:
          monthlyConsumption.length > 0
            ? `${monthlyConsumption[0].month} - ${monthlyConsumption[monthlyConsumption.length - 1].month}`
            : "No data available",
      },
      yearly: {
        xAxisData: yearlyConsumption.map((d) => d.year),
        seriesData: [
          {
            name: "Consumption (kWh)",
            data: yearlyConsumption.map((d) => d.sum),
          },
        ],
        dateRange:
          yearlyConsumption.length > 0
            ? `${yearlyConsumption[0].year} - ${yearlyConsumption[yearlyConsumption.length - 1].year}`
            : "No data available",
      },
    };

    // Calculate consumption summaries using 2 AM reading logic
    const currentMonthConsumption =
      monthlyConsumption.length > 0
        ? monthlyConsumption[monthlyConsumption.length - 1].sum
        : 0;
    const lastMonthConsumption =
      monthlyConsumption.length > 1
        ? monthlyConsumption[monthlyConsumption.length - 2].sum
        : 0;

    // Calculate consumption summaries using 2 AM reading logic
    // Show yesterday's consumption (not today's, since today might not have data yet)
    const currentDayConsumption =
      dailyConsumption.length > 1
        ? dailyConsumption[dailyConsumption.length - 2].sum
        : 0; // Yesterday's consumption
    const yesterdayConsumption =
      dailyConsumption.length > 1
        ? dailyConsumption[dailyConsumption.length - 2].sum
        : 0; // Same as current day

    // Format billing distribution for pie chart
    const billingDistribution = [
      { value: billingData.paidBills || 0, name: "Paid" },
      { value: billingData.pendingBills || 0, name: "Pending" },
      { value: billingData.overdueBills || 0, name: "Overdue" },
    ];

    // Format meter readings table data
    const meterReadings = meters.map((meter) => ({
      uid: consumer.uid,
      meterSerialNo: meter.serialNumber,
      consumerNumber: consumer.consumerNumber,
      unitName: consumer.name,
      createdOn: meter.installationDate
        ? new Date(meter.installationDate).toLocaleDateString()
        : "N/A",
    }));

    // Format payment history table data
    const formattedPaymentHistory = paymentHistory.map((payment) => ({
      transactionId: payment.transactionId || "N/A",
      creditAmount: payment.amount || 0,
      currentBalanceAmount: payment.balanceAfter || 0,
      paymentMode: payment.paymentMode || "N/A",
      paymentDate: payment.paymentDate
        ? new Date(payment.paymentDate).toLocaleDateString()
        : "N/A",
    }));

    // Use alerts data directly from ConsumerDB (already formatted for dashboard)
    const formattedAlerts = alerts;

    // Return formatted response matching frontend expectations
    return {
      // Basic consumer info
      id: consumer.id,
      name: consumer.name,
      consumerNumber: consumer.consumerNumber,

      // Meter phase information
      meterPhase: primaryMeter?.phase || 1,
      // Real-time meter data (from latest reading)
      rPhaseVoltage: latestReading?.voltageR || 0,
      yPhaseVoltage: latestReading?.voltageY || 0,
      bPhaseVoltage: latestReading?.voltageB || 0,
      rPhaseCurrent: latestReading?.currentR || 0,
      yPhaseCurrent: latestReading?.currentY || 0,
      bPhaseCurrent: latestReading?.currentB || 0,
      readingDate: latestReading?.readingDate
        ? new Date(latestReading.readingDate).toLocaleString()
        : "No data available",

      // Consumer details
      consumerNumber: consumer.consumerNumber || 0,
      uniqueIdentificationNo: consumer.uid,
      meterSerialNumber: primaryMeter?.serialNumber || "N/A",
      occupancyStatus: consumer.occupancyStatus || "Occupied",
      permanentAddress: formattedAddress,
      billingAddress: formattedAddress,
      locationHierarchy: locationHierarchy, // Add full hierarchy for additional frontend use
      mobileNo: consumer.primaryPhone || "N/A",
      emailId: consumer.email || "N/A",

      // Billing details
      billingMonth:
        billingData.currentBillingMonth ||
        new Date().toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        }),
      billPeriod: billingData.billPeriod || "Monthly",
      dueDate: billingData.nextDueDate
        ? new Date(billingData.nextDueDate).toLocaleDateString()
        : "N/A",

      // Consumption data
      monthlyConsumption: currentMonthConsumption,
      lastMonthConsumption: lastMonthConsumption,
      dailyConsumption: currentDayConsumption,
      yesterdayConsumption: yesterdayConsumption,
      totalOutstanding: billingData.totalOutstanding || 0,
      lastMonthOutstanding: billingData.lastMonthOutstanding || 0,
      billStatus: billingData.billStatus || "Current",

      // Chart data for different time ranges
      chartData: chartData,

      // Table data
      billingDistribution: billingDistribution,
      meterReadings: meterReadings,
      paymentHistory: formattedPaymentHistory,
      alerts: formattedAlerts,
    };
  } catch (error) {
    console.error(
      "formatConsumerDetailResponse: Error formatting data:",
      error,
    );
    throw error;
  }
};

export const getPowerWidgets = async (req, res) => {
  try {
    const { uid } = req.query; // meter serial number
    if (!uid) {
      return res
        .status(400)
        .json({ success: false, message: "Meter serial number is required" });
    }

    const powerData = await ConsumerDB.getPowerWidgets(uid);

    res.json({
      success: true,
      data: {
        last_comm_date: powerData.lastCommDate,
        power: powerData.power,
      },
    });
  } catch (error) {
    console.error(" getPowerWidgets: Error fetching power data:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch power data",
      error: error.message,
    });
  }
};

export const getConsumerHistory = async (req, res) => {
  try {
    const { consumerNumber } = req.params;

    if (!consumerNumber) {
      return res
        .status(400)
        .json({ success: false, message: "Consumer number is required" });
    }

    const consumerHistory = await ConsumerDB.getConsumerHistory(consumerNumber);

    res.json({
      success: true,
      data: consumerHistory,
    });
  } catch (error) {
    console.error(
      " getConsumerHistory: Error fetching consumer history:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumer history",
      error: error.message,
    });
  }
};

export const addConsumer = async (req, res) => {
  try {
    // Use validated data from middleware
    const formData = req.validatedData;

    // Map form data to database structure
    const consumerData = {
      // Generate consumer number if not provided
      consumerNumber: formData.consumerNumber || `CON-${Date.now()}`,

      // Combine first and last name
      name: `${formData.first_name} ${formData.last_name}`.trim(),

      // Map phone to primaryPhone
      primaryPhone: formData.phone,
      alternatePhone: null,

      // Map email
      email: formData.email,

      // Map ID information
      idType: mapIdType(formData.id_type),
      idNumber: formData.id_number,

      // Map connection and category from account_type and property_type
      connectionType: formData.account_type.toUpperCase(),
      category: formData.property_type.toUpperCase(),

      // Set default sanctioned load (can be made configurable)
      sanctionedLoad: "5.0", // Default 5 kW

      // Map move-in date to connection date
      connectionDate: formData.move_in_date,

      // Set default billing cycle
      billingCycle: "MONTHLY",

      // Set default location ID (this should be determined based on building_name)
      // For now, we'll use a default location or create one
      locationId: "1", // This should be determined based on building_name

      // Set default values
      billDeliveryMode: ["EMAIL"],
      defaultPaymentMethod: "UPI",
      creditScore: null,

      // Handle meters if provided
      meters: formData.meters || [],

      // Handle documents if provided
      documents: formData.documents || [],
    };

    const newConsumer = await ConsumerDB.addConsumer(consumerData);

    // If shared meter is enabled, create additional consumers
    if (
      formData.sharedMeter &&
      formData.sharedConsumers &&
      formData.sharedConsumers.length > 0
    ) {
      const sharedConsumers = [];

      for (const sharedConsumer of formData.sharedConsumers) {
        const sharedConsumerData = {
          consumerNumber: `CON-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: `${sharedConsumer.first_name} ${sharedConsumer.last_name}`.trim(),
          primaryPhone: sharedConsumer.phone,
          email: sharedConsumer.email,
          idType: mapIdType(sharedConsumer.id_type),
          idNumber: sharedConsumer.id_number,
          connectionType: formData.account_type.toUpperCase(),
          category: formData.property_type.toUpperCase(),
          sanctionedLoad: "5.0",
          connectionDate: formData.move_in_date,
          billingCycle: "MONTHLY",
          locationId: consumerData.locationId,
          billDeliveryMode: ["EMAIL"],
          defaultPaymentMethod: "UPI",
          creditScore: null,
          meters: [],
          documents: [],
        };

        const sharedConsumerResult =
          await ConsumerDB.addConsumer(sharedConsumerData);
        sharedConsumers.push(sharedConsumerResult);
      }

      return res.status(201).json({
        success: true,
        data: {
          primaryConsumer: newConsumer,
          sharedConsumers: sharedConsumers,
        },
        message: "Consumer and shared consumers created successfully",
      });
    }

    res.status(201).json({
      success: true,
      data: newConsumer,
      message: "Consumer created successfully",
    });
  } catch (error) {
    console.error("addConsumer: Error creating consumer:", error);

    // Handle specific error cases
    if (error.message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message.includes("not found")) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create consumer",
      error: error.message,
    });
  }
};

export const getMeterStatus = async (req, res) => {
  try {
    // Get meter communication status from database
    const meterStatusData = await ConsumerDB.getMeterCommunicationStatus();

    // Format data according to frontend expectations
    const formattedData = [
      {
        value: meterStatusData.communicating,
        name: "Communicating",
      },
      {
        value: meterStatusData.nonCommunicating,
        name: "Non-Communicating",
      },
    ];

    res.json({
      success: true,
      data: formattedData,
      message: "Meter status retrieved successfully",
    });
  } catch (error) {
    console.error("getMeterStatus: Error fetching meter status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch meter status",
      error: error.message,
    });
  }
};

// Occupancy Status Controllers
export const getOccupancyConfirmation = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return res.status(400).json({
        success: false,
        message: "Meter number is required",
      });
    }

    const confirmationData =
      await ConsumerDB.getOccupancyConfirmation(meterNumber);

    if (!confirmationData) {
      return res.status(404).json({
        success: false,
        message: "Consumer not found for this meter number",
      });
    }

    res.json({
      success: true,
      data: confirmationData,
      message: "Occupancy confirmation data retrieved successfully",
    });
  } catch (error) {
    console.error(
      "getOccupancyConfirmation: Error fetching confirmation data:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy confirmation data",
      error: error.message,
    });
  }
};

export const getOccupancyUsageSummary = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return res.status(400).json({
        success: false,
        message: "Meter number is required",
      });
    }

    const usageSummaryData =
      await ConsumerDB.getOccupancyUsageSummary(meterNumber);

    res.json({
      success: true,
      data: usageSummaryData,
      message: "Occupancy usage summary retrieved successfully",
    });
  } catch (error) {
    console.error(
      "getOccupancyUsageSummary: Error fetching usage summary:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy usage summary",
      error: error.message,
    });
  }
};

export const getOccupancyPayment = async (req, res) => {
  try {
    const { meterNumber, usageSummaryData } = req.query;

    if (!meterNumber) {
      return res.status(400).json({
        success: false,
        message: "Meter number is required",
      });
    }

    // Parse usage summary data if provided
    let parsedUsageSummaryData = null;
    if (usageSummaryData) {
      try {
        parsedUsageSummaryData = JSON.parse(usageSummaryData);
      } catch (parseError) {
        console.error("Error parsing usage summary data:", parseError);
      }
    }

    const paymentData = await ConsumerDB.getOccupancyPayment(
      meterNumber,
      parsedUsageSummaryData,
    );

    res.json({
      success: true,
      data: paymentData,
      message: "Occupancy payment data retrieved successfully",
    });
  } catch (error) {
    console.error("getOccupancyPayment: Error fetching payment data:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy payment data",
      error: error.message,
    });
  }
};

export const getOccupancyFreezeStatus = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return res.status(400).json({
        success: false,
        message: "Meter number is required",
      });
    }

    const freezeStatusData =
      await ConsumerDB.getOccupancyFreezeStatus(meterNumber);

    res.json({
      success: true,
      data: freezeStatusData,
      message: "Occupancy freeze status retrieved successfully",
    });
  } catch (error) {
    console.error(
      "getOccupancyFreezeStatus: Error fetching freeze status:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy freeze status",
      error: error.message,
    });
  }
};

// Razorpay Payment Methods
export const createOccupancyOrder = async (req, res) => {
  try {
    const { amount, meterNumber } = req.body;

    if (!amount || !meterNumber) {
      return res.status(400).json({
        success: false,
        message: "Amount and meter number are required",
      });
    }

    // Get consumer details using meter number
    const consumerDetails =
      await ConsumerDB.getConsumerByMeterNumber(meterNumber);

    if (!consumerDetails) {
      return res.status(404).json({
        success: false,
        message: "Consumer not found for the given meter number",
      });
    }

    // Create Razorpay order
    const options = {
      amount: amount, // Amount is already in paise from frontend
      currency: "INR",
      receipt: `OCCUPANCY_${meterNumber}_${Date.now()}`,
      notes: {
        consumer_id: consumerDetails.id,
        meter_number: meterNumber,
        consumer_name: consumerDetails.name,
        type: "occupancy",
      },
    };

    const order = await ConsumerDB.createRazorpayOrder(options);

    // Store basic order details in occupancy_orders table
    await ConsumerDB.recordOccupancyOrder(
      order.id,
      consumerDetails.id,
      meterNumber,
      consumerDetails.name,
    );

    res.json({
      success: true,
      orderId: order.id,
      order_id: order.id,
      amount: amount,
      currency: "INR",
      is_existing_order: false,
    });
  } catch (error) {
    console.error("Error in createOccupancyOrder:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while creating occupancy order",
      error: error.message,
    });
  }
};

export const verifyOccupancyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      amount,
      meterNumber,
    } = req.body;

    // Verify signature
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = ConsumerDB.verifyRazorpaySignature(
      body,
      razorpay_signature,
    );

    if (!expectedSignature) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    const payment = await ConsumerDB.fetchRazorpayPayment(razorpay_payment_id);

    // Check if payment was already processed
    const paymentExists =
      await ConsumerDB.checkPaymentProcessed(razorpay_payment_id);

    if (paymentExists) {
      return res.status(200).json({
        success: true,
        message: "Payment already processed",
      });
    }

    if (payment.status === "captured") {
      const consumerDetails =
        await ConsumerDB.getConsumerByMeterNumber(meterNumber);

      if (!consumerDetails) {
        return res.status(404).json({
          success: false,
          message: "Consumer not found for the given meter number",
        });
      }

      // Record payment and update occupancy order with all details
      await ConsumerDB.recordOccupancyPayment(
        razorpay_payment_id,
        razorpay_order_id,
        amount,
        consumerDetails,
        meterNumber,
      );

      return res.status(200).json({
        success: true,
        message: "Payment verified and processed successfully",
      });
    }

    return res.status(400).json({
      success: false,
      message: "Payment not captured",
    });
  } catch (error) {
    console.error("Error in verifyOccupancyPayment:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while verifying payment",
      error: error.message,
    });
  }
};

// Export consumers to Excel
export const exportConsumersToExcel = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const status = req.query.status; // 'occupied' or 'vacant'
    const date = req.query.date ? req.query.date.trim() : "";
    const search = req.query.search;

    // Build filters
    const filters = {
      locationId: userLocationId,
      connectionType: req.query.connectionType,
      category: req.query.category,
      search: search,
      date: date,
    };

    // Get all consumers (no pagination for export)
    const consumersData = await ConsumerDB.getAllConsumers(1, 10000, filters);

    // Process consumers with async operations
    const formatted = await Promise.all(
      consumersData.data.map(async (c, idx) => {
        let meterNumber = "NA";
        let reading = "NA";
        let consumption = "NA";

        // Handle both regular consumers and vacated consumers
        if (status === "vacant") {
          meterNumber = c.meter_number || "NA";
          reading = c.final_reading ? c.final_reading.toString() : "NA";
          consumption = c.consumption ? c.consumption.toString() : "NA";
        } else {
          if (c.meters && c.meters.length > 0) {
            meterNumber = c.meters[0].meterNumber;
            if (
              c.meters[0].meter_readings &&
              c.meters[0].meter_readings.length > 0
            ) {
              let displayReading = c.meters[0].meter_readings[0];

              // When date is selected, show next day's 2 AM reading as current reading
              if (date) {
                const selectedDate = new Date(date + "T00:00:00.000Z");
                const nextDate = new Date(
                  selectedDate.getTime() + 24 * 60 * 60 * 1000,
                );

                for (let i = 0; i < c.meters[0].meter_readings.length; i++) {
                  const reading = c.meters[0].meter_readings[i];
                  const readingDate = new Date(reading.readingDate);
                  const readingHour = readingDate.getHours();
                  const readingDay = readingDate.toDateString();

                  if (
                    readingHour === 2 &&
                    readingDay === nextDate.toDateString()
                  ) {
                    displayReading = reading;
                    break;
                  }
                }
              }

              reading = displayReading.kWh || "NA";

              // Get consumption data
              try {
                const dailyConsumption = await ConsumerDB.getDailyConsumption(
                  c.id,
                  true,
                );
                if (dailyConsumption && dailyConsumption.length > 1) {
                  consumption =
                    dailyConsumption[dailyConsumption.length - 2].sum.toFixed(
                      3,
                    );
                } else {
                  consumption = "0.000";
                }
              } catch (error) {
                console.error(
                  `Error getting consumption for ${c.consumerNumber}:`,
                  error,
                );
                consumption = "0.000";
              }
            }
          }
        }

        return {
          "S.No": idx + 1,
          "Consumer Number": c.consumerNumber || c.consumer_number,
          UID: c.uid,
          "Consumer Name": c.name,
          "Meter SI No": meterNumber,
          "Current Reading": reading,
          "Consumption (kWh)": consumption,
        };
      }),
    );

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(formatted);

    // Set column widths for better readability
    const colWidths = [
      { wch: 8 }, // S.No
      { wch: 15 }, // Consumer Number
      { wch: 15 }, // UID
      { wch: 25 }, // Consumer Name
      { wch: 15 }, // Meter SI No
      { wch: 15 }, // Current Reading
      { wch: 18 }, // Consumption (kWh)
    ];
    worksheet["!cols"] = colWidths;

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, "Consumers List");

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(workbook, {
      type: "buffer",
      bookType: "xlsx",
    });

    // Set response headers for Excel download
    const fileName = `consumers_list_${new Date().toISOString().split("T")[0]}.xlsx`;
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", excelBuffer.length);

    // Send Excel file
    res.send(excelBuffer);
  } catch (error) {
    console.error("Error exporting consumers to Excel:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while exporting consumers to Excel",
      error: error.message,
    });
  }
};
