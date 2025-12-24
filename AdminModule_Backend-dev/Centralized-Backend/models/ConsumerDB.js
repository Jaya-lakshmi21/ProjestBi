/**
 * ConsumerDB - Data Access Layer for Consumers
 *
 * CLEAN VERSION - Following YAGNI and Single Responsibility:
 * - Only database queries
 * - No business logic
 * - No calculations
 * - No external service integrations
 */

import { PrismaClient } from '@prisma/client';
import { calcDuration, calculateActiveDuration } from '../utils/dateUtils.js';
import { formatDbTimestampHumanReadable } from '../utils/utils.js';

const prisma = new PrismaClient();

class ConsumerDB {
    /**
     * Get all consumers - Returns only specific fields
     * Returns: id, consumerNumber, name, locationId, uid, sanctionedLoad
     */
    static async getAllConsumersRaw(filters = {}) {
        try {
            // Build where clause
            const whereClause = {};

            if (filters.connectionType && filters.connectionType !== 'all') {
                whereClause.connectionType = filters.connectionType;
            }

            if (filters.category && filters.category !== 'all') {
                whereClause.category = filters.category;
            }

            if (filters.locationId) {
                whereClause.locationId = parseInt(filters.locationId);
            }

            if (filters.search?.trim()) {
                const searchTerm = filters.search.trim();
                whereClause.OR = [
                    { consumerNumber: { contains: searchTerm, mode: 'insensitive' } },
                    { name: { contains: searchTerm, mode: 'insensitive' } },
          { uid: { contains: searchTerm, mode: 'insensitive' } },
                ];
            }

            // Fetch consumers with specific fields only
            return await prisma.consumers.findMany({
                where: whereClause,
                select: {
                    id: true,
                    consumerNumber: true,
                    name: true,
                    locationId: true,
                    uid: true,
          sanctionedLoad: true,
                },
        orderBy: { createdAt: 'desc' },
            });
        } catch (error) {
            console.error('ConsumerDB.getAllConsumersRaw:', error);
            throw error;
        }
    }

    /**
     * Get paginated list of consumers with optional filters
     */
    static async getAllConsumers(page = 1, limit = 10, filters = {}) {
    try {
        const skip = (page - 1) * limit;

            // Handle vacant consumers
        if (filters.status === 'vacant') {
            const totalCount = await prisma.vacated_consumers.count();
            const vacatedConsumers = await prisma.vacated_consumers.findMany({
                orderBy: { vacation_date: 'desc' },
                skip,
          take: limit,
            });

            return {
                data: vacatedConsumers,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalCount / limit),
                    totalCount,
                    limit,
                    hasNextPage: page < Math.ceil(totalCount / limit),
            hasPrevPage: page > 1,
          },
            };
        }

            // Build where clause
        const whereClause = {};

            if (filters.connectionType && filters.connectionType !== 'all') {
                whereClause.connectionType = filters.connectionType;
            }

            if (filters.category && filters.category !== 'all') {
                whereClause.category = filters.category;
            }

            if (filters.locationId) {
                whereClause.locationId = parseInt(filters.locationId);
            }

        if (filters.search && filters.search.trim() !== '') {
            const searchTerm = filters.search.trim();
            whereClause.OR = [
                { consumerNumber: { contains: searchTerm, mode: 'insensitive' } },
                { name: { contains: searchTerm, mode: 'insensitive' } },
          { uid: { contains: searchTerm, mode: 'insensitive' } },
            ];
        }

            // Handle meter ID filtering - convert to consumer IDs
            if (filters.meterIds) {
                const meterIds = this._normalizeMeterIds(filters.meterIds);
                if (meterIds.length > 0) {
                    const consumerIds = await this._getConsumerIdsByMeterIds(meterIds);
                    if (consumerIds.length === 0) {
                        return this._emptyPaginatedResponse(page, limit);
                    }
                    whereClause.id = { in: consumerIds };
                }
        }

        const totalCount = await prisma.consumers.count({ where: whereClause });

        const consumers = await prisma.consumers.findMany({
            where: whereClause,
            include: {
                locations: true,
                bills: { include: { meters: true } },
                consumer_documents: true,
          prepaid_accounts: true,
            },
            orderBy: { createdAt: 'desc' },
            skip,
        take: limit,
        });

            // Fetch all meters for these consumers in ONE query (avoid N+1)
            const locationIds = consumers.map(c => c.locationId);
            const allMeters = await prisma.meters.findMany({
                where: { locationId: { in: locationIds } },
                select: {
                    id: true,
                    meterNumber: true,
                    serialNumber: true,
                    status: true,
          locationId: true,
        },
            });

            // Group meters by locationId for fast lookup
            const metersByLocation = new Map();
            allMeters.forEach(meter => {
                if (!metersByLocation.has(meter.locationId)) {
                    metersByLocation.set(meter.locationId, []);
                }
                metersByLocation.get(meter.locationId).push(meter);
            });

            // Attach meters to consumers and apply search filter if needed
            const consumersWithMeters = consumers.map(consumer => {
                let meters = metersByLocation.get(consumer.locationId) || [];

                // Filter meters by search term if provided
                if (filters.search?.trim()) {
                    const searchLower = filters.search.trim().toLowerCase();
          meters = meters.filter(
            m =>
                        m.serialNumber?.toLowerCase().includes(searchLower) ||
                        m.meterNumber?.toLowerCase().includes(searchLower)
                );
            }

            return { ...consumer, meters };
            });

        const totalPages = Math.ceil(totalCount / limit);

        return {
            data: consumersWithMeters,
            pagination: {
                currentPage: page,
                totalPages,
                totalCount,
                limit,
                hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        };
    } catch (error) {
            console.error('ConsumerDB.getAllConsumers:', error);
        throw error;
    }
}

    /**
     * Get consumer by consumer number
     */
    static async getConsumerByNumber(consumerNumber) {
        try {
                    return await prisma.consumers.findUnique({
            where: { consumerNumber },
            include: {
                locations: true,
          bills: { include: { meters: true } },
        },
        });
        } catch (error) {
            console.error('ConsumerDB.getConsumerByNumber:', error);
            throw error;
        }
    }

    /**
     * Get consumer by UID
     */
    static async getConsumerByUID(uid) {
        try {
            return await prisma.consumers.findUnique({
                where: { uid },
                include: {
                    locations: true,
          bills: { include: { meters: true } },
        },
            });
        } catch (error) {
            console.error('ConsumerDB.getConsumerByUID:', error);
            throw error;
        }
    }

    /**
     * Get consumer by identifier (tries UID first, then consumer number)
     */
    static async getConsumerByIdentifier(identifier) {
        try {
            // Try UID first if it looks like a UID (alphanumeric)
            if (identifier && /^[A-Z0-9]+$/.test(identifier)) {
                const consumerByUID = await this.getConsumerByUID(identifier);
                if (consumerByUID) return consumerByUID;
            }

            // Fallback to consumer number
            return await this.getConsumerByNumber(identifier);
        } catch (error) {
            console.error('ConsumerDB.getConsumerByIdentifier:', error);
            throw error;
        }
    }

    /**
     * Get consumer by meter number
     */
    static async getConsumerByMeterNumber(meterNumber) {
        try {
            const meter = await prisma.meters.findUnique({
                where: { meterNumber },
        select: { locationId: true, consumerid: true },
            });

            if (!meter || !meter.locationId) {
                return null;
            }

            return await prisma.consumers.findFirst({
                where: { locationId: meter.locationId },
                include: {
                    locations: true,
          bills: { include: { meters: true } },
        },
            });
        } catch (error) {
            console.error('ConsumerDB.getConsumerByMeterNumber:', error);
            throw error;
        }
    }

    /**
     * Get meters for a consumer
     */
    static async getMetersByConsumer(consumerId) {
        try {
            const consumer = await prisma.consumers.findUnique({
                where: { id: consumerId },
        select: { locationId: true },
            });

            if (!consumer) return [];

            return await prisma.meters.findMany({
                where: { locationId: consumer.locationId },
                include: {
                    meter_configurations: true,
                    meter_readings: {
                        orderBy: { readingDate: 'desc' },
            take: 1,
          },
        },
            });
        } catch (error) {
            console.error('ConsumerDB.getMetersByConsumer:', error);
            throw error;
        }
    }

    /**
     * Get latest meter reading for a meter
     */
    static async getLatestMeterReading(meterId) {
        try {
            return await prisma.meter_readings.findFirst({
                where: { meterId },
        orderBy: { readingDate: 'desc' },
            });
        } catch (error) {
            console.error('ConsumerDB.getLatestMeterReading:', error);
            throw error;
        }
    }

    /**
     * Get meter ID by consumer number
     */
    static async getMeterIdByConsumerNumber(consumerNumber) {
        try {
            const consumer = await prisma.consumers.findUnique({
                where: { consumerNumber },
        select: { locationId: true },
            });

            if (!consumer) return null;

            const meter = await prisma.meters.findFirst({
                where: { locationId: consumer.locationId },
        select: { id: true },
            });

            return meter?.id || null;
        } catch (error) {
            console.error('ConsumerDB.getMeterIdByConsumerNumber:', error);
            throw error;
        }
    }

    /**
     * Get location hierarchy for a location
     */
    static async getLocationHierarchy(locationId) {
        try {
            const hierarchy = [];
            let currentLocationId = locationId;

            while (currentLocationId) {
                const location = await prisma.locations.findUnique({
                    where: { id: currentLocationId },
          include: { location_types: true },
                });

                if (!location) break;

                hierarchy.unshift({
                    id: location.id,
                    name: location.name,
                    code: location.code,
          type: location.location_types?.name,
                });

                currentLocationId = location.parentId;
            }

            return hierarchy;
        } catch (error) {
            console.error('ConsumerDB.getLocationHierarchy:', error);
            throw error;
        }
    }

    /**
     * Get bills for a consumer
     */
    static async getConsumerBills(consumerId, limit = 12) {
        try {
            return await prisma.bills.findMany({
                where: { consumerId },
                orderBy: { createdAt: 'desc' },
                take: limit,
                include: {
          meters: true,
        },
            });
        } catch (error) {
            console.error('ConsumerDB.getConsumerBills:', error);
            throw error;
        }
    }

    /**
     * Get payment history for a consumer
     */
    static async getPaymentHistory(consumerId, limit = 10) {
        try {
            return await prisma.payments.findMany({
                where: {
                    bills: {
            consumerId,
          },
                },
                orderBy: { createdAt: 'desc' },
                take: limit,
                include: {
          bills: true,
        },
            });
        } catch (error) {
            console.error('ConsumerDB.getPaymentHistory:', error);
            throw error;
        }
    }

    /**
   * Create a new consumer with meter assignment
   * Handles three cases:
   * 1. Create new consumer with selected meter
   * 2. Share meter with existing consumer (when meter already assigned)
   * 3. Add new consumer to shared meter
   */
  static async addConsumer(formData) {
    try {
      if (!formData.meterNumber) {
        throw new Error('Meter number is required');
      }

      // Execute all logic in a single transaction
      const result = await prisma.$transaction(async tx => {
        // Get meter by meter number
        const meter = await tx.meters.findFirst({
          where: { meterNumber: formData.meterNumber },
        });

        if (!meter) {
          throw new Error(`Meter ${formData.meterNumber} not found`);
        }

        // Check if meter is already assigned to any consumer
        const existingConsumerWithMeter = await tx.consumers.findFirst({
                    where: {
            locationId: meter.locationId,
            OR: [{ isPrimary: true }, { isShared: true }],
          },
        });

        let message = '';
        let responseData = {};

        // Case 3: If existingConsumerId is provided, this is Case 3
        if (formData.existingConsumerId) {
          // Verify the existing consumer exists
          const existingConsumer = await tx.consumers.findUnique({
            where: { id: parseInt(formData.existingConsumerId) },
          });

          if (!existingConsumer) {
            throw new Error(`Existing consumer with ID ${formData.existingConsumerId} not found`);
          }

          // Update the existing consumer to be primary
          const updatedExistingConsumer = await tx.consumers.update({
            where: { id: parseInt(formData.existingConsumerId) },
                data: {
              isPrimary: true,
              isShared: false,
              updatedAt: new Date(),
            },
          });

          // Map form data to database structure
          const mappedData = this.mapFrontendToBackendFields({
            ...formData,
            locationId: meter.locationId,
          });

          // Create new shared consumer
          const newSharedConsumer = await this.createConsumerRecord(
            tx,
            mappedData,
            await this.generateConsumerUID(),
            false, // isPrimary = false
            true // isShared = true
          );

          responseData = {
            newSharedConsumer,
            existingPrimaryConsumer: updatedExistingConsumer,
            assignedMeter: {
              id: meter.id,
              meterNumber: meter.meterNumber,
              serialNumber: meter.serialNumber,
              locationId: meter.locationId,
            },
          };

          message = 'New consumer linked to existing meter successfully';
        } else if (!existingConsumerWithMeter) {
          // Case 1: Create New Consumer with Selected Meter
          const hasSharedConsumers =
            formData.sharedMeter && formData.sharedConsumers && formData.sharedConsumers.length > 0;

          // Map form data to database structure
          const mappedData = this.mapFrontendToBackendFields({
            ...formData,
            locationId: meter.locationId,
          });

          // Create primary consumer
          const primaryConsumer = await this.createConsumerRecord(
            tx,
            mappedData,
            await this.generateConsumerUID(),
            hasSharedConsumers, // isPrimary
            false // isShared
          );

          // Assign meter to primary consumer
          await tx.meters.update({
            where: { id: meter.id },
            data: { consumerid: primaryConsumer.id },
          });

          responseData = {
            primaryConsumer,
            assignedMeter: {
              id: meter.id,
              meterNumber: meter.meterNumber,
              serialNumber: meter.serialNumber,
              locationId: meter.locationId,
            },
          };

          // Create shared consumers if provided
          if (hasSharedConsumers) {
            const sharedConsumers = [];
            for (const sharedData of formData.sharedConsumers) {
              const mappedSharedData = this.mapFrontendToBackendFields({
                ...sharedData,
                locationId: meter.locationId,
              });

              const sharedConsumer = await this.createConsumerRecord(
                tx,
                mappedSharedData,
                await this.generateConsumerUID(),
                false, // isPrimary
                true // isShared
              );
              sharedConsumers.push(sharedConsumer);
            }
            responseData.sharedConsumers = sharedConsumers;
            message = 'Meter shared successfully among consumers';
          } else {
            message = 'Consumer created successfully with meter assignment';
          }
        } else {
          // Case 2: Meter already assigned but no existingConsumerId provided
          throw new Error(
            'Meter is already assigned to a consumer. Please provide existingConsumerId to share the meter.'
          );
        }

        return {
          message,
          ...responseData,
        };
      });

      return result;
            } catch (error) {
      console.error('ConsumerDB.addConsumer: Error creating consumer:', error);
            throw error;
        }
    }

  /**
   * Helper method to map frontend field names to backend field names
   */
  static mapFrontendToBackendFields(consumerData) {
    // Validate and format connection date
    let connectionDate = consumerData.move_in_date || consumerData.connectionDate;
    if (connectionDate) {
      const parsedDate = new Date(connectionDate);
      if (isNaN(parsedDate.getTime())) {
        connectionDate = null; // Will be handled in createConsumerRecord
      }
    }

    return {
      consumerNumber: consumerData.consumerNumber || `CON-${Date.now()}`,
      name: `${consumerData.first_name || ''} ${consumerData.last_name || ''}`.trim(),
      email: consumerData.email || null,
      primaryPhone: consumerData.phone || consumerData.primaryPhone,
      alternatePhone: consumerData.alternatePhone || null,
      idType:
        {
          aadhar: 'NATIONAL_ID',
          passport: 'PASSPORT',
          driving_license: 'DRIVING_LICENSE',
          voter_id: 'VOTER_ID',
          tax_id: 'TAX_ID',
        }[consumerData.id_type] || 'NATIONAL_ID',
      idNumber: consumerData.id_number || consumerData.idNumber,
      connectionType:
        {
          lt: 'RESIDENTIAL',
          ht: 'COMMERCIAL',
          industrial: 'INDUSTRIAL',
          agricultural: 'AGRICULTURAL',
          ht_11kv: 'HT_11KV',
          ht_33kv: 'HT_33KV',
          ht_66kv: 'HT_66KV',
        }[consumerData.account_type] || 'RESIDENTIAL',
      category:
        {
          domestic: 'DOMESTIC',
          commercial: 'COMMERCIAL',
          industrial: 'INDUSTRIAL',
          agricultural: 'AGRICULTURAL',
          government: 'GOVERNMENT',
          small_commercial: 'SMALL_COMMERCIAL',
          large_commercial: 'LARGE_COMMERCIAL',
        }[consumerData.property_type] || 'DOMESTIC',
      sanctionedLoad: parseFloat(consumerData.sanctionedLoad || 1),
      connectionDate: connectionDate,
      locationId: consumerData.locationId ? parseInt(consumerData.locationId) : null,
      billingCycle: consumerData.billingCycle || 'MONTHLY',
      billDeliveryMode: consumerData.billDeliveryMode || ['EMAIL'],
      defaultPaymentMethod: consumerData.defaultPaymentMethod || null,
      creditScore: consumerData.creditScore ? parseInt(consumerData.creditScore) : null,
    };
  }

  /**
   * Generate unique consumer UID
   */
  static async generateConsumerUID() {
    const lastConsumer = await prisma.consumers.findFirst({
      where: { uid: { startsWith: 'BI25GMRA' } },
      orderBy: { uid: 'desc' },
    });

    let nextNumber = 1;
    if (lastConsumer?.uid) {
      const lastNumber = parseInt(lastConsumer.uid.replace('BI25GMRA', ''));
      nextNumber = lastNumber + 1;
    }

    return `BI25GMRA${nextNumber.toString().padStart(4, '0')}`;
  }

  /**
   * Create consumer record
   */
  static async createConsumerRecord(tx, data, uid, isPrimary = false, isShared = false) {
    // Validate and parse connection date
    let connectionDate = new Date();
    if (data.connectionDate) {
      const parsedDate = new Date(data.connectionDate);
      if (!isNaN(parsedDate.getTime())) {
        connectionDate = parsedDate;
      }
    }

    const consumerData = {
      consumerNumber: data.consumerNumber,
      uid: uid,
      name: data.name,
      email: data.email,
      primaryPhone: data.primaryPhone,
      alternatePhone: data.alternatePhone,
      idType: data.idType,
      idNumber: data.idNumber,
      connectionType: data.connectionType,
      category: data.category,
      sanctionedLoad: data.sanctionedLoad,
      connectionDate: connectionDate,
      locationId: data.locationId || 1,
      billingCycle: data.billingCycle,
      billDeliveryMode: data.billDeliveryMode,
      defaultPaymentMethod: data.defaultPaymentMethod,
      creditScore: data.creditScore,
      isPrimary: isPrimary,
      isShared: isShared,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return await tx.consumers.create({ data: consumerData });
  }

    /**
     * Update consumer
     */
    static async updateConsumer(consumerId, updateData) {
        try {
            return await prisma.consumers.update({
                where: { id: consumerId },
                data: updateData,
                include: {
          locations: true,
        },
            });
        } catch (error) {
            console.error('ConsumerDB.updateConsumer:', error);
            throw error;
        }
    }

    /**
     * Delete consumer (soft delete - move to vacated)
     */
    static async deleteConsumer(consumerId) {
        try {
            return await prisma.consumers.delete({
        where: { id: consumerId },
            });
        } catch (error) {
            console.error('ConsumerDB.deleteConsumer:', error);
            throw error;
        }
    }

    /**
     * Get snapshot data for meter in date range
     */
    static async getSnapshotData(meterId, startDate, endDate) {
        try {
            return await prisma.snapshot_data.findMany({
                where: {
                    meterId,
                    snapshot_Time: {
                        gte: new Date(startDate),
            lte: new Date(endDate),
          },
                },
        orderBy: { snapshot_Time: 'asc' },
            });
        } catch (error) {
            console.error('ConsumerDB.getSnapshotData:', error);
            throw error;
        }
    }

    /**
     * Get billing data for meter
     */
    static async getBillingDataForMeter(meterId) {
        try {
            return await prisma.billing_data.findMany({
                        where: {
          meter_id: meterId.toString(),
                },
        orderBy: { bill_date: 'desc' },
            });
            } catch (error) {
            console.error('ConsumerDB.getBillingDataForMeter:', error);
            throw error;
        }
    }

    /**
     * Format location hierarchy as address string
     */
    static formatLocationHierarchyAsAddress(hierarchy) {
        if (!hierarchy || hierarchy.length === 0) return 'N/A';
        return hierarchy.map(loc => loc.name).join(', ');
    }

  /**
   * Get consumer alerts with duration calculation
   * Returns tamper events for a consumer with optimized duration calculation
   */
  static async getConsumerAlerts(consumerId, page = 1, limit = 10, search = '') {
    try {
      console.log(`🔍 [DEBUG] getConsumerAlerts called for consumerId: ${consumerId}`);

      // Get all meters for this consumer
      const meters = await this.getMetersByConsumer(consumerId);
      const meterIds = meters.map(m => m.id);

      console.log(`🔍 [DEBUG] Found ${meters.length} meters for consumer ${consumerId}:`, meterIds);

      if (meterIds.length === 0) {
        console.log(
          `🔍 [DEBUG] No meters found for consumer ${consumerId}, returning empty alerts`
        );
        return this._emptyPaginatedResponse(page, limit);
      }

      // Build where clause
      const whereClause = { meterId: { in: meterIds } };

      // Get ALL tamper events for search filtering (not paginated yet)
      const allTamperEvents = await prisma.tamper_events.findMany({
        where: whereClause,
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
        orderBy: { tamperDatetime: 'desc' },
      });

      console.log(`🔍 [DEBUG] Found ${allTamperEvents.length} tamper events for meters:`, meterIds);

      // Get all unique tamper type codes from the events to fetch descriptions
      const tamperTypeCodes = [...new Set(allTamperEvents.map(e => e.tamperType))];

      const tamperCodeDescriptions = await prisma.tamper_code_desc.findMany({
        where: {
          tamperCode: { in: tamperTypeCodes },
        },
      });

      // Create a lookup map for tamper codes to descriptions
      const tamperCodeMap = tamperCodeDescriptions.reduce((acc, desc) => {
        acc[desc.tamperCode] = desc.tamperDesc;
        return acc;
      }, {});

      // ✅ IMPLEMENTATION: Only show resolved events and active unresolved events
      // Separate active and resolved events
      const activeEvents = allTamperEvents.filter(e => e.tamperStatus === 0);
      const resolvedEvents = allTamperEvents.filter(e => e.tamperStatus === 1);

      console.log(
        `📊 Consumer Alerts - Total events: ${allTamperEvents.length}, Active: ${activeEvents.length}, Resolved: ${resolvedEvents.length}`
      );

      // Build a map: key = meterId-tamperType, value = array of all events (sorted by time)
      const eventPairs = new Map();

      // Add all events to the map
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
            // Create a paired resolved event - this represents a complete resolved event
            finalEvents.push({
              ...matchingActiveEvent, // Keep all active event data
              occurredOn: matchingActiveEvent.tamperDatetime, // Event occurred timestamp
              resolvedOn: resolvedEvent.tamperDatetime, // Event restored timestamp
              status: 'Resolved',
              tamperStatus: 1,
              updatedAt: resolvedEvent.updatedAt || resolvedEvent.tamperDatetime,
            });
            pairedActiveIndices.add(matchingIndex); // Mark as paired
          }
        });

        // Add all unpaired active events (still unresolved) - these are active events
        activeList.forEach((activeEvent, index) => {
          if (!pairedActiveIndices.has(index)) {
            finalEvents.push({
              ...activeEvent,
              occurredOn: activeEvent.tamperDatetime, // Event occurred timestamp
              resolvedOn: null, // No restoration yet
              status: 'Active',
              tamperStatus: 0,
              updatedAt: activeEvent.updatedAt,
            });
          }
        });
      });

      console.log(
        `✅ Consumer Alerts - Created ${finalEvents.length} events: ${
          finalEvents.filter(e => e.status === 'Resolved').length
        } resolved, ${finalEvents.filter(e => e.status === 'Active').length} active`
      );

      // Sort by occurred time descending (most recent first)
      finalEvents.sort((a, b) => new Date(b.occurredOn) - new Date(a.occurredOn));

      // Format for frontend table with optimized duration calculation
      const formattedEvents = finalEvents.map((e, index) => ({
        sno: index + 1,
        id: e.id,
        meterId: e.meterId,
        meterNumber: e.meters?.meterNumber || 'N/A',
        locationId: e.meters?.locationId || null,
        occurredOn: e.occurredOn ? formatDbTimestampHumanReadable(e.occurredOn) : null,
        resolvedOn: e.resolvedOn ? formatDbTimestampHumanReadable(e.resolvedOn) : null,
        status: e.status,
        duration:
          e.status === 'Resolved' && e.resolvedOn
            ? calcDuration(e.occurredOn, e.resolvedOn)
            : calculateActiveDuration(e.occurredOn) + ' (ongoing)',
        tamperDatetime: e.occurredOn,
        tamperType: e.tamperType,
        tamperTypeDesc: tamperCodeMap[e.tamperType] || `Unknown Code: ${e.tamperType}`,
        tamperStatus: e.tamperStatus,
        updatedAt: e.resolvedOn || new Date(),
        avgCurrent: e.avgCurrent,
        avgVoltage: e.avgVoltage,
        avgPowerFactor: e.avgPowerFactor,
        frequency: e.frequency,
        kwh: e.kwh,
        kwhImport: e.kwhImport,
        kwhExport: e.kwhExport,
        createdAt: e.createdAt,
      }));

      console.log(`🔍 [DEBUG] Formatted ${formattedEvents.length} events`);

      // Apply search filter if provided
      let filteredEvents = formattedEvents;
      if (search && search.trim()) {
        const searchTerm = search.toLowerCase().trim();
        filteredEvents = formattedEvents.filter(
          event =>
            (event.meterNumber && event.meterNumber.toLowerCase().includes(searchTerm)) ||
            (event.tamperTypeDesc && event.tamperTypeDesc.toLowerCase().includes(searchTerm)) ||
            (event.tamperDatetime && event.tamperDatetime.toLowerCase().includes(searchTerm))
        );
        console.log(`🔍 [DEBUG] After search filter: ${filteredEvents.length} events`);
      }

      // Apply pagination
      const totalCount = filteredEvents.length;
      const totalPages = Math.ceil(totalCount / limit);
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedEvents = filteredEvents.slice(startIndex, endIndex);

      console.log(
        `🔍 [DEBUG] Pagination: page=${page}, limit=${limit}, total=${totalCount}, returning=${paginatedEvents.length}`
      );

      return {
        data: paginatedEvents,
        pagination: {
          currentPage: page,
          totalPages: totalPages,
          totalCount: totalCount,
          limit: limit,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      };
    } catch (error) {
      console.error('ConsumerDB.getConsumerAlerts: Database error:', error);
      return this._emptyPaginatedResponse(page, limit);
    }
  }

    // ===== Private Helper Methods =====

    /**
     * Normalize meter IDs from various input formats
     * @private
     */
    static _normalizeMeterIds(meterIds) {
        if (Array.isArray(meterIds)) {
            return meterIds.map(id => parseInt(id)).filter(id => !isNaN(id));
        }
        if (typeof meterIds === 'string') {
      return meterIds
        .split(',')
        .map(s => parseInt(s.trim()))
        .filter(id => !isNaN(id));
        }
        if (typeof meterIds === 'number') {
            return [parseInt(meterIds)];
        }
        return [];
    }

    /**
     * Get consumer IDs by meter IDs
     * @private
     */
    static async _getConsumerIdsByMeterIds(meterIds) {
        const meters = await prisma.meters.findMany({
            where: { id: { in: meterIds } },
      select: { consumerid: true },
        });
        return [...new Set(meters.map(m => m.consumerid).filter(id => id !== null))];
    }

    /**
     * Return empty paginated response
     * @private
     */
    static _emptyPaginatedResponse(page, limit) {
        return {
            data: [],
            pagination: {
                currentPage: page,
                totalPages: 0,
                totalCount: 0,
                limit,
                hasNextPage: false,
        hasPrevPage: false,
      },
        };
    }
}

export default ConsumerDB;
