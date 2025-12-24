import { PrismaClient } from "@prisma/client";
import { getDateInYMDFormat } from "../utils/utils.js";

const prisma = new PrismaClient();

class DashboardDB {
  static async getMainWidgets() {
    try {
      const now = new Date();
      // Use getDateInYMDFormat for string dates if needed
      const firstDayCurrentMonth = new Date(
        now.getFullYear(),
        now.getMonth(),
        1,
      );
      const lastDayCurrentMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      );
      const firstDayPreviousMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        1,
      );
      const lastDayPreviousMonth = new Date(
        now.getFullYear(),
        now.getMonth(),
        0,
        23,
        59,
        59,
        999,
      );
      const firstDayBeforePreviousMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 2,
        1,
      );
      const lastDayBeforePreviousMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        0,
        23,
        59,
        59,
        999,
      );

      const startOfYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1,
      );
      const endOfYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1,
        23,
        59,
        59,
        999,
      );
      const startOfDayBeforeYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 2,
      );
      const endOfDayBeforeYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 2,
        23,
        59,
        59,
        999,
      );

      const totalConsumers = await prisma.consumers.count();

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

      const activeMeterIds = await prisma.meter_readings.findMany({
        where: {
          readingDate: {
            gte: startOfToday,
            lte: endOfToday,
          },
        },
        select: {
          meterId: true,
        },
        distinct: ["meterId"],
      });

      const activeUnits = activeMeterIds.length;

      const totalConsumption = await prisma.meter_readings.aggregate({
        _sum: {
          consumption: true,
        },
      });

      const totalUnits = await prisma.meters.count();

      const computeHighUsageConsumers = async () => {
        const currentDayStart = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        );
        const currentDayEnd = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          23,
          59,
          59,
          999,
        );

        const currentDayReadings = await prisma.meter_readings.findMany({
          where: {
            readingDate: {
              gte: currentDayStart,
              lte: currentDayEnd,
            },
          },
          select: {
            meterId: true,
            readingDate: true,
            kWh: true,
            meters: {
              select: {
                id: true,
                serialNumber: true,
                locations: {
                  select: {
                    consumers: {
                      select: {
                        id: true,
                        consumerNumber: true,
                        name: true,
                        sanctionedLoad: true, // Contracted load
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        const meterConsumptions = new Map();

        for (const reading of currentDayReadings) {
          if (reading.kWh != null) {
            if (!meterConsumptions.has(reading.meterId)) {
              meterConsumptions.set(reading.meterId, {
                firstReading: reading.kWh,
                lastReading: reading.kWh,
                firstTime: reading.readingDate,
                lastTime: reading.readingDate,
                consumer: reading.meters?.locations?.consumers,
              });
            } else {
              const meterData = meterConsumptions.get(reading.meterId);
              if (reading.readingDate < meterData.firstTime) {
                meterData.firstReading = reading.kWh;
                meterData.firstTime = reading.readingDate;
              }
              if (reading.readingDate > meterData.lastTime) {
                meterData.lastReading = reading.kWh;
                meterData.lastTime = reading.readingDate;
              }
            }
          }
        }

        // Calculate consumption for each meter and count high usage consumers
        let highUsageConsumersCount = 0;

        for (const [meterId, meterData] of meterConsumptions) {
          const consumption = meterData.lastReading - meterData.firstReading;
          if (consumption > 0) {
            // Only include meters with positive consumption
            // Check if consumption exceeds contracted load (sanctionedLoad)
            const contractedLoad = parseFloat(
              meterData.consumer?.sanctionedLoad || 0,
            );

            // If consumption (kWh) exceeds contracted load (kVA), it's a high usage consumer
            if (consumption > contractedLoad) {
              highUsageConsumersCount++;
            }
          }
        }

        return { heavyUsersCount: highUsageConsumersCount, threshold: 0 };
      };

      const { heavyUsersCount: heavyUsers, threshold } =
        await computeHighUsageConsumers();

      const usersCount = await prisma.consumers.groupBy({
        by: ["category"],
        where: {
          bills: {
            some: {},
          },
        },
        _count: {
          category: true,
        },
      });

      // Daily consumption using first reading of current day vs first reading of next day
      const computeDailyConsumptionByDate = async (targetDate) => {
        const currentDayStart = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate(),
        );
        const currentDayEnd = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate(),
          23,
          59,
          59,
          999,
        );

        const nextDay = new Date(targetDate);
        nextDay.setDate(nextDay.getDate() + 1);
        const nextDayStart = new Date(
          nextDay.getFullYear(),
          nextDay.getMonth(),
          nextDay.getDate(),
        );
        const nextDayEnd = new Date(
          nextDay.getFullYear(),
          nextDay.getMonth(),
          nextDay.getDate(),
          23,
          59,
          59,
          999,
        );

        // Get first reading of current day for each meter
        const currentDayReadings = await prisma.meter_readings.findMany({
          where: { readingDate: { gte: currentDayStart, lte: currentDayEnd } },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        // Get first reading of next day for each meter
        const nextDayReadings = await prisma.meter_readings.findMany({
          where: { readingDate: { gte: nextDayStart, lte: nextDayEnd } },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        // Group by meter and get first reading of each day
        const currentDayFirstReadings = new Map();
        const nextDayFirstReadings = new Map();

        // Process current day readings
        for (const reading of currentDayReadings) {
          if (
            reading.kWh != null &&
            !currentDayFirstReadings.has(reading.meterId)
          ) {
            currentDayFirstReadings.set(reading.meterId, reading.kWh);
          }
        }

        // Process next day readings
        for (const reading of nextDayReadings) {
          if (
            reading.kWh != null &&
            !nextDayFirstReadings.has(reading.meterId)
          ) {
            nextDayFirstReadings.set(reading.meterId, reading.kWh);
          }
        }

        // Calculate consumption for each meter: next day first - current day first (or last reading of current day if next day not available)
        let totalConsumption = 0;
        let metersWithConsumption = 0;
        let metersUsingLastReading = 0;

        for (const [meterId, currentFirstReading] of currentDayFirstReadings) {
          const nextFirstReading = nextDayFirstReadings.get(meterId);
          let consumption = 0;

          if (nextFirstReading != null) {
            // Use next day first reading - current day first reading
            consumption = nextFirstReading - currentFirstReading;
            metersWithConsumption++;
          } else {
            // Use last reading of current day - current day first reading
            const meterCurrentDayReadings = currentDayReadings.filter(
              (r) => r.meterId === meterId,
            );
            if (meterCurrentDayReadings.length > 1) {
              const lastReading =
                meterCurrentDayReadings[meterCurrentDayReadings.length - 1];
              consumption = lastReading.kWh - currentFirstReading;
              metersUsingLastReading++;
            } else {
              // Only one reading available, no consumption calculation possible
              consumption = 0;
            }
          }

          if (Number.isFinite(consumption) && consumption >= 0) {
            totalConsumption += consumption;
          }
        }

        return Number(totalConsumption.toFixed(2));
      };

      // Tariff-based simple daily revenue from consumption using tariff/tariff_slabs
      const computeDailyRevenue = async (consumptionKWh, forDate) => {
        if (!consumptionKWh || consumptionKWh <= 0) return 0;
        // pick the latest active tariff for the date
        const tariffRow = await prisma.tariff.findFirst({
          where: {
            valid_from: { lte: forDate },
            OR: [{ valid_to: null }, { valid_to: { gte: forDate } }],
          },
          orderBy: [{ valid_from: "desc" }],
          include: { tariff_slabs: { orderBy: { slab_order: "asc" } } },
        });
        if (!tariffRow) return 0;
        const slabs = tariffRow.tariff_slabs || [];
        let energyCharge = 0;
        let remaining = consumptionKWh;
        if (slabs.length > 0) {
          for (let i = 0; i < slabs.length && remaining > 0; i++) {
            const limit = slabs[i].unit_limit;
            const rate = slabs[i].unit_rate;
            const take = Math.min(remaining, limit);
            energyCharge += take * rate;
            remaining -= take;
          }
          if (remaining > 0) {
            const lastRate = slabs[slabs.length - 1].unit_rate;
            energyCharge += remaining * lastRate;
          }
        } else {
          energyCharge = consumptionKWh * (tariffRow.base_unit_rate || 0);
        }
        const elecDuty = (tariffRow.elec_duty_unit_rate || 0) * consumptionKWh;
        const imsPercent = tariffRow.ims || 0; // assume percentage
        const imsCharge = energyCharge * (imsPercent / 100);
        const total = energyCharge + elecDuty + imsCharge;
        return Number(total.toFixed(2));
      };

      const yesterdayConsumption =
        await computeDailyConsumptionByDate(startOfYesterday);
      const dayBeforeYesterdayConsumption = await computeDailyConsumptionByDate(
        startOfDayBeforeYesterday,
      );
      const yesterdayTotalRevenue = await computeDailyRevenue(
        yesterdayConsumption,
        startOfYesterday,
      );
      const dayBeforeYesterdayTotalRevenue = await computeDailyRevenue(
        dayBeforeYesterdayConsumption,
        startOfDayBeforeYesterday,
      );

      // Monthly consumption calculation using first reading of month vs first reading of next month
      const computeMonthlyConsumptionByPeriod = async (startDate, endDate) => {
        // Calculate next month's start date
        const nextMonthStart = new Date(endDate);
        nextMonthStart.setMonth(nextMonthStart.getMonth() + 1);
        nextMonthStart.setDate(1);
        const nextMonthEnd = new Date(nextMonthStart);
        nextMonthEnd.setMonth(nextMonthEnd.getMonth() + 1);
        nextMonthEnd.setDate(0);
        nextMonthEnd.setHours(23, 59, 59, 999);

        // Get first reading of current month for each meter
        const currentMonthReadings = await prisma.meter_readings.findMany({
          where: { readingDate: { gte: startDate, lte: endDate } },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        // Get first reading of next month for each meter
        const nextMonthReadings = await prisma.meter_readings.findMany({
          where: { readingDate: { gte: nextMonthStart, lte: nextMonthEnd } },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        // Group by meter and get first reading of each month
        const currentMonthFirstReadings = new Map();
        const nextMonthFirstReadings = new Map();

        // Process current month readings
        for (const reading of currentMonthReadings) {
          if (
            reading.kWh != null &&
            !currentMonthFirstReadings.has(reading.meterId)
          ) {
            currentMonthFirstReadings.set(reading.meterId, reading.kWh);
          }
        }

        // Process next month readings
        for (const reading of nextMonthReadings) {
          if (
            reading.kWh != null &&
            !nextMonthFirstReadings.has(reading.meterId)
          ) {
            nextMonthFirstReadings.set(reading.meterId, reading.kWh);
          }
        }

        // Calculate consumption for each meter: next month first - current month first
        let totalConsumption = 0;
        let metersWithConsumption = 0;

        for (const [
          meterId,
          currentFirstReading,
        ] of currentMonthFirstReadings) {
          const nextFirstReading = nextMonthFirstReadings.get(meterId);
          if (nextFirstReading != null) {
            const consumption = nextFirstReading - currentFirstReading;
            if (Number.isFinite(consumption) && consumption >= 0) {
              totalConsumption += consumption;
              metersWithConsumption++;
            }
          }
        }

        // If no next month readings available, try alternative calculation
        if (metersWithConsumption === 0) {
          // Alternative: Use last reading of current month vs first reading of current month
          const currentMonthLastReadings = new Map();

          // Get last reading of current month for each meter
          for (const reading of currentMonthReadings) {
            if (reading.kWh != null) {
              if (
                !currentMonthLastReadings.has(reading.meterId) ||
                reading.readingDate >
                  currentMonthLastReadings.get(reading.meterId).readingDate
              ) {
                currentMonthLastReadings.set(reading.meterId, reading);
              }
            }
          }

          // Calculate consumption: last reading - first reading of current month
          for (const [
            meterId,
            currentFirstReading,
          ] of currentMonthFirstReadings) {
            const lastReading = currentMonthLastReadings.get(meterId);
            if (lastReading && lastReading.kWh != null) {
              const consumption = lastReading.kWh - currentFirstReading;
              if (Number.isFinite(consumption) && consumption >= 0) {
                totalConsumption += consumption;
                metersWithConsumption++;
              }
            }
          }
        }

        return Number(totalConsumption.toFixed(2));
      };

      const currentMonthConsumption = await computeMonthlyConsumptionByPeriod(
        firstDayCurrentMonth,
        lastDayCurrentMonth,
      );
      const previousMonthConsumption = await computeMonthlyConsumptionByPeriod(
        firstDayPreviousMonth,
        lastDayPreviousMonth,
      );
      const beforePreviousMonthConsumption =
        await computeMonthlyConsumptionByPeriod(
          firstDayBeforePreviousMonth,
          lastDayBeforePreviousMonth,
        );
      const currentMonthTotalRevenue = await computeDailyRevenue(
        currentMonthConsumption,
        firstDayCurrentMonth,
      );
      const previousMonthTotalRevenue = await computeDailyRevenue(
        previousMonthConsumption,
        firstDayPreviousMonth,
      );
      const beforePreviousMonthTotalRevenue = await computeDailyRevenue(
        beforePreviousMonthConsumption,
        firstDayBeforePreviousMonth,
      );

      return {
        activeUnits,
        totalConsumers,
        heavyUsers,
        threshold,
        totalConsumption: totalConsumption._sum.consumption || 0,
        totalUnits,
        usersCount,
        yesterdayConsumption,
        dayBeforeYesterdayConsumption,
        yesterdayTotalRevenue,
        dayBeforeYesterdayTotalRevenue,
        currentMonthConsumption,
        previousMonthConsumption,
        beforePreviousMonthConsumption,
        currentMonthTotalRevenue,
        previousMonthTotalRevenue,
        beforePreviousMonthTotalRevenue,
      };
    } catch (error) {
      console.error("getMainWidgets error:", error);
      throw error;
    }
  }

  static async graphDashboardAnalytics(period, monthParams = {}) {
    try {
      // Helper to compute daily consumption using first and last occurrence of each day
      const computeDailyFromReadings = (readings) => {
        // Group readings by date and meter, get all readings for each day
        const dailyReadings = new Map(); // dateStr -> Map<meterId, readings[]>

        readings.forEach((reading) => {
          if (reading.kWh != null) {
            const dayKey = getDateInYMDFormat(reading.readingDate);

            if (!dailyReadings.has(dayKey)) {
              dailyReadings.set(dayKey, new Map());
            }

            const dayMeters = dailyReadings.get(dayKey);
            if (!dayMeters.has(reading.meterId)) {
              dayMeters.set(reading.meterId, []);
            }

            // Store all readings for this meter on this day
            dayMeters.get(reading.meterId).push({
              readingDate: reading.readingDate,
              kWh: reading.kWh,
            });
          }
        });

        // Sort readings by time for each meter on each day
        dailyReadings.forEach((dayMeters) => {
          dayMeters.forEach((meterReadings) => {
            meterReadings.sort(
              (a, b) => new Date(a.readingDate) - new Date(b.readingDate),
            );
          });
        });

        // Generate 30 consecutive days from 31 days ago to yesterday (excluding today)
        const dailyConsumption = [];
        const today = new Date();

        console.log(
          "Dashboard: Generating 30 consecutive days from 31 days ago to yesterday (excluding today)",
        );

        for (let i = 30; i >= 1; i--) {
          const currentDate = new Date(today);
          currentDate.setDate(currentDate.getDate() - i);
          const dateStr = getDateInYMDFormat(currentDate);

          // Check if we have data for this date
          const currentDayMeters = dailyReadings.get(dateStr);
          let totalDayConsumption = 0;
          let readingCount = 0;

          if (currentDayMeters) {
            // Calculate consumption for each meter using first and last occurrence
            for (const [meterId, meterReadings] of currentDayMeters) {
              let meterConsumption = 0;

              if (meterReadings.length >= 2) {
                // Use last occurrence - first occurrence
                const firstReading = meterReadings[0].kWh;
                const lastReading = meterReadings[meterReadings.length - 1].kWh;
                meterConsumption = lastReading - firstReading;

                // Check for meter reset (last reading < first reading)
                if (lastReading < firstReading) {
                  if (dateStr === "2025-09-06" || dateStr === "2025-09-07") {
                    console.log(
                      `🔄 Meter Reset Detected - Date: ${dateStr}, Meter: ${meterId}, First: ${firstReading}, Last: ${lastReading}`,
                    );
                  }
                  meterConsumption = 0; // Set to 0 for meter resets
                }

                // Debug logging for high consumption days
                if (dateStr === "2025-09-06" || dateStr === "2025-09-07") {
                  console.log(
                    `🔍 High Consumption Debug - Date: ${dateStr}, Meter: ${meterId}`,
                  );
                  console.log(
                    `   First Reading: ${firstReading} kWh (${meterReadings[0].readingDate})`,
                  );
                  console.log(
                    `   Last Reading: ${lastReading} kWh (${meterReadings[meterReadings.length - 1].readingDate})`,
                  );
                  console.log(`   Total Readings: ${meterReadings.length}`);
                  console.log(
                    `   Meter Consumption: ${lastReading} - ${firstReading} = ${meterConsumption} kWh`,
                  );
                }
              } else if (meterReadings.length === 1) {
                // Only one reading available, use 0 consumption
                meterConsumption = 0;
                if (dateStr === "2025-09-06" || dateStr === "2025-09-07") {
                  console.log(
                    `🔍 High Consumption Debug - Date: ${dateStr}, Meter: ${meterId}`,
                  );
                  console.log(
                    `   Only 1 reading available: ${meterReadings[0].kWh} kWh - Consumption: 0`,
                  );
                }
              }

              // Filter out negative values and suspiciously high values
              if (meterConsumption >= 0 && meterConsumption <= 50000) {
                totalDayConsumption += meterConsumption;
                readingCount++;
              } else if (meterConsumption > 50000) {
                // Log suspiciously high consumption for investigation
                if (dateStr === "2025-09-06" || dateStr === "2025-09-07") {
                  console.log(
                    `⚠️ Suspicious High Consumption - Date: ${dateStr}, Meter: ${meterId}, Value: ${meterConsumption} kWh`,
                  );
                }
              }
            }
          }

          // Debug logging for total consumption on high consumption days
          if (dateStr === "2025-09-06" || dateStr === "2025-09-07") {
            console.log(
              `📊 Total Consumption for ${dateStr}: ${totalDayConsumption} kWh (${readingCount} meters)`,
            );
          }

          // Always add the day, even if consumption is 0
          dailyConsumption.push({
            consumption_date: dateStr,
            count: readingCount,
            total_consumption: totalDayConsumption,
          });
        }

        console.log(
          `Dashboard: Generated ${dailyConsumption.length} consecutive days`,
        );
        return dailyConsumption;
      };

      const computeMonthlyFromReadings = (readings) => {
        const monthlyReadings = new Map(); // monthKey -> Map<meterId, readings[]>

        readings.forEach((reading) => {
          if (reading.kWh != null) {
            const readingDate = new Date(reading.readingDate);
            const monthKey = `${readingDate.getFullYear()}-${String(readingDate.getMonth() + 1).padStart(2, "0")}`;

            if (!monthlyReadings.has(monthKey)) {
              monthlyReadings.set(monthKey, new Map());
            }

            const monthMeters = monthlyReadings.get(monthKey);
            if (!monthMeters.has(reading.meterId)) {
              monthMeters.set(reading.meterId, []);
            }

            // Store all readings for this meter in this month
            monthMeters.get(reading.meterId).push({
              readingDate: reading.readingDate,
              kWh: reading.kWh,
            });
          }
        });

        // Sort readings by time for each meter in each month
        monthlyReadings.forEach((monthMeters) => {
          monthMeters.forEach((meterReadings) => {
            meterReadings.sort(
              (a, b) => new Date(a.readingDate) - new Date(b.readingDate),
            );
          });
        });

        // Generate 12 consecutive months from 13 months ago to last month (excluding current month)
        const monthlyConsumption = [];
        const today = new Date();

        console.log(
          "Dashboard: Generating 12 consecutive months from 13 months ago to last month (excluding current month)",
        );

        for (let i = 12; i >= 1; i--) {
          const currentMonth = new Date(
            today.getFullYear(),
            today.getMonth() - i,
            1,
          );
          const monthKey = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}`;

          // Check if we have data for this month
          const currentMonthMeters = monthlyReadings.get(monthKey);
          let totalMonthConsumption = 0;
          let readingCount = 0;

          if (currentMonthMeters) {
            // Calculate consumption for each meter using first and last occurrence
            for (const [meterId, meterReadings] of currentMonthMeters) {
              let meterConsumption = 0;

              if (meterReadings.length >= 2) {
                // Use last occurrence - first occurrence
                const firstReading = meterReadings[0].kWh;
                const lastReading = meterReadings[meterReadings.length - 1].kWh;
                meterConsumption = lastReading - firstReading;
              } else if (meterReadings.length === 1) {
                // Only one reading available, use 0 consumption
                meterConsumption = 0;
              }

              if (meterConsumption >= 0) {
                totalMonthConsumption += meterConsumption;
                readingCount++;
              }
            }
          }

          // Always add the month, even if consumption is 0
          monthlyConsumption.push({
            consumption_month: monthKey,
            count: readingCount,
            total_consumption: totalMonthConsumption,
          });
        }

        console.log(
          `Dashboard: Generated ${monthlyConsumption.length} consecutive months`,
        );
        return monthlyConsumption;
      };

      if (period === "daily") {
        const d1 = new Date();
        const startDate = new Date(new Date(d1).setDate(d1.getDate() - 62));
        const endDate = new Date();

        console.log(
          `📅 Dashboard Daily Data Range: ${startDate.toISOString()} to ${endDate.toISOString()}`,
        );

        const readings = await prisma.meter_readings.findMany({
          where: {
            readingDate: {
              gte: startDate,
              lt: endDate,
            },
          },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: { readingDate: "asc" },
        });

        console.log(`📊 Total readings fetched: ${readings.length}`);

        return computeDailyFromReadings(readings);
      }

      // monthly -> calculate using first reading of month vs first reading of next month
      if (period === "monthly") {
        let startMonthDate, endMonthDate;

        if (
          monthParams.startMonth &&
          monthParams.endMonth &&
          monthParams.year
        ) {
          // Use provided month range
          startMonthDate = new Date(
            monthParams.year,
            monthParams.startMonth - 1,
            1,
          );
          endMonthDate = new Date(monthParams.year, monthParams.endMonth, 0); // Last day of end month
        } else if (monthParams.startMonth && monthParams.year) {
          // Single month
          startMonthDate = new Date(
            monthParams.year,
            monthParams.startMonth - 1,
            1,
          );
          endMonthDate = new Date(monthParams.year, monthParams.startMonth, 0); // Last day of the month
        } else {
          // Default: last 13 months
          const d1 = new Date();
          startMonthDate = new Date(new Date(d1).setMonth(d1.getMonth() - 13));
          endMonthDate = new Date(new Date(d1).setMonth(d1.getMonth() + 1));
        }

        const readings = await prisma.meter_readings.findMany({
          where: {
            readingDate: {
              gte: startMonthDate,
              lt: endMonthDate,
            },
          },
          select: { meterId: true, readingDate: true, kWh: true },
          orderBy: [{ meterId: "asc" }, { readingDate: "asc" }],
        });

        return computeMonthlyFromReadings(readings);
      }
    } catch (error) {
      console.error("graphDashboardAnalytics error:", error);
      throw error;
    }
  }

  static async getLatestTamperEvents({
    limit = 20,
    meterId,
    from,
    to,
    tamperType,
    tamperStatus,
  } = {}) {
    try {
      const where = {};
      if (meterId != null) where.meterId = meterId;
      if (tamperType) where.tamperType = tamperType;
      if (tamperStatus) where.tamperStatus = tamperStatus;
      if (from || to) {
        where.tamperDatetime = {
          ...(from ? { gte: from } : {}),
          ...(to ? { lte: to } : {}),
        };
      }

      const events = await prisma.tamper_events.findMany({
        where,
        orderBy: { tamperDatetime: "desc" },
        take: limit,
        include: {
          meters: {
            select: { id: true, meterNumber: true, locationId: true },
          },
        },
      });

      // Get all unique tamper type codes from the events to fetch descriptions
      const tamperTypeCodes = [...new Set(events.map((e) => e.tamperType))];

      const tamperCodeDescriptions = await prisma.tamper_code_desc.findMany({
        where: {
          tamperCode: {
            in: tamperTypeCodes,
          },
        },
      });

      // Create a lookup map for tamper codes to descriptions
      const tamperCodeMap = tamperCodeDescriptions.reduce((acc, desc) => {
        acc[desc.tamperCode] = desc.tamperDesc;
        return acc;
      }, {});

      return events.map((e) => ({
        id: e.id,
        meterId: e.meterId,
        meterNumber: e.meters?.meterNumber || null,
        locationId: e.meters?.locationId || null,
        tamperDatetime: new Date(e.tamperDatetime).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }),
        tamperType:
          tamperCodeMap[e.tamperType] || `Unknown Code: ${e.tamperType}`,
        tamperStatus:
          e.tamperStatus === 0
            ? "Start"
            : e.tamperStatus === 1
              ? "End"
              : `Unknown Status: ${e.tamperStatus}`,
        avgCurrent: e.avgCurrent,
        avgVoltage: e.avgVoltage,
        avgPowerFactor: e.avgPowerFactor,
        frequency: e.frequency,
        kwh: e.kwh,
        kwhImport: e.kwhImport,
        kwhExport: e.kwhExport,
        createdAt: e.createdAt,
      }));
    } catch (error) {
      console.error("getLatestTamperEvents error:", error);
      throw error;
    }
  }

  // Tariff-related methods
  static async getTariffStructure(type = null, category = null) {
    try {
      const now = new Date();

      // Build where clause
      const whereClause = {
        client_id: 1, // Default client_id
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gte: now } }],
      };

      // Add type filter only if specified
      if (type !== null) {
        whereClause.type = type;
      }

      // Add category filter only if specified
      if (category !== null) {
        const categoryInt =
          typeof category === "string" ? parseInt(category, 10) : category;
        whereClause.category = categoryInt;
      }

      // Get the best active tariff for each category and type combination
      // Priority: 1) Has slabs, 2) Latest valid_from date
      const uniqueCombinations = await prisma.tariff.findMany({
        where: whereClause,
        include: {
          tariff_slabs: true,
        },
        orderBy: [{ category: "asc" }, { valid_from: "desc" }],
      });

      // Group by category and get the best one for each (preferring those with slabs)
      const bestTariffs = [];
      const seen = new Set();

      for (const tariff of uniqueCombinations) {
        const key = `${tariff.category}-${tariff.type}`;
        if (!seen.has(key)) {
          seen.add(key);
          bestTariffs.push(tariff);
        } else {
          // If we already have a tariff for this category, check if this one is better
          const existingIndex = bestTariffs.findIndex(
            (t) => `${t.category}-${t.type}` === key,
          );
          const existing = bestTariffs[existingIndex];

          // Prefer tariff with slabs, or if both have/ don't have slabs, prefer latest
          if (
            tariff.tariff_slabs.length > 0 &&
            existing.tariff_slabs.length === 0
          ) {
            bestTariffs[existingIndex] = tariff;
          } else if (
            tariff.tariff_slabs.length === existing.tariff_slabs.length &&
            tariff.valid_from > existing.valid_from
          ) {
            bestTariffs[existingIndex] = tariff;
          }
        }
      }

      // Now get the full tariff data for these best tariffs
      const tariffs = [];
      for (const tariff of bestTariffs) {
        const fullTariff = await prisma.tariff.findUnique({
          where: { id: tariff.id },
          include: {
            tariff_slabs: {
              orderBy: { slab_order: "asc" },
            },
          },
        });
        if (fullTariff) {
          tariffs.push(fullTariff);
        }
      }

      if (!tariffs || tariffs.length === 0) {
        return null; // Return null instead of an object
      }

      // Transform each tariff to match the required format
      const transformedTariffs = tariffs.map((tariff) => {
        const slabs = tariff.tariff_slabs.map((slab, index) => {
          let range;
          if (index === 0) {
            // First slab: 0 to unit_limit
            range = `0-${slab.unit_limit}`;
          } else if (index === tariff.tariff_slabs.length - 1) {
            // Last slab: previous_limit+1 to unit_limit+
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}+`;
          } else {
            // Middle slabs: previous_limit+1 to current_limit
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}-${slab.unit_limit}`;
          }

          return {
            range: range,
            rate: slab.unit_rate,
          };
        });

        // Calculate demand limits from tariff
        const minDemand = tariff.min_demand || 0;
        const maxDemand =
          tariff.tariff_slabs.length > 0
            ? tariff.tariff_slabs[tariff.tariff_slabs.length - 1].unit_limit
            : 0;

        return {
          id: tariff.id,
          name: tariff.tariff_name,
          category: tariff.category,
          type: tariff.type,
          slabs: slabs,
          minDemand: minDemand,
          maxDemand: maxDemand,
        };
      });

      return transformedTariffs;
    } catch (error) {
      console.error("getTariffStructure error:", error);
      throw error;
    }
  }

  static async getTariffSlabRate(slabId, consumption = null) {
    try {
      // Get the specific slab with its tariff information
      const slab = await prisma.tariff_slabs.findUnique({
        where: { id: slabId },
        include: {
          tariff: true,
        },
      });

      if (!slab) {
        throw new Error("Tariff slab not found");
      }

      // Calculate the rate based on consumption if provided
      let calculatedRate = slab.unit_rate;
      let totalCharge = 0;
      let applicableUnits = 0;

      if (consumption !== null && consumption > 0) {
        // If consumption is provided, calculate the actual charge
        if (consumption <= slab.unit_limit) {
          applicableUnits = consumption;
        } else {
          applicableUnits = slab.unit_limit;
        }
        totalCharge = applicableUnits * slab.unit_rate;
      }

      return {
        slab: {
          id: slab.id,
          slabOrder: slab.slab_order,
          slabName: `Slab ${slab.slab_order}`,
          unitLimit: slab.unit_limit,
          unitRate: slab.unit_rate,
          tariffId: slab.tariff_id,
        },
        tariff: {
          id: slab.tariff.id,
          name: slab.tariff.tariff_name,
          type: slab.tariff.type,
          category: slab.tariff.category,
        },
        calculation:
          consumption !== null
            ? {
                consumption: consumption,
                applicableUnits: applicableUnits,
                unitRate: slab.unit_rate,
                totalCharge: totalCharge,
                remainingUnits: Math.max(0, consumption - applicableUnits),
              }
            : null,
        message: "Tariff slab rate retrieved successfully",
      };
    } catch (error) {
      console.error("getTariffSlabRate error:", error);
      throw error;
    }
  }
}

export default DashboardDB;
