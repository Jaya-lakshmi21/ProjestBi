import { PrismaClient } from "@prisma/client";
import { getDateInYMDFormat } from "../utils/utils.js";
import razorpay from "../config/razorpay.config.js";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

class ConsumerDB {
  static async getAllConsumers(page = 1, limit = 10, filters = {}) {
    try {
      const skip = (page - 1) * limit;

      if (filters.status === "vacant") {
        const totalCount = await prisma.vacated_consumers.count();

        const vacatedConsumers = await prisma.vacated_consumers.findMany({
          orderBy: { vacation_date: "desc" },
          skip: skip,
          take: limit,
        });

        return {
          data: vacatedConsumers,
          pagination: {
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            totalCount: totalCount,
            limit: limit,
            hasNextPage: page < Math.ceil(totalCount / limit),
            hasPrevPage: page > 1,
          },
        };
      }

      const whereClause = {};

      let normalizedMeterIds = [];
      if (filters.meterIds) {
        if (Array.isArray(filters.meterIds)) {
          normalizedMeterIds = filters.meterIds
            .map((id) => parseInt(id))
            .filter((id) => !isNaN(id));
        } else if (typeof filters.meterIds === "string") {
          normalizedMeterIds = filters.meterIds
            .split(",")
            .map((s) => parseInt(s.trim()))
            .filter((id) => !isNaN(id));
        } else if (typeof filters.meterIds === "number") {
          normalizedMeterIds = [parseInt(filters.meterIds)];
        }
      }

      if (filters.connectionType && filters.connectionType !== "all") {
        whereClause.connectionType = filters.connectionType;
      }
      if (filters.category && filters.category !== "all") {
        whereClause.category = filters.category;
      }
      if (filters.locationId) {
        whereClause.locationId = parseInt(filters.locationId);
      }

      // If meterIds provided, restrict to consumers having those meters
      if (normalizedMeterIds.length > 0) {
        whereClause.meters = {
          some: { id: { in: normalizedMeterIds } },
        };
      }

      if (filters.search && filters.search.trim() !== "") {
        const searchTerm = filters.search.trim();
        try {
          whereClause.OR = [
            { consumerNumber: { contains: searchTerm, mode: "insensitive" } }, // Consumer ID
            { name: { contains: searchTerm, mode: "insensitive" } }, // Consumer Name
            { uid: { contains: searchTerm, mode: "insensitive" } }, // UID
            {
              meters: {
                some: {
                  serialNumber: { contains: searchTerm, mode: "insensitive" },
                },
              },
            },
          ];
        } catch (searchError) {
          console.error("Search query error:", searchError);
          whereClause.OR = [
            { consumerNumber: { contains: searchTerm, mode: "insensitive" } },
            { name: { contains: searchTerm, mode: "insensitive" } },
            { uid: { contains: searchTerm, mode: "insensitive" } },
          ];
        }
      }

      const totalCount = await prisma.consumers.count({
        where: whereClause,
      });

      const consumers = await prisma.consumers.findMany({
        where: whereClause,
        include: {
          locations: true,
          meters: true,
          bills: {
            include: {
              meters: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: skip,
        take: limit,
      });

      const consumersWithMeters = await Promise.all(
        consumers.map(async (consumer) => {
          // Build meter where clause
          const meterWhere = { locationId: consumer.locationId };
          if (normalizedMeterIds.length > 0) {
            meterWhere.id = { in: normalizedMeterIds };
          }

          // Build reading date filters
          let readingsWhere = undefined;
          if (filters.startDate || filters.endDate || filters.date) {
            if (filters.date) {
              const dayStart = new Date(filters.date + "T00:00:00.000Z");
              const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
              readingsWhere = { readingDate: { gte: dayStart, lt: dayEnd } };
            } else {
              let start = filters.startDate
                ? new Date(filters.startDate + "T00:00:00.000Z")
                : undefined;
              let end = filters.endDate
                ? new Date(filters.endDate + "T23:59:59.999Z")
                : undefined;
              // If only start provided, default to that whole day
              if (start && !end) {
                end = new Date(
                  new Date(filters.startDate + "T00:00:00.000Z").getTime() +
                    24 * 60 * 60 * 1000 -
                    1,
                );
              }
              // If only end provided, default to that whole day
              if (!start && end) {
                const endDayStart = new Date(
                  filters.endDate + "T00:00:00.000Z",
                );
                start = endDayStart;
              }
              readingsWhere = { readingDate: {} };
              if (start) readingsWhere.readingDate.gte = start;
              if (end) readingsWhere.readingDate.lte = end;
            }
          }
          const meters = await prisma.meters.findMany({
            where: meterWhere,
            select: {
              id: true,
              meterNumber: true,
              serialNumber: true,
              status: true,
              meter_readings: readingsWhere
                ? {
                    where: readingsWhere,
                    orderBy: { readingDate: "asc" },
                    select: {
                      kWh: true,
                      readingDate: true,
                    },
                  }
                : {
                    orderBy: { readingDate: "desc" },
                    take: 2,
                    select: {
                      kWh: true,
                      readingDate: true,
                    },
                  },
            },
          });

          return {
            ...consumer,
            meters,
          };
        }),
      );

      // Calculate pagination info
      const totalPages = Math.ceil(totalCount / limit);
      const hasNextPage = page < totalPages;
      const hasPrevPage = page > 1;

      return {
        data: consumersWithMeters,
        pagination: {
          currentPage: page,
          totalPages: totalPages,
          totalCount: totalCount,
          limit: limit,
          hasNextPage: hasNextPage,
          hasPrevPage: hasPrevPage,
        },
      };
    } catch (error) {
      console.error("ConsumerDB.getAllConsumers: Database error:", error);
      throw error;
    }
  }

  static async getConsumerByNumber(consumerNumber) {
    try {
      return await prisma.consumers.findUnique({
        where: { consumerNumber },
        include: {
          locations: true,
          bills: {
            include: {
              meters: true,
            },
          },
        },
      });
    } catch (error) {
      console.error("ConsumerDB.getConsumerByNumber: Database error:", error);
      throw error;
    }
  }

  static async getConsumerByUID(uid) {
    try {
      console.log("ConsumerDB.getConsumerByUID - Looking for UID:", uid);
      const consumer = await prisma.consumers.findUnique({
        where: { uid },
        include: {
          locations: true,
          bills: {
            include: {
              meters: true,
            },
          },
        },
      });
      console.log(
        "ConsumerDB.getConsumerByUID - Found consumer:",
        consumer ? consumer.consumerNumber : "null",
      );
      return consumer;
    } catch (error) {
      console.error("ConsumerDB.getConsumerByUID: Database error:", error);
      throw error;
    }
  }

  static async getConsumerByIdentifier(identifier) {
    try {
      console.log(
        "ConsumerDB.getConsumerByIdentifier - Looking for identifier:",
        identifier,
      );

      // Try to find by UID first (if it looks like a UID - alphanumeric)
      if (identifier && /^[A-Z0-9]+$/.test(identifier)) {
        console.log(
          "ConsumerDB.getConsumerByIdentifier - Trying UID lookup for:",
          identifier,
        );
        const consumerByUID = await this.getConsumerByUID(identifier);
        if (consumerByUID) {
          console.log(
            "ConsumerDB.getConsumerByIdentifier - Found consumer by UID:",
            consumerByUID.consumerNumber,
          );
          return consumerByUID;
        } else {
          console.log(
            "ConsumerDB.getConsumerByIdentifier - No consumer found by UID",
          );
        }
      }

      // Fallback to consumerNumber
      console.log(
        "ConsumerDB.getConsumerByIdentifier - Trying consumerNumber lookup for:",
        identifier,
      );
      return await this.getConsumerByNumber(identifier);
    } catch (error) {
      console.error(
        "ConsumerDB.getConsumerByIdentifier: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getDailyConsumption(meterIdOrConsumerId, isConsumerId = false) {
    try {
      let meterIds = [];

      if (isConsumerId) {
        // Get all meters for this consumer
        const meters = await this.getMetersByConsumer(meterIdOrConsumerId);
        meterIds = meters.map((m) => m.id);
      } else {
        // Single meter ID provided
        meterIds = [meterIdOrConsumerId];
      }

      if (meterIds.length === 0) return [];

      // Get readings for all meters from the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const readings = await prisma.meter_readings.findMany({
        where: {
          meterId: { in: meterIds },
          readingDate: { gte: thirtyDaysAgo },
        },
        orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        select: {
          meterId: true,
          readingDate: true,
          kWh: true,
        },
      });

      // Group readings by date and meter, get first reading of each day for each meter
      const dailyFirstReadings = new Map(); // dateStr -> Map<meterId, kWh>

      readings.forEach((reading) => {
        if (reading.kWh !== null) {
          const dateStr = getDateInYMDFormat(reading.readingDate);

          if (!dailyFirstReadings.has(dateStr)) {
            dailyFirstReadings.set(dateStr, new Map());
          }

          const dayMeters = dailyFirstReadings.get(dateStr);
          // Only keep the first reading of each day for each meter (earliest timestamp)
          if (!dayMeters.has(reading.meterId)) {
            dayMeters.set(reading.meterId, Number(reading.kWh));
          }
        }
      });

      // Generate 30 consecutive days from 30 days ago to today
      const dailyConsumption = [];
      const today = new Date();

      for (let i = 29; i >= 0; i--) {
        const currentDate = new Date(today);
        currentDate.setDate(currentDate.getDate() - i);
        const dateStr = getDateInYMDFormat(currentDate);

        // Check if we have data for this date
        const currentDayMeters = dailyFirstReadings.get(dateStr);
        let totalDayConsumption = 0;

        if (currentDayMeters) {
          // Calculate consumption for this day
          const nextDate = new Date(currentDate);
          nextDate.setDate(nextDate.getDate() + 1);
          const nextDateStr = getDateInYMDFormat(nextDate);
          const nextDayMeters = dailyFirstReadings.get(nextDateStr);

          // Calculate consumption for each meter and sum them
          for (const [meterId, currentFirstReading] of currentDayMeters) {
            let meterConsumption = 0;

            if (nextDayMeters && nextDayMeters.has(meterId)) {
              // Use next day first reading - current day first reading
              const nextFirstReading = nextDayMeters.get(meterId);
              meterConsumption = nextFirstReading - currentFirstReading;
            } else {
              // Use last reading of current day - current day first reading
              const meterCurrentDayReadings = readings.filter(
                (r) =>
                  r.meterId === meterId &&
                  getDateInYMDFormat(r.readingDate) === dateStr,
              );
              if (meterCurrentDayReadings.length > 1) {
                const lastReading =
                  meterCurrentDayReadings[meterCurrentDayReadings.length - 1];
                meterConsumption = lastReading.kWh - currentFirstReading;
              }
            }

            if (meterConsumption >= 0) {
              totalDayConsumption += meterConsumption;
            }
          }
        }

        // Always add the day, even if consumption is 0
        dailyConsumption.push({
          date: dateStr,
          sum: Number(totalDayConsumption.toFixed(3)),
        });
      }

      return dailyConsumption;
    } catch (error) {
      console.error("ConsumerDB.getDailyConsumption: Database error:", error);
      throw error;
    }
  }

  static async getMonthlyConsumption(
    meterIdOrConsumerId,
    isConsumerId = false,
  ) {
    try {
      let meterIds = [];

      if (isConsumerId) {
        // Get all meters for this consumer
        const meters = await this.getMetersByConsumer(meterIdOrConsumerId);
        meterIds = meters.map((m) => m.id);
      } else {
        // Single meter ID provided
        meterIds = [meterIdOrConsumerId];
      }

      if (meterIds.length === 0) return [];

      // Get readings for all meters from the last 12 months
      const twelveMonthsAgo = new Date();
      twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

      const readings = await prisma.meter_readings.findMany({
        where: {
          meterId: { in: meterIds },
          readingDate: { gte: twelveMonthsAgo },
        },
        orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        select: {
          meterId: true,
          readingDate: true,
          kWh: true,
        },
      });

      // Group readings by month and meter, get first reading of each month for each meter
      const monthlyFirstReadings = new Map(); // monthKey -> Map<meterId, kWh>

      readings.forEach((reading) => {
        if (reading.kWh !== null) {
          const d = reading.readingDate;
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

          if (!monthlyFirstReadings.has(monthKey)) {
            monthlyFirstReadings.set(monthKey, new Map());
          }

          const monthMeters = monthlyFirstReadings.get(monthKey);
          // Only keep the first reading of each month for each meter (earliest timestamp)
          if (!monthMeters.has(reading.meterId)) {
            monthMeters.set(reading.meterId, Number(reading.kWh));
          }
        }
      });

      // Generate 12 consecutive months from 12 months ago to current month
      const monthlyConsumption = [];
      const today = new Date();

      for (let i = 11; i >= 0; i--) {
        const currentMonth = new Date(
          today.getFullYear(),
          today.getMonth() - i,
          1,
        );
        const monthKey = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}`;

        // Check if we have data for this month
        const currentMonthMeters = monthlyFirstReadings.get(monthKey);
        let totalMonthConsumption = 0;

        if (currentMonthMeters) {
          // Calculate consumption for this month
          const nextMonth = new Date(
            currentMonth.getFullYear(),
            currentMonth.getMonth() + 1,
            1,
          );
          const nextMonthKey = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`;
          const nextMonthMeters = monthlyFirstReadings.get(nextMonthKey);

          // Calculate consumption for each meter and sum them
          for (const [meterId, currentFirstReading] of currentMonthMeters) {
            let meterConsumption = 0;

            if (nextMonthMeters && nextMonthMeters.has(meterId)) {
              // Use next month first reading - current month first reading
              const nextFirstReading = nextMonthMeters.get(meterId);
              meterConsumption = nextFirstReading - currentFirstReading;
            } else {
              // Use last reading of current month - current month first reading
              const meterCurrentMonthReadings = readings.filter((r) => {
                const readingDate = r.readingDate;
                const readingMonth = `${readingDate.getFullYear()}-${String(readingDate.getMonth() + 1).padStart(2, "0")}`;
                return r.meterId === meterId && readingMonth === monthKey;
              });
              if (meterCurrentMonthReadings.length > 1) {
                const lastReading =
                  meterCurrentMonthReadings[
                    meterCurrentMonthReadings.length - 1
                  ];
                meterConsumption = lastReading.kWh - currentFirstReading;
              }
            }

            if (meterConsumption >= 0) {
              totalMonthConsumption += meterConsumption;
            }
          }
        }

        // Always add the month, even if consumption is 0
        monthlyConsumption.push({
          month: monthKey,
          sum: Number(totalMonthConsumption.toFixed(3)),
        });
      }

      return monthlyConsumption;
    } catch (error) {
      console.error("ConsumerDB.getMonthlyConsumption: Database error:", error);
      throw error;
    }
  }

  static async getPowerWidgets(meterSerial) {
    try {
      const meter = await prisma.meters.findUnique({
        where: { serialNumber: meterSerial },
        include: {
          meter_readings: {
            orderBy: { readingDate: "desc" },
            take: 1, // Get the latest reading
          },
        },
      });

      if (!meter) {
        throw new Error("Meter not found");
      }

      const lastCommDate =
        meter.meter_readings && meter.meter_readings.length > 0
          ? meter.meter_readings[0].readingDate
          : null;

      const latestReading =
        meter.meter_readings && meter.meter_readings.length > 0
          ? meter.meter_readings[0]
          : null;

      const power = latestReading
        ? {
            id: latestReading.id,
            meterId: latestReading.meterId,
            readingDate: latestReading.readingDate,
            readingType: latestReading.readingType,
            readingSource: latestReading.readingSource,

            kWh: latestReading.kWh || 0,
            kVAh: latestReading.kVAh || 0,
            kVARh: latestReading.kVARh || 0,

            powerFactor: latestReading.powerFactor || 0,
            averagePF: latestReading.averagePF || 0,
            minimumPF: latestReading.minimumPF || 0,

            voltageR: latestReading.voltageR || 0,
            voltageY: latestReading.voltageY || 0,
            voltageB: latestReading.voltageB || 0,
            averageVoltage: latestReading.averageVoltage || 0,

            currentR: latestReading.currentR || 0,
            currentY: latestReading.currentY || 0,
            currentB: latestReading.currentB || 0,
            averageCurrent: latestReading.averageCurrent || 0,

            isValid: latestReading.isValid,
            validatedBy: latestReading.validatedBy,
            validatedAt: latestReading.validatedAt,

            billId: latestReading.billId,

            createdAt: latestReading.createdAt,
            updatedAt: latestReading.updatedAt,
          }
        : {};

      return {
        lastCommDate,
        power,
      };
    } catch (error) {
      console.error("ConsumerDB.getPowerWidgets: Database error:", error);
      throw error;
    }
  }

  static async getConsumerHistory(consumerNumber) {
    try {
      const consumer = await prisma.consumers.findUnique({
        where: { consumerNumber },
        include: {
          locations: true,
          bills: {
            include: {
              meters: {
                include: {
                  meter_configurations: true,
                  locations: true,
                  dtrs: true,
                  meter_readings: {
                    orderBy: { readingDate: "desc" },
                    take: 10,
                  },
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 10,
          },
          notifications: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      });

      if (!consumer) {
        throw new Error("Consumer not found");
      }

      const consumerHistory = {
        consumer: {
          id: consumer.id,
          uid: consumer.uid,
          consumerNumber: consumer.consumerNumber,
          name: consumer.name,
          email: consumer.email,
          primaryPhone: consumer.primaryPhone,
          alternatePhone: consumer.alternatePhone,
          idType: consumer.idType,
          idNumber: consumer.idNumber,
          connectionType: consumer.connectionType,
          category: consumer.category,
          sanctionedLoad: consumer.sanctionedLoad,
          connectionDate: consumer.connectionDate,
          billingCycle: consumer.billingCycle,
          billDeliveryMode: consumer.billDeliveryMode,
          defaultPaymentMethod: consumer.defaultPaymentMethod,
          creditScore: consumer.creditScore,
          createdAt: consumer.createdAt,
          updatedAt: consumer.updatedAt,
          location: consumer.location,
        },
        meters: consumer.bills
          .flatMap((bill) => (bill.meters ? [bill.meters] : []))
          .map((meter) => ({
            id: meter.id,
            meterNumber: meter.meterNumber,
            serialNumber: meter.serialNumber,
            manufacturer: meter.manufacturer,
            model: meter.model,
            type: meter.type,
            phase: meter.phase,
            status: meter.status,
            isInUse: meter.isInUse,
            installationDate: meter.installationDate,
            lastMaintenanceDate: meter.lastMaintenanceDate,
            decommissionDate: meter.decommissionDate,
            config: meter.meter_configurations,
            location: meter.locations,
            dtr: meter.dtrs,
            readings: meter.meter_readings,
          })),
        bills: consumer.bills,
        notifications: consumer.notifications,
        tickets: consumer.tickets,
      };

      return consumerHistory;
    } catch (error) {
      console.error("ConsumerDB.getConsumerHistory: Database error:", error);
      throw error;
    }
  }

  static async addConsumer(consumerData) {
    try {
      // Validate required fields
      const requiredFields = [
        "consumerNumber",
        "name",
        "primaryPhone",
        "idType",
        "idNumber",
        "connectionType",
        "category",
        "sanctionedLoad",
        "connectionDate",
        "billingCycle",
        "locationId",
      ];

      for (const field of requiredFields) {
        if (!consumerData[field]) {
          throw new Error(`${field} is required`);
        }
      }

      // Check if consumer number already exists
      const existingConsumer = await prisma.consumers.findUnique({
        where: { consumerNumber: consumerData.consumerNumber },
      });
      if (existingConsumer) {
        throw new Error("Consumer number already exists");
      }

      // Check if location exists
      const location = await prisma.location.findUnique({
        where: { id: parseInt(consumerData.locationId) },
      });
      if (!location) {
        throw new Error("Location not found");
      }

      // Create consumer with all related data
      const newConsumer = await prisma.consumers.create({
        data: {
          consumerNumber: consumerData.consumerNumber,
          name: consumerData.name,
          email: consumerData.email || null,
          primaryPhone: consumerData.primaryPhone,
          alternatePhone: consumerData.alternatePhone || null,
          idType: consumerData.idType,
          idNumber: consumerData.idNumber,
          connectionType: consumerData.connectionType,
          category: consumerData.category,
          sanctionedLoad: parseFloat(consumerData.sanctionedLoad),
          connectionDate: new Date(
            getDateInYMDFormat(new Date(consumerData.connectionDate)),
          ),
          locationId: parseInt(consumerData.locationId),
          billingCycle: consumerData.billingCycle,
          billDeliveryMode: consumerData.billDeliveryMode || [],
          defaultPaymentMethod: consumerData.defaultPaymentMethod || null,
          creditScore: consumerData.creditScore
            ? parseInt(consumerData.creditScore)
            : null,

          // Create related meters if provided
          meters: consumerData.meters
            ? {
                create: consumerData.meters.map((meter) => ({
                  meterNumber: meter.meterNumber,
                  serialNumber: meter.serialNumber,
                  manufacturer: meter.manufacturer,
                  model: meter.model,
                  type: meter.type,
                  phase: parseInt(meter.phase),
                  status: meter.status || "ACTIVE",
                  isInUse: meter.isInUse !== undefined ? meter.isInUse : true,
                  installationDate: new Date(
                    getDateInYMDFormat(new Date(meter.installationDate)),
                  ),
                  lastMaintenanceDate: meter.lastMaintenanceDate
                    ? new Date(
                        getDateInYMDFormat(new Date(meter.lastMaintenanceDate)),
                      )
                    : null,
                  decommissionDate: meter.decommissionDate
                    ? new Date(
                        getDateInYMDFormat(new Date(meter.decommissionDate)),
                      )
                    : null,
                  locationId: parseInt(meter.locationId),
                  dtrId: meter.dtrId ? parseInt(meter.dtrId) : null,

                  // Create meter configuration if provided
                  config: meter.config
                    ? {
                        create: {
                          ctRatio: meter.config.ctRatio,
                          ctRatioPrimary: parseFloat(
                            meter.config.ctRatioPrimary,
                          ),
                          ctRatioSecondary: parseFloat(
                            meter.config.ctRatioSecondary,
                          ),
                          adoptedCTRatio: meter.config.adoptedCTRatio || null,
                          ctAccuracyClass: meter.config.ctAccuracyClass || null,
                          ctBurden: meter.config.ctBurden
                            ? parseFloat(meter.config.ctBurden)
                            : null,
                          ptRatio: meter.config.ptRatio,
                          ptRatioPrimary: parseFloat(
                            meter.config.ptRatioPrimary,
                          ),
                          ptRatioSecondary: parseFloat(
                            meter.config.ptRatioSecondary,
                          ),
                          adoptedPTRatio: meter.config.adoptedPTRatio || null,
                          ptAccuracyClass: meter.config.ptAccuracyClass || null,
                          ptBurden: meter.config.ptBurden
                            ? parseFloat(meter.config.ptBurden)
                            : null,
                          mf: parseFloat(meter.config.mf),
                          vmf: parseFloat(meter.config.vmf),
                          cmf: parseFloat(meter.config.cmf),
                        },
                      }
                    : undefined,

                  // Create current transformers if provided
                  currentTransformers: meter.currentTransformers
                    ? {
                        create: meter.currentTransformers.map((ct) => ({
                          ratio: ct.ratio,
                          accuracy: ct.accuracy || null,
                          burden: ct.burden ? parseFloat(ct.burden) : null,
                        })),
                      }
                    : undefined,

                  // Create potential transformers if provided
                  potentialTransformers: meter.potentialTransformers
                    ? {
                        create: meter.potentialTransformers.map((pt) => ({
                          ratio: pt.ratio,
                          accuracy: pt.accuracy || null,
                          burden: pt.burden ? parseFloat(pt.burden) : null,
                        })),
                      }
                    : undefined,
                })),
              }
            : undefined,

          // Create documents if provided
          documents: consumerData.documents
            ? {
                create: consumerData.documents.map((doc) => ({
                  type: doc.type,
                  url: doc.url,
                })),
              }
            : undefined,
        },
        include: {
          location: true,
          meters: {
            include: {
              config: true,
              location: true,
              dtr: true,
              currentTransformers: true,
              potentialTransformers: true,
            },
          },
          documents: true,
        },
      });

      return newConsumer;
    } catch (error) {
      console.error("❌ ConsumerDB.addConsumer: Database error:", error);
      throw error;
    }
  }

  // Method to get consumer by meter number
  static async getConsumerByMeterNumber(meterNumber) {
    try {
      const meter = await prisma.meters.findFirst({
        where: {
          OR: [{ meterNumber: meterNumber }, { serialNumber: meterNumber }],
        },
        include: {
          consumers: {
            include: {
              locations: true,
              bills: {
                include: {
                  meters: true,
                },
              },
            },
          },
        },
      });

      if (!meter || !meter.consumers) {
        return null;
      }

      return meter.consumers;
    } catch (error) {
      console.error(
        "ConsumerDB.getConsumerByMeterNumber: Database error:",
        error,
      );
      throw error;
    }
  }

  // Method to get meters by consumer ID
  static async getMetersByConsumer(consumerId) {
    try {
      return await prisma.meters.findMany({
        where: { consumerid: consumerId },
        include: {
          meter_readings: {
            orderBy: { readingDate: "desc" },
            take: 1,
          },
        },
      });
    } catch (error) {
      console.error("ConsumerDB.getMetersByConsumer: Database error:", error);
      throw error;
    }
  }

  // Method to get latest meter reading
  static async getLatestMeterReading(meterId) {
    try {
      return await prisma.meter_readings.findFirst({
        where: { meterId },
        orderBy: { readingDate: "desc" },
      });
    } catch (error) {
      console.error("ConsumerDB.getLatestMeterReading: Database error:", error);
      throw error;
    }
  }

  // Method to get yearly consumption
  static async getYearlyConsumption(meterIdOrConsumerId, isConsumerId = false) {
    try {
      let meterIds = [];

      if (isConsumerId) {
        // Get all meters for this consumer
        const meters = await this.getMetersByConsumer(meterIdOrConsumerId);
        meterIds = meters.map((m) => m.id);
      } else {
        // Single meter ID provided
        meterIds = [meterIdOrConsumerId];
      }

      if (meterIds.length === 0) return [];

      // Get readings for all meters
      const readings = await prisma.meter_readings.findMany({
        where: { meterId: { in: meterIds } },
        orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        select: {
          meterId: true,
          readingDate: true,
          kWh: true,
        },
      });

      if (readings.length === 0) return [];

      // Group readings by year and meter, get first reading of each year for each meter
      const yearlyFirstReadings = new Map(); // yearKey -> Map<meterId, kWh>

      readings.forEach((reading) => {
        if (reading.kWh !== null) {
          const yearKey = reading.readingDate.getFullYear().toString();

          if (!yearlyFirstReadings.has(yearKey)) {
            yearlyFirstReadings.set(yearKey, new Map());
          }

          const yearMeters = yearlyFirstReadings.get(yearKey);
          // Only keep the first reading of each year for each meter (earliest timestamp)
          if (!yearMeters.has(reading.meterId)) {
            yearMeters.set(reading.meterId, Number(reading.kWh));
          }
        }
      });

      // Convert to sorted array by year and calculate total consumption per year
      const sortedYears = Array.from(yearlyFirstReadings.keys()).sort();
      const yearlyConsumption = [];

      for (let i = 0; i < sortedYears.length - 1; i++) {
        const currentYear = sortedYears[i];
        const nextYear = sortedYears[i + 1];

        const currentYearMeters = yearlyFirstReadings.get(currentYear);
        const nextYearMeters = yearlyFirstReadings.get(nextYear);

        let totalYearConsumption = 0;

        // Calculate consumption for each meter and sum them
        for (const [meterId, currentFirstReading] of currentYearMeters) {
          const nextFirstReading = nextYearMeters.get(meterId);
          let meterConsumption = 0;

          if (nextFirstReading != null) {
            // Use next year first reading - current year first reading
            meterConsumption = nextFirstReading - currentFirstReading;
          } else {
            // Use last reading of current year - current year first reading
            const meterCurrentYearReadings = readings.filter((r) => {
              const readingDate = r.readingDate;
              const readingYear = readingDate.getFullYear().toString();
              return r.meterId === meterId && readingYear === currentYear;
            });
            if (meterCurrentYearReadings.length > 1) {
              const lastReading =
                meterCurrentYearReadings[meterCurrentYearReadings.length - 1];
              meterConsumption = lastReading.kWh - currentFirstReading;
            }
          }

          if (meterConsumption >= 0) {
            totalYearConsumption += meterConsumption;
          }
        }

        if (totalYearConsumption > 0) {
          yearlyConsumption.push({
            year: currentYear,
            sum: Number(totalYearConsumption.toFixed(3)),
          });
        }
      }

      // Return only the last 5 years to avoid too much data
      return yearlyConsumption.slice(-5);
    } catch (error) {
      console.error("ConsumerDB.getYearlyConsumption: Database error:", error);
      throw error;
    }
  }

  // Method to get consumer billing data
  static async getConsumerBillingData(consumerId) {
    try {
      const bills = await prisma.bills.findMany({
        where: { consumerId: consumerId },
        orderBy: { createdAt: "desc" },
      });

      const currentBill = bills.length > 0 ? bills[0] : null;
      const paidBills = bills.filter((b) => b.isPaid === true).length;
      const pendingBills = bills.filter(
        (b) => b.isPaid === false && b.status === "GENERATED",
      ).length;
      const overdueBills = bills.filter(
        (b) => b.isPaid === false && new Date() > new Date(b.dueDate),
      ).length;

      return {
        currentBalance: currentBill?.totalAmount || 0,
        totalOutstanding: bills
          .filter((b) => !b.isPaid)
          .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        lastMonthOutstanding: 0, // Calculate based on previous month's bills
        currentBillingMonth: currentBill
          ? `${currentBill.billMonth}/${currentBill.billYear}`
          : null,
        billPeriod: "Monthly",
        nextDueDate: currentBill?.dueDate || null,
        billStatus: currentBill?.isPaid ? "Paid" : "Pending",
        paidBills,
        pendingBills,
        overdueBills,
      };
    } catch (error) {
      console.error(
        "ConsumerDB.getConsumerBillingData: Database error:",
        error,
      );
      // Return default values if error occurs
      return {
        currentBalance: 0,
        totalOutstanding: 0,
        lastMonthOutstanding: 0,
        currentBillingMonth: null,
        billPeriod: "Monthly",
        nextDueDate: null,
        billStatus: "Current",
        paidBills: 0,
        pendingBills: 0,
        overdueBills: 0,
      };
    }
  }

  // Method to get payment history
  static async getPaymentHistory(consumerId) {
    try {
      const payments = await prisma.payments.findMany({
        where: {
          bills: {
            consumerId: consumerId,
          },
        },
        include: {
          bills: true,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      return payments.map((payment) => ({
        transactionId: payment.transactionId,
        amount: payment.amount,
        balanceAfter: 0, // This would need calculation based on your business logic
        paymentDate: payment.createdAt,
        paymentMode: payment.paymentMode,
        status: payment.paymentStatus,
      }));
    } catch (error) {
      console.error("ConsumerDB.getPaymentHistory: Database error:", error);
      return [];
    }
  }

  // Method to get consumer alerts (tamper events)
  static async getConsumerAlerts(consumerId) {
    try {
      // Get all meters for this consumer
      const meters = await this.getMetersByConsumer(consumerId);
      const meterIds = meters.map((m) => m.id);

      if (meterIds.length === 0) return [];

      // Get tamper events for all meters of this consumer (similar to dashboard implementation)
      const tamperEvents = await prisma.tamper_events.findMany({
        where: {
          meterId: { in: meterIds },
        },
        include: {
          meters: {
            select: {
              id: true,
              meterNumber: true,
              serialNumber: true,
              locationId: true,
            },
          },
        },
        orderBy: { tamperDatetime: "desc" },
        take: 50, // Limit to last 50 events
      });

      // Format tamper events for frontend (exactly same format as dashboard)
      const formattedEvents = tamperEvents.map((event) => ({
        id: event.id,
        meterId: event.meterId,
        meterNumber: event.meters?.meterNumber || "N/A",
        locationId: event.meters?.locationId || null,
        tamperDatetime: event.tamperDatetime,
        tamperType: event.tamperType,
        tamperStatus: event.tamperStatus,
        avgCurrent: event.avgCurrent,
        avgVoltage: event.avgVoltage,
        avgPowerFactor: event.avgPowerFactor,
        frequency: event.frequency,
        kwh: event.kwh,
        kwhImport: event.kwhImport,
        kwhExport: event.kwhExport,
        createdAt: event.createdAt,
      }));

      return formattedEvents;
    } catch (error) {
      console.error("ConsumerDB.getConsumerAlerts: Database error:", error);
      return [];
    }
  }

  // Method to get location hierarchy (from child to root)
  static async getLocationHierarchy(locationId) {
    try {
      const hierarchy = [];
      let currentLocationId = locationId;

      while (currentLocationId) {
        const location = await prisma.locations.findUnique({
          where: { id: currentLocationId },
          include: {
            location_types: true,
          },
        });

        if (!location) break;

        hierarchy.push({
          id: location.id,
          name: location.name,
          code: location.code,
          type: location.location_types?.name || "Unknown",
          level: location.location_types?.level || 0,
          address: location.address,
          pincode: location.pincode,
        });

        currentLocationId = location.parentId;
      }

      return hierarchy;
    } catch (error) {
      console.error("ConsumerDB.getLocationHierarchy: Database error:", error);
      return [];
    }
  }

  // Method to format location hierarchy as address string
  static formatLocationHierarchyAsAddress(hierarchy) {
    if (!hierarchy || hierarchy.length === 0) return "N/A";

    // Sort by level (assuming higher level means more specific)
    const sortedHierarchy = [...hierarchy].sort((a, b) => b.level - a.level);

    // Build address string from specific to general
    const addressParts = [];

    // Add location names in hierarchy order (most specific to most general)
    sortedHierarchy.forEach((location) => {
      if (location.name && location.name.trim() !== "") {
        addressParts.push(location.name.trim());
      }
    });

    // Add specific location address if available and not already included
    sortedHierarchy.forEach((location) => {
      if (
        location.address &&
        location.address.trim() !== "" &&
        !addressParts.includes(location.address.trim())
      ) {
        // Insert address at appropriate position based on location level
        if (
          location.level === Math.max(...sortedHierarchy.map((h) => h.level))
        ) {
          // If this is the most specific level, add address first
          addressParts.unshift(location.address.trim());
        } else {
          addressParts.push(location.address.trim());
        }
      }
    });

    // Add pincode if available from any location in hierarchy
    const locationWithPincode = sortedHierarchy.find(
      (location) => location.pincode,
    );
    if (locationWithPincode && locationWithPincode.pincode) {
      addressParts.push(locationWithPincode.pincode);
    }

    return addressParts.length > 0 ? addressParts.join(", ") : "N/A";
  }

  // Method to get meter communication status for dashboard
  static async getMeterCommunicationStatus() {
    try {
      // Define today's date range (start and end of today)
      const today = new Date();
      const startOfToday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );
      const endOfToday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        23,
        59,
        59,
        999,
      );

      // Get communicating meters (meters with readings today)
      const communicatingMeters = await prisma.meters.count({
        where: {
          status: "ACTIVE",
          isInUse: true,
          meter_readings: {
            some: {
              readingDate: {
                gte: startOfToday,
                lte: endOfToday,
              },
            },
          },
        },
      });

      // Get total active meters
      const totalActiveMeters = await prisma.meters.count({
        where: {
          status: "ACTIVE",
          isInUse: true,
        },
      });

      // Calculate non-communicating meters
      const nonCommunicatingMeters = totalActiveMeters - communicatingMeters;

      return {
        communicating: communicatingMeters,
        nonCommunicating: Math.max(0, nonCommunicatingMeters), // Ensure non-negative
      };
    } catch (error) {
      console.error(
        "ConsumerDB.getMeterCommunicationStatus: Database error:",
        error,
      );
      throw error;
    }
  }

  // Occupancy Status Methods
  static async getOccupancyConfirmation(meterNumber) {
    try {
      // Find consumer by meter number
      const meter = await prisma.meters.findFirst({
        where: { meterNumber: meterNumber },
        include: {
          locations: {
            include: {
              consumers: true,
            },
          },
        },
      });

      if (!meter || !meter.locations || !meter.locations.consumers) {
        return null;
      }

      const consumer = meter.locations.consumers;

      return {
        unit_id: meter.locationId?.toString() || "N/A",
        meter_no: meter.meterNumber || "N/A",
        consumer_name: consumer.name || "N/A",
        property_address:
          this.formatLocationHierarchyAsAddress([meter.locations]) || "N/A",
      };
    } catch (error) {
      console.error(
        "ConsumerDB.getOccupancyConfirmation: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getOccupancyUsageSummary(meterNumber) {
    try {
      // Get current month date range
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth(); // 0-based month (0 = January, 11 = December)

      // Start of current month (1st day at 00:00:00)
      const startOfMonth = new Date(currentYear, currentMonth, 1, 0, 0, 0, 0);

      // End of current month (last day at 23:59:59)
      const endOfMonth = new Date(
        currentYear,
        currentMonth + 1,
        0,
        23,
        59,
        59,
        999,
      );

      // Find meter by meter number
      const meter = await prisma.meters.findFirst({
        where: { meterNumber: meterNumber },
        include: {
          meter_readings: {
            where: {
              readingDate: {
                gte: startOfMonth,
                lte: endOfMonth,
              },
            },
            orderBy: { readingDate: "asc" },
          },
          locations: {
            include: {
              consumers: true,
            },
          },
        },
      });

      if (!meter) {
        return {
          previous_reading: "0",
          final_reading: "0",
          electricity_usage: "0",
          electricity_charges: "0",
        };
      }

      // Determine effective start date: if consumer was created after 1st of current month, start from that day
      let effectiveStart = startOfMonth;
      let consumerCreatedYear = null;
      let consumerCreatedMonth = null;
      let consumerCreatedDay = null;

      try {
        const relatedConsumer =
          (meter.locations &&
            (meter.locations.consumers || meter.locations.consumer)) ||
          null;
        const consumerCreatedAt = Array.isArray(relatedConsumer)
          ? relatedConsumer[0]?.createdAt || relatedConsumer[0]?.created_at
          : relatedConsumer?.createdAt || relatedConsumer?.created_at;
        if (consumerCreatedAt) {
          const createdAtDate = new Date(consumerCreatedAt);
          if (!isNaN(createdAtDate.getTime())) {
            // Get the IST date of consumer creation
            const istFormatter = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Kolkata",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            });
            const istDateStr = istFormatter.format(createdAtDate); // e.g. "2025-09-02"
            const [year, month, day] = istDateStr.split("-").map(Number);

            // Store for later use
            consumerCreatedYear = year;
            consumerCreatedMonth = month;
            consumerCreatedDay = day;

            // Check if consumer was created after 1st of current month
            const currentMonthStartIST = new Date(currentYear, currentMonth, 1); // 1st of current month
            const consumerCreatedIST = new Date(year, month - 1, day); // Consumer creation date in IST

            // Only adjust if consumer was created after 1st of current month
            if (
              consumerCreatedIST > currentMonthStartIST &&
              consumerCreatedIST <= endOfMonth
            ) {
              // Get the exact IST time when consumer was created
              const istTimeFormatter = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              });

              // Format the creation time in IST
              const istDateTimeStr = istTimeFormatter.format(createdAtDate); // e.g. "2025-09-02, 10:30:45"
              const [istDatePart, istTimePart] = istDateTimeStr.split(", ");
              const [istHour, istMinute, istSecond] = istTimePart
                .split(":")
                .map(Number);

              // Create IST datetime string with exact time
              const istDateTimeFull = `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}T${istHour.toString().padStart(2, "0")}:${istMinute.toString().padStart(2, "0")}:${istSecond.toString().padStart(2, "0")}`;

              // Create a date in IST timezone with exact time and convert to UTC
              const istExactTime = new Date(istDateTimeFull + "+05:30"); // IST is UTC+5:30
              effectiveStart = new Date(istExactTime.getTime());
            } else {
            }
          }
        }
      } catch (_e) {}

      // If effective start is later than month start, refetch readings from effectiveStart till end of month
      let readings = meter.meter_readings;
      if (effectiveStart.getTime() !== startOfMonth.getTime()) {
        // Use regular Prisma query to get readings from effective start till end of month
        const allReadings = await prisma.meter_readings.findMany({
          where: {
            meterId: meter.id,
            readingDate: {
              gte: effectiveStart,
              lte: endOfMonth,
            },
          },
          orderBy: { readingDate: "asc" },
        });

        // Filter to ensure we only get readings from September 2nd onwards (IST)
        const targetDateStr = `${consumerCreatedYear}-${consumerCreatedMonth.toString().padStart(2, "0")}-${consumerCreatedDay.toString().padStart(2, "0")}`;
        readings = allReadings.filter((reading) => {
          const readingUTCDate = reading.readingDate
            .toISOString()
            .split("T")[0];
          const isFromTargetDateOnwards = readingUTCDate >= targetDateStr;

          return isFromTargetDateOnwards;
        });
      }

      if (readings.length === 0) {
        return {
          previous_reading: "0",
          final_reading: "0",
          electricity_usage: "0",
          electricity_charges: "0",
        };
      }

      // Get first and last readings of current month
      const firstReading = readings[0];
      const lastReading = readings[readings.length - 1];

      const previousReading = firstReading.kWh.toString();
      const finalReading = lastReading.kWh.toString();

      // Get reading dates
      const previousReadingDate = firstReading.readingDate.toISOString();
      const finalReadingDate = lastReading.readingDate.toISOString();

      // Calculate electricity usage (Last reading - First reading)
      const usage = parseFloat(lastReading.kWh) - parseFloat(firstReading.kWh);

      // Calculate electricity charges based on usage (similar to dashboard logic)
      const electricityCharges = this.calculateElectricityCharges(usage);

      const result = {
        previous_reading: previousReading,
        previous_reading_date: previousReadingDate,
        final_reading: finalReading,
        final_reading_date: finalReadingDate,
        electricity_usage: usage.toString(),
        electricity_charges: electricityCharges.toString(),
      };

      return result;
    } catch (error) {
      console.error(
        "ConsumerDB.getOccupancyUsageSummary: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getOccupancyPayment(meterNumber, usageSummaryData = null) {
    try {
      let usageSummary;

      if (usageSummaryData) {
        // Use provided usage summary data
        usageSummary = usageSummaryData;
      } else {
        // Fallback: Get usage summary to calculate total amount
        usageSummary = await this.getOccupancyUsageSummary(meterNumber);
      }

      const electricityCharges =
        parseFloat(usageSummary.electricity_charges) || 0;

      // No additional charges - use only electricity charges (same as dashboard)
      // const totalAmount = electricityCharges; // Original amount - commented for testing
      const totalAmount = 1000; // Testing with 10 rupees in paise (₹10.00 = 1000 paise)

      return {
        final_amount: totalAmount.toString(),
        bill_date: new Date().toISOString().split("T")[0], // Current date in YYYY-MM-DD format
        bill_id: `BILL-${Date.now()}`, // Generate unique bill ID
      };
    } catch (error) {
      console.error("ConsumerDB.getOccupancyPayment: Database error:", error);
      throw error;
    }
  }

  static async getOccupancyFreezeStatus(meterNumber) {
    try {
      // Get the latest occupancy order for this meter
      const latestOrder = await prisma.occupancy_orders.findFirst({
        where: {
          meter_number: meterNumber,
          status: "completed",
        },
        orderBy: { created_at: "desc" },
      });

      if (latestOrder) {
        return {
          completion_date: latestOrder.payment_date
            ? latestOrder.payment_date.toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
          payment_method: "Online Payment (Razorpay)",
          payment_id: latestOrder.payment_id,
          order_id: latestOrder.order_id,
          amount: latestOrder.amount,
        };
      } else {
        // Fallback if no completed order found
        return {
          completion_date: new Date().toISOString().split("T")[0],
          payment_method: "Pending",
        };
      }
    } catch (error) {
      console.error(
        "ConsumerDB.getOccupancyFreezeStatus: Database error:",
        error,
      );
      throw error;
    }
  }

  // Helper method to calculate electricity charges (similar to dashboard logic)
  static calculateElectricityCharges(usage) {
    if (!usage || usage <= 0) return 0;

    // Tariff structure (you can adjust these values based on your actual tariff)
    const tariffRates = [
      { min: 0, max: 50, rate: 3.5 }, // First 50 units
      { min: 51, max: 100, rate: 4.5 }, // Next 50 units
      { min: 101, max: 200, rate: 5.5 }, // Next 100 units
      { min: 201, max: Infinity, rate: 6.5 }, // Above 200 units
    ];

    let totalCharges = 0;
    let remainingUsage = usage;

    for (const slab of tariffRates) {
      if (remainingUsage <= 0) break;

      // Calculate how many units fall in this slab
      const slabStart = slab.min;
      const slabEnd =
        slab.max === Infinity
          ? remainingUsage
          : Math.min(slab.max, remainingUsage + slabStart - 1);
      const slabUsage = Math.max(0, slabEnd - slabStart + 1);

      if (slabUsage > 0) {
        const slabCharges = slabUsage * slab.rate;
        totalCharges += slabCharges;
        remainingUsage -= slabUsage;
      }
    }

    const finalCharges = Math.round(totalCharges * 100) / 100;
    return finalCharges;
  }

  // Helper method to calculate additional charges
  static calculateAdditionalCharges(electricityCharges) {
    // Add fixed charges, taxes, etc.
    const fixedCharges = 50; // Fixed monthly charges
    const taxRate = 0.18; // 18% tax
    const taxAmount = electricityCharges * taxRate;

    const totalAdditionalCharges = fixedCharges + taxAmount;

    return totalAdditionalCharges;
  }

  // Razorpay Payment Methods
  static async createRazorpayOrder(options) {
    try {
      const order = await razorpay.orders.create(options);
      return order;
    } catch (error) {
      console.error("Error creating Razorpay order:", error);
      throw error;
    }
  }

  static verifyRazorpaySignature(body, signature) {
    try {
      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body.toString())
        .digest("hex");

      return expectedSignature === signature;
    } catch (error) {
      console.error("Error verifying Razorpay signature:", error);
      return false;
    }
  }

  static async fetchRazorpayPayment(paymentId) {
    try {
      const payment = await razorpay.payments.fetch(paymentId);
      return payment;
    } catch (error) {
      console.error("Error fetching Razorpay payment:", error);
      throw error;
    }
  }

  static async checkPaymentProcessed(paymentId) {
    try {
      const existingPayment = await prisma.occupancy_orders.findFirst({
        where: { payment_id: paymentId },
      });
      return !!existingPayment;
    } catch (error) {
      console.error("Error checking payment processed:", error);
      return false;
    }
  }

  static async recordOccupancyOrder(
    orderId,
    consumerId,
    meterNumber,
    consumerName,
  ) {
    try {
      const order = await prisma.occupancy_orders.create({
        data: {
          order_id: orderId,
          consumer_id: consumerId,
          meter_number: meterNumber,
          consumer_name: consumerName,
          status: "pending",
          created_at: new Date(),
          updated_at: new Date(),
        },
      });

      return order;
    } catch (error) {
      console.error("Error recording occupancy order:", error);
      throw error;
    }
  }

  static async recordOccupancyPayment(
    paymentId,
    orderId,
    amount,
    consumerDetails,
    meterNumber,
  ) {
    try {
      const amountInINR = parseFloat((amount / 100).toFixed(2));

      // Update the occupancy order with payment details
      const updatedOrder = await prisma.occupancy_orders.update({
        where: { order_id: orderId },
        data: {
          payment_id: paymentId,
          amount: amountInINR,
          status: "completed",
          payment_date: new Date(),
          updated_at: new Date(),
        },
      });

      // For occupancy payments, we don't need to create a separate payment record
      // The occupancy_orders table already has all the payment information

      // Copy consumer to vacated_consumers table and delete from consumers table after successful payment
      // Check if consumer has already been vacated to avoid duplicates
      const isAlreadyVacated = await this.isConsumerVacated(consumerDetails.id);

      if (!isAlreadyVacated) {
        const paymentData = {
          amount: amountInINR,
          payment_id: paymentId,
          order_id: orderId,
          payment_date: new Date(),
          electricity_usage: null, // Will be filled from usage summary if needed
          electricity_charges: null, // Will be filled from usage summary if needed
        };

        // Move consumer to vacated_consumers table
        await this.moveConsumerToVacated(
          consumerDetails.id,
          meterNumber,
          paymentData,
        );

        // Delete the original consumer from consumers table (temporarily disabled)
        // await this.deleteConsumerFromOriginalTable(consumerDetails.id);
      } else {
      }

      return updatedOrder;
    } catch (error) {
      console.error("Error recording occupancy payment:", error);
      throw error;
    }
  }

  // Method to copy consumer to vacated_consumers table after successful payment
  // Note: This creates a copy for tracking in vacated_consumers table
  static async moveConsumerToVacated(consumerId, meterNumber, paymentData) {
    try {
      // Get complete consumer data
      const consumer = await prisma.consumers.findUnique({
        where: { id: consumerId },
        include: {
          meters: {
            where: {
              OR: [{ meterNumber: meterNumber }, { serialNumber: meterNumber }],
            },
            include: {
              meter_readings: {
                orderBy: { readingDate: "desc" },
                take: 1,
              },
            },
          },
        },
      });

      if (!consumer) {
        throw new Error(`Consumer with ID ${consumerId} not found`);
      }

      const meter = consumer.meters[0];
      const latestReading = meter?.meter_readings[0];

      // Get usage summary data for this meter
      let usageSummaryData = null;
      try {
        usageSummaryData = await this.getOccupancyUsageSummary(meterNumber);
      } catch (error) {
        console.warn("Could not fetch usage summary data:", error.message);
      }

      // Create vacated consumer record
      const vacatedConsumer = await prisma.vacated_consumers.create({
        data: {
          original_consumer_id: consumer.id,
          consumer_number: consumer.consumerNumber,
          uid: consumer.uid,
          name: consumer.name,
          email: consumer.email || null,
          phone: consumer.phone || null,
          permanent_address: consumer.permanentAddress || null,
          billing_address: consumer.billingAddress || null,
          meter_serial_number: meter?.serialNumber,
          meter_number: meter?.meterNumber,
          final_reading: latestReading?.kWh || null,
          final_reading_date: latestReading?.readingDate || null,
          electricity_usage: usageSummaryData?.electricity_usage
            ? parseFloat(usageSummaryData.electricity_usage)
            : paymentData.electricity_usage
              ? parseFloat(paymentData.electricity_usage)
              : null,
          electricity_charges: usageSummaryData?.electricity_charges
            ? parseFloat(usageSummaryData.electricity_charges)
            : paymentData.electricity_charges
              ? parseFloat(paymentData.electricity_charges)
              : null,
          final_payment_amount: paymentData.amount
            ? parseFloat(paymentData.amount)
            : null,
          payment_id: paymentData.payment_id || null,
          order_id: paymentData.order_id || null,
          payment_date: paymentData.payment_date || new Date(),
          vacation_date: new Date(),
          vacation_reason: "Occupancy Status Payment Completed",
        },
      });

      return vacatedConsumer;
    } catch (error) {
      console.error("Error copying consumer to vacated_consumers:", error);
      throw error;
    }
  }

  // Method to check if a consumer has already been vacated
  static async isConsumerVacated(consumerId) {
    try {
      const vacatedConsumer = await prisma.vacated_consumers.findFirst({
        where: { original_consumer_id: consumerId },
      });
      return !!vacatedConsumer;
    } catch (error) {
      console.error("Error checking if consumer is vacated:", error);
      return false;
    }
  }

  // Method to delete consumer from original consumers table after successful occupancy payment
  static async deleteConsumerFromOriginalTable(consumerId) {
    try {
      // Delete the consumer from the consumers table
      // Note: This will cascade delete related records if foreign key constraints are set up properly
      const deletedConsumer = await prisma.consumers.delete({
        where: { id: consumerId },
      });

      return deletedConsumer;
    } catch (error) {
      console.error("Error deleting consumer from original table:", error);
      throw error;
    }
  }

  static async getConsumerByMeterNumber(meterNumber) {
    try {
      const meter = await prisma.meters.findFirst({
        where: { meterNumber: meterNumber },
        include: {
          locations: {
            include: {
              consumers: true,
            },
          },
        },
      });

      if (!meter || !meter.locations || !meter.locations.consumers) {
        return null;
      }

      return meter.locations.consumers;
    } catch (error) {
      console.error("Error getting consumer by meter number:", error);
      throw error;
    }
  }
}

export default ConsumerDB;
