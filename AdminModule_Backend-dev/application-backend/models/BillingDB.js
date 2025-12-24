import { PrismaClient } from "@prisma/client";
import {
  getDateInYMDFormat,
  generateBillNumber,
  getCategoryInt,
  calculateRMDPenalties,
  calculateDemandCharges,
} from "../utils/utils.js";

const prisma = new PrismaClient();

class BillingDB {
  static async getPostpaidBillingStats(locationFilter = null) {
    try {
      const whereClause = {};

      // Apply location filtering if provided
      if (locationFilter && !locationFilter.isAdmin) {
        if (
          locationFilter.condition === "1=0" ||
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

      const bills = await prisma.bills.findMany({
        where: whereClause,
        include: {
          consumers: true,
          meters: true,
          payments: true,
        },
      });

      const totalBills = bills.length;
      const totalAmount = bills.reduce(
        (sum, bill) => sum + Number(bill.totalAmount || 0),
        0,
      );

      const outstandingAmount = bills.reduce((sum, bill) => {
        const totalPaid = bill.payments.reduce(
          (paymentSum, payment) => paymentSum + Number(payment.amount || 0),
          0,
        );
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        return sum + (outstanding > 0 ? outstanding : 0);
      }, 0);

      const overdueAmount = bills.reduce((sum, bill) => {
        const totalPaid = bill.payments.reduce(
          (paymentSum, payment) => paymentSum + Number(payment.amount || 0),
          0,
        );
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        const isOverdue =
          bill.dueDate < new Date(getDateInYMDFormat()) && outstanding > 0;
        return sum + (isOverdue ? outstanding : 0);
      }, 0);

      const paidAmount = bills.reduce((sum, bill) => {
        const totalPaid = bill.payments.reduce(
          (paymentSum, payment) => paymentSum + Number(payment.amount || 0),
          0,
        );
        return sum + totalPaid;
      }, 0);

      const realizationPercentage =
        totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

      const pendingCount = bills.filter(
        (bill) => bill.status === "GENERATED",
      ).length;
      const overdueCount = bills.filter((bill) => {
        const totalPaid = bill.payments.reduce(
          (sum, payment) => sum + Number(payment.amount || 0),
          0,
        );
        const outstanding = Number(bill.totalAmount || 0) - totalPaid;
        return bill.dueDate < new Date(getDateInYMDFormat()) && outstanding > 0;
      }).length;
      const paidCount = bills.filter((bill) => {
        const totalPaid = bill.payments.reduce(
          (sum, payment) => sum + Number(payment.amount || 0),
          0,
        );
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

      return stats;
    } catch (error) {
      console.error(
        " BillingDB.getPostpaidBillingStats: Database error:",
        error,
      );
      throw error;
    }
  }

  static async getPostpaidBillingTable(
    page = 1,
    limit = 10,
    filters = {},
    locationFilter = null,
  ) {
    try {
      const skip = (page - 1) * limit;

      const whereClause = {};

      // Apply location filtering if provided
      if (locationFilter && !locationFilter.isAdmin) {
        if (
          locationFilter.condition === "1=0" ||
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
        whereClause.status = filters.status;
      }

      if (filters.consumerNumber) {
        whereClause.consumers = {
          consumerNumber: {
            contains: filters.consumerNumber,
            mode: "insensitive",
          },
        };
      }

      if (filters.billNumber) {
        whereClause.billNumber = {
          contains: filters.billNumber,
          mode: "insensitive",
        };
      }

      // By default, show only latest month bills unless billMonth/billYear explicitly provided
      if (!filters.billMonth && !filters.billYear) {
        try {
          const latest = await prisma.bills.findFirst({
            orderBy: [
              { billYear: "desc" },
              { billMonth: "desc" },
              { createdAt: "desc" },
            ],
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
        if (filters.billMonth)
          whereClause.billMonth = parseInt(filters.billMonth);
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
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      });

      const billingData = bills.map((bill, index) => {
        const totalAmount = Number(bill.totalAmount || 0);
        const paidAmount = bill.payments.reduce(
          (sum, payment) => sum + Number(payment.amount || 0),
          0,
        );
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
          otherCharges.contractedLoad || bill.consumers?.sanctionedLoad || 0,
        );
        const recordedMaxDemand = Number(otherCharges.recordedMaxDemand || 0);
        const demandForBilling = Number(otherCharges.demandForBilling || 0);
        const rmdPercentage = Number(otherCharges.rmdPercentage || 0);
        const energyMultiplier = Number(otherCharges.energyMultiplier || 1);
        const isInclusiveRate = Boolean(otherCharges.isInclusiveRate || false);
        const category =
          otherCharges.category || bill.consumers?.category || "UNKNOWN";
        const connectionType =
          otherCharges.connectionType ||
          bill.consumers?.connectionType ||
          "UNKNOWN";

        // Determine status
        let status = bill.status;
        if (
          bill.status === "VERIFIED" ||
          (outstandingAmount <= 0 && bill.status !== "CANCELLED")
        ) {
          status = "Paid";
        } else if (outstandingAmount > 0 && bill.dueDate < new Date()) {
          status = "Overdue";
        } else if (outstandingAmount > 0) {
          status = "Unpaid";
        }

        return {
          // Frontend column mapping - matching Postpaid.tsx tableColumns
          sNo: 0, // Will be set by frontend
          aldCompanyName: bill.consumers?.name || "N/A",
          aldCompanyCode: bill.consumers?.consumerNumber || "N/A",
          location: bill.consumers?.locations?.name || "N/A",
          unitName: bill.consumers?.name || "N/A",
          billMonth: bill.billMonth,
          billYear: bill.billYear,
          contractedMD: contractedLoad.toFixed(2),
          recordedMD: recordedMaxDemand.toFixed(2),
          minBillingDemand: minBillingDemand.toFixed(2),
          demandForBilling: demandForBilling.toFixed(2),
          openingReadingDate: bill.fromDate
            ? new Date(bill.fromDate).toLocaleDateString("en-IN")
            : "N/A",
          openingReading: Number(bill.previousReading || 0).toFixed(2),
          closingReadingDate: bill.toDate
            ? new Date(bill.toDate).toLocaleDateString("en-IN")
            : "N/A",
          closingReading: Number(bill.currentReading || 0).toFixed(2),
          consumptionUnits: Number(bill.unitsConsumed || 0).toFixed(2),
          unitRate: unitRate.toFixed(2),
          demandCharges: Number(bill.fixedCharge || 0).toFixed(2),
          demandPenalCharges: demandPenalty.toFixed(2),
          energyCharges: Number(bill.energyCharge || 0).toFixed(2),
          imcCharges: imcCharge.toFixed(2),
          totalCharges: totalAmount.toFixed(2),
          tariffType: bill.meters?.type || "POSTPAID",
          status: status,

          // Additional fields for compatibility
          tenant: bill.consumers?.name || "N/A",
          contractedDemand: contractedLoad.toFixed(2),
          cmd: contractedLoad.toFixed(2),
          consumption: Number(bill.unitsConsumed || 0).toFixed(2),
          totalElectricityCharges: totalAmount.toFixed(2),
          remarks:
            rmdPercentage > 100 ? `RMD ${rmdPercentage.toFixed(1)}%` : "",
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
      console.error(
        "BillingDB.getPostpaidBillingTable: Database error:",
        error,
      );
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
      console.error("BillingDB.getBillById: Database error:", error);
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
              AND: [
                { billYear: currentYear },
                { billMonth: { lt: currentMonth } },
              ],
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
              AND: [
                { billYear: currentYear },
                { billMonth: { lt: currentMonth } },
              ],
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
        orderBy: [
          { billYear: "desc" },
          { billMonth: "desc" },
          { createdAt: "desc" },
        ],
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
      console.error("BillingDB.getBillsByConsumerId: Database error:", error);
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
        orderBy: { createdAt: "desc" },
      });
    } catch (error) {
      console.error(
        "BillingDB.getLastBillByConsumerId: Database error:",
        error,
      );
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
      console.error("BillingDB.updateBillStatus: Database error:", error);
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
      console.error("BillingDB.createBill: Database error:", error);
      throw error;
    }
  }

  static async generateMonthlyBills(billingMonth = null, billingYear = null) {
    try {
      let targetMonth, targetYear;

      if (billingMonth && billingYear) {
        // Use provided month and year
        targetMonth = billingMonth;
        targetYear = billingYear;
      } else {
        // Use previous month logic (default behavior)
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

      const startOfMonth = new Date(targetYear, targetMonth - 1, 1);
      const endOfMonth = new Date(targetYear, targetMonth, 0);
      const dueDate = new Date(targetYear, targetMonth, 9); // Due date is 9th of next month

      // Get all active meters
      const meters = await prisma.meters.findMany({
        where: {
          status: "ACTIVE",
          isInUse: true,
        },
        include: {
          locations: {
            include: {
              consumers: true,
            },
          },
        },
      });

      const generatedBills = [];

      for (const meter of meters) {
        try {
          // Get opening reading (first reading of billing month)
          const openingReadings = await prisma.meter_readings.findMany({
            where: {
              meterId: meter.id,
              readingDate: {
                gte: startOfMonth,
                lte: endOfMonth,
              },
            },
            orderBy: {
              readingDate: "asc",
            },
            take: 1,
            select: {
              readingDate: true,
              kVAh: true,
              kVA: true,
            },
          });

          // Get closing reading (last reading of billing month)
          const closingReadings = await prisma.meter_readings.findMany({
            where: {
              meterId: meter.id,
              readingDate: {
                gte: startOfMonth,
                lte: endOfMonth,
              },
            },
            orderBy: {
              readingDate: "desc",
            },
            take: 1,
            select: {
              readingDate: true,
              kVAh: true,
              kVA: true,
            },
          });

          // Handle case where there are no readings - create bill with 0 consumption
          let openingReading, closingReading, unitsConsumed;

          if (openingReadings.length === 0 || closingReadings.length === 0) {
            // No readings - create bill with 0 consumption
            openingReading = { kVAh: 0, kVA: 0, readingDate: startOfMonth };
            closingReading = { kVAh: 0, kVA: 0, readingDate: endOfMonth };
            unitsConsumed = 0;
          } else {
            openingReading = openingReadings[0];
            closingReading = closingReadings[0];
            // Calculate energy consumption: Closing Reading - Opening Reading (using kVAh for HT billing)
            unitsConsumed =
              (closingReading.kVAh || 0) - (openingReading.kVAh || 0);
          }

          // Get contracted load (sanctioned load)
          const contractedLoad = meter.locations.consumers.sanctionedLoad || 0;

          // Calculate min billing demand (80% of contracted) - matching your format
          const minBillingDemand = contractedLoad * 0.8;

          // Get recorded max demand (from closing reading)
          const recordedMaxDemand = closingReading.kVA || 0;

          // Demand for billing = min billing demand (not max of recorded and min) - matching your format
          const demandForBilling = minBillingDemand;

          // Get consumer category and determine rates from database
          const consumerCategory = meter.locations.consumers.category;
          const connectionType = meter.locations.consumers.connectionType;

          // Get tariff from database based on consumer category and billing date
          const tariff = await prisma.tariff.findFirst({
            where: {
              category: getCategoryInt(consumerCategory),
              valid_from: { lte: startOfMonth },
              OR: [{ valid_to: null }, { valid_to: { gte: startOfMonth } }],
            },
            include: {
              tariff_slabs: {
                orderBy: { slab_order: "asc" },
              },
            },
            orderBy: { valid_from: "desc" },
          });

          // Use database tariff or fallback to utility function
          let unitRate, standardRate, electricityDutyRate, isInclusiveRate;

          if (tariff) {
            // Use database tariff
            unitRate = tariff.base_unit_rate;
            standardRate = tariff.base_unit_rate; // For IMC calculation
            electricityDutyRate = tariff.elec_duty_unit_rate;
            isInclusiveRate = false; // Database tariffs are typically exclusive

            // Skip billing if essential rates are not available in database
            if (
              unitRate === null ||
              unitRate === undefined ||
              electricityDutyRate === null ||
              electricityDutyRate === undefined
            ) {
              console.log(
                `   ⚠️  Skipping meter ${meter.meterNumber}: Unit rates not configured in database`,
              );
              continue;
            }
          } else {
            console.log(
              `   ⚠️  Skipping meter ${meter.meterNumber}: No tariff found in database for category ${consumerCategory}`,
            );
            continue;
          }

          // Calculate RMD penalties
          const rmdInfo = calculateRMDPenalties(
            recordedMaxDemand,
            contractedLoad,
          );
          const { rmdPercentage, energyMultiplier } = rmdInfo;

          // Get demand charge rates from database tariff
          const normalDemandRate = tariff?.normal_demand_rate;
          const penaltyDemandRate = tariff?.penalty_demand_rate;

          // Skip billing if demand rates are not available in database
          if (
            normalDemandRate === null ||
            normalDemandRate === undefined ||
            penaltyDemandRate === null ||
            penaltyDemandRate === undefined
          ) {
            console.log(
              `   ⚠️  Skipping meter ${meter.meterNumber}: Demand rates not configured in database`,
            );
            continue;
          }

          // Calculate demand charges with RMD penalties using database rates
          const demandInfo = calculateDemandCharges(
            contractedLoad,
            recordedMaxDemand,
            normalDemandRate,
            penaltyDemandRate,
          );
          const {
            demandCharges,
            demandForBilling: calculatedDemandForBilling,
          } = demandInfo;

          // Calculate energy charges using tariff slabs if available
          let baseEnergyCharges = 0;

          if (tariff && tariff.tariff_slabs && tariff.tariff_slabs.length > 0) {
            // Use tariff slabs for progressive pricing
            let remainingUnits = unitsConsumed;
            for (const slab of tariff.tariff_slabs) {
              if (remainingUnits <= 0) break;

              const unitsInSlab = Math.min(remainingUnits, slab.unit_limit);
              baseEnergyCharges += unitsInSlab * slab.unit_rate;
              remainingUnits -= unitsInSlab;
            }

            // Handle excess units beyond the last slab
            if (remainingUnits > 0) {
              const lastSlab =
                tariff.tariff_slabs[tariff.tariff_slabs.length - 1];
              baseEnergyCharges += remainingUnits * lastSlab.unit_rate;
            }
          } else {
            // Use base unit rate
            baseEnergyCharges = unitsConsumed * unitRate;
          }

          // Apply RMD energy multiplier
          const energyCharges = baseEnergyCharges * energyMultiplier;

          let electricityDuty = 0;
          if (!isInclusiveRate) {
            electricityDuty = unitsConsumed * electricityDutyRate;
          }

          // Calculate IMC charges using standard unit rate (not including duty)
          const imcRate = tariff.ims;
          if (imcRate === null || imcRate === undefined) {
            console.log(
              `   ⚠️  Skipping meter ${meter.meterNumber}: IMC rate not configured in database`,
            );
            continue;
          }
          const imcCharges = unitsConsumed * standardRate * imcRate;

          // Total charges = Demand Charges (A) + Energy Charges (B) + IMC (C)
          const totalCharges = demandCharges + energyCharges + imcCharges;

          // Generate bill number
          const billNumber = generateBillNumber(
            meter.meterNumber,
            startOfMonth,
          );

          // Check if bill already exists
          const existingBill = await prisma.bills.findFirst({
            where: {
              meterId: meter.id,
              billMonth: targetMonth,
              billYear: targetYear,
            },
          });

          if (existingBill) {
            continue;
          }

          // Create bill data (matching spreadsheet format)
          const billData = {
            billNumber,
            meterId: meter.id,
            consumerId: meter.locations.consumers.id,
            billMonth: targetMonth,
            billYear: targetYear,
            fromDate: startOfMonth,
            toDate: endOfMonth,
            dueDate,
            previousReading: openingReading.kVAh,
            currentReading: closingReading.kVAh,
            unitsConsumed,
            fixedCharge: demandCharges, // Demand Charges (A)
            energyCharge: energyCharges, // Energy Charges (B)
            powerFactorCharge: 0,
            otherCharges: {
              electricityDuty: electricityDuty,
              imc: imcCharges, // IMC Charges (C)
              gst: 0,
              demandPenalty: 0,
              // Additional fields for spreadsheet format
              unitRate: unitRate,
              standardRate: standardRate,
              contractedLoad: contractedLoad,
              recordedMaxDemand: recordedMaxDemand,
              demandForBilling: calculatedDemandForBilling,
              rmdPercentage: rmdPercentage,
              energyMultiplier: energyMultiplier,
              isInclusiveRate: isInclusiveRate,
              category: consumerCategory,
              connectionType: connectionType,
              // Tariff information from database
              tariffId: tariff ? tariff.id : null,
              tariffName: tariff ? tariff.tariff_name : null,
              tariffType: tariff ? tariff.type : null,
              imcRate: imcRate,
              electricityDutyRate: electricityDutyRate,
              normalDemandRate: normalDemandRate,
              penaltyDemandRate: penaltyDemandRate,
            },
            subTotal: totalCharges,
            taxes: {
              gst: 0,
            },
            totalAmount: totalCharges,
            status: "GENERATED",
            isPaid: false,
            paidAmount: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          const newBill = await prisma.bills.create({
            data: billData,
            include: {
              consumers: true,
              meters: true,
            },
          });

          generatedBills.push(newBill);
        } catch (error) {
          console.error(
            `   ❌ Error processing meter ${meter.meterNumber}:`,
            error.message,
          );
        }
      }

      const totalAmount = generatedBills.reduce(
        (sum, bill) => sum + Number(bill.totalAmount || 0),
        0,
      );

      return {
        success: true,
        message: `Generated ${generatedBills.length} bills for ${targetMonth}/${targetYear}`,
        bills: generatedBills,
      };
    } catch (error) {
      console.error(
        "BillingDB.generateMonthlyBills: Error generating bills:",
        error,
      );
      throw error;
    }
  }

  // Payment-related methods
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
        throw new Error("Bill not found");
      }

      return bill.paymentLink || null;
    } catch (error) {
      console.error("BillingDB.getPaymentLink: Database error:", error);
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
      console.error("BillingDB.updatePaymentLink: Database error:", error);
      throw error;
    }
  }

  static async checkPaymentProcessed(paymentId) {
    try {
      const payment = await prisma.payments.findFirst({
        where: {
          transactionId: paymentId,
          paymentStatus: "SUCCESS",
        },
      });
      return payment !== null;
    } catch (error) {
      console.error("BillingDB.checkPaymentProcessed: Database error:", error);
      throw error;
    }
  }

  static async getBillByBillNumber(billNumber) {
    try {
      return await prisma.bills.findUnique({
        where: { billNumber },
        include: {
          consumers: true,
          meters: true,
          payments: true,
        },
      });
    } catch (error) {
      console.error("BillingDB.getBillByBillNumber: Database error:", error);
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
      console.error(
        "BillingDB.updateBillPaymentStatus: Database error:",
        error,
      );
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
      console.error("BillingDB.recordPayment: Database error:", error);
      throw error;
    }
  }
}

export default BillingDB;
