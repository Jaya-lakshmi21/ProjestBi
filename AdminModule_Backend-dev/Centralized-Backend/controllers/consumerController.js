import * as XLSX from 'xlsx';
import AssetDB from '../models/AssetDB.js';
import ConsumerDB from '../models/ConsumerDB.js';
import DashboardDB from '../models/DashboardDB.js';
import MeterDB from '../models/MeterDB.js';
import { getServices } from '../services/index.js';
import { formatDbTimestampHumanReadable } from '../utils/utils.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';
import prisma from '../config/prisma.js';
import ResponseUtils from '../utils/ResponseUtils.js';

// Helper function to map form ID types to database enum values
const mapIdType = formIdType => {
  const idTypeMap = {
    aadhar: 'AADHAR',
    pan: 'PAN',
    passport: 'PASSPORT',
    driver_license: 'DRIVING_LICENSE',
    voter_id: 'VOTER_ID',
  };
  return idTypeMap[formIdType] || 'NATIONAL_ID';
};

export const getConsumersByDate = async (req, res) => {
  try {
    const { date, timeRange, seriesName, consumptionValue } = req.query;

    // Parse the date and create proper filters
    let filters = {};

    if (timeRange === 'Daily') {
      // For daily data, filter by the specific date
      filters.date = date;
    } else if (timeRange === 'Monthly') {
      // For monthly data, parse the date to get month and year
      const dateObj = new Date(date);
      const startDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), 1);
      const endDate = new Date(dateObj.getFullYear(), dateObj.getMonth() + 1, 0);

      filters.startDate = startDate.toISOString().split('T')[0];
      filters.endDate = endDate.toISOString().split('T')[0];
    }

    // Get consumers for the specific date/date range
    const consumersData = await ConsumerDB.getAllConsumers(1, 50, filters);

    let consumersWithData = consumersData.data.map(consumer => {
      const meter = consumer.meters?.[0];
      let consumption = 0;
      let kvahConsumption = 0;

      // Calculate consumption based on the data available
      if (timeRange === 'Daily' && meter?.snapshot_data?.length >= 2) {
        // For daily, calculate consumption from snapshot_data for that specific date
        const snapshots = [...meter.snapshot_data].sort(
          (a, b) => new Date(a.snapshot_Time) - new Date(b.snapshot_Time)
        );

        const firstSnapshot = snapshots[0];
        const lastSnapshot = snapshots[snapshots.length - 1];

        // Determine which fields to use based on meter mapping
        const kVAhI_meterIds = [14, 15, 17, 19, 20, 22, 24, 25, 29, 30];
        const kVAhE_meterIds = [12, 13, 16, 18, 23, 26, 27, 28, 21];

        if (kVAhI_meterIds.includes(meter.id)) {
          consumption = (lastSnapshot.kWh_I || 0) - (firstSnapshot.kWh_I || 0);
          kvahConsumption = (lastSnapshot.kVAh_I || 0) - (firstSnapshot.kVAh_I || 0);
        } else if (kVAhE_meterIds.includes(meter.id)) {
          consumption = (lastSnapshot.kWh_E || 0) - (firstSnapshot.kWh_E || 0);
          kvahConsumption = (lastSnapshot.kVAh_E || 0) - (firstSnapshot.kVAh_E || 0);
        }

        consumption = Math.max(0, consumption);
        kvahConsumption = Math.max(0, kvahConsumption);
      } else if (timeRange === 'Monthly' && meter?.billing_data?.length > 0) {
        // For monthly, use billing data
        const latestBilling = meter.billing_data[0];
        consumption = latestBilling.kWh_consumption || 0;
        kvahConsumption = latestBilling.kVAh_consumption || 0;
      }

      return {
        id: consumer.id.toString(),
        consumerNumber: consumer.consumerNumber,
        name: consumer.name,
        consumption: consumption.toFixed(3),
        kvahConsumption: kvahConsumption.toFixed(3),
        address: consumer.locations?.address || 'N/A',
        status: consumer.status || 'Active',
        meterNumber: meter?.serialNumber || 'N/A',
      };
    });

    // Filter by consumption value if provided
    if (consumptionValue) {
      const targetValue = parseFloat(consumptionValue);
      const tolerance = targetValue * 0.1; // 10% tolerance
      consumersWithData = consumersWithData.filter(
        consumer => Math.abs(parseFloat(consumer.consumption) - targetValue) <= tolerance
      );
    }

    return ResponseUtils.sendSuccess(res, {
      data: consumersWithData,
      meta: {
        pagination: {
          ...consumersData.pagination,
          totalCount: consumersWithData.length,
        },
      },
      message: `Consumers for ${timeRange} data on ${date}`,
    });
  } catch (error) {
    console.error('getConsumersByDate: Error fetching consumers by date:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Consumers By Date');
  }
};

const convertDateFormat = dateStr => {
  if (!dateStr) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
    const [day, month, year] = dateStr.split('-');
    return `${year}-${month}-${day}`;
  }

  return dateStr;
};

// Function to calculate yesterday's kVAh consumption
function calculateYesterdaysKVAhConsumption(meter, kVAhField) {
  try {
    if (!meter || !meter.snapshot_data || meter.snapshot_data.length === 0 || !kVAhField) {
      return 'NA';
    }

    // Calculate yesterday's date
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // Parse yesterday's date
    const yesterdayStart = new Date(yesterdayStr + 'T00:00:00.000Z');
    const yesterdayEnd = new Date(yesterdayStr + 'T23:59:59.999Z');

    // Next day start (for last reading)
    const nextDayStart = new Date(yesterdayStart);
    nextDayStart.setDate(nextDayStart.getDate() + 1);
    nextDayStart.setHours(0, 0, 0, 0);

    // Filter snapshots for yesterday and next day
    const yesterdaySnapshots = meter.snapshot_data.filter(snapshot => {
      const snapshotDate = new Date(snapshot.snapshot_Time);
      return snapshotDate >= yesterdayStart && snapshotDate <= yesterdayEnd;
    });

    const nextDaySnapshots = meter.snapshot_data.filter(snapshot => {
      const snapshotDate = new Date(snapshot.snapshot_Time);
      return snapshotDate >= nextDayStart;
    });

    // Get first reading from yesterday
    const firstReading = yesterdaySnapshots.length > 0 ? yesterdaySnapshots[0] : null;

    // Get last reading from next day (or earliest available)
    const lastReading =
      nextDaySnapshots.length > 0
        ? nextDaySnapshots[0]
        : yesterdaySnapshots.length > 1
          ? yesterdaySnapshots[yesterdaySnapshots.length - 1]
          : null;

    if (!firstReading || !lastReading) {
      return 'NA';
    }

    const firstKVAh = firstReading[kVAhField] || 0;
    const lastKVAh = lastReading[kVAhField] || 0;

    const consumption = lastKVAh - firstKVAh;

    return consumption >= 0 ? consumption.toFixed(3) : '0.000';
  } catch (error) {
    return 'NA';
  }
}

export function mapConsumersToRows(
  consumers,
  status,
  includeHighUsageFields = false,
  billingDataMap = null,
  filters = {},
  forceKVAhI = false
) {
  // console.log('mmmm',filters)
  try {
    // Normalize date range: if startDate == endDate, set endDate = startDate + 1 day
    const effectiveFilters = { ...filters };
    if (
      effectiveFilters.startDate &&
      effectiveFilters.endDate &&
      effectiveFilters.startDate === effectiveFilters.endDate
    ) {
      try {
        const d = new Date(effectiveFilters.startDate + 'T00:00:00.000Z');
        d.setDate(d.getDate() + 1);
        const nextY = d.getUTCFullYear();
        const nextM = String(d.getUTCMonth() + 1).padStart(2, '0');
        const nextD = String(d.getUTCDate()).padStart(2, '0');
        effectiveFilters.endDate = `${nextY}-${nextM}-${nextD}`;
      } catch (_e) {}
    }
    let rows = [];
    let serial = 1;

    // Use meter mappings from DashboardDB
    const kVAhI_meterIds = DashboardDB.kVAhI_meterIds;
    const kVAhE_meterIds = DashboardDB.kVAhE_meterIds;

    consumers.forEach(c => {
      if (status === 'vacant') {
        rows.push({
          'S.No': serial++,
          'Consumer Number': c.consumerNumber || c.consumer_number,
          UID: c.uid,
          'Consumer Name': c.name,
          'Meter SI No': c.meter_number || 'NA',
          'Consumption(kWh)': c.final_reading ? c.final_reading.toString() : 'NA',
          'Consumption(KVAh)': c.kvah_consumption ? c.kvah_consumption.toString() : 'NA',
        });
      } else if (c.meters && c.meters.length > 0) {
        c.meters.forEach(meter => {
          let reading = 'NA';
          let kvahConsumption = 'NA';

          // Determine which kVAh field to use based on meter mapping
          // Force kVAh_I if needed, otherwise keep current mapping logic
          let kVAhField = forceKVAhI
            ? 'kVAh_I'
            : kVAhI_meterIds.includes(meter.id)
              ? 'kVAh_I'
              : kVAhE_meterIds.includes(meter.id)
                ? 'kVAh_E'
                : null;

          // Apply date filters if provided for kVAh
          if (kVAhField && Array.isArray(meter.snapshot_data) && meter.snapshot_data.length > 0) {
            const snapshots = [...meter.snapshot_data].sort(
              (a, b) => new Date(a.snapshot_Time) - new Date(b.snapshot_Time)
            );

            if (
              effectiveFilters &&
              (effectiveFilters.date || (effectiveFilters.startDate && effectiveFilters.endDate))
            ) {
              // If a range is provided, compute as first reading on endDate minus first reading on startDate
              if (effectiveFilters.startDate && effectiveFilters.endDate) {
                const startDayStart = new Date(effectiveFilters.startDate + 'T00:00:00.000Z');
                const startDayEnd = new Date(effectiveFilters.startDate + 'T23:59:59.999Z');
                const endDayStart = new Date(effectiveFilters.endDate + 'T00:00:00.000Z');
                const endDayEnd = new Date(effectiveFilters.endDate + 'T23:59:59.999Z');

                const startDayFirst = snapshots.find(s => {
                  const d = new Date(s.snapshot_Time);
                  return d >= startDayStart && d <= startDayEnd;
                });
                const endDayFirst = snapshots.find(s => {
                  const d = new Date(s.snapshot_Time);
                  return d >= endDayStart && d <= endDayEnd;
                });

                if (startDayFirst && endDayFirst) {
                  const firstVal = Number(startDayFirst[kVAhField] || 0);
                  const lastVal = Number(endDayFirst[kVAhField] || 0);
                  const cons = lastVal - firstVal;
                  kvahConsumption = cons >= 0 ? cons.toFixed(3) : '0.000';
                } else {
                  // 🚫 no snapshots for the selected dates → force 0
                  kvahConsumption = '0.000';
                }
              } else {
                // Single date: last - first of that day (snapshots already filtered to the date)
                const first = snapshots[0];
                const last = snapshots[snapshots.length - 1];
                if (first && last) {
                  const firstVal = Number(first[kVAhField] || 0);
                  const lastVal = Number(last[kVAhField] || 0);
                  const cons = lastVal - firstVal;
                  kvahConsumption = cons >= 0 ? cons.toFixed(3) : '0.000';
                }
              }
            } else {
              // Fallback: yesterday's kVAh consumption
              kvahConsumption = calculateYesterdaysKVAhConsumption(meter, kVAhField);
            }
          }

          // For kWh, calculate daily consumption using snapshot_data
          const snapshots = [...(meter.snapshot_data || [])].sort(
            (a, b) => new Date(a.snapshot_Time) - new Date(b.snapshot_Time)
          );

          // Determine kWh field based on meter mapping (using same logic as kVAh)
          let kwhField = null;
          if (kVAhI_meterIds.includes(meter.id)) {
            kwhField = 'kWh_I';
          } else if (kVAhE_meterIds.includes(meter.id)) {
            kwhField = 'kWh_E';
          }

          if (kwhField && snapshots.length > 0) {
            if (
              effectiveFilters &&
              (effectiveFilters.date || (effectiveFilters.startDate && effectiveFilters.endDate))
            ) {
              if (effectiveFilters.startDate && effectiveFilters.endDate) {
                // Range: first reading on endDate minus first reading on startDate
                const startDayStart = new Date(effectiveFilters.startDate + 'T00:00:00.000Z');
                const startDayEnd = new Date(effectiveFilters.startDate + 'T23:59:59.999Z');
                const endDayStart = new Date(effectiveFilters.endDate + 'T00:00:00.000Z');
                const endDayEnd = new Date(effectiveFilters.endDate + 'T23:59:59.999Z');

                const startDayFirst = snapshots.find(s => {
                  const d = new Date(s.snapshot_Time);
                  return d >= startDayStart && d <= startDayEnd;
                });
                const endDayFirst = snapshots.find(s => {
                  const d = new Date(s.snapshot_Time);
                  return d >= endDayStart && d <= endDayEnd;
                });

                if (startDayFirst && endDayFirst) {
                  const firstVal = Number(startDayFirst[kwhField] || 0);
                  const lastVal = Number(endDayFirst[kwhField] || 0);
                  const cons = lastVal - firstVal;
                  reading = cons >= 0 ? cons.toFixed(3) : '0.000';
                } else {
                  // 🚫 no snapshots in given date range
                  reading = '0.000';
                }
              } else {
                // Single date: last - first of that day
                const first = snapshots[0];
                const last = snapshots[snapshots.length - 1];
                if (first && last) {
                  const firstVal = Number(first[kwhField] || 0);
                  const lastVal = Number(last[kwhField] || 0);
                  const cons = lastVal - firstVal;
                  reading = cons >= 0 ? cons.toFixed(3) : '0.000';
                }
              }
            } else {
              // Fallback to yesterday logic if no filters
              const yesterday = new Date();
              yesterday.setDate(yesterday.getDate() - 1);
              const yesterdayStr = yesterday.toISOString().split('T')[0];

              const yesterdayStart = new Date(yesterdayStr + 'T00:00:00.000Z');
              const yesterdayEnd = new Date(yesterdayStr + 'T23:59:59.999Z');

              const nextDayStart = new Date(yesterdayStart);
              nextDayStart.setDate(nextDayStart.getDate() + 1);
              nextDayStart.setHours(0, 0, 0, 0);

              const yesterdaySnapshots = snapshots.filter(snapshot => {
                const snapshotDate = new Date(snapshot.snapshot_Time);
                return snapshotDate >= yesterdayStart && snapshotDate <= yesterdayEnd;
              });

              const nextDaySnapshots = snapshots.filter(snapshot => {
                const snapshotDate = new Date(snapshot.snapshot_Time);
                return snapshotDate >= nextDayStart;
              });

              const firstReading = yesterdaySnapshots.length > 0 ? yesterdaySnapshots[0] : null;
              const lastReading =
                nextDaySnapshots.length > 0
                  ? nextDaySnapshots[0]
                  : yesterdaySnapshots.length > 1
                    ? yesterdaySnapshots[yesterdaySnapshots.length - 1]
                    : null;

              if (firstReading && lastReading) {
                const firstKwh = firstReading[kwhField] || 0;
                const lastKwh = lastReading[kwhField] || 0;
                const consumption = lastKwh - firstKwh;
                reading = consumption >= 0 ? consumption.toFixed(3) : '0.000';
              }
            }
          }

          const rowData = {
            'S.No': serial++,
            'Consumer Number': c.consumerNumber || c.consumer_number,
            UID: c.uid,
            'Consumer Name': c.name,
            'Meter SI No': meter.meterNumber,
          };

          // Add consumption fields only for non-high-usage cases
          if (!includeHighUsageFields) {
            rowData['Consumption(kWh)'] = reading;
            rowData['Consumption(KVAh)'] = kvahConsumption;
          }

          if (includeHighUsageFields) {
            // Get CD (Contract Demand) from sanctionedLoad
            const cd = c.sanctionedLoad ? c.sanctionedLoad.toString() : 'N/A';

            // Get RMD from billing data if available
            let rmd = 'N/A';
            let occurredTime = 'N/A';
            if (billingDataMap && billingDataMap.has(meter.id.toString())) {
              const billingData = billingDataMap.get(meter.id.toString());

              let rmdField = null;
              let timeField = null;
              if (kVAhI_meterIds.includes(meter.id)) {
                rmdField = 'recorded_md_kva_import';
                timeField = 'recorded_md_kva_import_time';
              } else if (kVAhE_meterIds.includes(meter.id)) {
                rmdField = 'recorded_md_kva_export';
                timeField = 'recorded_md_kva_export_time';
              }

              if (rmdField && billingData[rmdField]) {
                rmd = parseFloat(billingData[rmdField]).toFixed(2);
              }
              if (timeField && billingData[timeField]) {
                try {
                  const dt = new Date(billingData[timeField]);
                  occurredTime = dt.toLocaleString('en-IN', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  });
                } catch (_e) {
                  occurredTime = billingData[timeField];
                }
              }
            }

            rowData['cmd'] = cd;
            rowData['rmd'] = rmd;
            rowData['Occurred Timestamp'] = occurredTime;
            rowData['actions'] = 'View';
          }
          if (filters.startDate && filters.endDate) {
            if (kvahConsumption !== '0.000') {
              rows.push(rowData);
            }
          } else {
            rows.push(rowData);
          }
        });
      }
    });

    return rows;
  } catch (error) {
    console.error('Error in mapConsumersToRows:', error);
    return [];
  }
}

// --- getAllConsumers ---
export const getAllConsumers = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) > 0 ? parseInt(req.query.page, 10) : 1;
    const pageSize = parseInt(req.query.pageSize, 10) > 0 ? parseInt(req.query.pageSize, 10) : 10;
    const filters = {
      connectionType: req.query.connectionType,
      category: req.query.category,
      locationId: req.query.locationId,
      search: req.query.search,
    };

    // Generate cache key with filters (2 minutes TTL)
    const cacheKey = generateCacheKey('consumers:list', filters);

    const result = await getOrSet(
      cacheKey,
      async () => {
        const consumers = await ConsumerDB.getAllConsumersRaw(filters);
        const { meterConfig, consumption } = getServices();
        const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

        const enrichedConsumers = await Promise.all(
          consumers.map(async consumer => {
            const meterId = await MeterDB.getMeterIdByLocationId(consumer.locationId);
            const lastCommDate = meterId ? await MeterDB.getLastCommunicationDate(meterId) : null;

            let kvahConsumption = '0.000';
            if (meterId) {
              try {
                const consumptionSource = await meterConfig.getConsumptionSourceField(meterId);
                if (consumptionSource) {
                  const data = await consumption.calculate(yesterdayStr, yesterdayStr, meterId);
                  kvahConsumption = data.meters?.[0]?.consumption?.toFixed(3) || '0.000';
                }
              } catch (error) {
                console.error(`Error calculating consumption for meter ${meterId}:`, error.message);
              }
            }

            return {
              ...consumer,
              locationName: await AssetDB.getLocationNameById(consumer.locationId),
              meterNumber: await MeterDB.getMeterNumberByLocationId(consumer.locationId),
              lastCommunicationDate: lastCommDate
                ? formatDbTimestampHumanReadable(lastCommDate)
                : 'No Data',
              'Consumption(KVAh)': kvahConsumption,
            };
          })
        );

        return {
          success: true,
          data: enrichedConsumers,
          message: 'Consumers retrieved successfully',
        };
      },
      120
    ); // Cache for 2 minutes

    const totalCount = enrichedConsumers.length;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const pagedConsumers = enrichedConsumers.slice(startIndex, endIndex);

    return ResponseUtils.sendSuccess(res, {
      data: pagedConsumers,
      meta: {
        pagination: {
          currentPage: page,
          totalPages: totalPages,
          totalCount: totalCount,
          pageSize: pageSize,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
      message: 'Consumers retrieved successfully',
    });
  } catch (error) {
    console.error('getAllConsumers: Error fetching consumers:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Consumers');
  }
};

export const getConsumerByNumber = async (req, res) => {
  try {
    const { identifier } = req.params;
    // Use the new method that can handle both UID and consumerNumber
    const consumer = await ConsumerDB.getConsumerByIdentifier(identifier);
    if (!consumer) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumer not found',
        hint: 'Please verify the consumer identifier and try again',
      });
    }

    const formattedData = await formatConsumerDetailResponse(consumer);
    return ResponseUtils.sendSuccess(res, {
      data: formattedData,
      message: 'Consumer details retrieved successfully',
    });
  } catch (error) {
    console.error('getConsumerByNumber: Error fetching consumer details:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Consumer By Number');
  }
};

export const getConsumerByMeterNumber = async (req, res) => {
  try {
    const { meterNumber } = req.params;
    const consumer = await ConsumerDB.getConsumerByMeterNumber(meterNumber);

    if (!consumer) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumer not found for this meter',
        hint: 'Please verify the meter number and try again',
      });
    }

    const formattedData = await formatConsumerDetailResponse(consumer);

    return ResponseUtils.sendSuccess(res, {
      data: formattedData,
      message: 'Consumer details retrieved successfully',
    });
  } catch (error) {
    console.error('getConsumerByMeterNumber: Error fetching consumer details:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Consumer By Meter Number');
  }
};

// Helper function to format consumer data for frontend
const formatConsumerDetailResponse = async consumer => {
  try {
    // Get associated meter data
    const meters = await ConsumerDB.getMetersByConsumer(consumer.id);
    const primaryMeter = meters && meters.length > 0 ? meters[0] : null;
    const meterIds = Array.isArray(meters) ? meters.map(m => m.id) : [];

    // Helper to format date as UTC-based string without timezone shifts
    const formatUtcDateTime = d => {
      try {
        const date = d instanceof Date ? d : new Date(d);
        if (isNaN(date.getTime())) return String(d);
        const pad = n => String(n).padStart(2, '0');
        const yyyy = date.getUTCFullYear();
        const MM = pad(date.getUTCMonth() + 1);
        const dd = pad(date.getUTCDate());
        const HH = pad(date.getUTCHours());
        const mm = pad(date.getUTCMinutes());
        const ss = pad(date.getUTCSeconds());
        return `${yyyy}-${MM}-${dd} ${HH}:${mm}:${ss}`;
      } catch (_e) {
        return String(d);
      }
    };

    // Get location hierarchy for addresses
    let locationHierarchy = [];
    let formattedAddress = 'N/A';

    try {
      if (consumer.locationId) {
        locationHierarchy = await ConsumerDB.getLocationHierarchy(consumer.locationId);
        formattedAddress = ConsumerDB.formatLocationHierarchyAsAddress(locationHierarchy);
      } else {
        formattedAddress = 'No location assigned';
      }
    } catch (hierarchyError) {
      console.error('Error getting location hierarchy:', hierarchyError);
      formattedAddress = 'Error loading address';
    }

    // Get latest meter readings for real-time data
    let latestReading = null;
    let latestCommReading = null;
    let dailyConsumption = [];
    let monthlyConsumption = [];
    let yearlyConsumption = [];

    if (primaryMeter) {
      latestReading = await ConsumerDB.getLatestMeterReading(primaryMeter.id);
    }
    // Find latest communication across all meters for this consumer
    if (meterIds.length > 0) {
      try {
        latestCommReading = await ConsumerDB.getLatestMeterReading(meterIds[0]);
        // If multiple meters, check globally for the most recent
        if (meterIds.length > 1) {
          const readings = await Promise.all(
            meterIds.map(id => ConsumerDB.getLatestMeterReading(id))
          );
          latestCommReading =
            readings
              .filter(r => r && r.readingDate)
              .sort((a, b) => new Date(b.readingDate) - new Date(a.readingDate))[0] ||
            latestCommReading;
        }
      } catch (_e) {
        latestCommReading = latestReading;
      }
    }
    // console.log('Latest Reading:', latestReading);
    // Get consumption data using consumer number
    if (consumer.consumerNumber) {
      try {
        // Get meter ID once for both daily and monthly consumption
        const meterId = await ConsumerDB.getMeterIdByConsumerNumber(consumer.consumerNumber);

        // Call daily consumption with meter ID
        dailyConsumption = await ConsumerDB.getDailyConsumptionFromSnapshot(meterId);

        // Call monthly consumption with meter ID
        monthlyConsumption = await ConsumerDB.getMonthlyConsumptionFromSnapshot(meterId);
      } catch (consumptionError) {
        console.error('Error fetching consumption data:', consumptionError);
        // Fallback to empty arrays if consumption calculation fails
        dailyConsumption = [];
        monthlyConsumption = [];
      }
    } else {
      dailyConsumption = [];
      monthlyConsumption = [];
    }

    // Keep yearly consumption as is for now
    yearlyConsumption = await ConsumerDB.getYearlyConsumption(consumer.id, true);

    // Get billing data
    const billingData = await ConsumerDB.getConsumerBillingData(consumer.id);
    const paymentHistory = await ConsumerDB.getPaymentHistory(consumer.id);
    const alerts = await ConsumerDB.getConsumerAlerts(consumer.id);

    // Helper function to format daily date range in readable format (e.g., "8 Jul - 8 Sep")
    const formatDailyDateRange = (startDate, endDate) => {
      if (!startDate || !endDate) return 'No data available';

      const formatDate = dateStr => {
        const date = new Date(dateStr);
        const day = date.getDate();
        const month = date.toLocaleDateString('en-US', { month: 'short' });
        return `${day} ${month}`;
      };

      const start = formatDate(startDate);
      const end = formatDate(endDate);
      return `${start} - ${end}`;
    };

    // Helper function to format daily x-axis data without year (e.g., "8 Jul")
    const formatDailyXAxisData = date => {
      const dateObj = new Date(date);
      const day = dateObj.getDate();
      const month = dateObj.toLocaleDateString('en-US', { month: 'short' });
      return `${day} ${month}`;
    };

    // Format chart data for different time ranges (matching frontend expectations)
    const chartData = {
      daily: {
        xAxisData: dailyConsumption.map(d => formatDailyXAxisData(d.date)),
        //originalDates: dailyConsumption.map(d => d.date), // Keep original dates for clickable data
        seriesData: [
          {
            name: 'Consumption (kVAh)',
            data: dailyConsumption.map(d => d.consumption),
          },
        ],
        dateRange:
          dailyConsumption.length > 0
            ? formatDailyDateRange(
                dailyConsumption[0].date,
                dailyConsumption[dailyConsumption.length - 1].date
              )
            : 'No data available',
      },
      monthly: {
        xAxisData: monthlyConsumption.map(d => {
          // Convert YYYY-MM to Month YYYY format
          const [year, month] = d.month.split('-');
          const monthNames = [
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
          return `${monthNames[parseInt(month) - 1]} ${year}`;
        }),
        seriesData: [
          {
            name: 'Consumption (kVAh)',
            data: monthlyConsumption.map(d => d.consumption),
          },
        ],
        dateRange:
          monthlyConsumption.length > 0
            ? `${monthlyConsumption[0].month} - ${monthlyConsumption[monthlyConsumption.length - 1].month}`
            : 'No data available',
      },
      yearly: {
        xAxisData: yearlyConsumption.map(d => d.year),
        seriesData: [
          {
            name: 'Consumption (kWh)',
            data: yearlyConsumption.map(d => d.sum),
          },
        ],
        dateRange:
          yearlyConsumption.length > 0
            ? `${yearlyConsumption[0].year} - ${yearlyConsumption[yearlyConsumption.length - 1].year}`
            : 'No data available',
      },
    };

    // Calculate consumption summaries using new snapshot_data based calculations
    const currentMonthConsumption =
      monthlyConsumption.length > 0
        ? monthlyConsumption[monthlyConsumption.length - 1].consumption
        : 0;
    const lastMonthConsumption =
      monthlyConsumption.length > 1
        ? monthlyConsumption[monthlyConsumption.length - 2].consumption
        : 0;

    // Show yesterday's consumption (not today's, since today might not have data yet)
    const currentDayConsumption =
      dailyConsumption.length > 1 ? dailyConsumption[dailyConsumption.length - 1].consumption : 0; // Yesterday's consumption
    const yesterdayConsumption =
      dailyConsumption.length > 1 ? dailyConsumption[dailyConsumption.length - 2].consumption : 0; // Day before yesterday

    // Format billing distribution for pie chart
    const billingDistribution = [
      { value: billingData.paidBills || 0, name: 'Paid' },
      { value: billingData.pendingBills || 0, name: 'Pending' },
      { value: billingData.overdueBills || 0, name: 'Overdue' },
    ];

    // Format meter readings table data
    const meterReadings = meters.map(meter => ({
      uid: consumer.uid,
      meterSerialNo: meter.serialNumber,
      consumerNumber: consumer.consumerNumber,
      unitName: consumer.name,
      createdOn: meter.installationDate
        ? new Date(meter.installationDate).toLocaleDateString()
        : 'N/A',
    }));

    // Format payment history table data
    const formattedPaymentHistory = paymentHistory.map(payment => ({
      transactionId: payment.transactionId || 'N/A',
      creditAmount: payment.amount || 0,
      currentBalanceAmount: payment.balanceAfter || 0,
      paymentMode: payment.paymentMode || 'N/A',
      paymentDate: payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : 'N/A',
    }));

    // Use alerts data directly from ConsumerDB (already formatted for dashboard)
    const formattedAlerts = alerts;

    // ============================================
    // Last Communication, Signal Strength, and Delayed Status Implementation
    // ============================================

    // Constants for communication monitoring
    const EXPECTED_INTERVAL_MINUTES = 15; // Expected interval between communications
    const DELAY_BUFFER_MINUTES = 5; // Buffer to account for network delays
    const INTERVALS_PER_DAY = 96; // Standard: 96 intervals per day (15-minute intervals)
    const MISSING_INTERVALS_THRESHOLD = 2; // Threshold for considering intervals missing

    // Helper function to calculate intervals data
    const calculateIntervalsData = async (meterIds) => {
      if (!meterIds || meterIds.length === 0) {
        return { intervalsReceived: 0, intervalsPerDay: INTERVALS_PER_DAY };
      }

      try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const intervalsReceived = await prisma.meter_readings.count({
          where: {
            meterId: { in: meterIds },
            readingDate: {
              gte: today,
              lt: tomorrow,
            },
          },
        });

        return {
          intervalsReceived,
          intervalsPerDay: INTERVALS_PER_DAY,
        };
      } catch (error) {
        console.error('Error calculating intervals:', error);
        return { intervalsReceived: 0, intervalsPerDay: INTERVALS_PER_DAY };
      }
    };

    // Helper function to format delay duration
    const formatDelayDuration = (minutes) => {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      if (hours > 0) {
        return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      }
      return `00:${String(mins).padStart(2, '0')}`;
    };

    // Helper function to calculate delayed status
    const calculateDelayedStatus = (latestCommReading, intervalsData) => {
      const delayThreshold = EXPECTED_INTERVAL_MINUTES + DELAY_BUFFER_MINUTES;
      const now = new Date();
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);

      // No communication data available
      if (!latestCommReading?.readingDate) {
        return {
          delayedStatus: true,
          delayedReason: 'No communication data',
          delayedDuration: '00:00',
        };
      }

      const lastCommDate = new Date(latestCommReading.readingDate);
      const timeSinceLastComm = Math.floor((now - lastCommDate) / 1000 / 60); // Minutes
      const isToday = lastCommDate >= today;

      let delayedStatus = false;
      let delayedReason = null;
      let delayedDuration = formatDelayDuration(timeSinceLastComm);

      // Check if communication is delayed (more than expected interval + buffer)
      if (timeSinceLastComm > delayThreshold) {
        delayedStatus = true;
        const hours = Math.floor(timeSinceLastComm / 60);
        const minutes = timeSinceLastComm % 60;
        delayedReason = hours > 0 
          ? `Delayed by ${hours}hr ${minutes}min`
          : `Delayed by ${minutes}min`;
      }

      // Check if intervals are missing (less than expected for today)
      if (isToday && intervalsData.intervalsReceived < intervalsData.intervalsPerDay) {
        const missingIntervals = intervalsData.intervalsPerDay - intervalsData.intervalsReceived;
        const expectedIntervals = Math.floor((now - today) / 1000 / 60 / EXPECTED_INTERVAL_MINUTES);

        // If we're missing more than threshold intervals, consider it delayed
        if (missingIntervals > MISSING_INTERVALS_THRESHOLD && 
            intervalsData.intervalsReceived < expectedIntervals - MISSING_INTERVALS_THRESHOLD) {
          delayedStatus = true;
          if (!delayedReason) {
            delayedReason = `Missing ${missingIntervals} intervals today`;
          }
        }
      }

      return {
        delayedStatus,
        delayedReason,
        delayedDuration,
      };
    };

    // Calculate intervals data
    const intervalsData = await calculateIntervalsData(meterIds);
    const intervalsPercentage =
      intervalsData.intervalsPerDay > 0
        ? Math.round((intervalsData.intervalsReceived / intervalsData.intervalsPerDay) * 100)
        : 0;

    // Calculate delayed status
    const { delayedStatus, delayedReason, delayedDuration } = 
      calculateDelayedStatus(latestCommReading, intervalsData);

    // Get signal strength (placeholder for future implementation)
    // Can be populated from: latestReading?.signalStrength || latestCommReading?.rssi || external API
    const signalStrength = null;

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
      readingDate: latestCommReading?.readingDate
        ? formatDbTimestampHumanReadable(latestCommReading.readingDate)
        : 'No data available',
      
      // Signal Strength (currently null - needs implementation)
      signalStrength: signalStrength, // Signal strength in percentage (0-100) or null
      
      // Intervals Data
      intervalsReceived: intervalsData.intervalsReceived,
      intervalsPerDay: intervalsData.intervalsPerDay,
      intervalsPercentage: intervalsPercentage,
      
      // Delayed Status
      delayedStatus: delayedStatus,
      delayedReason: delayedReason,
      delayedDuration: delayedDuration,

      // Consumer details
      consumerNumber: consumer.consumerNumber || 0,
      uniqueIdentificationNo: consumer.uid,
      meterSerialNumber: primaryMeter?.serialNumber || 'N/A',
      occupancyStatus: consumer.occupancyStatus || 'Occupied',
      permanentAddress: formattedAddress,
      billingAddress: formattedAddress,
      locationHierarchy: locationHierarchy, // Add full hierarchy for additional frontend use
      mobileNo: consumer.primaryPhone || 'N/A',
      emailId: consumer.email || 'N/A',

      // Billing details
      billingMonth:
        billingData.currentBillingMonth ||
        new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      billPeriod: billingData.billPeriod || 'Monthly',
      dueDate: billingData.nextDueDate
        ? new Date(billingData.nextDueDate).toLocaleDateString()
        : 'N/A',

      // Consumption data
      monthlyConsumption: currentMonthConsumption,
      lastMonthConsumption: lastMonthConsumption,
      dailyConsumption: currentDayConsumption,
      yesterdayConsumption: yesterdayConsumption,
      totalOutstanding: billingData.totalOutstanding || 0,
      lastMonthOutstanding: billingData.lastMonthOutstanding || 0,
      billStatus: billingData.billStatus || 'Current',

      // Chart data for different time ranges
      chartData: chartData,

      // Table data
      billingDistribution: billingDistribution,
      meterReadings: meterReadings,
      paymentHistory: formattedPaymentHistory,
      alerts: formattedAlerts,
    };
  } catch (error) {
    console.error('formatConsumerDetailResponse: Error formatting data:', error);
    throw error;
  }
};

export const getPowerWidgets = async (req, res) => {
  try {
    const { uid } = req.query; // meter serial number
    if (!uid) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Meter serial number is required',
        hint: 'Please provide the uid (meter serial number) query parameter',
      });
    }

    const powerData = await ConsumerDB.getPowerWidgets(uid);

    return ResponseUtils.sendSuccess(res, {
      data: {
        last_comm_date: powerData.lastCommDate,
        power: powerData.power,
      },
      message: 'Power widgets data retrieved successfully',
    });
  } catch (error) {
    console.error(' getPowerWidgets: Error fetching power data:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Power Widgets');
  }
};

export const getConsumerHistory = async (req, res) => {
  try {
    const { consumerNumber } = req.params;

    if (!consumerNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Consumer number is required',
        hint: 'Please provide the consumerNumber path parameter',
      });
    }

    const consumerHistory = await ConsumerDB.getConsumerHistory(consumerNumber);

    return ResponseUtils.sendSuccess(res, {
      data: consumerHistory,
      message: 'Consumer history retrieved successfully',
    });
  } catch (error) {
    console.error(' getConsumerHistory: Error fetching consumer history:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Consumer History');
  }
};

export const addConsumer = async (req, res) => {
  try {
    const formData = req.validatedData;

    const result = await ConsumerDB.addConsumer(formData);

    // Invalidate consumer-related caches after adding consumer
    await invalidatePattern('consumers:*');
    await invalidatePattern('dashboard:*'); // Dashboard shows consumer stats

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: result,
      message: result.message,
    });
  } catch (error) {
    console.error('addConsumer: Error creating consumer:', error);
    return ResponseUtils.handleControllerError(error, res, 'Add Consumer');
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
        name: 'Communicating',
      },
      {
        value: meterStatusData.nonCommunicating,
        name: 'Non-Communicating',
      },
    ];

    return ResponseUtils.sendSuccess(res, {
      data: formattedData,
      message: 'Meter status retrieved successfully',
    });
  } catch (error) {
    console.error('getMeterStatus: Error fetching meter status:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Meter Status');
  }
};

// Occupancy Status Controllers
export const getOccupancyConfirmation = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Meter number is required',
        hint: 'Please provide the meterNumber query parameter',
      });
    }

    const confirmationData = await ConsumerDB.getOccupancyConfirmation(meterNumber);

    if (!confirmationData) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumer not found for this meter number',
        hint: 'Please verify the meter number and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: confirmationData,
      message: 'Occupancy confirmation data retrieved successfully',
    });
  } catch (error) {
    console.error('getOccupancyConfirmation: Error fetching confirmation data:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Occupancy Confirmation');
  }
};

export const getOccupancyUsageSummary = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Meter number is required',
        hint: 'Please provide the meterNumber query parameter',
      });
    }

    const usageSummaryData = await ConsumerDB.getOccupancyUsageSummary(meterNumber);

    return ResponseUtils.sendSuccess(res, {
      data: usageSummaryData,
      message: 'Occupancy usage summary retrieved successfully',
    });
  } catch (error) {
    console.error('getOccupancyUsageSummary: Error fetching usage summary:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Occupancy Usage Summary');
  }
};

export const getOccupancyPayment = async (req, res) => {
  try {
    const { meterNumber, usageSummaryData } = req.query;

    if (!meterNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Meter number is required',
        hint: 'Please provide the meterNumber query parameter',
      });
    }

    // Parse usage summary data if provided
    let parsedUsageSummaryData = null;
    if (usageSummaryData) {
      try {
        parsedUsageSummaryData = JSON.parse(usageSummaryData);
      } catch (parseError) {
        console.error('Error parsing usage summary data:', parseError);
      }
    }

    const paymentData = await ConsumerDB.getOccupancyPayment(meterNumber, parsedUsageSummaryData);

    return ResponseUtils.sendSuccess(res, {
      data: paymentData,
      message: 'Occupancy payment data retrieved successfully',
    });
  } catch (error) {
    console.error('getOccupancyPayment: Error fetching payment data:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Occupancy Payment');
  }
};

export const getOccupancyFreezeStatus = async (req, res) => {
  try {
    const { meterNumber } = req.query;

    if (!meterNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Meter number is required',
        hint: 'Please provide the meterNumber query parameter',
      });
    }

    const freezeStatusData = await ConsumerDB.getOccupancyFreezeStatus(meterNumber);

    return ResponseUtils.sendSuccess(res, {
      data: freezeStatusData,
      message: 'Occupancy freeze status retrieved successfully',
    });
  } catch (error) {
    console.error('getOccupancyFreezeStatus: Error fetching freeze status:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Occupancy Freeze Status');
  }
};

// Razorpay Payment Methods
export const createOccupancyOrder = async (req, res) => {
  try {
    const { amount, meterNumber } = req.body;

    if (!amount || !meterNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Amount and meter number are required',
        hint: 'Please provide both amount and meterNumber in the request body',
      });
    }

    // Get consumer details using meter number
    const consumerDetails = await ConsumerDB.getConsumerByMeterNumber(meterNumber);

    if (!consumerDetails) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumer not found for the given meter number',
        hint: 'Please verify the meter number and try again',
      });
    }

    // Create Razorpay order
    const options = {
      amount: amount, // Amount is already in paise from frontend
      currency: 'INR',
      receipt: `OCCUPANCY_${meterNumber}_${Date.now()}`,
      notes: {
        consumer_id: consumerDetails.id,
        meter_number: meterNumber,
        consumer_name: consumerDetails.name,
        type: 'occupancy',
      },
    };

    const order = await ConsumerDB.createRazorpayOrder(options);

    // Store basic order details in occupancy_orders table
    await ConsumerDB.recordOccupancyOrder(
      order.id,
      consumerDetails.id,
      meterNumber,
      consumerDetails.name
    );

    return ResponseUtils.sendSuccess(res, {
      data: {
        orderId: order.id,
        order_id: order.id,
        amount: amount,
        currency: 'INR',
        is_existing_order: false,
      },
      message: 'Occupancy order created successfully',
    });
  } catch (error) {
    console.error('Error in createOccupancyOrder:', error);
    return ResponseUtils.handleControllerError(error, res, 'Create Occupancy Order');
  }
};

export const verifyOccupancyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount, meterNumber } =
      req.body;

    // Verify signature
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = ConsumerDB.verifyRazorpaySignature(body, razorpay_signature);

    if (!expectedSignature) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid payment signature',
        hint: 'Please verify the payment signature and try again',
      });
    }

    const payment = await ConsumerDB.fetchRazorpayPayment(razorpay_payment_id);

    // Check if payment was already processed
    const paymentExists = await ConsumerDB.checkPaymentProcessed(razorpay_payment_id);

    if (paymentExists) {
      return ResponseUtils.sendSuccess(res, {
        message: 'Payment already processed',
      });
    }

    if (payment.status === 'captured') {
      const consumerDetails = await ConsumerDB.getConsumerByMeterNumber(meterNumber);

      if (!consumerDetails) {
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Consumer not found for the given meter number',
          hint: 'Please verify the meter number and try again',
        });
      }

      // Record payment and update occupancy order with all details
      await ConsumerDB.recordOccupancyPayment(
        razorpay_payment_id,
        razorpay_order_id,
        amount,
        consumerDetails,
        meterNumber
      );

      return ResponseUtils.sendSuccess(res, {
        message: 'Payment verified and processed successfully',
      });
    }

    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Payment not captured',
      hint: 'The payment was not successfully captured. Please try again.',
    });
  } catch (error) {
    console.error('Error in verifyOccupancyPayment:', error);
    return ResponseUtils.handleControllerError(error, res, 'Verify Occupancy Payment');
  }
};


// Export consumers to Excel
export const exportConsumersToExcel = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;
    const status = req.query.status;
    const date = req.query.date ? req.query.date.trim() : '';
    const search = req.query.search;
    const startDate = convertDateFormat(req.query.startDate);
    const endDate = convertDateFormat(req.query.endDate);

    const filters = {
      locationId: userLocationId,
      connectionType: req.query.connectionType,
      category: req.query.category,
      search: search,
      date: date,
      startDate: startDate,
      endDate: endDate,
    };

    const consumersData = await ConsumerDB.getAllConsumers(1, 10000, filters);
    const rows = mapConsumersToRows(consumersData.data, status, false, null, filters);

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(rows);

    worksheet['!cols'] = [
      { wch: 8 }, // S.No
      { wch: 15 }, // Consumer Number
      { wch: 15 }, // UID
      { wch: 25 }, // Consumer Name
      { wch: 15 }, // Meter SI No
      { wch: 18 }, // Consumption(kWh)
      { wch: 18 }, // Consumption(KVAh)
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Consumers List');
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const fileName = `consumers_list_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', excelBuffer.length);

    res.send(excelBuffer);
  } catch (error) {
    console.error('Error exporting consumers to Excel:', error);
    return ResponseUtils.handleControllerError(error, res, 'Export Consumers To Excel');
  }
};
