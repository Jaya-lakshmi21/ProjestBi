import prisma from '../config/prisma.js';
import { getServices } from '../services/index.js';
import PaginationService from '../utils/Pagination.js';
import {
  DTR_CURRENT_THRESHOLDS,
  DTR_TIME_WINDOWS,
  DTR_VOLTAGE_THRESHOLDS,
  calculateCapacityThresholds,
  calculatePercentage,
  convertUTCToLocal,
  formatDateIndian,
  formatSecondsToTime,
  getCommunicationStatus,
  getDateInYMDFormat,
  getStartEndOfDay,
} from '../utils/utils.js';
import MeterDB from './MeterDB.js';

class DTRDB {
  static getTodayDateRange() {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    return { today, startOfDay, endOfDay };
  }

  static addSerialNumbers(data, skip) {
    return data.map((item, index) => ({
      slNo: skip + index + 1,
      ...item,
    }));
  }

  static applyGenericSearchFilter(items, search, fields) {
    if (!search) return items;
    const lowerSearch = search.toLowerCase();
    return items.filter(item =>
      fields.some(field => {
        const value = field.split('.').reduce((obj, key) => obj?.[key], item);
        return value?.toString().toLowerCase().includes(lowerSearch);
      })
    );
  }

  static async getMeterIdsForDTR(dtrId) {
    const meters = await prisma.meters.findMany({
      where: { dtrId },
      select: { id: true },
    });
    return meters.map(meter => meter.id);
  }

  static async calculateDailyConsumption(
    meterIds,
    targetDate = new Date(),
    useDirectFields = false
  ) {
    if (!useDirectFields) {
      // Use ConsumptionService for consumption graphs
      const services = getServices();
      const consumptionService = services.consumption;

      const yesterday = new Date(targetDate);
      yesterday.setDate(yesterday.getDate() - 1);

      const yesterdayStr = getDateInYMDFormat(yesterday);
      const targetDateStr = getDateInYMDFormat(targetDate);

      const result = await consumptionService.calculate(yesterdayStr, targetDateStr, meterIds);

      const todayMap = new Map();
      const yesterdayMap = new Map();
      let totalKwh = result.totalConsumption;
      let totalKvah = result.totalConsumption;
      let totalKvarh = 0;

      result.meters.forEach(meter => {
        todayMap.set(meter.meterId, {
          meterId: meter.meterId,
          kWh_I: meter.lastReading,
          kVAh_I: meter.lastReading,
          kVArh_Ld_I: 0,
          kVArh_Lg_I: 0,
        });
        yesterdayMap.set(meter.meterId, {
          meterId: meter.meterId,
          kWh_I: meter.firstReading,
          kVAh_I: meter.firstReading,
          kVArh_Ld_I: 0,
          kVArh_Lg_I: 0,
        });
      });

      return { totalKwh, totalKvah, totalKvarh, todayMap, yesterdayMap };
    }

    // Direct calculation using kWh_I and kVAh_I for stats methods
    const { startOfDay, endOfDay } = getStartEndOfDay(targetDate);

    const yesterday = new Date(targetDate);
    yesterday.setDate(yesterday.getDate() - 1);
    const { startOfDay: startOfYesterday, endOfDay: endOfYesterday } = getStartEndOfDay(yesterday);

    const [todayReadings, yesterdayReadings] = await Promise.all([
      prisma.snapshot_data.findMany({
        where: {
          meterId: { in: meterIds },
          snapshot_Time: { gte: startOfDay, lt: endOfDay },
        },
        select: {
          meterId: true,
          kWh_I: true,
          kVAh_I: true,
          kVArh_Ld_I: true,
          kVArh_Lg_I: true,
        },
        orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'desc' }],
      }),
      prisma.snapshot_data.findMany({
        where: {
          meterId: { in: meterIds },
          snapshot_Time: { gte: startOfYesterday, lt: endOfYesterday },
        },
        select: {
          meterId: true,
          kWh_I: true,
          kVAh_I: true,
          kVArh_Ld_I: true,
          kVArh_Lg_I: true,
        },
        orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'desc' }],
      }),
    ]);

    const todayMap = new Map();
    const yesterdayMap = new Map();
    todayReadings.forEach(r => {
      if (!todayMap.has(r.meterId)) todayMap.set(r.meterId, r);
    });
    yesterdayReadings.forEach(r => {
      if (!yesterdayMap.has(r.meterId)) yesterdayMap.set(r.meterId, r);
    });

    let totalKwh = 0;
    let totalKvah = 0;
    let totalKvarh = 0;

    for (const meterId of meterIds) {
      const tr = todayMap.get(meterId);
      const yr = yesterdayMap.get(meterId);
      if (tr && yr) {
        const kwh = (parseFloat(tr.kWh_I) || 0) - (parseFloat(yr.kWh_I) || 0);
        const kvah = (parseFloat(tr.kVAh_I) || 0) - (parseFloat(yr.kVAh_I) || 0);
        const kvarhLd = (parseFloat(tr.kVArh_Ld_I) || 0) - (parseFloat(yr.kVArh_Ld_I) || 0);
        const kvarhLg = (parseFloat(tr.kVArh_Lg_I) || 0) - (parseFloat(yr.kVArh_Lg_I) || 0);

        if (kwh > 0) totalKwh += kwh;
        if (kvah > 0) totalKvah += kvah;
        const kvarh = kvarhLd + kvarhLg;
        if (kvarh > 0) totalKvarh += kvarh;
      }
    }

    return { totalKwh, totalKvah, totalKvarh, todayMap, yesterdayMap };
  }

  static async calculateMonthlyConsumption(
    meterIds,
    monthDate = new Date(),
    useDirectFields = false
  ) {
    if (!useDirectFields) {
      // Use ConsumptionService for consumption graphs
      const services = getServices();
      const consumptionService = services.consumption;

      const currentYear = monthDate.getFullYear();
      const currentMonth = monthDate.getMonth();

      const startDate = new Date(currentYear, currentMonth, 1);
      const endDate = new Date(currentYear, currentMonth + 1, 0);

      const startDateStr = getDateInYMDFormat(startDate);
      const endDateStr = getDateInYMDFormat(endDate);

      const result = await consumptionService.calculate(startDateStr, endDateStr, meterIds);

      return {
        totalKwh: result.totalConsumption,
        totalKvah: result.totalConsumption,
      };
    }

    // Direct calculation using kWh_I and kVAh_I for stats methods
    const currentYear = monthDate.getFullYear();
    const currentMonth = monthDate.getMonth();

    const currentMonthFirstDay = new Date(Date.UTC(currentYear, currentMonth, 1));
    const currentMonthFirstDayEnd = new Date(Date.UTC(currentYear, currentMonth, 2));
    const nextMonthFirstDay = new Date(Date.UTC(currentYear, currentMonth + 1, 1));
    const nextMonthFirstDayEnd = new Date(Date.UTC(currentYear, currentMonth + 1, 2));

    const [currentMonthFirstReadings, nextMonthFirstReadings] = await Promise.all([
      prisma.billing_data.findMany({
        where: {
          meter_id: { in: meterIds.map(id => id.toString()) },
          bill_date: { gte: currentMonthFirstDay, lt: currentMonthFirstDayEnd },
        },
        select: {
          meter_id: true,
          import_kwh_total: true,
          import_kvah_total: true,
          bill_date: true,
        },
        orderBy: [{ meter_id: 'asc' }, { bill_date: 'asc' }],
      }),
      prisma.billing_data.findMany({
        where: {
          meter_id: { in: meterIds.map(id => id.toString()) },
          bill_date: { gte: nextMonthFirstDay, lt: nextMonthFirstDayEnd },
        },
        select: {
          meter_id: true,
          import_kwh_total: true,
          import_kvah_total: true,
          bill_date: true,
        },
        orderBy: [{ meter_id: 'asc' }, { bill_date: 'asc' }],
      }),
    ]);

    let latestReadings = nextMonthFirstReadings;
    if (nextMonthFirstReadings.length === 0) {
      const currentMonthEnd = new Date(Date.UTC(currentYear, currentMonth + 1, 1));
      latestReadings = await prisma.billing_data.findMany({
        where: {
          meter_id: { in: meterIds.map(id => id.toString()) },
          bill_date: { gte: currentMonthFirstDay, lt: currentMonthEnd },
        },
        select: {
          meter_id: true,
          import_kwh_total: true,
          import_kvah_total: true,
          bill_date: true,
        },
        orderBy: [{ meter_id: 'asc' }, { bill_date: 'desc' }],
      });
    }

    const filteredCurrentMonthReadings = currentMonthFirstReadings.filter(reading => {
      const readingDate = new Date(reading.bill_date);
      return (
        readingDate.getDate() === 1 &&
        readingDate.getMonth() === monthDate.getMonth() &&
        readingDate.getFullYear() === monthDate.getFullYear()
      );
    });

    const currentMonthMap = new Map();
    const latestMap = new Map();
    filteredCurrentMonthReadings.forEach(r => {
      if (!currentMonthMap.has(r.meter_id)) currentMonthMap.set(r.meter_id, r);
    });
    latestReadings.forEach(r => {
      if (!latestMap.has(r.meter_id)) latestMap.set(r.meter_id, r);
    });

    let totalKwh = 0;
    let totalKvah = 0;

    for (const meterId of meterIds) {
      const meterIdStr = meterId.toString();
      const currentReading = currentMonthMap.get(meterIdStr);
      const latestReading = latestMap.get(meterIdStr);

      if (currentReading && latestReading) {
        const currentKwh = parseFloat(currentReading.import_kwh_total) || 0;
        const latestKwh = parseFloat(latestReading.import_kwh_total) || 0;
        const currentKvah = parseFloat(currentReading.import_kvah_total) || 0;
        const latestKvah = parseFloat(latestReading.import_kvah_total) || 0;

        const kwhConsumption = latestKwh - currentKwh;
        const kvahConsumption = latestKvah - currentKvah;

        totalKwh += kwhConsumption > 0 ? kwhConsumption : 0;
        totalKvah += kvahConsumption > 0 ? kvahConsumption : 0;
      }
    }

    return { totalKwh, totalKvah };
  }

  static async getDTRTable({ page = 1, pageSize = 20, search = '', status, locationId } = {}) {
    const skip = PaginationService.calculateSkip(page, pageSize);
    const where = {};

    if (search) {
      where.OR = [
        { dtrNumber: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
        { manufacturer: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status) {
      where.status = status;
    }
    if (locationId) {
      where.locationId = locationId;
    }

    const [total, data] = await Promise.all([
      prisma.dtrs.count({ where }),
      prisma.dtrs.findMany({
        where,
        include: {
          locations: {
            select: {
              id: true,
              name: true,
              code: true,
              latitude: true,
              longitude: true,
              address: true,
              pincode: true,
              location_types: {
                select: {
                  name: true,
                  level: true,
                },
              },
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const dtrsWithFeedersCount = await Promise.all(
      data.map(async dtr => {
        const feedersCount = await prisma.meters.count({
          where: { dtrId: dtr.id },
        });

        const meters = await prisma.meters.findMany({
          where: { dtrId: dtr.id },
          select: { id: true },
        });

        let lastCommunication = null;
        let latestTamperEvent = null;

        if (meters.length > 0) {
          const meterIds = meters.map(meter => meter.id);

          const latestReading = await prisma.meter_readings.findFirst({
            where: { meterId: { in: meterIds } },
            orderBy: { readingDate: 'desc' },
            select: { readingDate: true },
          });

          if (latestReading?.readingDate) {
            lastCommunication = latestReading.readingDate.toISOString();
          }

          const latestTamper = await prisma.tamper_events.findFirst({
            where: {
              meterId: { in: meterIds },
            },
            include: {
              tamper_code_desc: {
                select: {
                  tamperCode: true,
                  tamperDesc: true,
                },
              },
            },
            orderBy: { tamperDatetime: 'desc' },
          });

          if (latestTamper) {
            latestTamperEvent = {
              tamperCode: latestTamper.tamperType,
              tamperTypeDescription:
                latestTamper.tamper_code_desc?.tamperDesc || `Type ${latestTamper.tamperType}`,
              tamperDatetime: latestTamper.tamperDatetime,
              tamperStatus: latestTamper.tamperStatus,
              isProcessed: latestTamper.isProcessed,
            };
          }
        }

        return {
          ...dtr,
          feedersCount,
          lastCommunication,
          latestTamperEvent,
        };
      })
    );

    return {
      data: dtrsWithFeedersCount,
      total,
      page,
      pageSize,
    };
  }

  static async updateDTRStatus(dtrId, status) {
    try {
      const dtr = await this.resolveDTRId(dtrId);
      if (!dtr) {
        throw new Error('DTR not found');
      }

      const validStatuses = ['ACTIVE', 'INACTIVE'];
      if (!validStatuses.includes(status.toUpperCase())) {
        throw new Error(`Invalid status. Must be either ACTIVE or INACTIVE`);
      }

      const updatedDTR = await prisma.dtrs.update({
        where: { id: dtr.id },
        data: {
          status: status.toUpperCase(),
          updatedAt: new Date(),
        },
        include: {
          locations: {
            select: {
              id: true,
              name: true,
              code: true,
              latitude: true,
              longitude: true,
              address: true,
              pincode: true,
              location_types: {
                select: {
                  name: true,
                  level: true,
                },
              },
            },
          },
        },
      });

      return {
        success: true,
        data: updatedDTR,
        message: `DTR status updated to ${status.toUpperCase()} successfully`,
      };
    } catch (error) {
      console.error('Error updating DTR status:', error);
      return {
        success: false,
        message: error.message || 'Failed to update DTR status',
        error: error.message,
      };
    }
  }

  static async resolveDTRId(dtrId) {
    if (!dtrId && dtrId !== 0) {
      throw new Error('DTR ID is required');
    }

    const parsedId = parseInt(dtrId);
    const isNumeric = !isNaN(parsedId) && parsedId > 0;
    const searchStr = dtrId.toString();

    // Single query with OR conditions
    const dtr = await prisma.dtrs.findFirst({
      where: {
        OR: [
          ...(isNumeric ? [{ id: parsedId }] : []),
          { dtrNumber: searchStr },
          { dtrNumber: { endsWith: searchStr } },
          { dtrNumber: { contains: searchStr } },
        ],
      },
    });

    if (!dtr) {
      throw new Error(`DTR not found with ID or number: ${dtrId}`);
    }

    return dtr;
  }

  static async getFeedersForDTR(dtrId) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);

      const feedersRaw = await prisma.meters.findMany({
        where: { dtrId: dtr.id },
        select: {
          id: true,
          meterNumber: true,
          serialNumber: true,
          manufacturer: true,
          model: true,
          type: true,
          phase: true,
          status: true,
          locationId: true,
        },
      });

      const locationIds = [...new Set(feedersRaw.map(f => f.locationId).filter(Boolean))];

      const hierarchies = await this.buildLocationHierarchyBatch(locationIds);

      const locations = await prisma.locations.findMany({
        where: { id: { in: locationIds } },
        select: {
          id: true,
          name: true,
          code: true,
          latitude: true,
          longitude: true,
          address: true,
          locationTypeId: true,
          parentId: true,
          location_types: {
            select: {
              name: true,
              level: true,
            },
          },
        },
      });

      const locationMap = Object.fromEntries(
        locations.map(loc => [
          loc.id,
          {
            ...loc,
            hierarchy: hierarchies[loc.id] || [],
          },
        ])
      );

      const feeders = feedersRaw.map(f => ({
        ...f,
        location: locationMap[f.locationId] || null,
      }));

      const meterIds = feedersRaw.map(f => f.id);
      let lastCommunication = null;

      if (meterIds.length > 0) {
        const latestReading = await prisma.meter_readings.findFirst({
          where: { meterId: { in: meterIds } },
          orderBy: { readingDate: 'desc' },
          select: { readingDate: true },
        });

        if (latestReading?.readingDate) {
          lastCommunication = latestReading.readingDate.toISOString();
        }
      }

      return {
        dtr: {
          id: dtr.id,
          dtrNumber: dtr.dtrNumber,
          serialNumber: dtr.serialNumber,
          manufacturer: dtr.manufacturer,
          model: dtr.model,
          capacity: dtr.capacity,
          loadPercentage: dtr.loadPercentage,
          status: dtr.status,
          lastCommunication: lastCommunication,
        },
        feeders: feeders,
      };
    } catch (error) {
      console.error(`Error fetching feeders for DTR ${dtrId}:`, error);
      throw error;
    }
  }

  static async getDTRAlerts(locationId = null) {
    try {
      const where = {};

      if (locationId) {
        where.meters = {
          dtrs: {
            locationId: locationId,
          },
        };
      }

      const alerts = await prisma.tamper_events.findMany({
        where,
        include: {
          meters: {
            include: {
              dtrs: {
                include: {
                  locations: true,
                },
              },
            },
          },
        },
        orderBy: { tamperDatetime: 'desc' },
      });

      const transformedAlerts = await Promise.all(
        alerts.map(async alert => {
          const tamperDesc = await this.getTamperDescription(alert.tamperType);
          return {
            id: alert.id,
            type: 'Tamper Event',
            abnormalitytype: tamperDesc,
            createdat: alert.tamperDatetime,
            status: alert.tamperStatus === 0 ? 'active' : 'resolved',
            dtrnumber: alert.meters?.dtrs?.dtrNumber || 'N/A',
            meternumber: alert.meters?.meterNumber || 'N/A',
            message: `Tamper event detected: ${tamperDesc}`,
            meters: alert.meters,
          };
        })
      );

      return transformedAlerts;
    } catch (error) {
      console.error('Error fetching DTR alerts:', error);
      throw error;
    }
  }

  static async getDTRAlertsTrends(locationId = null, timeRange = 'monthly') {
    try {
      const today = new Date();
      const periods = this.generateTrendPeriods(today, timeRange);
      const dateFilter = this.getDateFilterForTimeRange(today, timeRange);

      let whereClause = {};
      if (locationId) {
        whereClause.meters = {
          dtrs: { locationId: locationId },
        };
      }

      whereClause = { ...whereClause, ...dateFilter };

      const notifications = await prisma.tamper_events.findMany({
        where: whereClause,
        select: { tamperType: true, tamperDatetime: true },
      });

      const uniqueTamperTypes = [...new Set(notifications.map(n => n.tamperType))];
      const tamperTypeMap = new Map();

      for (const tamperType of uniqueTamperTypes) {
        const description = await this.getTamperDescription(tamperType);
        tamperTypeMap.set(tamperType, description);
      }

      const alertTypes = [
        ...new Set(
          notifications
            .map(n => this.cleanAlertType(tamperTypeMap.get(n.tamperType)))
            .filter(Boolean)
        ),
      ];

      const trendsData = periods.map(periodData => {
        const periodNotifications = this.filterNotificationsByPeriod(
          notifications,
          periodData.period,
          timeRange
        );

        const result = { period: periodData.period };
        alertTypes.forEach(alertType => {
          const count = periodNotifications.filter(notification => {
            const rawType = tamperTypeMap.get(notification.tamperType);
            if (!rawType) return false;
            return this.cleanAlertType(rawType) === alertType;
          }).length;

          result[alertType.toLowerCase().replace(/\s+/g, '_') + '_count'] = count;
        });

        return result;
      });

      return this.fillMissingPeriodsWithZeros(periods, trendsData, alertTypes);
    } catch (error) {
      console.error('Error fetching DTR alerts trends:', error);
      throw error;
    }
  }

  static generateTrendPeriods(today, timeRange) {
    const periods = [];

    if (timeRange === 'daily') {
      for (let i = 29; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        periods.push({ period: getDateInYMDFormat(date) });
      }
    } else if (timeRange === 'weekly') {
      for (let i = 3; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i * 7);
        const startOfWeek = new Date(date);
        startOfWeek.setDate(date.getDate() - date.getDay() + 1);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        periods.push({
          period: `${getDateInYMDFormat(startOfWeek)} - ${getDateInYMDFormat(endOfWeek)}`,
        });
      }
    } else {
      for (let i = 11; i >= 0; i--) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
        periods.push({ period: this.formatDateYM(date) });
      }
    }

    return periods;
  }

  static formatDateYM(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  static getDateFilterForTimeRange(now, timeRange) {
    const timeRangeConfig = {
      daily: 30,
      weekly: 28,
      monthly: 12,
    };

    const daysOrMonths = timeRangeConfig[timeRange] || 12;
    const startDate = new Date(now);

    if (timeRange === 'monthly') {
      startDate.setMonth(now.getMonth() - daysOrMonths);
    } else {
      startDate.setDate(now.getDate() - daysOrMonths);
    }

    return {
      tamperDatetime: { gte: startDate, lte: now },
    };
  }

  static cleanAlertType(alertType) {
    if (!alertType) return null;

    let cleaned = alertType
      .replace(/^HT\s+Fuse\s+Blown\s*\([^)]+\)/i, 'HT Fuse Blown')
      .replace(/^\s+|\s+$/g, '')
      .replace(/^,\s*/, '')
      .replace(/,\s*$/, '');

    return cleaned && cleaned.trim() !== '' ? cleaned : 'Abnormality Detected';
  }

  static filterNotificationsByPeriod(notifications, period, timeRange) {
    return notifications.filter(notification => {
      if (!notification.tamperDatetime) return false;

      const notificationDate = new Date(notification.tamperDatetime);

      if (timeRange === 'daily') {
        return getDateInYMDFormat(notificationDate) === period;
      } else if (timeRange === 'weekly') {
        const startOfWeek = new Date(notificationDate);
        startOfWeek.setDate(notificationDate.getDate() - notificationDate.getDay() + 1);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        const weekRange = `${getDateInYMDFormat(startOfWeek)} - ${getDateInYMDFormat(endOfWeek)}`;
        return weekRange === period;
      } else {
        return this.formatDateYM(notificationDate) === period;
      }
    });
  }

  static fillMissingPeriodsWithZeros(periods, trendsData, alertTypes) {
    return periods.map(periodData => {
      const existingData = trendsData.find(td => td.period === periodData.period);
      if (existingData) return existingData;

      const result = { period: periodData.period };
      alertTypes.forEach(alertType => {
        result[alertType.toLowerCase().replace(/\s+/g, '_') + '_count'] = 0;
      });
      return result;
    });
  }

  static async getDTRsByHierarchyId(hierarchyId) {
    try {
      const getAllLocationIds = async locationId => {
        const locationIds = [locationId];

        const getChildLocations = async parentId => {
          const children = await prisma.locations.findMany({
            where: { parentId: parentId },
            select: { id: true },
          });

          for (const child of children) {
            locationIds.push(child.id);
            await getChildLocations(child.id);
          }
        };

        await getChildLocations(locationId);
        return locationIds;
      };

      const locationIds = await getAllLocationIds(hierarchyId);

      const dtrs = await prisma.dtrs.findMany({
        where: {
          locationId: { in: locationIds },
        },
        select: { id: true },
      });

      return dtrs.map(dtr => dtr.id);
    } catch (error) {
      console.error('Error fetching DTRs by hierarchy ID:', error);
      throw error;
    }
  }

  static async getMetersByHierarchyId(hierarchyId) {
    try {
      const getAllLocationIds = async locationId => {
        const locationIds = [locationId];

        const getChildLocations = async parentId => {
          const children = await prisma.locations.findMany({
            where: { parentId: parentId },
            select: { id: true },
          });

          for (const child of children) {
            locationIds.push(child.id);
            await getChildLocations(child.id);
          }
        };

        await getChildLocations(locationId);
        return locationIds;
      };

      const locationIds = await getAllLocationIds(hierarchyId);

      const meters = await prisma.meters.findMany({
        where: {
          locationId: { in: locationIds },
        },
        select: { id: true },
      });

      return meters.map(meter => meter.id);
    } catch (error) {
      console.error('Error fetching meters by hierarchy ID:', error);
      throw error;
    }
  }

  static async getConsolidatedDTRStats(locationId = null, hierarchyid = null) {
    try {
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);

      const dtrWhere = {};
      if (locationId) {
        dtrWhere.locationId = locationId;
      } else if (hierarchyid) {
        const dtrs = await DTRDB.getDTRsByHierarchyId(hierarchyid);
        dtrWhere.id = { in: dtrs };
      }
      const totalDTRs = await prisma.dtrs.count({ where: dtrWhere });

      let dtrIds = null;
      if (locationId || hierarchyid) {
        const dtrsInLocation = await prisma.dtrs.findMany({
          where: dtrWhere,
          select: { id: true },
        });
        dtrIds = dtrsInLocation.map(d => d.id);
      }

      let totalLTFeeders;
      if (locationId || (hierarchyid && dtrIds.length > 0)) {
        totalLTFeeders = await prisma.meters.count({
          where: { dtrId: { in: dtrIds } },
        });
      } else {
        totalLTFeeders = await prisma.meters.count();
      }

      let meterIds;
      if (locationId || (hierarchyid && dtrIds.length > 0)) {
        meterIds = (
          await prisma.meters.findMany({
            where: { dtrId: { in: dtrIds } },
            select: { id: true },
          })
        ).map(meter => meter.id);
      } else {
        meterIds = (await prisma.meters.findMany({ select: { id: true } })).map(meter => meter.id);
      }

      const readingsArr = await MeterDB.getLatestReadingsForMeters(meterIds);
      const readingsMap = new Map(readingsArr.map(r => [r.meterId, r]));

      const ltFuseBlown = readingsArr.filter(
        reading =>
          reading && (reading.currentR === 0 || reading.currentY === 0 || reading.currentB === 0)
      ).length;

      const htFuseStats = await DTRDB.getHtFuseBlownStats(meterIds);
      const activeHtFuseBlown = htFuseStats.activeIncidents;
      const htFuseBlownToday = htFuseStats.todayIncidents;

      const totalFuseBlown = ltFuseBlown + activeHtFuseBlown;

      const dtrsWithCapacity = await prisma.dtrs.findMany({
        where: dtrWhere,
        select: {
          id: true,
          capacity: true,
          meters: { select: { id: true } },
        },
      });

      const allMeterIds = dtrsWithCapacity.flatMap(dtr => dtr.meters.map(meter => meter.id));

      const latestReadings = await prisma.meter_readings.findMany({
        where: {
          meterId: { in: allMeterIds },
          readingDate: { gte: startOfDay, lt: endOfDay },
        },
        orderBy: {
          readingDate: 'desc',
        },
        distinct: ['meterId'],
        select: {
          meterId: true,
          mdkva: true,
        },
      });

      const meterKvaMap = new Map(
        latestReadings.map(reading => [reading.meterId, reading.mdkva ?? 0])
      );

      let overloadedDTRs = 0;
      let underloadedDTRs = 0;

      for (const dtr of dtrsWithCapacity) {
        if (!dtr.meters.length || !dtr.capacity) continue;

        const totalKVA = dtr.meters.reduce(
          (sum, meter) => sum + (meterKvaMap.get(meter.id) || 0),
          0
        );
        const thresholds = calculateCapacityThresholds(dtr.capacity);

        if (totalKVA > thresholds.monthlyOverloadThreshold) {
          overloadedDTRs++;
        } else if (totalKVA < thresholds.underloadThreshold) {
          underloadedDTRs++;
        }
      }

      const unbalancedDTRs = dtrsWithCapacity.filter(dtr => {
        if (!dtr.meters.length) return false;
        const dtrMeterIds = dtr.meters.map(meter => meter.id);
        const dtrReadings = dtrMeterIds
          .map(id => readingsMap.get(id))
          .filter(
            reading => reading && reading.neutralcurrent > DTR_CURRENT_THRESHOLDS.NEUTRAL_UNBALANCED
          );
        return dtrReadings.length > 0;
      }).length;

      const powerFailure = await prisma.tamper_code_desc.findFirst({
        where: { tamperDesc: 'Meter Power Fail' },
      });

      let powerFailureFeeders = 0;
      if (powerFailure && meterIds.length > 0) {
        const idList = meterIds.join(',');
        const latestPerMeter = await prisma.$queryRawUnsafe(`
                    SELECT DISTINCT ON ("meterId") "meterId", "tamperStatus", "tamperDatetime"
                    FROM "tamper_events"
                    WHERE "meterId" = ANY(ARRAY[${idList}]::int[])
                      AND "tamperType" = ${powerFailure.tamperCode}
                      AND "tamperDatetime" >= '${startOfDay.toISOString()}'
                      AND "tamperDatetime" < '${endOfDay.toISOString()}'
                    ORDER BY "meterId", "tamperDatetime" DESC
                `);
        powerFailureFeeders = latestPerMeter.filter(row => row.tamperStatus === 0).length;
      }

      let totalKwh = 0,
        totalKvah = 0,
        totalKvarh = 0,
        totalKw = 0,
        totalKva = 0,
        totalKvar = 0;
      let currentDayKwh = 0,
        currentDayKvah = 0,
        currentDayKvarh = 0,
        currentDayKw = 0,
        currentDayKva = 0,
        currentDayKvar = 0;
      let latestKwTimestamp = null,
        latestKvaTimestamp = null;

      if (meterIds.length > 0) {
        const monthlyConsumption = await DTRDB.calculateMonthlyConsumption(meterIds, today, true);
        totalKwh = monthlyConsumption.totalKwh;
        totalKvah = monthlyConsumption.totalKvah;
        totalKvarh = Math.sqrt(Math.max(0, totalKvah * totalKvah - totalKwh * totalKwh));

        const latestMonthlyKwKvaReadings = await prisma.meter_readings.findMany({
          where: {
            meterId: { in: meterIds },
            readingDate: {
              gte: startOfMonth,
              lt: endOfMonth,
            },
          },
          orderBy: [{ meterId: 'asc' }, { readingDate: 'desc' }],
          distinct: ['meterId'],
          select: {
            meterId: true,
            kW: true,
            kVA: true,
            kVAR: true,
            readingDate: true,
          },
        });

        totalKw = latestMonthlyKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kW || 0)),
          0
        );
        totalKva = latestMonthlyKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kVA || 0)),
          0
        );
        totalKvar = latestMonthlyKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kVAR || 0)),
          0
        );

        const dailyConsumption = await DTRDB.calculateDailyConsumption(meterIds, today, true);
        currentDayKwh = dailyConsumption.totalKwh;
        currentDayKvah = dailyConsumption.totalKvah;
        currentDayKvarh = Math.sqrt(
          Math.max(0, currentDayKvah * currentDayKvah - currentDayKwh * currentDayKwh)
        );

        const latestKwKvaReadings = await prisma.meter_readings.findMany({
          where: {
            meterId: { in: meterIds },
            readingDate: {
              gte: startOfDay,
              lt: endOfDay,
            },
          },
          orderBy: [{ meterId: 'asc' }, { readingDate: 'desc' }],
          distinct: ['meterId'],
          select: {
            meterId: true,
            kW: true,
            kVA: true,
            kVAR: true,
            readingDate: true,
          },
        });

        currentDayKw = latestKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kW || 0)),
          0
        );
        currentDayKva = latestKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kVA || 0)),
          0
        );
        currentDayKvar = latestKwKvaReadings.reduce(
          (sum, reading) => sum + Math.abs(Number(reading.kVAR || 0)),
          0
        );

        if (latestKwKvaReadings.length > 0) {
          const latestReading = latestKwKvaReadings.reduce((latest, reading) => {
            if (!latest || new Date(reading.readingDate) > new Date(latest.readingDate)) {
              return reading;
            }
            return latest;
          });

          latestKwTimestamp = latestReading.readingDate;
          latestKvaTimestamp = latestReading.readingDate;
        } else {
          latestKwTimestamp = null;
          latestKvaTimestamp = null;
        }
      }

      const result = {
        row1: {
          totalDtrs: totalDTRs,
          totalLtFeeders: totalLTFeeders,
          totalFuseBlown: totalFuseBlown,
          fuseBlownPercentage: calculatePercentage(totalFuseBlown, totalDTRs),
          overloadedFeeders: overloadedDTRs,
          overloadedPercentage: calculatePercentage(overloadedDTRs, totalLTFeeders),
          underloadedFeeders: underloadedDTRs,
          underloadedPercentage: calculatePercentage(underloadedDTRs, totalLTFeeders),
          ltSideFuseBlown: ltFuseBlown,
          unbalancedDtrs: unbalancedDTRs,
          unbalancedPercentage: calculatePercentage(unbalancedDTRs, totalDTRs),
          powerFailureFeeders: powerFailureFeeders,
          powerFailurePercentage: calculatePercentage(powerFailureFeeders, totalLTFeeders),
          htSideFuseBlown: activeHtFuseBlown,
          htFuseBlownToday: htFuseBlownToday,
        },
        row2: {
          monthly: {
            totalKwh: totalKwh.toFixed(2),
            totalKvah: totalKvah.toFixed(2),
            totalKvarh: totalKvarh.toFixed(2),
            totalKw: totalKw.toFixed(2),
            totalKva: totalKva.toFixed(2),
            totalKvar: totalKvar.toFixed(2),
          },
          currentDay: {
            totalKwh: currentDayKwh.toFixed(2),
            totalKvah: currentDayKvah.toFixed(2),
            totalKvarh: currentDayKvarh.toFixed(2),
            totalKw: currentDayKw.toFixed(2),
            totalKva: currentDayKva.toFixed(2),
            totalKvar: currentDayKvar.toFixed(2),
            latestKwTimestamp: latestKwTimestamp,
            latestKvaTimestamp: latestKvaTimestamp,
          },
        },
      };

      return result;
    } catch (error) {
      console.error('Error fetching consolidated DTR stats:', error);
      throw error;
    }
  }

  static async getMaxMdkvaForAllPeriods(meterIds, periods, dtrCapacity) {
    if (!meterIds || meterIds.length === 0 || periods.length === 0) {
      return Object.fromEntries(periods.map(p => [p.name, { maxKva: 0, capacityUsage: 0 }]));
    }

    const minStart = new Date(Math.min(...periods.map(p => p.start.getTime())));
    const maxEnd = new Date(Math.max(...periods.map(p => p.end.getTime())));

    const allReadings = await prisma.meter_readings.findMany({
      where: {
        meterId: { in: meterIds },
        readingDate: { gte: minStart, lte: maxEnd },
      },
      select: {
        meterId: true,
        mdkva: true,
        readingDate: true,
      },
      orderBy: { readingDate: 'asc' },
    });

    const results = {};

    for (const period of periods) {
      const periodReadings = allReadings.filter(
        r => r.readingDate >= period.start && r.readingDate <= period.end
      );

      const maxPerMeter = {};
      periodReadings.forEach(reading => {
        if (!maxPerMeter[reading.meterId] || (reading.mdkva || 0) > maxPerMeter[reading.meterId]) {
          maxPerMeter[reading.meterId] = reading.mdkva || 0;
        }
      });

      const maxKva = Object.values(maxPerMeter).reduce((sum, val) => sum + val, 0);
      const capacityUsage = dtrCapacity ? (maxKva / dtrCapacity) * 100 : 0;

      results[period.name] = { maxKva, capacityUsage };
    }

    return results;
  }

  static async getFeederStats(dtrId) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);
      if (!dtr) throw new Error('DTR not found');
      const meters = await prisma.meters.findMany({
        where: { dtrId: dtr.id },
        select: { id: true },
      });
      const meterIds = meters.map(meter => meter.id);
      const totalLTFeeders = meterIds.length;

      const latestReadings = await MeterDB.getLatestReadingsForMeters(meterIds);

      const today = new Date();
      const dailyConsumption = await DTRDB.calculateDailyConsumption(meterIds, today, true);
      const totalKWh = dailyConsumption.totalKwh;
      const totalKVAh = dailyConsumption.totalKvah;
      const totalKVARh = dailyConsumption.totalKvarh;

      let totalKW = 0;
      let totalKVAR = 0;
      latestReadings.forEach(reading => {
        totalKW += Math.abs(Number(reading.kW || 0));
        totalKVAR += Math.abs(Number(reading.kVAR || 0));
      });

      const totalKVA = Math.sqrt(Math.pow(totalKW, 2) + Math.pow(totalKVAR, 2));

      const ltFuseBlown = latestReadings.filter(
        reading => reading.currentR === 0 || reading.currentY === 0 || reading.currentB === 0
      ).length;

      const unbalancedLTFeeders = latestReadings.filter(
        reading => reading.currentB !== null && reading.currentB > 15
      ).length;

      const startOfMonth = new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1, 0, 0, 0));
      const endOfMonth = new Date(
        Date.UTC(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59)
      );

      const startOfYear = new Date(Date.UTC(today.getFullYear(), 0, 1, 0, 0, 0));
      const endOfYear = new Date(Date.UTC(today.getFullYear(), 11, 31, 23, 59, 59));

      const todayForStatus = new Date();
      const startOfDayForStatus = new Date(
        todayForStatus.getFullYear(),
        todayForStatus.getMonth(),
        todayForStatus.getDate()
      );
      const endOfDayForStatus = new Date(
        todayForStatus.getFullYear(),
        todayForStatus.getMonth(),
        todayForStatus.getDate() + 1
      );

      const firstReading = await prisma.meter_readings.findFirst({
        where: { meterId: { in: meterIds } },
        orderBy: { readingDate: 'asc' },
        select: { readingDate: true },
      });

      const startOfLifetime = firstReading ? firstReading.readingDate : startOfYear;
      const endOfLifetime = todayForStatus;

      const allPeriodResults = await this.getMaxMdkvaForAllPeriods(
        meterIds,
        [
          { name: 'monthly', start: startOfMonth, end: endOfMonth },
          { name: 'yearly', start: startOfYear, end: endOfYear },
          { name: 'lifetime', start: startOfLifetime, end: endOfLifetime },
          { name: 'daily', start: startOfDayForStatus, end: endOfDayForStatus },
        ],
        dtr.capacity
      );

      const monthlyResult = allPeriodResults.monthly;
      const yearlyResult = allPeriodResults.yearly;
      const lifetimeResult = allPeriodResults.lifetime;
      const dailyResult = allPeriodResults.daily;

      const totalKvaForToday = dailyResult.maxKva;
      const thresholds = calculateCapacityThresholds(dtr.capacity || 0);
      const dailyCapacityUsage = dailyResult.capacityUsage;

      const totalInstantKva = latestReadings.reduce((sum, reading) => sum + (reading.kVA || 0), 0);

      const instantCapacityUsage = dtr.capacity ? (totalInstantKva / dtr.capacity) * 100 : 0;

      let status = 'Normal';
      if (dtr.capacity) {
        if (totalKvaForToday > thresholds.overloadThreshold) status = 'Over Load';
        else if (totalKvaForToday < thresholds.underloadThreshold) status = 'Under Load';
      }

      const lastReading = latestReadings.reduce((previousReading, currentReading) => {
        return !previousReading ||
          new Date(currentReading.readingDate) > new Date(previousReading.readingDate)
          ? currentReading
          : previousReading;
      }, null);
      const lastCommunication = lastReading
        ? new Date(lastReading.readingDate).toISOString()
        : null;

      const ids = meterIds.join(',');
      const tamperEvents = await prisma.$queryRawUnsafe(`
    SELECT "meterId", "tamperDatetime", "tamperStatus"
    FROM "tamper_events"
    WHERE "meterId" = ANY(ARRAY[${ids}]::int[])
      AND "tamperType" = 13
    ORDER BY "meterId", "tamperDatetime"
  `);

      const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      let totalPowerOffSeconds = 0;

      const eventsByMeter = {};
      tamperEvents.forEach(event => {
        if (!eventsByMeter[event.meterId]) eventsByMeter[event.meterId] = [];
        eventsByMeter[event.meterId].push(event);
      });

      Object.values(eventsByMeter).forEach(meterEvents => {
        let lastOffTime = null;

        meterEvents.forEach(event => {
          const eventTime = new Date(event.tamperDatetime);

          if (event.tamperStatus === 0) {
            lastOffTime = eventTime < dayStart ? dayStart : eventTime;
          } else if (event.tamperStatus === 1 && lastOffTime) {
            const offEndTime = eventTime > dayEnd ? dayEnd : eventTime;
            if (offEndTime > lastOffTime) {
              totalPowerOffSeconds += (offEndTime - lastOffTime) / 1000;
            }
            lastOffTime = null;
          }
        });

        if (lastOffTime && lastOffTime < dayEnd) {
          totalPowerOffSeconds += (dayEnd - lastOffTime) / 1000;
        }
      });

      const totalSecondsInDay = 24 * 60 * 60;
      const totalPowerOnSeconds = totalSecondsInDay - totalPowerOffSeconds;

      const powerOnHours = formatSecondsToTime(totalPowerOnSeconds);
      const powerOffHours = formatSecondsToTime(totalPowerOffSeconds);
      return {
        totalLTFeeders,
        totalKW,
        totalKVA,
        totalKWh,
        totalKVAh,
        totalKVARh,
        ltFuseBlown,
        unbalancedLTFeeders,
        status,
        powerOnHours,
        powerOffHours,
        lastCommunication,
        dailyCapacityUsage: Number(dailyCapacityUsage.toFixed(2)),
        dailyPeakKVA: Number(totalKvaForToday.toFixed(2)),
        monthlyCapacityUsage: Number(monthlyResult.capacityUsage.toFixed(2)),
        monthlyPeakKVA: Number(monthlyResult.maxKva.toFixed(2)),
        yearlyCapacityUsage: Number(yearlyResult.capacityUsage.toFixed(2)),
        yearlyPeakKVA: Number(yearlyResult.maxKva.toFixed(2)),
        lifetimeCapacityUsage: Number(lifetimeResult.capacityUsage.toFixed(2)),
        lifetimePeakKVA: Number(lifetimeResult.maxKva.toFixed(2)),
        instantCapacityUsage: Number(instantCapacityUsage.toFixed(2)),
        instantKVA: Number(totalInstantKva.toFixed(2)),
      };
    } catch (error) {
      console.error('Error fetching feeder stats:', error);
      throw error;
    }
  }

  static async getInstantaneousStats(dtrId, meterIdentifier = null) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);
      if (!dtr) throw new Error('DTR not found');

      const meterIds = await this.resolveMeterIds(dtr.id, meterIdentifier);

      const latestReadings = await MeterDB.getLatestReadingsForMeters(meterIds);

      const mostRecentReading = latestReadings.reduce(
        (latest, current) =>
          new Date(current.readingDate) > new Date(latest.readingDate) ? current : latest,
        latestReadings[0]
      );

      const formattedLastCommDate = latestCommDate ? new Date(latestCommDate).toISOString() : null;

      return {
        rphVolt: this.formatValue(mostRecentReading.voltageR),
        yphVolt: this.formatValue(mostRecentReading.voltageY),
        bphVolt: this.formatValue(mostRecentReading.voltageB),
        instantKVA: this.formatValue(mostRecentReading.kVA),
        mdKVA: this.formatValue(mostRecentReading.mdkva),
        rphCurr: this.formatValue(mostRecentReading.currentR),
        yphCurr: this.formatValue(mostRecentReading.currentY),
        bphCurr: this.formatValue(mostRecentReading.currentB),
        neutralCurrent: this.formatValue(mostRecentReading.neutralcurrent),
        freqHz: this.formatValue(mostRecentReading.frequency),
        rphPF: this.formatValue(mostRecentReading.rphPowerFactor),
        yphPF: this.formatValue(mostRecentReading.yphPowerFactor),
        bphPF: this.formatValue(mostRecentReading.bphPowerFactor),
        avgPF: this.formatValue(mostRecentReading.averagePF),
        cumulativeKVAh: this.formatValue(mostRecentReading.kW),
        lastCommDate: formattedLastCommDate,
        meterCount: meterIds.length,
      };
    } catch (error) {
      console.error('Error fetching instantaneous stats:', error);
      throw error;
    }
  }

  static async resolveMeterIds(dtrId, meterIdentifier = null) {
    if (meterIdentifier) {
      const meter = await prisma.meters.findFirst({
        where: {
          dtrId: dtrId,
          OR: [
            { serialNumber: { equals: meterIdentifier, mode: 'insensitive' } },
            { meterNumber: { equals: meterIdentifier, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
      });
      if (meter) return [meter.id];
    }

    const meters = await prisma.meters.findMany({
      where: { dtrId: dtrId },
      select: { id: true },
    });

    return meters.map(meter => meter.id);
  }

  static formatValue(value, decimals = 2) {
    return Number((value || 0).toFixed(decimals));
  }

  static formatCommunicationDisplay(lastCommunicationISO) {
    if (!lastCommunicationISO) return 'N/A';
    const communicationStatus = getCommunicationStatus(lastCommunicationISO);
    const lastCommunicationDisplay = formatDateIndian(new Date(lastCommunicationISO));
    return { communicationStatus, lastCommunicationDisplay };
  }

  static async getDTRConsumptionAnalytics(dtrId, period, meterIdentifier = null) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);
      if (!dtr) throw new Error('DTR not found');

      const meterIds = await this.resolveMeterIds(dtr.id, meterIdentifier);

      if (meterIds.length === 0) return [];

      if (period === 'daily') {
        const today = new Date();
        const startDate = new Date(today);
        startDate.setDate(startDate.getDate() - 62);

        const dailyConsumption = {};

        for (
          let dateIterator = new Date(startDate);
          dateIterator <= today;
          dateIterator.setDate(dateIterator.getDate() + 1)
        ) {
          const currentDay = new Date(dateIterator);
          const previousDay = new Date(dateIterator);
          previousDay.setDate(previousDay.getDate() - 1);

          const dateKey = getDateInYMDFormat(previousDay);

          const consumption = await DTRDB.calculateDailyConsumption(meterIds, currentDay);

          if (consumption.totalKwh > 0) {
            dailyConsumption[dateKey] = {
              consumption_date: dateKey,
              count: Object.keys(consumption.todayMap).length,
              total_kwh: consumption.totalKwh,
              total_kvah: consumption.totalKvah,
              total_kvarh: consumption.totalKvarh,
              total_kw: 0,
              total_kva: 0,
            };
          }
        }

        const result = Object.values(dailyConsumption).sort((a, b) =>
          a.consumption_date.localeCompare(b.consumption_date)
        );

        return result;
      }

      const today = new Date();
      const startDate = new Date(today);
      startDate.setMonth(startDate.getMonth() - 13);

      const monthlyConsumption = {};

      for (
        let monthIterator = new Date(startDate);
        monthIterator <= today;
        monthIterator.setMonth(monthIterator.getMonth() + 1)
      ) {
        const currentMonth = new Date(monthIterator);
        const currentYear = currentMonth.getFullYear();
        const currentMonthNum = currentMonth.getMonth();
        const monthKey = `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}`;

        const consumption = await DTRDB.calculateMonthlyConsumption(meterIds, currentMonth);

        const totalKvarh = Math.sqrt(
          Math.max(
            0,
            consumption.totalKvah * consumption.totalKvah -
              consumption.totalKwh * consumption.totalKwh
          )
        );

        if (consumption.totalKwh > 0 || consumption.totalKvah > 0) {
          monthlyConsumption[monthKey] = {
            consumption_date: monthKey,
            count: 0,
            total_kwh: consumption.totalKwh,
            total_kvah: consumption.totalKvah,
            total_kvarh: totalKvarh,
            total_kw: 0,
            total_kva: 0,
          };
        }
      }

      const result = Object.values(monthlyConsumption).sort((a, b) =>
        a.consumption_date.localeCompare(b.consumption_date)
      );

      return result;
    } catch (error) {
      console.error('Error fetching DTR consumption analytics:', error);
      throw error;
    }
  }

  static async getIndividualDTRAlerts(dtrId, page = 1, pageSize = 10) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);
      const meters = await prisma.meters.findMany({
        where: { dtrId: dtr.id },
        select: { id: true, meterNumber: true, serialNumber: true },
      });

      if (meters.length === 0) {
        return {
          data: [],
          total: 0,
          page: page,
          pageSize: pageSize,
        };
      }

      const meterIds = meters.map(meter => meter.id);

      const total = await prisma.tamper_events.count({
        where: {
          meterId: { in: meterIds },
        },
      });

      const alerts = await prisma.tamper_events.findMany({
        where: {
          meterId: { in: meterIds },
        },
        include: {
          meters: {
            include: {
              dtrs: {
                include: {
                  locations: true,
                },
              },
            },
          },
        },
        orderBy: { tamperDatetime: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      const mappedAlerts = await Promise.all(
        alerts.map(async (alert, idx) => {
          const tamperDesc = await this.getTamperDescription(alert.tamperType);
          return {
            serialNumber: (page - 1) * pageSize + idx + 1,
            id: alert.id,
            meterId: alert.meterId,
            type: 'Tamper Event',
            level: alert.tamperStatus === 0 ? 'High' : 'Low',
            message: `Tamper event detected: ${tamperDesc}`,
            status: alert.tamperStatus === 0 ? 'Start' : 'End',
            createdAt: alert.tamperDatetime,
            scheduledFor: null,
            sentAt: null,
            resolvedAt: alert.tamperStatus === 1 ? alert.tamperDatetime : null,
            dtrNumber: alert.meters?.dtrs?.dtrNumber || 'N/A',
            meterNumber: alert.meters?.meterNumber || 'N/A',
            abnormalityType: tamperDesc,
            isResolved: alert.tamperStatus === 1,
            isSent: true,
            escalationAge: Math.floor(
              (new Date() - new Date(alert.tamperDatetime)) / (1000 * 60 * 60 * 24)
            ),
            meters: alert.meters,
          };
        })
      );

      return {
        data: mappedAlerts,
        total: total,
        page: page,
        pageSize: pageSize,
      };
    } catch (error) {
      console.error('Error fetching individual DTR alerts:', error);
      throw error;
    }
  }

  static async getKVAMetrics(dtrId, period, meterIdentifier = null) {
    try {
      const dtr = await DTRDB.resolveDTRId(dtrId);
      if (!dtr) throw new Error('DTR not found');

      const monthNamesShort = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      const totalFeeders = await prisma.meters.count({
        where: { dtrId: dtr.id },
      });

      const feederCapacity = totalFeeders > 1 ? dtr.capacity / totalFeeders : dtr.capacity;

      const thresholds = calculateCapacityThresholds(dtr.capacity);
      const overloadThreshold = thresholds.monthlyOverloadThreshold;
      const underloadThreshold = thresholds.underloadThreshold;

      const meterIds = await this.resolveMeterIds(dtr.id, meterIdentifier);

      if (meterIds.length === 0) {
        return {
          readings: [],
          highestKVA: null,
          dtrCapacity: dtr.capacity,
          feederCapacity,
          feederCount: totalFeeders,
          overloadThreshold,
          underloadThreshold,
        };
      }

      if (period === 'daily') {
        const today = new Date();
        const startDate = new Date(today);
        startDate.setDate(startDate.getDate() - 62);

        const dailyKwhConsumption = {};

        for (
          let dateIterator = new Date(startDate);
          dateIterator <= today;
          dateIterator.setDate(dateIterator.getDate() + 1)
        ) {
          const currentDay = new Date(dateIterator);
          const previousDay = new Date(dateIterator);
          previousDay.setDate(previousDay.getDate() - 1);
          const dateKey = getDateInYMDFormat(previousDay);

          const consumption = await DTRDB.calculateDailyConsumption(meterIds, currentDay);

          if (consumption.totalKwh > 0) {
            dailyKwhConsumption[dateKey] = {
              kva_date: dateKey,
              count: consumption.todayMap.size,
              total_kva: consumption.totalKwh,
              overloadExceeded: consumption.totalKwh > overloadThreshold,
              underloadBreached: consumption.totalKwh < underloadThreshold,
            };
          }
        }

        const dailyReadings = Object.values(dailyKwhConsumption).sort((a, b) =>
          a.kva_date.localeCompare(b.kva_date)
        );

        let highestDailyKVA = null;
        if (dailyReadings.length > 0) {
          const maxDaily = dailyReadings.reduce((max, item) =>
            item.total_kva > max.total_kva ? item : max
          );
          const date = new Date(maxDaily.kva_date);
          const formattedDate = `${monthNamesShort[date.getMonth()]} ${date.getDate()}`;
          highestDailyKVA = {
            value: maxDaily.total_kva,
            date: formattedDate,
            overloadFlag: maxDaily.overloadExceeded,
            underloadFlag: maxDaily.underloadBreached,
          };
        }

        return {
          readings: dailyReadings,
          highestKVA: highestDailyKVA,
          dtrCapacity: dtr.capacity,
          feederCapacity,
          feederCount: totalFeeders,
          overloadThreshold,
          underloadThreshold,
        };
      }

      const today = new Date();
      const startDate = new Date(today);
      startDate.setMonth(startDate.getMonth() - 13);

      const monthlyKwhConsumption = {};

      for (
        let monthIterator = new Date(startDate);
        monthIterator <= today;
        monthIterator.setMonth(monthIterator.getMonth() + 1)
      ) {
        const currentMonth = new Date(monthIterator);
        const currentYear = currentMonth.getFullYear();
        const currentMonthNum = currentMonth.getMonth();
        const monthKey = `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}`;

        const consumption = await DTRDB.calculateMonthlyConsumption(meterIds, currentMonth);

        if (consumption.totalKwh > 0) {
          monthlyKwhConsumption[monthKey] = {
            kva_date: monthKey,
            count: 0,
            total_kva: consumption.totalKwh,
            overloadExceeded: consumption.totalKwh > overloadThreshold,
            underloadBreached: consumption.totalKwh < underloadThreshold,
          };
        }
      }

      const monthlyReadings = Object.values(monthlyKwhConsumption).sort((a, b) =>
        a.kva_date.localeCompare(b.kva_date)
      );

      let highestMonthlyKVA = null;
      if (monthlyReadings.length > 0) {
        const maxMonthly = monthlyReadings.reduce((max, item) =>
          item.total_kva > max.total_kva ? item : max
        );
        const [year, month] = maxMonthly.kva_date.split('-');
        const formattedMonth = `${monthNamesShort[parseInt(month, 10) - 1]} ${year}`;
        highestMonthlyKVA = {
          value: maxMonthly.total_kva,
          month: formattedMonth,
          overloadFlag: maxMonthly.overloadExceeded,
          underloadFlag: maxMonthly.underloadBreached,
        };
      }

      return {
        readings: monthlyReadings,
        highestKVA: highestMonthlyKVA,
        dtrCapacity: dtr.capacity,
        feederCapacity,
        feederCount: totalFeeders,
        overloadThreshold,
        underloadThreshold,
      };
    } catch (error) {
      console.error('Error fetching DTR kVA metrics:', error);
      throw error;
    }
  }

  static async getHtFuseBlownStats(meterIds = null) {
    try {
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const thirtyMinsAgo = new Date(today.getTime() - DTR_TIME_WINDOWS.THIRTY_MINS_MS);

      const where = {};
      if (meterIds && meterIds.length > 0) {
        where.meter_id = { in: meterIds };
      }

      const [todayIncidents, activeIncidents, criticalIncidents] = await Promise.all([
        prisma.ht_fuse_incidents.count({
          where: {
            ...where,
            incident_start_time: { gte: startOfDay },
          },
        }),
        prisma.ht_fuse_incidents.count({
          where: {
            ...where,
            status: 'active',
          },
        }),
        prisma.ht_fuse_incidents.count({
          where: {
            ...where,
            status: 'active',
            incident_start_time: { lt: thirtyMinsAgo },
          },
        }),
      ]);

      return {
        todayIncidents,
        activeIncidents,
        criticalIncidents,
        timestamp: today.toISOString(),
      };
    } catch (error) {
      console.error('Error fetching HT fuse blown stats:', error);
      return {
        todayIncidents: 0,
        activeIncidents: 0,
        criticalIncidents: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }

  static async getPowerFailureTamperCode() {
    const powerFailure = await prisma.tamper_code_desc.findFirst({
      where: { tamperDesc: 'Meter Power Fail' },
      select: { tamperCode: true },
    });
    return powerFailure?.tamperCode;
  }

  static async getTamperDescription(tamperType) {
    try {
      const tamperDesc = await prisma.tamper_code_desc.findUnique({
        where: { tamperCode: tamperType },
        select: { tamperDesc: true },
      });
      return tamperDesc?.tamperDesc || `Unknown Tamper Type ${tamperType}`;
    } catch (error) {
      console.error('Error fetching tamper description:', error);
      return `Unknown Tamper Type ${tamperType}`;
    }
  }

  static async buildLocationHierarchyBatch(locationIds) {
    if (!locationIds || locationIds.length === 0) return {};

    try {
      const locationMap = new Map();

      let currentIds = [...locationIds];
      let safety = 0;

      while (currentIds.length > 0 && safety < 10) {
        const locations = await prisma.locations.findMany({
          where: { id: { in: currentIds } },
          select: {
            id: true,
            name: true,
            code: true,
            locationTypeId: true,
            parentId: true,
            location_types: {
              select: {
                name: true,
                level: true,
              },
            },
          },
        });

        locations.forEach(loc => locationMap.set(loc.id, loc));

        currentIds = [
          ...new Set(locations.map(loc => loc.parentId).filter(id => id && !locationMap.has(id))),
        ];

        safety++;
      }

      const hierarchies = {};

      for (const locationId of locationIds) {
        const hierarchy = [];
        let currentId = locationId;

        while (currentId && locationMap.has(currentId)) {
          const loc = locationMap.get(currentId);

          let normalizedType = loc.location_types.name;

          if (normalizedType === 'Sub division') {
            normalizedType = 'Sub-Division';
          } else if (normalizedType === 'DTR Location') {
            normalizedType = 'Feeder';
          }

          hierarchy.unshift({
            id: loc.id,
            name: loc.name,
            code: loc.code,
            type: normalizedType,
            level: loc.location_types.level,
          });

          currentId = loc.parentId;
        }

        hierarchies[locationId] = hierarchy;
      }

      return hierarchies;
    } catch (error) {
      console.error('Error batch building location hierarchies:', error);
      return {};
    }
  }

  static async buildLocationHierarchy(locationId) {
    try {
      const hierarchy = [];
      let currentLocationId = locationId;

      while (currentLocationId) {
        const location = await prisma.locations.findUnique({
          where: { id: currentLocationId },
          select: {
            id: true,
            name: true,
            code: true,
            locationTypeId: true,
            parentId: true,
            location_types: {
              select: {
                name: true,
                level: true,
              },
            },
          },
        });

        if (!location) break;

        let normalizedType = location.location_types.name;

        if (normalizedType === 'Sub division') {
          normalizedType = 'Sub-Division';
        } else if (normalizedType === 'DTR Location') {
          normalizedType = 'Feeder';
        }

        hierarchy.unshift({
          id: location.id,
          name: location.name,
          code: location.code,
          type: normalizedType,
          level: location.location_types.level,
        });

        currentLocationId = location.parentId;
      }

      return hierarchy;
    } catch (error) {
      console.error('Error building location hierarchy:', error);
      return [];
    }
  }

  static async getAllMetersData({
    page = 1,
    pageSize = 20,
    search = '',
    locationId,
    hierarchyId,
  } = {}) {
    try {
      const skip = (page - 1) * pageSize;
      const where = {};

      if (search) {
        where.OR = [
          { meterNumber: { contains: search, mode: 'insensitive' } },
          { serialNumber: { contains: search, mode: 'insensitive' } },
          { dtrs: { dtrNumber: { contains: search, mode: 'insensitive' } } },
          { dtrs: { serialNumber: { contains: search, mode: 'insensitive' } } },
          { locations: { name: { contains: search, mode: 'insensitive' } } },
        ];
      }

      if (locationId) {
        where.locationId = locationId;
      } else if (hierarchyId) {
        const meterIds = await DTRDB.getMetersByHierarchyId(hierarchyId);
        where.id = { in: meterIds };
      }

      const total = await prisma.meters.count({ where });
      const latestReadings = await prisma.$queryRaw`
        SELECT DISTINCT ON ("meterId") "meterId", "readingDate"
        FROM "meter_readings"
        ORDER BY "meterId", "readingDate" DESC
      `;

      const readingsMap = new Map(
        latestReadings.map(reading => [reading.meterId, reading.readingDate])
      );

      const meters = await prisma.meters.findMany({
        where,
        include: {
          dtrs: { select: { id: true, dtrNumber: true, serialNumber: true } },
          locations: { select: { id: true, name: true, code: true } },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      });

      const processedMeters = meters.map((meter, index) => {
        const readingDate = readingsMap.get(meter.id);

        let lastCommunication = null;
        let communicationStatus = 'Inactive';
        if (readingDate) {
          const localDate = convertUTCToLocal(readingDate);
          lastCommunication = localDate.toISOString();
          communicationStatus = getCommunicationStatus(lastCommunication);
        }

        return {
          slNo: skip + index + 1,
          dtrId: meter.dtrs?.dtrNumber || 'N/A',
          meterNo: meter.meterNumber || 'N/A',
          dtrName: meter.dtrs?.serialNumber || 'N/A',
          location: meter.locations?.name || 'N/A',
          communicationStatus,
          lastCommunicationDate: lastCommunication
            ? formatDateIndian(new Date(lastCommunication))
            : 'N/A',
        };
      });

      return {
        data: processedMeters,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    } catch (error) {
      console.error('Error fetching all meters data:', error);
      throw error;
    }
  }

  static async getMetersByIdsDetailed(meterIds = [], page = 1, pageSize = 20) {
    try {
      if (!meterIds || meterIds.length === 0) {
        return { data: [], total: 0, page, pageSize };
      }

      const skip = (page - 1) * pageSize;

      const latestReadings = await prisma.$queryRaw`
        SELECT DISTINCT ON ("meterId") "meterId", "readingDate"
        FROM "meter_readings"
        WHERE "meterId" = ANY(${meterIds})
        ORDER BY "meterId", "readingDate" DESC
      `;

      const readingsMap = new Map(
        latestReadings.map(reading => [reading.meterId, reading.readingDate])
      );

      const meters = await prisma.meters.findMany({
        where: { id: { in: meterIds } },
        include: {
          dtrs: { select: { id: true, dtrNumber: true, serialNumber: true } },
          locations: { select: { id: true, name: true, code: true } },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      });

      const processedMeters = meters.map((meter, index) => {
        const readingDate = readingsMap.get(meter.id);

        let lastCommunication = null;
        let communicationStatus = 'Inactive';
        if (readingDate) {
          const localDate = convertUTCToLocal(readingDate);
          lastCommunication = localDate.toISOString();
          communicationStatus = getCommunicationStatus(lastCommunication);
        }

        return {
          slNo: skip + index + 1,
          dtrId: meter.dtrs?.dtrNumber || 'N/A',
          meterNo: meter.meterNumber || 'N/A',
          dtrName: meter.dtrs?.serialNumber || 'N/A',
          location: meter.locations?.name || 'N/A',
          communicationStatus,
          lastCommunicationDate: lastCommunication
            ? formatDateIndian(new Date(lastCommunication))
            : 'N/A',
        };
      });

      return {
        data: processedMeters,
        total: meterIds.length,
        page,
        pageSize,
        totalPages: Math.ceil(meterIds.length / pageSize),
      };
    } catch (error) {
      console.error('Error fetching meters by IDs:', error);
      throw error;
    }
  }

  static async getUnifiedWidgetData({
    type,
    page = 1,
    pageSize = 20,
    search = '',
    locationId,
    hierarchyId,
    meterIds = null,
  } = {}) {
    try {
      const skip = (page - 1) * pageSize;
      const where = locationId ? { locationId } : {};

      switch (type) {
        case 'total-dtrs':
          return await this.getDTRTable({ page, pageSize, search, locationId });

        case 'total-lt-feeders':
          return await this.getAllMetersData({ page, pageSize, search, locationId, hierarchyId });

        case 'communicating-meters':
        case 'non-communicating-meters':
          if (!meterIds) {
            return { data: [], total: 0, page, pageSize };
          }
          return await this.getMetersByIdsDetailed(meterIds, page, pageSize);

        case 'fuse-blown': {
          const meters = await prisma.meters.findMany({
            where,
            include: {
              dtrs: { select: { id: true, dtrNumber: true, serialNumber: true } },
              locations: { select: { id: true, name: true, code: true } },
              meter_readings: {
                orderBy: { readingDate: 'desc' },
                take: 1,
                select: {
                  currentR: true,
                  currentY: true,
                  currentB: true,
                  voltageR: true,
                  voltageY: true,
                  voltageB: true,
                  readingDate: true,
                },
              },
            },
          });

          const meterIdsList = meters.map(meter => meter.id);
          const htFuseIncidents = await prisma.ht_fuse_incidents.findMany({
            where: { meter_id: { in: meterIdsList }, status: 'active' },
            select: { meter_id: true },
          });
          const htFuseMeterIds = new Set(htFuseIncidents.map(i => i.meter_id));

          const fuseBlownMeters = meters.filter(meter => {
            const latestReading = meter.meter_readings?.[0];
            if (!latestReading) return false;
            const ltFuseBlown =
              latestReading.currentR === 0 ||
              latestReading.currentY === 0 ||
              latestReading.currentB === 0;
            return ltFuseBlown || htFuseMeterIds.has(meter.id);
          });

          const filteredMeters = this.applyGenericSearchFilter(fuseBlownMeters, search, [
            'meterNumber',
            'dtrs.dtrNumber',
            'dtrs.serialNumber',
            'locations.name',
          ]);

          const total = filteredMeters.length;
          const paginatedMeters = filteredMeters.slice(skip, skip + pageSize);

          const processedMeters = paginatedMeters.map((meter, index) => {
            const latestReading = meter.meter_readings?.[0];
            const ltFuseBlown =
              latestReading &&
              (latestReading.currentR === 0 ||
                latestReading.currentY === 0 ||
                latestReading.currentB === 0);
            const htFuseBlown = htFuseMeterIds.has(meter.id);

            let fuseType = 'Unknown';
            if (ltFuseBlown && htFuseBlown) fuseType = 'Both LT & HT';
            else if (ltFuseBlown) fuseType = 'LT Fuse';
            else if (htFuseBlown) fuseType = 'HT Fuse';

            let blownTime = 'Unknown';
            if (latestReading?.readingDate) {
              const diffMs = new Date().getTime() - new Date(latestReading.readingDate).getTime();
              const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
              const diffDays = Math.floor(diffHours / 24);
              blownTime =
                diffDays > 0
                  ? `${diffDays} day(s) ago`
                  : diffHours > 0
                    ? `${diffHours} hour(s) ago`
                    : 'Less than 1 hour ago';
            }

            return {
              slNo: skip + index + 1,
              meterNo: meter.meterNumber || 'N/A',
              dtrId: meter.dtrs?.dtrNumber || 'N/A',
              dtrName: meter.dtrs?.serialNumber || 'N/A',
              location: meter.locations?.name || 'N/A',
              fuseType,
              blownTime,
              lastReadingDate: latestReading?.readingDate
                ? new Date(latestReading.readingDate).toLocaleString('en-IN')
                : 'N/A',
              currentR: latestReading?.currentR || 'N/A',
              currentY: latestReading?.currentY || 'N/A',
              currentB: latestReading?.currentB || 'N/A',
              voltageR: latestReading?.voltageR || 'N/A',
              voltageY: latestReading?.voltageY || 'N/A',
              voltageB: latestReading?.voltageB || 'N/A',
            };
          });

          return {
            data: processedMeters,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
          };
        }

        case 'overloaded-feeders':
        case 'underloaded-feeders': {
          const isOverloaded = type === 'overloaded-feeders';
          const dtrWhere = {
            ...where,
            ...(search
              ? {
                  OR: [
                    { dtrNumber: { contains: search, mode: 'insensitive' } },
                    { serialNumber: { contains: search, mode: 'insensitive' } },
                    { manufacturer: { contains: search, mode: 'insensitive' } },
                    { model: { contains: search, mode: 'insensitive' } },
                    { locations: { name: { contains: search, mode: 'insensitive' } } },
                  ],
                }
              : {}),
          };

          const allDTRs = await prisma.dtrs.findMany({
            where: dtrWhere,
            include: {
              locations: { select: { id: true, name: true, code: true } },
              meters: { select: { id: true } },
            },
            orderBy: { createdAt: 'desc' },
          });

          const allMeterIds = allDTRs.flatMap(dtr => dtr.meters.map(meter => meter.id));
          if (!allMeterIds.length) return { data: [], total: 0, page, pageSize };

          const { today, startOfDay, endOfDay } = this.getTodayDateRange();

          const latestReadings = await prisma.meter_readings.findMany({
            where: {
              meterId: { in: allMeterIds },
              readingDate: { gte: startOfDay, lt: endOfDay },
            },
            orderBy: { readingDate: 'desc' },
            distinct: ['meterId'],
            select: { meterId: true, mdkva: true, kVA: true, readingDate: true },
          });

          const latestAnyReadings = await prisma.$queryRaw`
            SELECT DISTINCT ON ("meterId") "meterId", "readingDate"
            FROM "meter_readings"
            WHERE "meterId" = ANY(${allMeterIds})
            ORDER BY "meterId", "readingDate" DESC
          `;

          const meterKvaMap = new Map(
            latestReadings.map(reading => [reading.meterId, reading.mdkva ?? 0])
          );

          const filteredDTRs = await Promise.all(
            allDTRs.map(async dtr => {
              if (!dtr.meters.length || !dtr.capacity) return null;

              const totalKVA = dtr.meters.reduce(
                (sum, meter) => sum + (meterKvaMap.get(meter.id) || 0),
                0
              );
              const thresholds = calculateCapacityThresholds(dtr.capacity);

              const matchesCondition = isOverloaded
                ? totalKVA > thresholds.overloadThreshold
                : totalKVA < thresholds.underloadThreshold;

              if (!matchesCondition) return null;

              let totalKwh = 0;
              try {
                const dtrMeterIds = dtr.meters.map(meter => meter.id);
                if (dtrMeterIds.length > 0) {
                  const consumption = await DTRDB.calculateDailyConsumption(
                    dtrMeterIds,
                    today,
                    true
                  );
                  totalKwh = consumption.totalKwh;
                }
              } catch (e) {}

              const denom = (dtr.capacity || 0) * 24;
              const loadPercentage = denom > 0 ? Number(((totalKwh / denom) * 100).toFixed(2)) : 0;

              return { ...dtr, loadPercentage, totalKVA };
            })
          );

          const validDTRs = filteredDTRs.filter(Boolean);
          const total = validDTRs.length;
          const paginatedDTRs = validDTRs.slice(skip, skip + pageSize);

          const processedDTRs = paginatedDTRs.map((dtr, index) => {
            let lastCommunicationISO = null;
            if (dtr.meters.length > 0) {
              const dtrMeterIds = dtr.meters.map(meter => meter.id);
              const latestForDtr = latestAnyReadings
                .filter(reading => dtrMeterIds.includes(reading.meterId))
                .reduce((maxReading, reading) => {
                  if (!maxReading) return reading;
                  return new Date(reading.readingDate) > new Date(maxReading.readingDate)
                    ? reading
                    : maxReading;
                }, null);

              lastCommunicationISO = latestForDtr?.readingDate
                ? convertUTCToLocal(latestForDtr.readingDate).toISOString()
                : null;
            }

            const { communicationStatus, lastCommunicationDisplay } =
              this.formatCommunicationDisplay(lastCommunicationISO) || {
                communicationStatus: 'Inactive',
                lastCommunicationDisplay: 'N/A',
              };

            return {
              slNo: skip + index + 1,
              dtrId: dtr.dtrNumber || 'N/A',
              dtrName: dtr.serialNumber || 'N/A',
              manufacturer: dtr.manufacturer || 'N/A',
              model: dtr.model || 'N/A',
              capacity: dtr.capacity || 'N/A',
              feedersCount: dtr.meters.length,
              location: dtr.locations?.name || 'N/A',
              status: dtr.status || 'N/A',
              loadPercentage: dtr.loadPercentage,
              communicationStatus,
              lastCommunication: lastCommunicationDisplay,
            };
          });

          return {
            data: processedDTRs,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
          };
        }

        case 'lt-fuse-blown': {
          const dtrs = await prisma.dtrs.findMany({
            where,
            include: {
              locations: { select: { id: true, name: true, address: true } },
              meters: { select: { id: true, meterNumber: true, serialNumber: true } },
            },
          });

          const allMeterIds = dtrs.flatMap(dtr => dtr.meters.map(m => m.id));
          if (allMeterIds.length === 0) {
            return { data: [], total: 0, page, pageSize };
          }

          const allLatestReadings = await MeterDB.getLatestReadingsForMeters(allMeterIds);
          const readingsMap = new Map(allLatestReadings.map(r => [r.meterId, r]));

          const ltFuseBlownData = [];

          for (const dtr of dtrs) {
            if (dtr.meters.length === 0) continue;

            for (const meter of dtr.meters) {
              const reading = readingsMap.get(meter.id);
              if (!reading) continue;

              const hasLTFuseBlown =
                (reading.currentR !== null && reading.currentR === 0) ||
                (reading.currentY !== null && reading.currentY === 0) ||
                (reading.currentB !== null && reading.currentB === 0);

              if (hasLTFuseBlown) {
                const localDate = convertUTCToLocal(reading.readingDate);
                const formattedDate = formatDateIndian(localDate);

                ltFuseBlownData.push({
                  dtrId: dtr.dtrNumber || dtr.id,
                  dtrName: dtr.serialNumber || `DTR-${dtr.id}`,
                  meterNo: meter.meterNumber || meter.serialNumber || 'N/A',
                  fuseType: 'LT Fuse',
                  blownTime: formattedDate,
                  lastReadingDate: formattedDate,
                  location: dtr.locations?.name || 'Unknown Location',
                  status: 'Fuse Blown',
                });
              }
            }
          }

          const filteredData = this.applyGenericSearchFilter(ltFuseBlownData, search, [
            'dtrId',
            'dtrName',
            'location',
          ]);

          const total = filteredData.length;
          const paginatedData = filteredData.slice(skip, skip + pageSize);
          const dataWithSerial = this.addSerialNumbers(paginatedData, skip);

          return {
            data: dataWithSerial,
            total,
            page,
            pageSize,
          };
        }

        case 'ht-fuse-blown': {
          const dtrs = await prisma.dtrs.findMany({
            where,
            include: {
              locations: { select: { id: true, name: true, address: true } },
              meters: { select: { id: true, meterNumber: true, serialNumber: true } },
            },
          });

          const allMeterIds = dtrs.flatMap(dtr => dtr.meters.map(m => m.id));
          if (allMeterIds.length === 0) {
            return { data: [], total: 0, page, pageSize };
          }

          const allLatestReadings = await MeterDB.getLatestReadingsForMeters(allMeterIds);
          const readingsMap = new Map(allLatestReadings.map(r => [r.meterId, r]));

          const htFuseBlownData = [];

          for (const dtr of dtrs) {
            if (dtr.meters.length === 0) continue;

            for (const meter of dtr.meters) {
              const reading = readingsMap.get(meter.id);
              if (!reading) continue;

              const htFuseBlown =
                (reading.voltageR !== null &&
                  reading.voltageR < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN) ||
                (reading.voltageY !== null &&
                  reading.voltageY < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN) ||
                (reading.voltageB !== null &&
                  reading.voltageB < DTR_VOLTAGE_THRESHOLDS.HT_FUSE_BLOWN);

              if (htFuseBlown) {
                const localDate = convertUTCToLocal(reading.readingDate);
                htFuseBlownData.push({
                  dtrId: dtr.dtrNumber || dtr.id,
                  dtrName: dtr.serialNumber || `DTR-${dtr.id}`,
                  fuseType: 'HT Fuse',
                  blownTime: formatDateIndian(localDate),
                  location: dtr.locations?.name || 'Unknown Location',
                  status: 'Fuse Blown',
                });
              }
            }
          }

          const filteredData = this.applyGenericSearchFilter(htFuseBlownData, search, [
            'dtrId',
            'dtrName',
            'location',
            'meterNumber',
          ]);

          const total = filteredData.length;
          const paginatedData = filteredData.slice(skip, skip + pageSize);
          const dataWithSerial = paginatedData.map((item, index) => ({
            sNo: skip + index + 1,
            ...item,
          }));

          return {
            data: dataWithSerial,
            total,
            page,
            pageSize,
          };
        }

        case 'unbalanced-dtrs': {
          const dtrsWithCapacity = await prisma.dtrs.findMany({
            where,
            include: {
              locations: { select: { id: true, name: true, address: true } },
              meters: { select: { id: true, meterNumber: true, serialNumber: true } },
            },
          });

          const allMeterIds = dtrsWithCapacity.flatMap(dtr => dtr.meters.map(meter => meter.id));
          if (!allMeterIds.length) return { data: [], total: 0, page, pageSize };

          const readingsArr = await MeterDB.getLatestReadingsForMeters(allMeterIds);
          const readingsMap = new Map(readingsArr.map(r => [r.meterId, r]));

          const unbalancedDTRs = dtrsWithCapacity.filter(dtr => {
            if (!dtr.meters.length) return false;
            const dtrMeterIds = dtr.meters.map(meter => meter.id);
            const dtrReadings = dtrMeterIds
              .map(id => readingsMap.get(id))
              .filter(
                reading =>
                  reading && reading.neutralcurrent > DTR_CURRENT_THRESHOLDS.NEUTRAL_UNBALANCED
              );
            return dtrReadings.length > 0;
          });

          const filteredDTRs = this.applyGenericSearchFilter(unbalancedDTRs, search, [
            'dtrNumber',
            'serialNumber',
            'locations.name',
          ]);

          const total = filteredDTRs.length;
          const paginatedDTRs = filteredDTRs.slice(skip, skip + pageSize);

          const dataWithSerial = paginatedDTRs.map((dtr, index) => {
            const dtrMeterIds = dtr.meters.map(meter => meter.id);
            const dtrReadings = dtrMeterIds
              .map(id => readingsMap.get(id))
              .filter(
                reading =>
                  reading && reading.neutralcurrent > DTR_CURRENT_THRESHOLDS.NEUTRAL_UNBALANCED
              );

            const highestNeutralReading = dtrReadings.reduce((maxReading, currentReading) =>
              currentReading.neutralcurrent > maxReading.neutralcurrent
                ? currentReading
                : maxReading
            );

            const latestForDtr = dtrMeterIds
              .map(id => readingsMap.get(id))
              .filter(Boolean)
              .reduce((maxReading, currentReading) => {
                if (!maxReading) return currentReading;
                return new Date(currentReading.readingDate) > new Date(maxReading.readingDate)
                  ? currentReading
                  : maxReading;
              }, null);

            const lastCommunicationISO = latestForDtr?.readingDate
              ? convertUTCToLocal(latestForDtr.readingDate).toISOString()
              : null;

            const { communicationStatus, lastCommunicationDisplay } =
              this.formatCommunicationDisplay(lastCommunicationISO) || {
                communicationStatus: 'Inactive',
                lastCommunicationDisplay: 'N/A',
              };

            return {
              slNo: skip + index + 1,
              dtrId: dtr.dtrNumber || dtr.id,
              dtrName: dtr.serialNumber || `DTR-${dtr.id}`,
              neutralCurrent: `${(highestNeutralReading.neutralcurrent || 0).toFixed(2)}A`,
              location: dtr.locations?.name || 'Unknown Location',
              communicationStatus,
              lastCommunication: lastCommunicationDisplay,
            };
          });

          return {
            data: dataWithSerial,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
          };
        }

        case 'power-failure-feeders': {
          const dtrs = await prisma.dtrs.findMany({
            where,
            include: {
              locations: { select: { id: true, name: true, address: true } },
              meters: { select: { id: true, meterNumber: true, serialNumber: true } },
            },
          });

          const allMeterIds = dtrs.flatMap(dtr => dtr.meters.map(m => m.id));
          if (allMeterIds.length === 0) {
            return { data: [], total: 0, page, pageSize, totalPages: 0 };
          }

          const allLatestReadings = await MeterDB.getLatestReadingsForMeters(allMeterIds);
          const readingsMap = new Map(allLatestReadings.map(r => [r.meterId, r.readingDate]));

          const powerFailure = await prisma.tamper_code_desc.findFirst({
            where: { tamperDesc: 'Meter Power Fail' },
          });

          if (!powerFailure) {
            return { data: [], total: 0, page, pageSize, totalPages: 0 };
          }

          const powerFailureData = [];
          const { today, startOfDay, endOfDay } = this.getTodayDateRange();

          for (const dtr of dtrs) {
            if (dtr.meters.length === 0) continue;

            const meterIds = dtr.meters.map(meter => meter.id);
            const idList = meterIds.join(',');
            const latestPerMeter = await prisma.$queryRawUnsafe(`
              SELECT DISTINCT ON ("meterId") "meterId", "tamperStatus", "tamperDatetime"
              FROM "tamper_events"
              WHERE "meterId" = ANY(ARRAY[${idList}]::int[])
                AND "tamperType" = ${powerFailure.tamperCode}
                AND "tamperDatetime" >= '${startOfDay.toISOString()}'
                AND "tamperDatetime" < '${endOfDay.toISOString()}'
              ORDER BY "meterId", "tamperDatetime" DESC
            `);

            const activeLatestEvents = latestPerMeter.filter(event => event.tamperStatus === 0);

            if (activeLatestEvents.length > 0) {
              const dtrMeterNumberMap = new Map(
                dtr.meters.map(meter => [
                  meter.id,
                  meter.meterNumber || meter.serialNumber || 'N/A',
                ])
              );

              for (const eventRow of activeLatestEvents) {
                const meterId = eventRow.meterId;
                const meterNumber = dtrMeterNumberMap.get(meterId) || 'N/A';

                const readingDate = readingsMap.get(meterId);

                let lastCommunication = 'N/A';
                let communicationStatus = 'Inactive';
                if (readingDate) {
                  const localDate = convertUTCToLocal(readingDate);
                  lastCommunication = formatDateIndian(localDate);
                  communicationStatus = getCommunicationStatus(localDate);
                }

                powerFailureData.push({
                  meterNo: meterNumber,
                  lastCommunication,
                  communicationStatus,
                  location: dtr.locations?.name || 'Unknown Location',
                });
              }
            }
          }

          const filteredData = this.applyGenericSearchFilter(powerFailureData, search, [
            'feederId',
            'feederName',
            'location',
          ]);

          const total = filteredData.length;
          const paginatedData = filteredData.slice(skip, skip + pageSize);
          const dataWithSerial = this.addSerialNumbers(paginatedData, skip);

          return {
            data: dataWithSerial,
            total,
            page,
            pageSize,
          };
        }

        default:
          throw new Error(`Unsupported widget type: ${type}`);
      }
    } catch (error) {
      console.error(`Error fetching unified widget data for type '${type}':`, error);
      throw error;
    }
  }

  static async searchDTRs(searchQuery) {
    try {
      // Determine search type based on query
      // If query starts with 'D' (case-insensitive) → DTR search
      // Otherwise → Meter search
      const queryStartsWithD = searchQuery.trim().toUpperCase().startsWith('D');

      // Search in DTRs by number, name, and related information
      const results = await prisma.dtrs.findMany({
        where: {
          OR: [
            // Search by DTR number
            {
              dtrNumber: {
                contains: searchQuery,
                mode: 'insensitive',
              },
            },
            // Search by DTR serial number
            {
              serialNumber: {
                contains: searchQuery,
                mode: 'insensitive',
              },
            },
            // Search by location name
            {
              locations: {
                name: {
                  contains: searchQuery,
                  mode: 'insensitive',
                },
              },
            },
            // Search by associated meters
            {
              meters: {
                some: {
                  OR: [
                    {
                      meterNumber: {
                        contains: searchQuery,
                        mode: 'insensitive',
                      },
                    },
                    {
                      serialNumber: {
                        contains: searchQuery,
                        mode: 'insensitive',
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
        include: {
          locations: {
            select: {
              id: true,
              name: true,
            },
          },
          meters: {
            select: {
              id: true,
              meterNumber: true,
              serialNumber: true,
              type: true,
            },
            // Don't limit meters - get all matching meters
          },
        },
        take: 50, // Limit DTR results for performance
      });

      // Transform results differently based on search type
      let transformedResults = [];

      if (queryStartsWithD) {
        // DTR search: Return one result per DTR
        transformedResults = results.map(dtr => ({
          id: dtr.id,
          dtrNumber: dtr.dtrNumber,
          serialNumber: dtr.serialNumber,
          location: dtr.locations?.name || 'Unknown Location',
          locationId: dtr.locations?.id,
          meter: dtr.meters?.[0]
            ? {
                meterNumber: dtr.meters[0].meterNumber,
                serialNumber: dtr.meters[0].serialNumber,
                type: dtr.meters[0].type,
              }
            : null,
          type: 'dtr',
        }));
      } else {
        // Meter search: Return one result per matching meter
        for (const dtr of results) {
          // Filter meters that match the search query
          const matchingMeters = dtr.meters.filter(
            meter =>
              (meter.meterNumber &&
                meter.meterNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
              (meter.serialNumber &&
                meter.serialNumber.toLowerCase().includes(searchQuery.toLowerCase()))
          );

          // Create a result for each matching meter
          for (const meter of matchingMeters) {
            transformedResults.push({
              id: dtr.id,
              dtrNumber: dtr.dtrNumber,
              serialNumber: dtr.serialNumber,
              location: dtr.locations?.name || 'Unknown Location',
              locationId: dtr.locations?.id,
              meter: {
                meterNumber: meter.meterNumber,
                serialNumber: meter.serialNumber,
                type: meter.type,
              },
              type: 'meter',
            });
          }

          // If DTR matched by name/location but has no matching meters,
          // include first meter as fallback
          if (matchingMeters.length === 0 && dtr.meters.length > 0) {
            transformedResults.push({
              id: dtr.id,
              dtrNumber: dtr.dtrNumber,
              serialNumber: dtr.serialNumber,
              location: dtr.locations?.name || 'Unknown Location',
              locationId: dtr.locations?.id,
              meter: {
                meterNumber: dtr.meters[0].meterNumber,
                serialNumber: dtr.meters[0].serialNumber,
                type: dtr.meters[0].type,
              },
              type: 'meter',
            });
          }
        }
      }

      // Limit total results
      return transformedResults.slice(0, 10);
    } catch (error) {
      console.error('Error searching DTRs:', error);
      throw error;
    }
  }
}

export default DTRDB;
