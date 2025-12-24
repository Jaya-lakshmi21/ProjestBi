/**
 * Service Layer Index
 *
 *
 * Central export point for all services with singleton initialization
 */

import { PrismaClient } from '@prisma/client';
import PaginationService from '../utils/Pagination.js';
import BillingCalculationService from './BillingCalculationService.js';
import ConsumptionService from './ConsumptionService.js';
import MeterConfigService from './MeterConfigService.js';
import TariffService from './TariffService.js';
import WidgetService from './WidgetService.js';

// Singleton instances
let serviceInstances = null;
export function initializeServices(prisma = null) {
  if (serviceInstances) {
    return serviceInstances;
  }

  // Use provided Prisma client or create new one
  const prismaClient = prisma || new PrismaClient();

  // Initialize services with dependencies (no cacheService needed - using redisCache directly)
  const meterConfigService = new MeterConfigService(prismaClient);
  const tariffService = new TariffService(prismaClient);
  const consumptionService = new ConsumptionService(prismaClient, meterConfigService);
  const billingCalculationService = new BillingCalculationService(
    prismaClient,
    tariffService,
    consumptionService
  );
  const widgetService = new WidgetService(
    prismaClient,
    consumptionService,
    billingCalculationService,
    meterConfigService
  );

  serviceInstances = {
    meterConfig: meterConfigService,
    tariff: tariffService,
    consumption: consumptionService,
    billing: billingCalculationService,
    widget: widgetService,
    pagination: PaginationService,
    prisma: prismaClient,
  };

  return serviceInstances;
}

/**
 * Get initialized services
 * @returns {object} Service instances
 */
export function getServices() {
  if (!serviceInstances) {
    return initializeServices();
  }
  return serviceInstances;
}

/**
 * Reset service instances (useful for testing)
 */
export function resetServices() {
  serviceInstances = null;
}

// Export individual service classes for direct instantiation if needed
export {
  BillingCalculationService,
  ConsumptionService,
  MeterConfigService,
  PaginationService,
  TariffService,
  WidgetService,
};

export default {
  initializeServices,
  getServices,
  resetServices,
};
