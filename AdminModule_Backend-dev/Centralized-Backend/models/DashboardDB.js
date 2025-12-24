import { PrismaClient } from '@prisma/client';
import {
  getDateInYMDFormat,
  formatMonthKey,
  getLastNMonths,
  getPreviousMonth,
  formatDashboardDate,
  formatDashboardMonth,
  formatDbTimestampHumanReadable,
} from '../utils/utils.js';
import { calcDuration, calculateActiveDuration } from '../utils/dateUtils.js';
import { getServices } from '../services/index.js';

const prisma = new PrismaClient();

class DashboardDB {
  static kVAhI_meterIds = [14, 15, 17, 19, 20, 22, 24, 25, 29, 30];
  static kVAhE_meterIds = [12, 13, 16, 18, 23, 26, 27, 28, 21];
  static async getMainWidgets() {
    try {
      const now = new Date();
      // Use getDateInYMDFormat for string dates if needed
      const firstDayCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDayCurrentMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
        999
      );
      const firstDayPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDayPreviousMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      const firstDayBeforePreviousMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      const lastDayBeforePreviousMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        0,
        23,
        59,
        59,
        999
      );

      const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const endOfYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1,
        23,
        59,
        59,
        999
      );
      const startOfDayBeforeYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 2
      );
      const endOfDayBeforeYesterday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 2,
        23,
        59,
        59,
        999
      );

      const totalConsumers = await prisma.consumers.count();

      const today = new Date();
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfToday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        23,
        59,
        59,
        999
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
        distinct: ['meterId'],
      });

      const activeUnits = activeMeterIds.length;

      const totalConsumption = await prisma.meter_readings.aggregate({
        _sum: {
          consumption: true,
        },
      });

      const totalUnits = await prisma.meters.count();

      const {
        heavyUsersCount: heavyUsers,
        threshold,
        highUsageMeterIds,
      } = await DashboardDB.computeHighUsageConsumersNew();

      const usersCount = await prisma.consumers.groupBy({
        by: ['category'],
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
      const computeDailyConsumptionByDate = async targetDate => {
        const currentDayStart = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate()
        );
        const currentDayEnd = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate(),
          23,
          59,
          59,
          999
        );

        const nextDay = new Date(targetDate);
        nextDay.setDate(nextDay.getDate() + 1);
        const nextDayStart = new Date(nextDay.getFullYear(), nextDay.getMonth(), nextDay.getDate());
        const nextDayEnd = new Date(
          nextDay.getFullYear(),
          nextDay.getMonth(),
          nextDay.getDate(),
          23,
          59,
          59,
          999
        );
        const currentDayReadings = await prisma.snapshot_data.findMany({
          where: { snapshot_Time: { gte: currentDayStart, lte: currentDayEnd } },
          select: { meterId: true, kWh_I: true, kVAh_I: true },
        });

        const nextDayReadings = await prisma.snapshot_data.findMany({
          where: { snapshot_Time: { gte: nextDayStart, lte: nextDayEnd } },
          select: { meterId: true, kWh_I: true, kVAh_I: true },
        });

        // Map next day readings by meterId for safe matching
        const nextDayMap = new Map();
        nextDayReadings.forEach(r => nextDayMap.set(r.meterId, r));

        let total_kVAh_I = 0;

        for (const current of currentDayReadings) {
          const next = nextDayMap.get(current.meterId);
          if (next) {
            const consumption = next.kVAh_I - current.kVAh_I;
            if (Number.isFinite(consumption) && consumption >= 0) total_kVAh_I += consumption;
          }
        }

        return Number(total_kVAh_I.toFixed(2));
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
          orderBy: [{ valid_from: 'desc' }],
          include: { tariff_slabs: { orderBy: { slab_order: 'asc' } } },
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

      const yesterdayConsumption = await computeDailyConsumptionByDate(startOfYesterday);
      const dayBeforeYesterdayConsumption =
        await computeDailyConsumptionByDate(startOfDayBeforeYesterday);
      const yesterdayTotalRevenue = await computeDailyRevenue(
        yesterdayConsumption,
        startOfYesterday
      );
      const dayBeforeYesterdayTotalRevenue = await computeDailyRevenue(
        dayBeforeYesterdayConsumption,
        startOfDayBeforeYesterday
      );

      // Monthly consumption calculation using first reading of month vs first reading of next month
      const computeMonthlyConsumptionByPeriod = async (startDate, endDate) => {
        // Calculate next month's start and end
        const nextMonthStart = new Date(endDate);
        nextMonthStart.setMonth(nextMonthStart.getMonth() + 1);
        nextMonthStart.setDate(1);
        const nextMonthEnd = new Date(nextMonthStart);
        nextMonthEnd.setMonth(nextMonthEnd.getMonth() + 1);
        nextMonthEnd.setDate(0);
        nextMonthEnd.setHours(23, 59, 59, 999);

        // Fetch current month readings (last reading per meter in the month)
        const currentMonthReadings = await prisma.snapshot_data.findMany({
          where: { snapshot_Time: { gte: startDate, lte: endDate } },
          select: { meterId: true, kWh_I: true, kVAh_I: true },
          orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'desc' }], // descending = last reading first
        });

        const currentMonthLastReadings = new Map();
        for (const r of currentMonthReadings) {
          if (!currentMonthLastReadings.has(r.meterId)) {
            currentMonthLastReadings.set(r.meterId, { kWh_I: r.kWh_I, kVAh_I: r.kVAh_I });
          }
        }

        // Fetch next month readings (first reading per meter)
        const nextMonthReadings = await prisma.snapshot_data.findMany({
          where: { snapshot_Time: { gte: nextMonthStart, lte: nextMonthEnd } },
          select: { meterId: true, kWh_I: true, kVAh_I: true },
          orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'asc' }], // ascending = first reading
        });

        const nextMonthFirstReadings = new Map();
        for (const r of nextMonthReadings) {
          if (!nextMonthFirstReadings.has(r.meterId)) {
            nextMonthFirstReadings.set(r.meterId, { kWh_I: r.kWh_I, kVAh_I: r.kVAh_I });
          }
        }

        let total_kWh_I = 0;
        let total_kVAh_I = 0;

        // Calculate consumption: next month first - current month last
        for (const [meterId, currentLast] of currentMonthLastReadings) {
          const nextFirst = nextMonthFirstReadings.get(meterId);
          if (nextFirst) {
            const kWhConsumption = nextFirst.kWh_I - currentLast.kWh_I;
            const kVAhConsumption = nextFirst.kVAh_I - currentLast.kVAh_I;

            if (Number.isFinite(kWhConsumption) && kWhConsumption >= 0)
              total_kWh_I += kWhConsumption;
            if (Number.isFinite(kVAhConsumption) && kVAhConsumption >= 0)
              total_kVAh_I += kVAhConsumption;
          }
        }

        // return {
        //     total_kWh_I: Number(total_kWh_I.toFixed(2)),
        //     total_kVAh_I: Number(total_kVAh_I.toFixed(2))
        // };
        return Number(total_kVAh_I.toFixed(2));
      };

      const currentMonthConsumption = await computeMonthlyConsumptionByPeriod(
        firstDayCurrentMonth,
        lastDayCurrentMonth
      );
      const previousMonthConsumption = await computeMonthlyConsumptionByPeriod(
        firstDayPreviousMonth,
        lastDayPreviousMonth
      );
      const beforePreviousMonthConsumption = await computeMonthlyConsumptionByPeriod(
        firstDayBeforePreviousMonth,
        lastDayBeforePreviousMonth
      );
      const currentMonthTotalRevenue = await computeDailyRevenue(
        currentMonthConsumption,
        firstDayCurrentMonth
      );
      const previousMonthTotalRevenue = await computeDailyRevenue(
        previousMonthConsumption,
        firstDayPreviousMonth
      );
      const beforePreviousMonthTotalRevenue = await computeDailyRevenue(
        beforePreviousMonthConsumption,
        firstDayBeforePreviousMonth
      );

      return {
        activeUnits,
        totalConsumers,
        heavyUsers,
        threshold,
        highUsageMeterIds,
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
      console.error('getMainWidgets error:', error);
      throw error;
    }
  }

  static async graphDashboardAnalytics(period, monthParams = {}) {
    try {
      // Helper function to format date as YYYY-MM-DD
      const getDateInYMDFormat = date => {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };
      // DAILY CONSUMPTION
      if (period === 'daily') {
        const today = new Date();
        const startDate = new Date(today);
        startDate.setDate(startDate.getDate() - 63); // last 63 days (to include today)
        const endDate = new Date(today);
        endDate.setDate(endDate.getDate() + 1); // Include today's data

        // Access global meter ID lists
        const kVAhI_meterIds = DashboardDB.kVAhI_meterIds;
        const kVAhE_meterIds = DashboardDB.kVAhE_meterIds;

        // Fetch all readings for the range, include both fields
        const readings = await prisma.snapshot_data.findMany({
          where: { snapshot_Time: { gte: startDate, lt: endDate } },
          select: { meterId: true, snapshot_Time: true, kVAh_I: true, kVAh_E: true },
          orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'asc' }],
        });

        const dailyConsumption = [];
        for (let i = 62; i >= 0; i--) {
          const prevDate = new Date(today);
          prevDate.setDate(prevDate.getDate() - i - 1);
          const currDate = new Date(today);
          currDate.setDate(currDate.getDate() - i);

          const prevDateStr = getDateInYMDFormat(prevDate);
          const currDateStr = getDateInYMDFormat(currDate);

          // Get reading for each meter for previous day
          const prevDayReadings = readings.filter(
            r => getDateInYMDFormat(r.snapshot_Time) === prevDateStr
          );
          const prevDayMap = new Map();
          prevDayReadings.forEach(r => {
            if (!prevDayMap.has(r.meterId)) {
              prevDayMap.set(r.meterId, r);
            }
          });

          // Get reading for each meter for current day
          const currDayReadings = readings.filter(
            r => getDateInYMDFormat(r.snapshot_Time) === currDateStr
          );
          const currDayMap = new Map();
          currDayReadings.forEach(r => {
            if (!currDayMap.has(r.meterId)) {
              currDayMap.set(r.meterId, r);
            }
          });

          // Calculate consumption as difference for each meter, using correct field
          let totalConsumption = 0;
          let count = 0;
          let validMeters = 0;

          // Format date as "MMM DD" (e.g., "Jul 11") using utility function
          const formattedDate = formatDashboardDate(prevDate);

          // Track excluded meters for data quality reporting
          const excludedMeters = [];

          for (const [meterId, currReadingObj] of currDayMap.entries()) {
            const prevReadingObj = prevDayMap.get(meterId);

            let field;
            if (kVAhI_meterIds.includes(meterId)) {
              field = 'kVAh_I';
            } else if (kVAhE_meterIds.includes(meterId)) {
              field = 'kVAh_E';
            } else {
              continue; // skip meters not in either list
            }

            const currValue = Number(currReadingObj[field]);
            const prevValue = prevReadingObj ? Number(prevReadingObj[field]) : null;

            // STEP 1: DETECT MISSING READINGS
            if (prevValue === null || currValue === null) {
              excludedMeters.push({
                meterId,
                reason:
                  prevValue === null
                    ? 'Missing previous day reading'
                    : 'Missing current day reading',
              });
              continue; // Skip this meter entirely
            }

            // STEP 2: VALIDATE READINGS
            if (!Number.isFinite(currValue) || !Number.isFinite(prevValue)) {
              excludedMeters.push({
                meterId,
                reason: 'Invalid reading values (NaN)',
              });
              continue; // Skip this meter entirely
            }

            // STEP 3: CHECK FOR SUSPICIOUS CONSUMPTION
            const consumption = currValue - prevValue;

            // Flag suspiciously high consumption (> 100,000 kVAh per day)
            if (consumption > 100000) {
              excludedMeters.push({
                meterId,
                reason: 'Suspiciously high consumption',
                consumption: consumption.toFixed(2),
              });
              continue; // Skip this meter to prevent billing errors
            }

            // STEP 4: NORMAL CONSUMPTION CALCULATION
            if (consumption >= 0) {
              totalConsumption += consumption;
              count++;
              validMeters++;
            } else {
              excludedMeters.push({
                meterId,
                reason: 'Negative consumption (possible meter reset)',
                consumption: consumption.toFixed(2),
              });
            }
          }

          // Track excluded meters for data quality (logging removed for production)

          dailyConsumption.push({
            consumption_date: formattedDate, // Label with the date the consumption represents (e.g., "Jul 11")
            totalConsumption: Number(totalConsumption.toFixed(2)),
            count,
          });
        }

        return dailyConsumption;
      }

      // MONTHLY CONSUMPTION - Using billing_data for consistency and performance
      if (period === 'monthly') {
        try {
          // Use billing_data for monthly consumption (more reliable than snapshot_data)
          return await this.getMonthlyConsumptionFromBillingForDashboard();
        } catch (error) {
          console.error(
            'Failed to get monthly consumption from billing_data, falling back to snapshot method:',
            error
          );

          // Fallback to old snapshot_data method if billing_data fails
          let startMonthDate, endMonthDate;

          if (monthParams.startMonth && monthParams.endMonth && monthParams.year) {
            startMonthDate = new Date(monthParams.year, monthParams.startMonth - 1, 1);
            endMonthDate = new Date(monthParams.year, monthParams.endMonth, 0);
          } else if (monthParams.startMonth && monthParams.year) {
            startMonthDate = new Date(monthParams.year, monthParams.startMonth - 1, 1);
            endMonthDate = new Date(monthParams.year, monthParams.startMonth, 0);
          } else {
            const d1 = new Date();
            startMonthDate = new Date(d1.getFullYear(), d1.getMonth() - 13, 1);
            endMonthDate = new Date(d1.getFullYear(), d1.getMonth(), 0);
          }

          // Access global meter ID lists
          const kVAhI_meterIds = DashboardDB.kVAhI_meterIds;
          const kVAhE_meterIds = DashboardDB.kVAhE_meterIds;

          // Fetch all readings for the range
          const readings = await prisma.snapshot_data.findMany({
            where: { snapshot_Time: { gte: startMonthDate, lt: endMonthDate } },
            select: { meterId: true, snapshot_Time: true, kVAh_I: true, kVAh_E: true },
            orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'asc' }],
          });

          const monthlyConsumption = [];
          for (let i = 12; i >= 1; i--) {
            const prevMonth = new Date(endMonthDate.getFullYear(), endMonthDate.getMonth() - i, 1);
            const currMonth = new Date(
              endMonthDate.getFullYear(),
              endMonthDate.getMonth() - i + 1,
              1
            );

            // Get readings for previous and current month
            const prevMonthReadings = readings.filter(r => {
              const rDate = new Date(r.snapshot_Time);
              return (
                rDate.getFullYear() === prevMonth.getFullYear() &&
                rDate.getMonth() === prevMonth.getMonth()
              );
            });
            const prevMonthMap = new Map();
            prevMonthReadings.forEach(r => {
              if (!prevMonthMap.has(r.meterId)) {
                prevMonthMap.set(r.meterId, r);
              }
            });

            const currMonthReadings = readings.filter(r => {
              const rDate = new Date(r.snapshot_Time);
              return (
                rDate.getFullYear() === currMonth.getFullYear() &&
                rDate.getMonth() === currMonth.getMonth()
              );
            });
            const currMonthMap = new Map();
            currMonthReadings.forEach(r => {
              if (!currMonthMap.has(r.meterId)) {
                currMonthMap.set(r.meterId, r);
              }
            });

            // Calculate consumption
            let totalConsumption = 0;
            let count = 0;
            for (const [meterId, currReadingObj] of currMonthMap.entries()) {
              const prevReadingObj = prevMonthMap.get(meterId);

              let field;
              if (kVAhI_meterIds.includes(meterId)) {
                field = 'kVAh_I';
              } else if (kVAhE_meterIds.includes(meterId)) {
                field = 'kVAh_E';
              } else {
                continue;
              }

              const currValue = Number(currReadingObj[field]);
              const prevValue = prevReadingObj ? Number(prevReadingObj[field]) : undefined;

              if (
                Number.isFinite(currValue) &&
                Number.isFinite(prevValue) &&
                currValue > prevValue
              ) {
                const consumption = currValue - prevValue;
                totalConsumption += consumption;
                count++;
              }
            }

            const formattedMonth = formatDashboardMonth(currMonth);

            monthlyConsumption.push({
              consumption_month: formattedMonth,
              totalConsumption: Number(totalConsumption.toFixed(2)),
              count,
            });
          }

          return monthlyConsumption;
        }
      }
    } catch (error) {
      console.error('graphDashboardAnalytics error:', error);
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
        orderBy: { tamperDatetime: 'desc' },
        take: limit,
        select: {
          id: true,
          meterId: true,
          tamperDatetime: true,
          tamperType: true,
          tamperStatus: true,
          updatedAt: true,
          meters: {
            select: {
              meterNumber: true,
              consumerid: true,
            },
          },
        },
      });

      // Get all unique consumer IDs from the events to fetch consumer numbers
      const consumerIds = [
        ...new Set(events.map(e => e.meters?.consumerid).filter(id => id != null)),
      ];

      // Fetch consumer information for the consumer IDs
      const consumers =
        consumerIds.length > 0
          ? await prisma.consumers.findMany({
              where: {
                id: {
                  in: consumerIds,
                },
              },
              select: {
                id: true,
                consumerNumber: true,
              },
            })
          : [];

      // Create a lookup map for consumer IDs to consumer numbers
      const consumerMap = consumers.reduce((acc, consumer) => {
        acc[consumer.id] = consumer.consumerNumber;
        return acc;
      }, {});

      // Get all unique tamper type codes from the events to fetch descriptions
      const tamperTypeCodes = [...new Set(events.map(e => e.tamperType))];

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

      // ✅ Separate active and resolved events and pair them
      const activeEvents = events.filter(e => e.tamperStatus === 0);
      const resolvedEvents = events.filter(e => e.tamperStatus === 1);

      // Build event pairs map for pairing active and resolved events
      const eventPairs = new Map();
      [...activeEvents, ...resolvedEvents].forEach(event => {
        const key = `${event.meterId}-${event.tamperType}`;
        if (!eventPairs.has(key)) {
          eventPairs.set(key, []);
        }
        eventPairs.get(key).push(event);
      });

      // Process each meter-tamper combination to create paired events
      const finalEvents = [];

      eventPairs.forEach((eventsArray, key) => {
        // Sort by tamperDatetime ascending (oldest first)
        eventsArray.sort((a, b) => new Date(a.tamperDatetime) - new Date(b.tamperDatetime));

        // Separate into active and resolved for this specific meter-tamper combo
        const activeList = eventsArray.filter(e => e.tamperStatus === 0);
        const resolvedList = eventsArray.filter(e => e.tamperStatus === 1);

        // Track which active events have been paired
        const pairedActiveIndices = new Set();

        // First, pair each resolved event with its corresponding active event
        resolvedList.forEach(resolvedEvent => {
          // Find the closest active event that occurred BEFORE this resolution
          let matchingActiveEvent = null;
          let matchingIndex = -1;

          for (let i = activeList.length - 1; i >= 0; i--) {
            if (pairedActiveIndices.has(i)) continue; // Already paired

            const activeEvent = activeList[i];
            if (new Date(activeEvent.tamperDatetime) <= new Date(resolvedEvent.tamperDatetime)) {
              matchingActiveEvent = activeEvent;
              matchingIndex = i;
              break; // Take the latest active event before resolution
            }
          }

          if (matchingActiveEvent) {
            // Create a paired resolved event
            finalEvents.push({
              ...matchingActiveEvent,
              occurredOn: matchingActiveEvent.tamperDatetime,
              resolvedOn: resolvedEvent.tamperDatetime,
              status: 'Resolved',
              tamperStatus: 1,
              updatedAt: resolvedEvent.updatedAt || resolvedEvent.tamperDatetime,
            });
            pairedActiveIndices.add(matchingIndex);
          }
        });

        // Add all unpaired active events (still unresolved)
        activeList.forEach((activeEvent, index) => {
          if (!pairedActiveIndices.has(index)) {
            finalEvents.push({
              ...activeEvent,
              occurredOn: activeEvent.tamperDatetime,
              resolvedOn: null,
              status: 'Active',
              tamperStatus: 0,
              updatedAt: activeEvent.updatedAt,
            });
          }
        });
      });

      // Sort by occurred time descending (most recent first)
      finalEvents.sort((a, b) => new Date(b.occurredOn) - new Date(a.occurredOn));

      // Format for frontend table with optimized duration calculation
      return finalEvents.map((e, index) => ({
        sno: index + 1,
        id: e.id,
        meterNumber: e.meters?.meterNumber || 'N/A',
        consumerNumber: consumerMap[e.meters?.consumerid] || null,
        tamperTypeDesc: tamperCodeMap[e.tamperType] || `Unknown Code: ${e.tamperType}`,
        occurredOn: e.occurredOn ? formatDbTimestampHumanReadable(e.occurredOn) : null,
        status: e.status,
        duration:
          e.status === 'Resolved' && e.resolvedOn
            ? calcDuration(e.occurredOn, e.resolvedOn)
            : calculateActiveDuration(e.occurredOn) + ' (ongoing)',
        tamperDatetime: e.occurredOn,
        updatedAt: e.resolvedOn || new Date(),
        tamperStatus: e.tamperStatus,
      }));
    } catch (error) {
      console.error('getLatestTamperEvents error:', error);
      throw error;
    }
  }

  static async getTariffStructure(type = null, category = null) {
    try {
      // Build where clause dynamically
      const whereClause = {
        client_id: 1, // Keep if you want only client_id=1 tariffs
      };

      if (type !== null) {
        whereClause.type = type;
      }

      if (category !== null) {
        const categoryInt = typeof category === 'string' ? parseInt(category, 10) : category;
        whereClause.category = categoryInt;
      }

      // Fetch ALL tariffs with slabs, ordered
      const tariffs = await prisma.tariff.findMany({
        where: whereClause,
        include: {
          tariff_slabs: {
            orderBy: { slab_order: 'asc' },
          },
        },
        orderBy: [{ category: 'asc' }, { valid_from: 'desc' }],
      });

      if (!tariffs || tariffs.length === 0) {
        return null;
      }

      // Transform tariffs to your desired format
      const transformedTariffs = tariffs.map(tariff => {
        const slabs = tariff.tariff_slabs.map((slab, index) => {
          let range;
          if (index === 0) {
            range = `0-${slab.unit_limit}`;
          } else if (index === tariff.tariff_slabs.length - 1) {
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}+`;
          } else {
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}-${slab.unit_limit}`;
          }

          return {
            range: range,
            rate: slab.unit_rate,
          };
        });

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
          valid_from: tariff.valid_from,
          valid_to: tariff.valid_to,
        };
      });

      return transformedTariffs;
    } catch (error) {
      console.error('getTariffStructure error:', error);
      throw error;
    }
  }

  static async getTariffSlabRate(slabId, consumption = null) {
    try {
      const slab = await prisma.tariff_slabs.findUnique({
        where: { id: slabId },
        include: {
          tariff: true,
        },
      });

      if (!slab) {
        throw new Error('Tariff slab not found');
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
        message: 'Tariff slab rate retrieved successfully',
      };
    } catch (error) {
      console.error('getTariffSlabRate error:', error);
      throw error;
    }
  }

  // Get widget data for individual detail page - reuses existing logic
  static async getWidgetData(
    dataType,
    skip = 0,
    limit = 10,
    startDate,
    endDate,
    consumption = null
  ) {
    try {
      // Convert date strings to Date objects
      const start = new Date(startDate);
      const end = new Date(endDate);

      // Set time boundaries for accurate filtering
      const startOfDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endOfDay = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999);

      let result = { data: [], pagination: {} };

      switch (dataType) {
        case 'all-consumers':
          // Get all consumers for the date range
          result = await this.getAllConsumersForDateRange(startOfDay, endOfDay, skip, limit);
          break;

        case 'high-usage':
          // Get high usage consumers for the date range
          result = await this.getHighUsageConsumersForDateRange(startOfDay, endOfDay, skip, limit);
          break;

        case 'electricity-usage':
          // Get consumers who contributed to daily consumption
          result = await this.getDailyConsumptionConsumers(startOfDay, endOfDay, skip, limit);
          break;

        case 'monthly-consumption-details':
          // Get consumers who contributed to monthly consumption
          result = await this.getMonthlyConsumptionConsumers(startOfDay, endOfDay, skip, limit);
          break;

        case 'chart-daily-consumption':
          // Get consumers for specific daily consumption from chart
          result = await this.getChartDailyConsumptionConsumers(
            startOfDay,
            endOfDay,
            consumption,
            skip,
            limit
          );
          break;

        case 'chart-monthly-consumption':
          // Get consumers for specific monthly consumption from chart
          result = await this.getChartMonthlyConsumptionConsumers(
            startOfDay,
            endOfDay,
            consumption,
            skip,
            limit
          );
          break;

        default:
          throw new Error(`Unknown data type: ${dataType}`);
      }

      return result;
    } catch (error) {
      console.error('getWidgetData error:', error);
      throw error;
    }
  }

  // Get all consumers for a date range
  static async getAllConsumersForDateRange(startDate, endDate, skip, limit) {
    const consumers = await prisma.consumers.findMany({
      skip,
      take: limit,
      include: {
        locations: {
          include: {
            meters: {
              include: {
                meter_readings: {
                  where: {
                    readingDate: {
                      gte: startDate,
                      lte: endDate,
                    },
                  },
                  orderBy: { readingDate: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    const total = await prisma.consumers.count();

    // Calculate consumption for each consumer
    const data = consumers.map(consumer => {
      let totalConsumption = 0;
      const meter = consumer.locations?.[0]?.meters?.[0];

      if (meter?.meter_readings?.length >= 2) {
        const firstReading = meter.meter_readings[0].kWh;
        const lastReading = meter.meter_readings[meter.meter_readings.length - 1].kWh;
        totalConsumption = Math.max(0, lastReading - firstReading);
      }

      return {
        serialNumber: skip + consumers.indexOf(consumer) + 1,
        consumerNumber: consumer.consumerNumber,
        uid: consumer.uid,
        consumerName: consumer.name,
        meterSerialNumber: meter?.serialNumber || 'N/A',
        consumption: totalConsumption.toFixed(2),
      };
    });

    return {
      data,
      pagination: {
        page: Math.floor(skip / limit) + 1,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Get high usage consumers for a date range
  static async getHighUsageConsumersForDateRange(startDate, endDate, skip, limit) {
    const { heavyUsersCount: highUsageConsumers } =
      await this.computeHighUsageConsumersNew(startDate);

    // Apply pagination
    const paginatedData = highUsageConsumers.slice(skip, skip + limit);

    const data = paginatedData.map((consumer, index) => {
      // Debug logging to verify values
      console.log(`🔍 High Usage Consumer ${index + 1}:`, {
        consumerNumber: consumer.consumerNumber,
        consumerName: consumer.consumerName,
        consumption: consumer.consumption,
        contractedLoad: consumer.contractedLoad,
        meterSerialNumber: consumer.meterSerialNumber,
      });

      return {
        serialNumber: skip + index + 1,
        consumerNumber: consumer.consumerNumber,
        uid: consumer.consumerId?.toString() || 'N/A',
        consumerName: consumer.consumerName,
        meterSerialNumber: consumer.meterSerialNumber,
        consumption: consumer.consumption.toFixed(2),
        // Additional columns specific to high usage consumers
        consumptionKvah: (consumer.consumption * 0.8).toFixed(2), // Convert kWh to kVAh (assuming 0.8 power factor)
        cmd: consumer.contractedLoad || 'N/A', // Contracted Maximum Demand (from sanctionedLoad)
        rmd: consumer.consumption.toFixed(2), // Recorded Maximum Demand (daily consumption)
      };
    });

    return {
      data,
      pagination: {
        page: Math.floor(skip / limit) + 1,
        limit,
        total: highUsageConsumers.length,
        totalPages: Math.ceil(highUsageConsumers.length / limit),
      },
    };
  }

  // Get consumers who contributed to daily consumption
  static async getDailyConsumptionConsumers(startDate, endDate, skip, limit) {
    try {
      const targetDate = new Date(startDate).toISOString().split('T')[0];
      const consumptionData = await this.getTotalDailyConsumption(targetDate);
      console.log(consumptionData);
      return consumptionData.contributingMeterIds || [];
    } catch (error) {
      console.error('[ERROR] DashboardDB.getDailyConsumptionConsumers error:', error);
      throw error;
    }
  }

  // Get consumers who contributed to monthly consumption
  static async getMonthlyConsumptionConsumers(startDate, endDate, skip, limit) {
    try {
      const targetDate = new Date(startDate);
      const targetMonth = targetDate.getMonth() + 1;
      const targetYear = targetDate.getFullYear();

      const consumptionData = await this.getTotalMonthlyConsumptionFromBilling(
        targetMonth,
        targetYear
      );
      return consumptionData.contributingMeterIds || [];
    } catch (error) {
      console.error('[ERROR] DashboardDB.getMonthlyConsumptionConsumers error:', error);
      throw error;
    }
  }

  // Helper method to determine kVAh field for meter ID
  static getKVAhFieldForMeter(meterId) {
    const kVAhI_meterIds = this.kVAhI_meterIds;
    const kVAhE_meterIds = this.kVAhE_meterIds;

    if (kVAhI_meterIds.includes(meterId)) {
      return 'kVAh_I';
    } else if (kVAhE_meterIds.includes(meterId)) {
      return 'kVAh_E';
    } else {
      return null; // Meter not found in mappings
    }
  }

  // Calculate total daily electricity consumption for all meters from snapshot_data - CORRECT LOGIC
  static async getTotalDailyConsumption(targetDate) {
    console.log('madhuu targetDate input:', targetDate);
    try {
      if (!targetDate) throw new Error('Target date is required');

      // Parse YYYY-MM-DD manually (avoid timezone shift)
      const [year, month, day] = targetDate.split('-').map(Number);
      const targetDayStart = new Date(year, month - 1, day, 0, 0, 0, 0);
      const nextDayStart = new Date(targetDayStart.getTime() + 86400000); // +1 day
      const nextDayEnd = new Date(nextDayStart.getTime() + 86400000); // +2 days

      console.log('madhuu parsed targetDayStart:', targetDayStart);
      console.log('madhuu parsed nextDayStart:', nextDayStart);

      // Query only target day + next day
      const snapshots = await prisma.snapshot_data.findMany({
        where: {
          snapshot_Time: {
            gte: targetDayStart,
            lt: nextDayEnd,
          },
        },
        select: {
          meterId: true,
          snapshot_Time: true,
          kVAh_I: true,
          kVAh_E: true,
        },
        orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'asc' }],
      });

      // Pre-cache meter field mappings
      const kVAhI_set = new Set(this.kVAhI_meterIds);
      const kVAhE_set = new Set(this.kVAhE_meterIds);

      const meterData = new Map();
      const contributingMeterIds = [];
      let totalConsumption = 0;

      for (const snapshot of snapshots) {
        const { meterId, snapshot_Time } = snapshot;

        let kVAhField;
        if (kVAhI_set.has(meterId)) kVAhField = 'kVAh_I';
        else if (kVAhE_set.has(meterId)) kVAhField = 'kVAh_E';
        else continue;

        if (!meterData.has(meterId)) {
          meterData.set(meterId, { firstReading: null, nextDayReading: null });
        }

        const data = meterData.get(meterId);
        const reading = Number(snapshot[kVAhField]);

        // First reading of target day
        if (
          snapshot_Time >= targetDayStart &&
          snapshot_Time < nextDayStart &&
          data.firstReading === null
        ) {
          data.firstReading = reading;
        }

        // First reading of next day
        if (
          snapshot_Time >= nextDayStart &&
          snapshot_Time < nextDayEnd &&
          data.nextDayReading === null
        ) {
          data.nextDayReading = reading;
        }
      }

      for (const [meterId, data] of meterData) {
        if (data.firstReading != null && data.nextDayReading != null) {
          const consumption = data.nextDayReading - data.firstReading;
          if (consumption >= 0) {
            totalConsumption += consumption;
            contributingMeterIds.push(meterId);
          }
        }
      }

      return {
        targetDate,
        totalConsumption: Number(totalConsumption.toFixed(3)),
        meterCount: meterData.size,
        contributingMeterIds,
      };
    } catch (error) {
      console.error('[ERROR] DashboardDB.getTotalDailyConsumption error:', error);
      throw error;
    }
  }

  // Get monthly consumption from billing_data for dashboard (all meters aggregated)
  static async getMonthlyConsumptionFromBillingForDashboard() {
    try {
      const today = new Date();
      const startDate = new Date(today);
      startDate.setMonth(startDate.getMonth() - 12);

      const kVAhI_set = new Set(this.kVAhI_meterIds);
      const kVAhE_set = new Set(this.kVAhE_meterIds);

      // Fetch all billing records in the last 13 months (need previous month for first calculation)
      const extendedStartDate = new Date(startDate);
      extendedStartDate.setMonth(extendedStartDate.getMonth() - 1);

      const billingRecords = await prisma.billing_data.findMany({
        where: {
          bill_date: { gte: extendedStartDate },
        },
        orderBy: { bill_date: 'asc' },
        select: {
          meter_id: true,
          bill_date: true,
          import_kvah_total: true,
          export_kvah_total: true,
        },
      });

      console.log(
        ` Dashboard: Found ${billingRecords.length} billing records for monthly consumption`
      );

      // Group by meter and month
      const meterMonthlyReadings = new Map(); // meter_id -> Map(monthKey -> reading)

      billingRecords.forEach(record => {
        const meterId = parseInt(record.meter_id);
        const billDate = new Date(record.bill_date);
        const monthKey = formatMonthKey(billDate.getFullYear(), billDate.getMonth() + 1);

        // Determine field based on meter type
        let value;
        if (kVAhI_set.has(meterId)) {
          value = Number(record.import_kvah_total) || 0;
        } else if (kVAhE_set.has(meterId)) {
          value = Number(record.export_kvah_total) || 0;
        } else {
          return; // Skip unmapped meters
        }

        if (!meterMonthlyReadings.has(meterId)) {
          meterMonthlyReadings.set(meterId, new Map());
        }

        const meterData = meterMonthlyReadings.get(meterId);
        // If multiple records exist for same month, keep the latest (highest) value
        if (!meterData.has(monthKey) || value > meterData.get(monthKey)) {
          meterData.set(monthKey, value);
        }
      });

      console.log(
        ` Dashboard: Processing ${meterMonthlyReadings.size} meters for monthly consumption`
      );

      // Calculate consumption for each month across all meters
      const lastMonths = getLastNMonths(12, today);
      const results = [];

      for (const monthData of lastMonths) {
        const currentMonthKey = monthData.monthKey;
        const prevMonthData = getPreviousMonth(monthData.year, monthData.month);
        const previousMonthKey = prevMonthData.monthKey;

        let totalConsumption = 0;
        let count = 0;

        // Sum consumption across all meters
        for (const [meterId, monthlyReadings] of meterMonthlyReadings.entries()) {
          const currentReading = monthlyReadings.get(currentMonthKey);
          const previousReading = monthlyReadings.get(previousMonthKey);

          // ANSWER TO USER'S QUESTION:
          // If we don't have today's (current month's) value, we CANNOT calculate consumption
          // We need BOTH current and previous readings to calculate: current - previous
          if (currentReading !== undefined && previousReading !== undefined) {
            const consumption = currentReading - previousReading;

            // Handle negative values (meter replacement, rollover, etc.)
            if (consumption >= 0) {
              totalConsumption += consumption;
              count++;
            } else {
              console.warn(
                `⚠️  Negative consumption for meter ${meterId}, month ${currentMonthKey}: ${consumption.toFixed(2)} kVAh (skipping)`
              );
            }
          }
          // If currentReading is undefined (today's/this month's value missing):
          // - We cannot calculate consumption
          // - Consumption remains 0 for this meter
          // - This is correct behavior: you need both readings to calculate difference
        }

        // Format month for display (e.g., "Oct 2024") using utility function
        const formattedMonth = formatDashboardMonth(monthData);

        results.push({
          consumption_month: formattedMonth,
          totalConsumption: Number(totalConsumption.toFixed(2)),
          count,
        });
      }

      console.log(`Dashboard: Calculated monthly consumption for ${results.length} months`);
      return results;
    } catch (error) {
      console.error('getMonthlyConsumptionFromBillingForDashboard error:', error);
      throw error;
    }
  }

  // Get total monthly consumption from billing_data table
  static async getTotalMonthlyConsumptionFromBilling(targetMonth, targetYear) {
    try {
      if (!targetMonth || !targetYear) throw new Error('Target month and year are required');

      // Calculate billing period for current month
      const currentMonthEnd = new Date(targetYear, targetMonth, 0); // Last day of target month
      const currentMonthStart = new Date(targetYear, targetMonth - 1, 1); // First day of target month

      // Calculate billing period for previous month (for consumption calculation)
      const previousMonth = new Date(targetYear, targetMonth - 1, 0); // Last day of previous month
      const previousMonthStart = new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1); // First day of previous month

      const currentMonthRecords = await prisma.billing_data.findMany({
        where: {
          bill_date: {
            gte: currentMonthStart,
            lte: currentMonthEnd,
          },
        },
        select: {
          meter_id: true,
          import_kvah_total: true,
          export_kvah_total: true,
        },
      });

      const previousMonthRecords = await prisma.billing_data.findMany({
        where: {
          bill_date: {
            gte: previousMonthStart,
            lte: previousMonth,
          },
        },
        select: {
          meter_id: true,
          import_kvah_total: true,
          export_kvah_total: true,
        },
      });

      // Pre-cache meter field mappings for O(1) lookup
      const kVAhI_set = new Set(this.kVAhI_meterIds);
      const kVAhE_set = new Set(this.kVAhE_meterIds);

      // Create maps for easy lookup
      const currentMonthMap = new Map();
      const previousMonthMap = new Map();

      // Map current month records
      currentMonthRecords.forEach(record => {
        const meterId = parseInt(record.meter_id);
        let kVAhValue = 0;
        if (kVAhI_set.has(meterId)) {
          kVAhValue = Number(record.import_kvah_total) || 0;
        } else if (kVAhE_set.has(meterId)) {
          kVAhValue = Number(record.export_kvah_total) || 0;
        }
        currentMonthMap.set(meterId, kVAhValue);
      });

      // Map previous month records
      previousMonthRecords.forEach(record => {
        const meterId = parseInt(record.meter_id);
        let kVAhValue = 0;
        if (kVAhI_set.has(meterId)) {
          kVAhValue = Number(record.import_kvah_total) || 0;
        } else if (kVAhE_set.has(meterId)) {
          kVAhValue = Number(record.export_kvah_total) || 0;
        }
        previousMonthMap.set(meterId, kVAhValue);
      });

      let totalConsumption = 0;
      const processedMeters = new Set();
      const contributingMeterIds = [];

      // Calculate consumption for each meter
      currentMonthMap.forEach((currentReading, meterId) => {
        const previousReading = previousMonthMap.get(meterId) || 0;
        const consumption = currentReading - previousReading;

        if (consumption > 0) {
          totalConsumption += consumption;
          contributingMeterIds.push(meterId);
        }
      });

      return {
        targetMonth,
        targetYear,
        totalConsumption: Number(totalConsumption.toFixed(3)),
        meterCount: currentMonthMap.size,
        contributingMeterIds,
      };
    } catch (error) {
      console.error('[ERROR] getTotalMonthlyConsumptionFromBilling error:', error);
      throw error;
    }
  }

  // Get consumers for chart daily consumption
  static async getChartDailyConsumptionConsumers(
    startDate,
    endDate,
    targetConsumption,
    skip,
    limit
  ) {
    // For chart consumption, we can use the same logic as daily consumption
    return await this.getDailyConsumptionConsumers(startDate, endDate, skip, limit);
  }

  // Get consumers for chart monthly consumption
  static async getChartMonthlyConsumptionConsumers(
    startDate,
    endDate,
    targetConsumption,
    skip,
    limit
  ) {
    // For chart consumption, we can use the same logic as monthly consumption
    return await this.getMonthlyConsumptionConsumers(startDate, endDate, skip, limit);
  }

  // NEW METHOD: High Usage Consumers based on recorded_md_kva from billing_data
  static async computeHighUsageConsumersNew(targetDate = null) {
    try {
      const today = targetDate || new Date();
      const targetDateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD format

      console.log('🔍 [DEBUG] computeHighUsageConsumersNew called');
      console.log('📅 [DEBUG] Target date:', targetDateStr);

      // Get all consumers with their meter IDs
      const consumers = await prisma.consumers.findMany({
        select: {
          id: true,
          consumerNumber: true,
          name: true,
          sanctionedLoad: true,
          locations: {
            select: {
              meters: {
                select: {
                  id: true,
                  serialNumber: true,
                },
              },
            },
          },
        },
      });

      console.log('👥 [DEBUG] Found consumers:', consumers.length);
      console.log('🎯 [DEBUG] kVAhI_meterIds:', this.kVAhI_meterIds);
      console.log('🎯 [DEBUG] kVAhE_meterIds:', this.kVAhE_meterIds);

      const highUsageMeterIds = [];
      const highUsageConsumersData = [];
      let highUsageConsumersCount = 0;

      for (const consumer of consumers) {
        // Check if consumer has a location and that location has meters
        if (
          !consumer.locations ||
          !consumer.locations.meters ||
          consumer.locations.meters.length === 0
        ) {
          console.log('⚠️ [DEBUG] Consumer', consumer.consumerNumber, 'has no meter');
          continue;
        }

        // Get the first meter (since locations.meters is an array)
        const meter = consumer.locations.meters[0];
        const meterId = meter.id;
        const sanctionedLoad = parseFloat(consumer.sanctionedLoad || 0);

        console.log(`\n🔍 [DEBUG] Processing consumer ${consumer.consumerNumber}:`);
        console.log(`   Meter ID: ${meterId}`);
        console.log(`   Sanctioned Load: ${sanctionedLoad}`);

        // Determine which kVAh field to use based on meter mapping
        let kVAhField = null;
        let timeField = null;

        if (this.kVAhI_meterIds.includes(meterId)) {
          kVAhField = 'recorded_md_kva_import';
          timeField = 'recorded_md_kva_import_time';
          console.log(`   Using kVAh_I mapping: ${kVAhField}`);
        } else if (this.kVAhE_meterIds.includes(meterId)) {
          kVAhField = 'recorded_md_kva_export';
          timeField = 'recorded_md_kva_export_time';
          console.log(`   Using kVAh_E mapping: ${kVAhField}`);
        } else {
          console.log(`   ⚠️ Meter ${meterId} not in any mapping, skipping`);
          continue; // Skip meters not in either mapping
        }

        // Get the latest record for this meter from CURRENT MONTH ONLY
        const currentMonth = new Date();
        const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
        const endOfMonth = new Date(
          currentMonth.getFullYear(),
          currentMonth.getMonth() + 1,
          0,
          23,
          59,
          59,
          999
        );

        console.log(
          `   📅 Current month range: ${startOfMonth.toISOString()} to ${endOfMonth.toISOString()}`
        );

        const latestRecord = await prisma.billing_data.findFirst({
          where: {
            meter_id: meterId.toString(),
            [timeField]: {
              not: null,
              gte: startOfMonth,
              lte: endOfMonth,
            },
          },
          orderBy: {
            [timeField]: 'desc',
          },
          select: {
            [kVAhField]: true,
            [timeField]: true,
          },
        });

        console.log(`   Latest record:`, latestRecord);

        if (latestRecord && latestRecord[kVAhField] !== null) {
          const recordedDemand = parseFloat(latestRecord[kVAhField]);
          const difference = recordedDemand - sanctionedLoad;
          const percentage =
            sanctionedLoad > 0 ? ((difference / sanctionedLoad) * 100).toFixed(2) : 0;

          console.log(`   Recorded Demand: ${recordedDemand} kVA`);
          console.log(`   Sanctioned Load: ${sanctionedLoad} kVA`);
          console.log(`   Difference: ${difference.toFixed(2)} kVA`);
          console.log(`   Excess Percentage: ${percentage}%`);
          console.log(
            `   Comparison: ${recordedDemand} > ${sanctionedLoad} = ${recordedDemand > sanctionedLoad}`
          );

          // Compare recorded demand with sanctioned load
          if (recordedDemand > sanctionedLoad) {
            console.log(`   HIGH USAGE DETECTED!`);
            console.log(
              `    Consumer: ${consumer.consumerNumber} | Meter: ${meterId} | Excess: ${difference.toFixed(2)} kVA (${percentage}%)`
            );
            highUsageConsumersCount++;
            highUsageMeterIds.push(meterId);

            // Store detailed consumer data for the widget
            highUsageConsumersData.push({
              consumerId: consumer.id,
              consumerNumber: consumer.consumerNumber,
              name: consumer.name,
              meterId: meterId,
              sanctionedLoad: sanctionedLoad,
              recordedDemand: recordedDemand,
              excessAmount: difference,
              excessPercentage: percentage,
            });
          } else {
            console.log(`   Within limits`);
          }
        } else {
          console.log(
            `   No billing data found for meter ${meterId} in current month (${currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })})`
          );
        }
      }

      console.log(`\n [DEBUG] Final Results:`);
      console.log(`   High Usage Count: ${highUsageConsumersCount}`);
      console.log(`   High Usage Meter IDs: ${highUsageMeterIds}`);

      return {
        heavyUsersCount: highUsageConsumersCount,
        threshold: 0,
        highUsageMeterIds: highUsageMeterIds,
        highUsageConsumersData: highUsageConsumersData,
      };
    } catch (error) {
      console.error('computeHighUsageConsumersNew error:', error);
      throw error;
    }
  }

  // OLD METHOD: Keep for backward compatibility (using meter_readings)
  static async computeHighUsageConsumers(targetDate = null) {
    try {
      const today = targetDate || new Date();
      const currentDayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const currentDayEnd = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        23,
        59,
        59,
        999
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
                      sanctionedLoad: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ meterId: 'asc' }, { readingDate: 'asc' }],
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
              meterSerialNumber: reading.meters?.serialNumber,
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

      let highUsageConsumersCount = 0;
      const highUsageMeterIds = [];

      for (const [meterId, meterData] of meterConsumptions) {
        const consumption = meterData.lastReading - meterData.firstReading;
        const contractedLoad = parseFloat(meterData.consumer?.sanctionedLoad || 0);

        if (consumption > 0 && consumption > contractedLoad) {
          highUsageConsumersCount++;
          highUsageMeterIds.push(meterId);
        }
      }

      return {
        heavyUsersCount: highUsageConsumersCount,
        threshold: 0,
        highUsageMeterIds: highUsageMeterIds,
      };
    } catch (error) {
      console.error('computeHighUsageConsumers error:', error);
      throw error;
    }
  }
  // Static rates (fallback values - will be overridden by database values)
  static DEFAULT_DEMAND_CHARGE_RATES = { belowCMD: 475, aboveCMD: 950 };
  static DEFAULT_IMC_RATE = 0.08;

  static calculateCMD(cd) {
    return cd * 0.8;
  }

  static calculateBMD(rmd, cmd) {
    return rmd < cmd ? cmd : rmd;
  }

  // Get tariff rates from database based on consumer category and connection type
  static async getTariffFromDB(category, connectionType, forDate = new Date()) {
    try {
      const tariff = await prisma.tariff.findFirst({
        where: {
          category: this.mapCategoryToEnum(category),
          connectionType: this.mapConnectionTypeToEnum(connectionType),
          valid_from: { lte: forDate },
          OR: [{ valid_to: null }, { valid_to: { gte: forDate } }],
        },
        include: {
          tariff_slabs: {
            orderBy: { slab_order: 'asc' },
          },
        },
        orderBy: { valid_from: 'desc' },
      });

      if (!tariff) {
        console.warn(
          `No tariff found for category: ${category}, connectionType: ${connectionType}`
        );
        return null;
      }

      return {
        id: tariff.id,
        baseUnitRate: parseFloat(tariff.base_unit_rate),
        elecDutyUnitRate: parseFloat(tariff.elec_duty_unit_rate || 0),
        imsRate: parseFloat(tariff.ims || 0),
        normalDemandRate: parseFloat(
          tariff.normal_demand_rate || this.DEFAULT_DEMAND_CHARGE_RATES.belowCMD
        ),
        penaltyDemandRate: parseFloat(
          tariff.penalty_demand_rate || this.DEFAULT_DEMAND_CHARGE_RATES.aboveCMD
        ),
        gst: parseFloat(tariff.gst || 0),
        slabs: tariff.tariff_slabs,
      };
    } catch (error) {
      console.error('Error fetching tariff from database:', error);
      return null;
    }
  }

  // Helper method to map category string to enum
  static mapCategoryToEnum(category) {
    const categoryMap = {
      '33KV HT – Industrial': 'INDUSTRIAL',
      '33KV HT – Commercial': 'COMMERCIAL',
      '11KV HT – Commercial': 'COMMERCIAL',
      COMMERCIAL: 'COMMERCIAL',
      INDUSTRIAL: 'INDUSTRIAL',
    };
    return categoryMap[category] || 'COMMERCIAL';
  }

  // Helper method to map connection type string to enum
  static mapConnectionTypeToEnum(connectionType) {
    const connectionMap = {
      '33KV HT – Industrial': 'HT_33KV',
      '33KV HT – Commercial': 'HT_33KV',
      '11KV HT – Commercial': 'HT_11KV',
      HT_11KV: 'HT_11KV',
      HT_33KV: 'HT_33KV',
    };
    return connectionMap[connectionType] || 'HT_11KV';
  }

  static calculateDemandCharges(bmd, rmd, cmd, normalDemandRate, penaltyDemandRate) {
    const rate = rmd < cmd ? normalDemandRate : penaltyDemandRate;
    return bmd * rate;
  }

  static getEnergyMultiplier(rmd, cmd) {
    const rmdPercentage = (rmd / cmd) * 100;
    if (rmdPercentage >= 200) return 1.2;
    if (rmdPercentage >= 120) return 1.15;
    return 1.0;
  }

  static calculateEnergyCharges(consumption, tariff, rmd, cmd) {
    const multiplier = rmd > cmd ? this.getEnergyMultiplier(rmd, cmd) : 1.0;

    // Calculate energy charges based on tariff slabs
    let energyCharges = 0;
    let remainingUnits = consumption;

    if (tariff.slabs && tariff.slabs.length > 0) {
      // Use slab-based calculation
      for (const slab of tariff.slabs) {
        if (remainingUnits <= 0) break;
        const unitsInSlab = Math.min(remainingUnits, slab.unit_limit);
        energyCharges += unitsInSlab * (slab.unit_rate + tariff.elecDutyUnitRate);
        remainingUnits -= unitsInSlab;
      }

      // Handle remaining units beyond the last slab
      if (remainingUnits > 0) {
        const lastSlab = tariff.slabs[tariff.slabs.length - 1];
        energyCharges += remainingUnits * (lastSlab.unit_rate + tariff.elecDutyUnitRate);
      }
    } else {
      // Use flat rate calculation
      energyCharges = consumption * (tariff.baseUnitRate + tariff.elecDutyUnitRate);
    }

    return energyCharges * multiplier;
  }

  static calculateIMCCharges(consumption, tariff) {
    return consumption * tariff.baseUnitRate * (tariff.imsRate / 100);
  }

  static async calculateTotalElectricityCharges(consumerData, forDate = new Date()) {
    const { cd, rmd, consumption, category, connectionType } = consumerData;
    const cmd = this.calculateCMD(cd);
    const bmd = this.calculateBMD(rmd, cmd);

    // Get tariff from database
    const tariff = await this.getTariffFromDB(category, connectionType, forDate);

    if (!tariff) {
      throw new Error(
        `No tariff found for category: ${category}, connectionType: ${connectionType}`
      );
    }

    const demandCharges = this.calculateDemandCharges(
      bmd,
      rmd,
      cmd,
      tariff.normalDemandRate,
      tariff.penaltyDemandRate
    );
    const energyCharges = this.calculateEnergyCharges(consumption, tariff, rmd, cmd);
    const imcCharges = this.calculateIMCCharges(consumption, tariff);

    const totalCharges = demandCharges + energyCharges + imcCharges;

    return {
      input: { cd, rmd, consumption, category, connectionType },
      calculations: {
        cmd: parseFloat(cmd.toFixed(2)),
        bmd: parseFloat(bmd.toFixed(2)),
        unitRate: tariff.baseUnitRate + tariff.elecDutyUnitRate,
        standardRate: tariff.baseUnitRate,
        duty: tariff.elecDutyUnitRate,
        imsRate: tariff.imsRate,
        demandCharges: parseFloat(demandCharges.toFixed(2)),
        energyCharges: parseFloat(energyCharges.toFixed(2)),
        imcCharges: parseFloat(imcCharges.toFixed(2)),
        totalCharges: parseFloat(totalCharges.toFixed(2)),
      },
      metadata: {
        rmdPercentage: rmd > cmd ? parseFloat(((rmd / cmd) * 100).toFixed(2)) : 0,
        energyMultiplier: rmd > cmd ? this.getEnergyMultiplier(rmd, cmd) : 1.0,
        demandRate: rmd < cmd ? tariff.normalDemandRate : tariff.penaltyDemandRate,
        tariffId: tariff.id,
        hasSlabs: tariff.slabs && tariff.slabs.length > 0,
      },
    };
  }

  // 📌 Daily Billing
  static async calculateDailyBilling(targetDate) {
    try {
      const date = new Date(targetDate);
      const start = new Date(date.setHours(0, 0, 0, 0));
      const end = new Date(start.getTime() + 86400000);

      const bills = await prisma.snapshot_data.findMany({
        where: {
          snapshot_Time: { gte: start, lt: end },
        },
        include: {
          meters: true,
          meters: {
            include: {
              locations: {
                include: { consumers: true },
              },
            },
          },
        },
      });

      const results = [];
      let totalCharges = 0;
      let totalConsumption = 0;

      for (const bill of bills) {
        const consumer = bill.consumers || bill.meters?.locations?.consumers;
        if (!consumer) continue;

        const consumption = bill.unitsConsumed || 0;
        const rmd = bill.recorded_md_kva_import || bill.recorded_md_kva_export || 0;

        const billingResult = await this.calculateTotalElectricityCharges({
          cd: consumer.sanctionedLoad || 0,
          rmd,
          consumption,
          category: consumer.category || '11KV HT – Commercial',
          connectionType: consumer.connectionType || 'HT_11KV',
        });

        results.push({
          consumerId: consumer.id,
          consumerNumber: consumer.consumerNumber,
          consumerName: consumer.name,
          meterId: bill.meterId,
          cd: consumer.sanctionedLoad || 0,
          rmd,
          consumption,
          category: consumer.category,
          billing: billingResult,
        });

        totalCharges += billingResult.calculations.totalCharges;
        totalConsumption += consumption;
      }

      return {
        targetDate,
        summary: {
          totalConsumers: results.length,
          totalConsumption,
          totalCharges: parseFloat(totalCharges.toFixed(2)),
          averageCharges:
            results.length > 0 ? parseFloat((totalCharges / results.length).toFixed(2)) : 0,
        },
        consumers: results,
      };
    } catch (error) {
      console.error('[ERROR] calculateDailyBilling:', error);
      throw error;
    }
  }

  // 📌 Monthly Billing
  static async calculateMonthlyBilling(targetMonth, targetYear) {
    try {
      const start = new Date(targetYear, targetMonth - 1, 1);
      const end = new Date(targetYear, targetMonth, 1);

      const bills = await prisma.bills.findMany({
        where: {
          fromDate: { gte: start, lt: end },
        },
        include: {
          consumers: true,
          meters: {
            include: {
              locations: {
                include: { consumers: true },
              },
            },
          },
        },
      });

      const results = [];
      let totalCharges = 0;
      let totalConsumption = 0;

      for (const bill of bills) {
        const consumer = bill.consumers || bill.meters?.locations?.consumers;
        if (!consumer) continue;

        const consumption = bill.unitsConsumed || 0;
        const rmd = bill.recorded_md_kva_import || bill.recorded_md_kva_export || 0;

        const billingResult = await this.calculateTotalElectricityCharges({
          cd: consumer.sanctionedLoad || 0,
          rmd,
          consumption,
          category: consumer.category || '11KV HT – Commercial',
          connectionType: consumer.connectionType || 'HT_11KV',
        });

        results.push({
          consumerId: consumer.id,
          consumerNumber: consumer.consumerNumber,
          consumerName: consumer.name,
          meterId: bill.meterId,
          cd: consumer.sanctionedLoad || 0,
          rmd,
          consumption,
          category: consumer.category,
          billing: billingResult,
        });

        totalCharges += billingResult.calculations.totalCharges;
        totalConsumption += consumption;
      }

      return {
        targetMonth,
        targetYear,
        summary: {
          totalConsumers: results.length,
          totalConsumption: parseFloat(totalConsumption.toFixed(2)),
          totalCharges: parseFloat(totalCharges.toFixed(2)),
          averageCharges:
            results.length > 0 ? parseFloat((totalCharges / results.length).toFixed(2)) : 0,
        },
        consumers: results,
      };
    } catch (error) {
      console.error('[ERROR] calculateMonthlyBilling:', error);
      throw error;
    }
  }

  /**
   * Get high usage meters (consumption above average) for a given date
   * @private
   * @param {Date} referenceDate - Date to calculate consumption for
   * @param {string} mode - 'daily' or 'monthly' (currently only 'daily' supported)
   * @returns {Promise<{highUsageMeters: Array, averageConsumption: number}>}
   */
  static async _getHighUsageConsumers(referenceDate, mode = 'daily') {
    try {
      const dateStr = referenceDate.toISOString().split('T')[0];
      const services = getServices();
      const consumptionService = services.consumption;

      // Get consumption for all meters for the reference date
      const consumptionData = await consumptionService.calculate(dateStr, dateStr, null);

      if (!consumptionData.meters || consumptionData.meters.length === 0) {
        return {
          highUsageMeters: [],
          averageConsumption: 0,
        };
      }

      // Calculate average consumption
      const totalConsumption = consumptionData.meters.reduce(
        (sum, meter) => sum + (meter.consumption || 0),
        0
      );
      const averageConsumption =
        consumptionData.meters.length > 0 ? totalConsumption / consumptionData.meters.length : 0;

      // Filter meters with consumption above average
      const highUsageMeters = consumptionData.meters
        .filter(meter => meter.consumption > averageConsumption)
        .map(meter => ({
          meterId: meter.meterId,
          consumption: meter.consumption,
        }));

      return {
        highUsageMeters,
        averageConsumption,
      };
    } catch (error) {
      console.error('Error in _getHighUsageConsumers:', error);
      throw error;
    }
  }

  /**
   * Fetch locations with their parent locations (2-level hierarchy)
   * Returns maps for O(1) lookup
   * @private
   * @param {number[]} locationIds - Array of location IDs
   * @returns {Promise<{locationMap: Map, parentLocationMap: Map}>}
   */
  static async _getLocationsWithHierarchy(locationIds) {
    if (!locationIds || locationIds.length === 0) {
      return {
        locationMap: new Map(),
        parentLocationMap: new Map(),
      };
    }

    // Fetch locations
    const locations = await prisma.locations.findMany({
      where: { id: { in: locationIds } },
      select: {
        id: true,
        name: true,
        code: true,
        parentId: true,
        location_types: {
          select: {
            name: true,
          },
        },
      },
    });

    // Get unique parent location IDs
    const parentLocationIds = [
      ...new Set(locations.map(loc => loc.parentId).filter(id => id !== null)),
    ];

    // Fetch parent locations
    const parentLocations =
      parentLocationIds.length > 0
        ? await prisma.locations.findMany({
            where: { id: { in: parentLocationIds } },
            select: {
              id: true,
              name: true,
              code: true,
              location_types: {
                select: {
                  name: true,
                },
              },
            },
          })
        : [];

    // Create maps for O(1) lookup
    const locationMap = new Map(locations.map(loc => [loc.id, loc]));
    const parentLocationMap = new Map(parentLocations.map(loc => [loc.id, loc]));

    return { locationMap, parentLocationMap };
  }

  /**
   * Format location hierarchy string (2 levels: parent and current)
   * @private
   * @param {Object} location - Location object
   * @param {Object} parentLocation - Parent location object
   * @returns {string} Formatted location hierarchy
   */
  static _formatLocationHierarchy(location, parentLocation) {
    if (parentLocation && location) {
      return `${parentLocation.name}, ${location.name}`;
    } else if (location) {
      return location.name;
    }
    return 'N/A';
  }

  /**
   * Get consumption field name based on consumption source
   * @private
   * @param {string} consumptionSource - Consumption source (kVAh_I, kVAh_E, kWh_I, kWh_E)
   * @returns {string} Formatted field name
   */
  static _getConsumptionFieldName(consumptionSource) {
    const fieldMap = {
      kVAh_I: 'Consumption (kVAh_I)',
      kVAh_E: 'Consumption (kVAh_E)',
      kWh_I: 'Consumption (kWh_I)',
      kWh_E: 'Consumption (kWh_E)',
    };
    return fieldMap[consumptionSource] || 'Consumption';
  }

  /**
   * Get high usage consumers with optional filtering
   * Returns consumers with consumption above average (daily mode)
   * Defaults to today's date if no endDate is provided
   *
   * @param {Object} options - Query options
   * @param {number} options.page - Page number (default: 1)
   * @param {number} options.limit - Items per page (default: 20)
   * @param {Date} options.startDate - Optional start date
   * @param {Date} options.endDate - Optional end date (defaults to today)
   * @param {string} options.search - Optional search term to filter consumers
   * @returns {Promise<Object>} { consumers, pagination, date }
   */
  static async getHighUsageConsumers(options = {}) {
    const { page = 1, limit = 20, startDate, endDate, search } = options;

    // 1. Calculate pagination
    const skip = (page - 1) * limit;

    // 2. Normalize date (default to today, set to start of day)
    let referenceDate;
    if (endDate) {
      referenceDate = new Date(endDate);
    } else {
      referenceDate = new Date();
    }
    referenceDate.setHours(0, 0, 0, 0);

    // 3. Get high usage meters (consumption above average)
    const { highUsageMeters } = await this._getHighUsageConsumers(referenceDate, 'daily');

    const meterIds = highUsageMeters.map(meter => meter.meterId);

    // 4. Early return if no high usage meters
    if (meterIds.length === 0) {
      return {
        consumers: [],
        pagination: {
          currentPage: page,
          totalPages: 0,
          totalCount: 0,
          limit,
          hasNextPage: false,
          hasPrevPage: false,
        },
        date: referenceDate.toISOString().split('T')[0],
      };
    }

    // 5. Fetch related data in parallel (performance optimization)
    const meters = await prisma.meters.findMany({
      where: { id: { in: meterIds } },
      select: {
        id: true,
        serialNumber: true,
        locationId: true,
        consumption_source: true,
      },
    });

    const locationIds = meters.map(m => m.locationId).filter(Boolean);

    // Parallelize independent queries
    const [consumers, { locationMap, parentLocationMap }] = await Promise.all([
      prisma.consumers.findMany({
        where: { locationId: { in: locationIds } },
        select: {
          id: true,
          consumerNumber: true,
          uid: true,
          name: true,
          locationId: true,
        },
      }),
      this._getLocationsWithHierarchy(locationIds),
    ]);

    // 6. Create Maps for O(1) lookup performance
    const meterMap = new Map(meters.map(meter => [meter.id, meter]));
    const consumerMap = new Map(consumers.map(consumer => [consumer.locationId, consumer]));
    const consumptionMap = new Map(
      highUsageMeters.map(meter => [meter.meterId, meter.consumption])
    );

    // 7. Enrich data: combine meter, consumer, location, and consumption
    const data = highUsageMeters
      .map(item => {
        const meter = meterMap.get(item.meterId);
        if (!meter) return null;

        const consumer = consumerMap.get(meter.locationId);
        const location = locationMap.get(meter.locationId);
        const parentLocation = location?.parentId
          ? parentLocationMap.get(location.parentId)
          : null;

        return {
          consumerId: consumer?.id,
          consumerNumber: consumer?.consumerNumber || 'N/A',
          uid: consumer?.uid || 'N/A',
          name: consumer?.name || 'N/A',
          meterSerialNumber: meter.serialNumber,
          meterId: item.meterId,
          consumption: consumptionMap.get(item.meterId) || 0,
          consumption_source: meter.consumption_source,
          location: location
            ? {
                id: location.id,
                name: location.name,
                code: location.code,
                type: location.location_types?.name || 'N/A',
              }
            : null,
          parentLocation: parentLocation
            ? {
                id: parentLocation.id,
                name: parentLocation.name,
                code: parentLocation.code,
                type: parentLocation.location_types?.name || 'N/A',
              }
            : null,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.consumption - a.consumption); // Sort by consumption descending

    // 7.5. Apply search filter if provided
    let filteredData = data;
    if (search && search.trim()) {
      const searchTerm = search.trim().toLowerCase();
      filteredData = data.filter(item => {
        const consumerNumber = (item.consumerNumber || '').toLowerCase();
        const name = (item.name || '').toLowerCase();
        const uid = (item.uid || '').toLowerCase();
        const meterSerialNumber = (item.meterSerialNumber || '').toLowerCase();
        const locationName = item.location?.name?.toLowerCase() || '';
        const parentLocationName = item.parentLocation?.name?.toLowerCase() || '';
        const locationHierarchy = this._formatLocationHierarchy(item.location, item.parentLocation).toLowerCase();

        return (
          consumerNumber.includes(searchTerm) ||
          name.includes(searchTerm) ||
          uid.includes(searchTerm) ||
          meterSerialNumber.includes(searchTerm) ||
          locationName.includes(searchTerm) ||
          parentLocationName.includes(searchTerm) ||
          locationHierarchy.includes(searchTerm)
        );
      });
    }

    // 8. Paginate results
    const totalCount = filteredData.length;
    const paginatedData = filteredData.slice(skip, skip + limit);

    // 9. Format data for response
    const formattedData = paginatedData.map((item, index) => {
      const consumptionFieldName = this._getConsumptionFieldName(item.consumption_source);
      const locationHierarchy = this._formatLocationHierarchy(item.location, item.parentLocation);

      return {
        'Sl.No': skip + index + 1,
        'Consumer Number': item.consumerNumber,
        UID: item.uid,
        'Consumer Name': item.name,
        'Meter SI No': item.meterSerialNumber,
        Location: locationHierarchy,
        [consumptionFieldName]: item.consumption.toFixed(3),
      };
    });

    // 10. Return formatted response
    const dateStr = referenceDate.toISOString().split('T')[0];

    return {
      consumers: formattedData,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCount / limit),
        totalCount,
        limit,
        hasNextPage: page < Math.ceil(totalCount / limit),
        hasPrevPage: page > 1,
      },
      date: dateStr,
    };
  }
}

export default DashboardDB;
