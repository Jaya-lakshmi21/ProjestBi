import { PrismaClient } from '@prisma/client';
import {
  getDateInYMDFormat,
  generateBillNumber,
  getCategoryInt,
  calculateRMDPenalties,
  calculateDemandCharges,
  getBillingPeriodDates,
} from '../utils/utils.js';
import ConsumerDB from './ConsumerDB.js';

const prisma = new PrismaClient();

class BillingDB {
  static async getPostpaidBillingStats(locationFilter = null, filters = {}) {
    try {
      const whereClause = {};

      // Apply location filtering if provided
      if (locationFilter && !locationFilter.isAdmin) {
        if (
          locationFilter.condition === '1=0' ||
          !locationFilter.meterIds ||
          locationFilter.meterIds.length === 0
        ) {
          // No access - return empty stats
          return {
            totalBills: 0,
            totalAmount: 0,
            outstandingAmount: 0,
            overdueAmount: 0,
            paidAmount: 0,
            realizationPercentage: 0,
            pendingCount: 0,
            overdueCount: 0,
            paidCount: 0,
          };
        }

        // Apply meter-based filtering for non-admin users
        whereClause.meterId = { in: locationFilter.meterIds };
      }

      // Only apply month/year filters if explicitly provided
      if (filters && filters.billMonth && filters.billYear) {
        whereClause.billMonth = parseInt(filters.billMonth);
        whereClause.billYear = parseInt(filters.billYear);
      }
      // If no month/year filters provided, show all data (no additional where clause)

      const bills = await prisma.bills.findMany({
        where: whereClause,
        include: {
          consumers: true,
          meters: true,
          payments: true,
        },
      });

      const totalBills = bills.length;
      const totalAmount = bills.reduce((sum, bill) => sum + Number(bill.totalAmount || 0), 0);

      const outstandingAmount = bills.reduce((sum, bill) => {
        const totalPaid = Number(bill.paidAmount || 0);
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        return sum + (outstanding > 0 ? outstanding : 0);
      }, 0);

      const overdueAmount = bills.reduce((sum, bill) => {
        const totalPaid = Number(bill.paidAmount || 0);
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        const currentDate = new Date(getDateInYMDFormat());
        const dueDate = new Date(bill.dueDate);
        const isOverdue = dueDate < currentDate && outstanding > 0;

        // Debug logging
        if (outstanding > 0) {
          console.log(
            `Bill ${bill.id}: Outstanding=${outstanding}, DueDate=${dueDate.toISOString()}, CurrentDate=${currentDate.toISOString()}, IsOverdue=${isOverdue}`
          );
        }

        return sum + (isOverdue ? outstanding : 0);
      }, 0);

      const paidAmount = bills.reduce((sum, bill) => sum + Number(bill.paidAmount || 0), 0);

      const realizationPercentage = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

      const pendingCount = bills.filter(bill => bill.status === 'GENERATED').length;
      const overdueCount = bills.filter(bill => {
        const totalPaid = Number(bill.paidAmount || 0);
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        return bill.dueDate < new Date(getDateInYMDFormat()) && outstanding > 0;
      }).length;
      const paidCount = bills.filter(bill => {
        const totalPaid = Number(bill.paidAmount || 0);
        return totalPaid >= Number(bill.totalAmount || 0);
      }).length;

      const stats = {
        totalBills,
        totalAmount: Number(totalAmount.toFixed(2)),
        outstandingAmount: Number(outstandingAmount.toFixed(2)),
        overdueAmount: Number(overdueAmount.toFixed(2)),
        paidAmount: Number(paidAmount.toFixed(2)),
        realizationPercentage: Number(realizationPercentage.toFixed(2)),
        pendingCount,
        overdueCount,
        paidCount,
      };

      // Debug summary
      console.log(`📊 Billing Stats Summary:`);
      console.log(`   Total Bills: ${totalBills}`);
      console.log(`   Outstanding Amount: ₹${outstandingAmount.toFixed(2)}`);
      console.log(`   Overdue Amount: ₹${overdueAmount.toFixed(2)}`);
      console.log(`   Paid Amount: ₹${paidAmount.toFixed(2)}`);
      console.log(`   Overdue Count: ${overdueCount}`);

      return stats;
    } catch (error) {
      console.error(' BillingDB.getPostpaidBillingStats: Database error:', error);
      throw error;
    }
  }

  static async getPostpaidBillingTable(page = 1, limit = 10, filters = {}, locationFilter = null) {
    try {
      const skip = (page - 1) * limit;

      const whereClause = {};

      // Apply location filtering if provided
      if (locationFilter && !locationFilter.isAdmin) {
        if (
          locationFilter.condition === '1=0' ||
          !locationFilter.meterIds ||
          locationFilter.meterIds.length === 0
        ) {
          // No access - return empty result
          return {
            data: [],
            pagination: {
              currentPage: page,
              totalPages: 0,
              totalCount: 0,
              limit: limit,
              hasNextPage: false,
              hasPrevPage: false,
            },
          };
        }

        // Apply meter-based filtering for non-admin users
        whereClause.meterId = { in: locationFilter.meterIds };
      }

      if (filters.status) {
        if (filters.status === 'Paid') {
          whereClause.isPaid = true; // Paid bills
        } else if (filters.status === 'Overdue') {
          whereClause.isPaid = false;
          whereClause.dueDate = { lt: new Date() }; // Due date passed
        } else if (filters.status === 'Unpaid') {
          whereClause.isPaid = false;
          whereClause.dueDate = { gte: new Date() }; // Still before due date
        } else {
          whereClause.status = filters.status;
        }
      }

      if (filters.consumerNumber) {
        whereClause.consumers = {
          consumerNumber: {
            contains: filters.consumerNumber,
            mode: 'insensitive',
          },
        };
      }

      if (filters.billNumber) {
        whereClause.billNumber = {
          contains: filters.billNumber,
          mode: 'insensitive',
        };
      }

      // By default, show only latest month bills unless billMonth/billYear explicitly provided
      if (!filters.billMonth && !filters.billYear) {
        try {
          const latest = await prisma.bills.findFirst({
            orderBy: [{ billYear: 'desc' }, { billMonth: 'desc' }, { createdAt: 'desc' }],
            select: { billMonth: true, billYear: true },
          });
          if (latest) {
            whereClause.billMonth = latest.billMonth;
            whereClause.billYear = latest.billYear;
          }
        } catch (_e) {
          // ignore fallback – return all if latest query fails
        }
      } else {
        if (filters.billMonth) whereClause.billMonth = parseInt(filters.billMonth);
        if (filters.billYear) whereClause.billYear = parseInt(filters.billYear);
      }

      const totalCount = await prisma.bills.count({
        where: whereClause,
      });

      const bills = await prisma.bills.findMany({
        where: whereClause,
        include: {
          consumers: {
            select: {
              consumerNumber: true,
              name: true,
              primaryPhone: true,
              email: true,
              sanctionedLoad: true,
              category: true,
              locations: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },
          meters: {
            select: {
              meterNumber: true,
              serialNumber: true,
              type: true,
              phase: true,
              manufacturer: true,
              model: true,
              locations: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      });

      const billingData = bills.map((bill, index) => {
        const totalAmount = Number(bill.totalAmount || 0);
        const paidAmount = Number(bill.paidAmount || 0);
        const outstandingAmount = totalAmount - paidAmount;

        // Calculate demand values
        const contractedMD = Number(bill.consumers?.sanctionedLoad || 0);
        const minBillingDemand = contractedMD * 0.8;

        // Extract charges from otherCharges JSON (spreadsheet format)
        const otherCharges = bill.otherCharges || {};
        const electricityDuty = Number(otherCharges.electricityDuty || 0);
        const imcCharge = Number(otherCharges.imc || 0);
        const demandPenalty = Number(otherCharges.demandPenalty || 0);
        const gst = Number(otherCharges.gst || 0);

        // Extract spreadsheet-specific fields
        const unitRate = Number(otherCharges.unitRate || 0);
        const contractedLoad = Number(
          otherCharges.contractedLoad || bill.consumers?.sanctionedLoad || 0
        );
        const recordedMaxDemand = Number(otherCharges.recordedMaxDemand || 0);
        const demandForBilling = Number(otherCharges.demandForBilling || 0);
        const rmdPercentage = Number(otherCharges.rmdPercentage || 0);
        const energyMultiplier = Number(otherCharges.energyMultiplier || 1);
        const isInclusiveRate = Boolean(otherCharges.isInclusiveRate || false);
        const category = otherCharges.category || bill.consumers?.category || 'UNKNOWN';
        const connectionType =
          otherCharges.connectionType || bill.consumers?.connectionType || 'UNKNOWN';

        // Determine status (UI-facing, not DB)
        let status = bill.status;

        // Explicit mapping for UI
        if (bill.isPaid || outstandingAmount <= 0) {
          status = 'Paid';
        } else if (outstandingAmount > 0 && bill.dueDate < new Date()) {
          status = 'Overdue';
        } else if (outstandingAmount > 0) {
          status = 'Outstanding';
        }

        return {
          // Frontend column mapping - matching Postpaid.tsx tableColumns
          sNo: 0, // Will be set by frontend
          aldCompanyName: bill.consumers?.name || 'N/A',
          aldCompanyCode: bill.consumers?.consumerNumber || 'N/A',
          location: bill.consumers?.locations?.name || 'N/A',
          unitName: bill.consumers?.name || 'N/A',
          billMonth: bill.billMonth,
          billYear: bill.billYear,
          contractedMD: contractedLoad.toFixed(2),
          recordedMD: recordedMaxDemand.toFixed(2),
          minBillingDemand: minBillingDemand.toFixed(2),
          demandForBilling: demandForBilling.toFixed(2),
          openingReadingDate: bill.fromDate
            ? new Date(bill.fromDate).toLocaleDateString('en-IN')
            : 'N/A',
          openingReading: Number(bill.previousReading || 0).toFixed(2),
          closingReadingDate: bill.toDate
            ? new Date(bill.toDate).toLocaleDateString('en-IN')
            : 'N/A',
          closingReading: Number(bill.currentReading || 0).toFixed(2),
          consumptionUnits: Number(bill.unitsConsumed || 0).toFixed(2),
          unitRate: unitRate.toFixed(2),
          demandCharges: Number(bill.fixedCharge || 0).toFixed(2),
          demandPenalCharges: demandPenalty.toFixed(2),
          energyCharges: Number(bill.energyCharge || 0).toFixed(2),
          imcCharges: imcCharge.toFixed(2),
          totalCharges: totalAmount.toFixed(2),
          tariffType: bill.meters?.type || 'POSTPAID',
          status: status,

          // Additional fields for compatibility
          tenant: bill.consumers?.name || 'N/A',
          contractedDemand: contractedLoad.toFixed(2),
          cmd: contractedLoad.toFixed(2),
          consumption: Number(bill.unitsConsumed || 0).toFixed(2),
          totalElectricityCharges: totalAmount.toFixed(2),
          remarks: rmdPercentage > 100 ? `RMD ${rmdPercentage.toFixed(1)}%` : '',
          rmdPercentage: rmdPercentage.toFixed(1),
          energyMultiplier: energyMultiplier.toFixed(2),
          electricityDuty: electricityDuty.toFixed(2),
          category: category,
          connectionType: connectionType,
          isInclusiveRate: isInclusiveRate,
          paidAmount: paidAmount.toFixed(2),
          outstandingAmount: outstandingAmount.toFixed(2),

          // Internal fields
          id: bill.id,
          billNumber: bill.billNumber,
          consumerNumber: bill.consumers?.consumerNumber,
          consumerName: bill.consumers?.name,
          consumerPhone: bill.consumers?.primaryPhone,
          consumerEmail: bill.consumers?.email,
          meterSerial: bill.meters?.serialNumber,
          meterType: bill.meters?.type,
          billingPeriod: `${bill.billMonth}/${bill.billYear}`,
          dueDate: bill.dueDate,
          createdAt: bill.createdAt,
          updatedAt: bill.updatedAt,
        };
      });

      const totalPages = Math.ceil(totalCount / limit);

      const result = {
        data: billingData,
        pagination: {
          currentPage: page,
          totalPages,
          totalCount,
          limit,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      };
      return result;
    } catch (error) {
      console.error('BillingDB.getPostpaidBillingTable: Database error:', error);
      throw error;
    }
  }

  static async getBillById(billId) {
    try {
      return await prisma.bills.findUnique({
        where: { id: billId },
        include: {
          consumers: {
            include: {
              locations: true,
            },
          },
          meters: {
            include: {
              locations: true,
              dtrs: true,
            },
          },
          payments: true,
        },
      });
    } catch (error) {
      console.error('BillingDB.getBillById: Database error:', error);
      throw error;
    }
  }

  static async getBillsByConsumerId(consumerId, page = 1, limit = 10) {
    try {
      page = Math.max(1, parseInt(page));
      limit = Math.min(100, Math.max(1, parseInt(limit)));
      const offset = (page - 1) * limit;

      // Get current month and year
      const now = new Date();
      const currentMonth = now.getMonth() + 1; // 1-based month
      const currentYear = now.getFullYear();

      // Get total count for previous months (excluding current month)
      const totalCount = await prisma.bills.count({
        where: {
          consumerId,
          OR: [
            { billYear: { lt: currentYear } },
            {
              AND: [{ billYear: currentYear }, { billMonth: { lt: currentMonth } }],
            },
          ],
        },
      });

      // Get bills for previous months with pagination
      const bills = await prisma.bills.findMany({
        where: {
          consumerId,
          OR: [
            { billYear: { lt: currentYear } },
            {
              AND: [{ billYear: currentYear }, { billMonth: { lt: currentMonth } }],
            },
          ],
        },
        include: {
          meters: {
            select: {
              serialNumber: true,
              type: true,
            },
          },
          payments: true,
        },
        orderBy: [{ billYear: 'desc' }, { billMonth: 'desc' }, { createdAt: 'desc' }],
        skip: offset,
        take: limit,
      });

      const totalPages = Math.ceil(totalCount / limit);

      return {
        bills,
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
      console.error('BillingDB.getBillsByConsumerId: Database error:', error);
      throw error;
    }
  }

  static async getLastBillByConsumerId(consumerId) {
    try {
      return await prisma.bills.findFirst({
        where: { consumerId },
        include: {
          meters: {
            select: {
              serialNumber: true,
              type: true,
            },
          },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      console.error('BillingDB.getLastBillByConsumerId: Database error:', error);
      throw error;
    }
  }

  static async updateBillStatus(billId, status) {
    try {
      return await prisma.bills.update({
        where: { id: billId },
        data: {
          status,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      console.error('BillingDB.updateBillStatus: Database error:', error);
      throw error;
    }
  }

  static async createBill(billData) {
    try {
      return await prisma.bills.create({
        data: billData,
        include: {
          consumers: true,
          meters: true,
        },
      });
    } catch (error) {
      console.error('BillingDB.createBill: Database error:', error);
      throw error;
    }
  }

  static async generateMonthlyBills(billingMonth = null, billingYear = null) {
    try {
      let targetMonth, targetYear;

      if (billingMonth && billingYear) {
        targetMonth = billingMonth;
        targetYear = billingYear;
      } else {
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth() + 1;

        targetMonth = currentMonth - 1;
        targetYear = currentYear;

        if (targetMonth === 0) {
          targetMonth = 12;
          targetYear -= 1;
        }
      }

      // Consumption period: 1st to 1st (Next Month) in Indian timezone
      const { startOfMonth, endOfMonth, nextMonth, nextYear } = getBillingPeriodDates(
        targetMonth,
        targetYear
      );
      const nextMonthStart = endOfMonth; // Same as endOfMonth for 1st to 1st billing

      // Issue month/year = next month (using calculated values)
      const billMonth = nextMonth;
      const billYear = nextYear;

      // Due date = 9th of bill month
      const dueDate = new Date(billYear, billMonth - 1, 9);

      const meters = await prisma.meters.findMany({
        where: { status: 'ACTIVE', isInUse: true },
        include: {
          locations: { include: { consumers: true } },
        },
      });

      const generatedBills = [];

      for (const meter of meters) {
        try {
          const field = ConsumerDB.getKVAhDbFieldForMeter(meter.id);
          const demandField = ConsumerDB.getDemandDbFieldForMeter(meter.id);

          // 🔹 Opening Reading (prefer 1st Aug, else earliest after)
          let firstReading = await prisma.billing_data.findUnique({
            where: {
              meter_id_bill_date: {
                meter_id: String(meter.id),
                bill_date: startOfMonth,
              },
            },
          });

          if (!firstReading) {
            firstReading = await prisma.billing_data.findFirst({
              where: {
                meter_id: String(meter.id),
                bill_date: { gte: startOfMonth },
              },
              orderBy: { bill_date: 'asc' },
            });
          }

          if (!firstReading) {
            console.log(
              `⚠️ Skipping meter ${meter.meterNumber}: no opening reading found for or after ${startOfMonth.toISOString().slice(0, 10)}`
            );
            continue;
          }

          // 🔹 Closing Reading (prefer 1st Sep, else latest before)
          let lastReading = await prisma.billing_data.findUnique({
            where: {
              meter_id_bill_date: {
                meter_id: String(meter.id),
                bill_date: nextMonthStart,
              },
            },
          });

          if (!lastReading) {
            lastReading = await prisma.billing_data.findFirst({
              where: {
                meter_id: String(meter.id),
                bill_date: { lt: nextMonthStart },
              },
              orderBy: { bill_date: 'desc' },
            });
          }

          if (!lastReading) {
            console.log(
              `⚠️ Skipping meter ${meter.meterNumber}: no closing reading found before ${nextMonthStart.toISOString().slice(0, 10)}`
            );
            continue;
          }

          // 🔹 Consumption
          const startValue = firstReading?.[field] ?? 0;
          const endValue = lastReading?.[field] ?? 0;
          const unitsConsumed = endValue - startValue;

          if (unitsConsumed < 0) {
            console.log(
              `⚠️ Skipping meter ${meter.meterNumber}: negative consumption (${unitsConsumed})`
            );
            continue;
          }

          const recordedMaxDemand = lastReading[demandField] || 0;

          // 🔹 Consumer info
          const consumer = Array.isArray(meter.locations.consumers)
            ? meter.locations.consumers[0]
            : meter.locations.consumers;

          if (!consumer) {
            console.log(`⚠️ Skipping meter ${meter.meterNumber}: no consumer linked`);
            continue;
          }

          const contractedLoad = consumer.sanctionedLoad || 0;
          const consumerCategory = consumer.category;
          const connectionType = consumer.connectionType;

          // 🔹 Tariff lookup
          const tariff = await prisma.tariff.findFirst({
            where: {
              category: consumerCategory,
              connectionType: connectionType,
              valid_from: { lte: startOfMonth },
              OR: [{ valid_to: null }, { valid_to: { gte: startOfMonth } }],
            },
            include: { tariff_slabs: { orderBy: { slab_order: 'asc' } } },
            orderBy: { valid_from: 'desc' },
          });

          if (!tariff) {
            console.log(
              `⚠️ Skipping meter ${meter.meterNumber}: No tariff found for category ${consumerCategory} & connectionType ${connectionType}`
            );
            continue;
          }

          // Rates
          const standardRate = tariff.base_unit_rate;
          const electricityDutyRate = tariff.elec_duty_unit_rate;

          if (standardRate == null || electricityDutyRate == null) {
            console.log(
              `⚠️ Skipping meter ${meter.meterNumber}: Standard/Elec Duty rates not configured`
            );
            continue;
          }

          // Demand charges
          const { rmdPercentage, energyMultiplier } = calculateRMDPenalties(
            recordedMaxDemand,
            contractedLoad
          );
          const normalDemandRate = tariff?.normal_demand_rate;
          const penaltyDemandRate = tariff?.penalty_demand_rate;

          if (normalDemandRate == null || penaltyDemandRate == null) {
            console.log(`⚠️ Skipping meter ${meter.meterNumber}: Demand rates not configured`);
            continue;
          }

          const { demandCharges, demandForBilling: calculatedDemandForBilling } =
            calculateDemandCharges(
              contractedLoad,
              recordedMaxDemand,
              normalDemandRate,
              penaltyDemandRate
            );

          // Energy charges (slabs are base only, add duty here)
          let baseEnergyCharges = 0;
          if (tariff.tariff_slabs?.length > 0) {
            let remainingUnits = unitsConsumed;
            for (const slab of tariff.tariff_slabs) {
              if (remainingUnits <= 0) break;
              const unitsInSlab = Math.min(remainingUnits, slab.unit_limit);

              baseEnergyCharges += unitsInSlab * (slab.unit_rate + electricityDutyRate);

              remainingUnits -= unitsInSlab;
            }
            if (remainingUnits > 0) {
              const lastSlab = tariff.tariff_slabs[tariff.tariff_slabs.length - 1];
              baseEnergyCharges += remainingUnits * (lastSlab.unit_rate + electricityDutyRate);
            }
          } else {
            baseEnergyCharges = unitsConsumed * (standardRate + electricityDutyRate);
          }

          const energyCharges = baseEnergyCharges * energyMultiplier;
          const electricityDuty = unitsConsumed * electricityDutyRate; // reference only

          // IMC charges (using tariff configuration)
          const imcRate = tariff.ims;
          if (imcRate == null) {
            console.log(`⚠️ Skipping meter ${meter.meterNumber}: IMC rate not configured`);
            continue;
          }
          const imcCharges = unitsConsumed * standardRate * imcRate;

          const subTotal = demandCharges + energyCharges + imcCharges;
          const totalAmount = subTotal;

          // Prevent duplicates
          const existingBill = await prisma.bills.findFirst({
            where: { meterId: meter.id, billMonth, billYear },
          });
          if (existingBill) continue;

          // Debug log
          console.log('---------------------------------------------------');
          console.log(` Bill for Meter: ${meter.meterNumber}`);
          console.log(
            `Consumption Period: ${startOfMonth.toISOString().slice(0, 10)} → ${endOfMonth.toISOString().slice(0, 10)}`
          );
          console.log(`Bill Month/Year (Issue): ${billMonth}/${billYear}`);
          console.log(
            `Opening Reading Date: ${firstReading.bill_date.toISOString().slice(0, 10)} | Value: ${startValue}`
          );
          console.log(
            `Closing Reading Date: ${lastReading.bill_date.toISOString().slice(0, 10)} | Value: ${endValue}`
          );
          console.log(`Units Consumed: ${unitsConsumed}`);
          console.log(`Contracted Load (CMD): ${contractedLoad}`);
          console.log(`Recorded MD (RMD): ${recordedMaxDemand}`);
          console.log(`Demand For Billing (BMD): ${calculatedDemandForBilling}`);
          console.log(`Demand Charges: ${demandCharges}`);
          console.log(`Base Energy Charges (incl duty): ${baseEnergyCharges}`);
          console.log(`Energy Multiplier: ${energyMultiplier}`);
          console.log(`Energy Charges: ${energyCharges}`);
          console.log(`IMC Charges: ${imcCharges}`);
          console.log(`💰 Total Charges (Demand+Energy+IMC): ${subTotal}`);
          console.log('---------------------------------------------------');

          // Save bill
          const billData = {
            billNumber: generateBillNumber(meter.meterNumber, startOfMonth),
            meterId: meter.id,
            consumerId: consumer.id,
            billMonth,
            billYear,
            fromDate: startOfMonth,
            toDate: endOfMonth,
            dueDate,
            previousReading: startValue,
            currentReading: endValue,
            unitsConsumed,
            fixedCharge: demandCharges,
            energyCharge: energyCharges,
            powerFactorCharge: 0,
            otherCharges: {
              electricityDuty,
              imc: imcCharges,
              gst: 0,
              demandPenalty: 0,
              standardRate,
              contractedLoad,
              recordedMaxDemand,
              demandForBilling: calculatedDemandForBilling,
              rmdPercentage,
              energyMultiplier,
              category: consumerCategory,
              connectionType,
              tariffId: tariff.id,
              tariffName: tariff.tariff_name,
              tariffType: tariff.type,
              imcRate,
              electricityDutyRate,
              normalDemandRate,
              penaltyDemandRate,
            },
            subTotal,
            taxes: { gst: 0 },
            totalAmount,
            status: 'GENERATED',
            isPaid: false,
            paidAmount: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          const newBill = await prisma.bills.create({
            data: billData,
            include: { consumers: true, meters: true },
          });

          generatedBills.push(newBill);
        } catch (error) {
          console.error(`Error processing meter ${meter.meterNumber}:`, error.message);
        }
      }

      const totalAmount = generatedBills.reduce(
        (sum, bill) => sum + Number(bill.totalAmount || 0),
        0
      );

      return {
        success: true,
        message: `Generated ${generatedBills.length} bills for ${billMonth}/${billYear}`,
        bills: generatedBills,
        totalAmount,
      };
    } catch (error) {
      console.error('BillingDB.generateMonthlyBills: Error generating bills:', error);
      throw error;
    }
  }

  // 🔹 Get all active meters
  static async getActiveMeters() {
    try {
      return await prisma.meters.findMany({
        where: { status: 'ACTIVE', isInUse: true },
        include: {
          locations: { include: { consumers: true } },
        },
      });
    } catch (error) {
      console.error('BillingModel.getActiveMeters: DB error:', error);
      throw error;
    }
  }

  // Fetch reading for a specific meter on a specific date
  static async getReadingByDate(meterId, date) {
    try {
      return await prisma.snapshot_data.findFirst({
        where: {
          meterId,
          snapshot_Time: date,
        },
        select: { snapshot_Time: true, kVAh_I: true, kVAh_E: true },
      });
    } catch (error) {
      console.error('BillingModel.getReadingByDate: DB error:', error);
      throw error;
    }
  }

  // Fetch tariff + slabs for a given tariffId
  static async getTariffWithSlabs(tariffId) {
    try {
      const tariff = await prisma.tariff.findUnique({
        where: { id: tariffId },
      });

      const slabs = await prisma.tariff_slabs.findMany({
        where: { tariff_id: tariffId },
        orderBy: { slab_order: 'asc' },
      });

      return { tariff, slabs };
    } catch (error) {
      console.error('BillingDB.getTariffWithSlabs: DB error:', error);
      throw error;
    }
  }

  // 🔹 Check if bill already exists
  static async getExistingBill(meterId, billMonth, billYear) {
    try {
      return await prisma.bills.findFirst({
        where: { meterId, billMonth, billYear },
      });
    } catch (error) {
      console.error('BillingModel.getExistingBill: DB error:', error);
      throw error;
    }
  }

  // 🔹 Insert new bill
  static async createBill(billData) {
    try {
      return await prisma.bills.create({
        data: billData,
        include: { consumers: true, meters: true },
      });
    } catch (error) {
      console.error('BillingModel.createBill: DB error:', error);
      throw error;
    }
  }
  static updateBillsStatusInDB = async (ids, status) => {
    console.log('Updating bills called');

    // Ensure IDs are integers
    const intIds = ids.map(id => parseInt(id, 10));

    // Make sure status matches DB enum
    const normalizedStatus = status.toUpperCase();

    // For PAID: set paidAmount = totalAmount, isPaid=true, status -> Paid
    // For UNPAID: if dueDate passed -> Overdue else Outstanding, set isPaid=false, paidAmount=0
    // For OVERDUE: set status -> Overdue, isPaid=false
    // For OUTSTANDING: set status -> Outstanding, isPaid=false

    // Use a transaction to handle per-row updates where we need to copy totalAmount → paidAmount
    const result = await prisma.$transaction(async tx => {
      if (normalizedStatus === 'PAID') {
        const bills = await tx.bills.findMany({
          where: { id: { in: intIds } },
          select: { id: true, totalAmount: true, paidAmount: true },
        });

        let updatedCount = 0;
        for (const bill of bills) {
          // If already fully paid, just update status without changing paidAmount
          if (bill.paidAmount >= bill.totalAmount) {
            await tx.bills.update({
              where: { id: bill.id },
              data: {
                status: 'VERIFIED',
                isPaid: true,
                // Keep existing paidAmount
                updatedAt: new Date(),
              },
            });
            console.log(
              `Bill ${bill.id} already fully paid (${bill.paidAmount}/${bill.totalAmount}) - only updating status`
            );
          } else {
            // Not fully paid, set paidAmount to totalAmount
            await tx.bills.update({
              where: { id: bill.id },
              data: {
                status: 'VERIFIED',
                isPaid: true,
                paidAmount: Number(bill.totalAmount || 0),
                updatedAt: new Date(),
              },
            });
          }
          updatedCount += 1;
        }
        return { count: updatedCount };
      }

      if (normalizedStatus === 'UNPAID') {
        const bills = await tx.bills.findMany({
          where: { id: { in: intIds } },
          select: { id: true, dueDate: true, paidAmount: true, totalAmount: true },
        });
        let updatedCount = 0;
        const now = new Date();
        for (const bill of bills) {
          // Only update if bill is not fully paid to preserve existing payment data
          if (bill.paidAmount < bill.totalAmount) {
            const isOverdue = bill.dueDate && bill.dueDate < now;
            await tx.bills.update({
              where: { id: bill.id },
              data: {
                status: isOverdue ? 'OVERDUE' : 'OUTSTANDING',
                isPaid: false,
                paidAmount: 0, // Reset to 0 only if not fully paid
                updatedAt: new Date(),
              },
            });
            updatedCount += 1;
          } else {
            console.log(
              `Skipping bill ${bill.id} - already fully paid (${bill.paidAmount}/${bill.totalAmount})`
            );
          }
        }
        return { count: updatedCount };
      }

      if (normalizedStatus === 'OVERDUE') {
        // Only update status for bills that are not fully paid
        const bills = await tx.bills.findMany({
          where: { id: { in: intIds } },
          select: { id: true, paidAmount: true, totalAmount: true },
        });

        let updatedCount = 0;
        for (const bill of bills) {
          if (bill.paidAmount < bill.totalAmount) {
            await tx.bills.update({
              where: { id: bill.id },
              data: {
                status: 'OVERDUE',
                isPaid: false,
                updatedAt: new Date(),
              },
            });
            updatedCount += 1;
          } else {
            console.log(
              `Skipping bill ${bill.id} - already fully paid (${bill.paidAmount}/${bill.totalAmount})`
            );
          }
        }
        return { count: updatedCount };
      }

      if (normalizedStatus === 'OUTSTANDING') {
        // Only update status for bills that are not fully paid
        const bills = await tx.bills.findMany({
          where: { id: { in: intIds } },
          select: { id: true, paidAmount: true, totalAmount: true },
        });

        let updatedCount = 0;
        for (const bill of bills) {
          if (bill.paidAmount < bill.totalAmount) {
            await tx.bills.update({
              where: { id: bill.id },
              data: {
                status: 'OUTSTANDING',
                isPaid: false,
                updatedAt: new Date(),
              },
            });
            updatedCount += 1;
          } else {
            console.log(
              `Skipping bill ${bill.id} - already fully paid (${bill.paidAmount}/${bill.totalAmount})`
            );
          }
        }
        return { count: updatedCount };
      }

      // Default path: just set provided status, do not touch paidAmount
      const updateRes = await tx.bills.updateMany({
        where: { id: { in: intIds } },
        data: {
          status: normalizedStatus,
          updatedAt: new Date(),
        },
      });
      return { count: updateRes.count };
    });

    return result;
  };

  static async updateBillsStatusByMonth(billMonth, billYear, status, locationFilter = null) {
    // Normalize
    const month = parseInt(billMonth, 10);
    const year = parseInt(billYear, 10);
    const normalizedStatus = String(status || '').toUpperCase();

    // Build where clause with optional location filter
    const whereClause = { billMonth: month, billYear: year };

    if (locationFilter && !locationFilter.isAdmin) {
      if (
        locationFilter.condition === '1=0' ||
        !locationFilter.meterIds ||
        locationFilter.meterIds.length === 0
      ) {
        return { count: 0 };
      }
      whereClause.meterId = { in: locationFilter.meterIds };
    }

    return prisma.$transaction(async tx => {
      if (normalizedStatus === 'PAID') {
        const bills = await tx.bills.findMany({
          where: whereClause,
          select: { id: true, totalAmount: true },
        });
        let updatedCount = 0;
        for (const bill of bills) {
          await tx.bills.update({
            where: { id: bill.id },
            data: {
              status: 'VERIFIED',
              isPaid: true,
              paidAmount: Number(bill.totalAmount || 0),
              updatedAt: new Date(),
            },
          });
          updatedCount += 1;
        }
        return { count: updatedCount };
      }

      if (normalizedStatus === 'UNPAID') {
        const bills = await tx.bills.findMany({
          where: whereClause,
          select: { id: true, dueDate: true },
        });
        let updatedCount = 0;
        const now = new Date();
        for (const bill of bills) {
          const isOverdue = bill.dueDate && bill.dueDate < now;
          await tx.bills.update({
            where: { id: bill.id },
            data: {
              status: isOverdue ? 'OVERDUE' : 'OUTSTANDING',
              isPaid: false,
              paidAmount: 0,
              updatedAt: new Date(),
            },
          });
          updatedCount += 1;
        }
        return { count: updatedCount };
      }

      if (normalizedStatus === 'OVERDUE') {
        const res = await tx.bills.updateMany({
          where: whereClause,
          data: {
            status: 'OVERDUE',
            isPaid: false,
            updatedAt: new Date(),
          },
        });
        return { count: res.count };
      }

      if (normalizedStatus === 'OUTSTANDING') {
        const res = await tx.bills.updateMany({
          where: whereClause,
          data: {
            status: 'OUTSTANDING',
            isPaid: false,
            updatedAt: new Date(),
          },
        });
        return { count: res.count };
      }

      const res = await tx.bills.updateMany({
        where: whereClause,
        data: { status: normalizedStatus, updatedAt: new Date() },
      });
      return { count: res.count };
    });
  }

  static async getPaymentLink(billId) {
    try {
      const bill = await prisma.bills.findUnique({
        where: { id: billId },
        include: {
          consumers: true,
          meters: true,
        },
      });

      if (!bill) {
        throw new Error('Bill not found');
      }

      return bill.paymentLink || null;
    } catch (error) {
      console.error('BillingDB.getPaymentLink: Database error:', error);
      throw error;
    }
  }

  static async updatePaymentLink(billId, paymentLink, orderId = null) {
    try {
      return await prisma.bills.update({
        where: { id: billId },
        data: {
          paymentLink,
          orderId,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      console.error('BillingDB.updatePaymentLink: Database error:', error);
      throw error;
    }
  }

  static async checkPaymentProcessed(paymentId) {
    try {
      const payment = await prisma.payments.findFirst({
        where: {
          transactionId: paymentId,
          paymentStatus: 'SUCCESS',
        },
      });
      return payment !== null;
    } catch (error) {
      console.error('BillingDB.checkPaymentProcessed: Database error:', error);
      throw error;
    }
  }

  static async getBillByBillNumber(billNumber) {
    try {
      return await prisma.bills.findUnique({
        where: { billNumber },
        include: {
          // consumers: true,
          consumers: {
            include: {
              locations: true,
            },
          },
          meters: true,
          payments: true,
        },
      });
    } catch (error) {
      console.error('BillingDB.getBillByBillNumber: Database error:', error);
      throw error;
    }
  }

  static async updateBillPaymentStatus(billId, paymentData) {
    try {
      const { amount, paidAmount, status } = paymentData;
      const dueAmount = Math.max(0, amount - paidAmount);

      return await prisma.bills.update({
        where: { id: billId },
        data: {
          totalAmount: amount,
          paidAmount: paidAmount,
          status: status,
          isPaid: dueAmount <= 0,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      console.error('BillingDB.updateBillPaymentStatus: Database error:', error);
      throw error;
    }
  }

  static async recordPayment(paymentData) {
    try {
      const {
        paymentId,
        billId,
        amount,
        paymentMode,
        paymentStatus,
        gatewayResponse,
        receiptNumber,
      } = paymentData;

      return await prisma.payments.create({
        data: {
          transactionId: paymentId,
          billId,
          amount,
          paymentMode,
          paymentStatus,
          gatewayResponse,
          receiptNumber,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      console.error('BillingDB.recordPayment: Database error:', error);
      throw error;
    }
  }
  static async getRmdDataByMeterIds(meterIds) {
    try {
      if (!meterIds || meterIds.length === 0) return [];

      const rmdData = await prisma.billing_data.findMany({
        where: {
          meter_id: { in: meterIds.map(String) }, // ensure all IDs are strings
        },
        select: {
          meter_id: true,
          recorded_md_kva_import: true,
          recorded_md_kva_import_time: true,
          recorded_md_kva_export: true,
          recorded_md_kva_export_time: true,
        },
      });

      return rmdData;
    } catch (error) {
      console.error('BillingDB.getRmdDataByMeterIds: Database error:', error);
      throw error;
    }
  }
  static async getLocationByCoordinates(latitude, longitude) {
    try {
      if (!latitude || !longitude) {
        throw new Error('Latitude and longitude are required');
      }

      // Use OpenStreetMap Nominatim API for reverse geocoding (free, no API key required)
      const apiUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`;

      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'GMR_Project/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`Geocoding API failed with status ${response.status}`);
      }

      const data = await response.json();

      if (!data || !data.address) {
        return {
          id: null,
          name: 'Unknown Location',
          code: null,
          address: null,
          pincode: data.address?.postcode || null,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
        };
      }

      // Extract location details from the response
      const address = data.address;

      // Build location name from available address components
      let locationName = '';

      if (address.city || address.town || address.village) {
        locationName = address.city || address.town || address.village;
      } else if (address.suburb || address.neighbourhood) {
        locationName = address.suburb || address.neighbourhood;
      } else if (address.county || address.state) {
        locationName = address.county || address.state;
      } else if (address.country) {
        locationName = address.country;
      } else {
        locationName = 'Unknown Location';
      }

      // Build full address
      const fullAddress = [
        address.road,
        address.suburb || address.neighbourhood,
        address.city || address.town || address.village,
        address.state || address.region,
        address.country,
      ]
        .filter(Boolean)
        .join(', ');

      return {
        name: locationName,
        address: fullAddress || data.display_name,
        pincode: address.postcode || null,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        displayName: data.display_name,
        addressDetails: address,
      };
    } catch (error) {
      console.error('BillingDB.getLocationByCoordinates: Geocoding error:', error);
      throw error;
    }
  }
}

export default BillingDB;
