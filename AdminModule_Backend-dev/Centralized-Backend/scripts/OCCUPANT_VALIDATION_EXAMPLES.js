/**
 * Occupant Management System - Validation Examples
 *
 * This file provides example implementations for common validation scenarios
 * when working with the occupants table.
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

/**
 * Validation: Check for overlapping occupancy periods
 *
 * @param {number} consumerId - The consumer ID to check
 * @param {Date} moveInDate - Proposed move-in date
 * @param {Date} moveOutDate - Proposed move-out date (optional)
 * @returns {Promise<boolean>} - Returns true if no overlap, throws error if overlap
 */
async function validateNoOverlappingOccupancy(consumerId, moveInDate, moveOutDate = null) {
  // Build the date condition for overlapping periods
  const overlapCondition = {
    consumerId,
    isActive: true,
    OR: [
      // Case 1: New occupancy starts before existing move-out
      { moveOutDate: null, moveInDate: { lte: moveOutDate || new Date() } },
      // Case 2: New occupancy overlaps with existing period
      {
        moveInDate: { lte: moveOutDate || new Date() },
        OR: [{ moveOutDate: { gte: moveInDate } }, { moveOutDate: null }],
      },
    ],
  };

  const conflictingOccupants = await prisma.occupants.findMany({
    where: overlapCondition,
  });

  if (conflictingOccupants.length > 0) {
    const conflict = conflictingOccupants[0];
    throw new Error(
      `Overlapping occupancy detected. Existing occupant: ${conflict.name} ` +
        `(${conflict.moveInDate.toISOString().split('T')[0]} - ${conflict.moveOutDate ? conflict.moveOutDate.toISOString().split('T')[0] : 'present'})`
    );
  }

  return true;
}

/**
 * Create a new occupant with validation
 */
async function createOccupantWithValidation(data) {
  const { consumerId, moveInDate, moveOutDate } = data;

  // Validate no overlapping occupancy
  await validateNoOverlappingOccupancy(consumerId, moveInDate, moveOutDate);

  // Create the occupant
  const occupant = await prisma.occupants.create({
    data: {
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  return occupant;
}

/**
 * Move out an occupant and optionally move in a new one
 */
async function transferOccupancy(consumerId, oldOccupantId, newOccupantData) {
  // Use transaction to ensure atomicity
  return await prisma.$transaction(async tx => {
    // 1. Mark old occupant as inactive
    const oldOccupant = await tx.occupants.update({
      where: { id: oldOccupantId },
      data: {
        moveOutDate: new Date(),
        isActive: false,
        updatedAt: new Date(),
      },
    });

    // 2. Validate no overlap with any remaining active occupants
    if (newOccupantData) {
      await validateNoOverlappingOccupancy(
        consumerId,
        newOccupantData.moveInDate,
        newOccupantData.moveOutDate
      );

      // 3. Create new occupant
      const newOccupant = await tx.occupants.create({
        data: {
          ...newOccupantData,
          consumerId,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      return { oldOccupant, newOccupant };
    }

    return { oldOccupant, newOccupant: null };
  });
}

/**
 * Update occupancy status and handle meter reassignment
 */
async function updateOccupancyWithMeterReassignment(occupantId, meterId, moveOutData) {
  return await prisma.$transaction(async tx => {
    // 1. Get current occupant
    const currentOccupant = await tx.occupants.findUnique({
      where: { id: occupantId },
      include: { meters: true, consumers: true },
    });

    if (!currentOccupant) {
      throw new Error('Occupant not found');
    }

    // 2. Mark current occupant as inactive (if move-out)
    if (moveOutData) {
      await tx.occupants.update({
        where: { id: occupantId },
        data: {
          ...moveOutData,
          isActive: false,
          updatedAt: new Date(),
        },
      });
    }

    // 3. Check if there are other active occupants for this meter
    const otherActiveOccupants = await tx.occupants.findMany({
      where: {
        meterId,
        isActive: true,
        id: { not: occupantId },
      },
    });

    // If no other active occupants, consider meter as available
    if (otherActiveOccupants.length === 0 && moveOutData) {
      console.log(`Meter ${meterId} is now available for reassignment`);
    }

    return currentOccupant;
  });
}

/**
 * Get current active occupant(s) for a consumer
 */
async function getCurrentOccupants(consumerId) {
  return await prisma.occupants.findMany({
    where: {
      consumerId,
      isActive: true,
    },
    include: {
      meters: true,
      consumers: true,
    },
    orderBy: {
      moveInDate: 'desc',
    },
  });
}

/**
 * Get occupancy history for a consumer
 */
async function getOccupancyHistory(consumerId) {
  return await prisma.occupants.findMany({
    where: {
      consumerId,
    },
    include: {
      meters: {
        select: {
          id: true,
          meterNumber: true,
          serialNumber: true,
        },
      },
      consumers: {
        select: {
          id: true,
          consumerNumber: true,
          name: true,
        },
      },
    },
    orderBy: {
      moveInDate: 'desc',
    },
  });
}

/**
 * Find all occupants by type
 */
async function getOccupantsByType(occupancyType, includeActive = true) {
  const whereClause = {
    occupancyType,
    ...(includeActive ? { isActive: true } : {}),
  };

  return await prisma.occupants.findMany({
    where: whereClause,
    include: {
      consumers: true,
      meters: true,
    },
  });
}

/**
 * Validate and deactivate occupants past their move-out date
 */
async function cleanupExpiredOccupants() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiredOccupants = await prisma.occupants.findMany({
    where: {
      isActive: true,
      moveOutDate: {
        lte: today,
      },
    },
  });

  if (expiredOccupants.length > 0) {
    await prisma.occupants.updateMany({
      where: {
        id: { in: expiredOccupants.map(o => o.id) },
      },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    console.log(`Deactivated ${expiredOccupants.length} expired occupants`);
  }

  return expiredOccupants;
}

/**
 * Get occupancy statistics for a consumer
 */
async function getOccupancyStatistics(consumerId) {
  const occupants = await prisma.occupants.findMany({
    where: { consumerId },
  });

  const activeCount = occupants.filter(o => o.isActive).length;
  const totalCount = occupants.length;

  const typeDistribution = occupants.reduce((acc, o) => {
    acc[o.occupancyType] = (acc[o.occupancyType] || 0) + 1;
    return acc;
  }, {});

  const avgOccupancyDuration =
    occupants
      .filter(o => o.moveOutDate)
      .reduce((sum, o) => {
        const duration = o.moveOutDate - o.moveInDate;
        return sum + duration;
      }, 0) / Math.max(occupants.filter(o => o.moveOutDate).length, 1);

  return {
    totalOccupants: totalCount,
    activeOccupants: activeCount,
    historicalOccupants: totalCount - activeCount,
    typeDistribution,
    averageOccupancyDurationMs: avgOccupancyDuration,
    averageOccupancyDurationDays: Math.round(avgOccupancyDuration / (1000 * 60 * 60 * 24)),
  };
}

/**
 * Example: Handle tenant changeover with meter reassignment
 */
async function handleTenantChangeover(consumerId, oldTenantId, newTenantData) {
  try {
    // 1. Validate we can create new occupant
    await validateNoOverlappingOccupancy(
      consumerId,
      newTenantData.moveInDate,
      newTenantData.moveOutDate
    );

    // 2. Perform transfer
    const result = await transferOccupancy(consumerId, oldTenantId, newTenantData);

    console.log('Tenant changeover completed:', result);
    return result;
  } catch (error) {
    console.error('Tenant changeover failed:', error.message);
    throw error;
  }
}

/**
 * Example: Bulk create occupants (e.g., from migration)
 */
async function bulkCreateOccupants(occupantsData) {
  return await prisma.$transaction(
    async tx => {
      const created = [];
      for (const data of occupantsData) {
        // Skip validation for bulk operations
        const occupant = await tx.occupants.create({
          data: {
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
        created.push(occupant);
      }
      return created;
    },
    {
      timeout: 30000, // 30 seconds for bulk operations
    }
  );
}

// Export functions for use in your application
module.exports = {
  validateNoOverlappingOccupancy,
  createOccupantWithValidation,
  transferOccupancy,
  updateOccupancyWithMeterReassignment,
  getCurrentOccupants,
  getOccupancyHistory,
  getOccupantsByType,
  cleanupExpiredOccupants,
  getOccupancyStatistics,
  handleTenantChangeover,
  bulkCreateOccupants,
};

// Example usage
if (require.main === module) {
  (async () => {
    try {
      // Example: Get current occupants for consumer 1
      const occupants = await getCurrentOccupants(1);
      console.log('Current occupants:', occupants);

      // Example: Get statistics
      const stats = await getOccupancyStatistics(1);
      console.log('Statistics:', stats);

      // Example: Cleanup expired
      const cleaned = await cleanupExpiredOccupants();
      console.log('Cleaned up:', cleaned.length);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
