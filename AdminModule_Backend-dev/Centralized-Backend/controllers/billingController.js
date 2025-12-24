import crypto from 'crypto';
import razorpay from '../config/razorpay.config.js';
import PaginationService from '../utils/Pagination.js';
import {
  calculateDemandCharges,
  calculateRMDPenalties,
  getBillingPeriodDates,
} from '../utils/utils.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';
import BillingDB from '../models/BillingDB.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getPostpaidBillingStats = async (req, res) => {
  try {
    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    // Optional month/year filters from query
    const filters = {
      billMonth: req.query.billMonth ? parseInt(req.query.billMonth) : undefined,
      billYear: req.query.billYear ? parseInt(req.query.billYear) : undefined,
    };

    // Cache key with filters (5 minutes TTL)
    const cacheKey = generateCacheKey('billing:stats', {
      ...filters,
      isAdmin: locationFilter.isAdmin,
    });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const stats = await BillingDB.getPostpaidBillingStats(locationFilter, filters);
        return {
          success: true,
          data: stats,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: 'Postpaid billing statistics retrieved successfully',
    });
  } catch (error) {
    console.error('getPostpaidBillingStats: Error fetching billing stats:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Postpaid Billing Stats');
  }
};

export const getPostpaidBillingTable = async (req, res) => {
  try {
    const { page, pageSize } = PaginationService.validatePaginationParams(
      req.query.page,
      req.query.pageSize,
      req.query.limit
    );
    const limit = pageSize; // Keep for backward compatibility with BillingDB
    const filters = {
      status: req.query.status,
      consumerNumber: req.query.consumerNumber,
      billNumber: req.query.billNumber,
      billMonth: req.query.billMonth ? parseInt(req.query.billMonth) : undefined,
      billYear: req.query.billYear ? parseInt(req.query.billYear) : undefined,
    };

    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    // Cache key with all parameters (2 minutes TTL for billing table)
    const cacheKey = generateCacheKey('billing:table', {
      ...filters,
      page,
      limit,
      isAdmin: locationFilter.isAdmin,
    });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const billingData = await BillingDB.getPostpaidBillingTable(
          page,
          limit,
          filters,
          locationFilter
        );
        return {
          success: true,
          data: billingData,
        };
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: 'Postpaid billing table retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getPostpaidBillingTable: Error fetching billing table:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Postpaid Billing Table');
  }
};

// export const generateMonthlyBills = async (req, res) => {
//     try {
//         const { billingMonth, billingYear } = req.body;
//         const result = await BillingDB.generateMonthlyBills(billingMonth, billingYear);

//         res.json({
//             success: true,
//             message: result.message,
//             data: {
//                 generatedBills: result.bills.length,
//                 bills: result.bills
//             }
//         });
//     } catch (error) {
//         console.error('❌ generateMonthlyBills: Error generating bills:', error);
//         res.status(500).json({
//             success: false,
//             message: 'Failed to generate monthly bills',
//             error: error.message
//         });
//     }
// };
export const updateBillStatus = async (req, res) => {
  try {
    console.log('Update Bill Status Request Body:', req.body);
    const { ids, status } = req.body;

    if (!ids || ids.length === 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'No bills selected',
        hint: 'Please provide at least one bill ID in the ids array',
      });
    }
    if (!status) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'No status provided',
        hint: 'Please provide the status field in the request body',
      });
    }

    // ✅ Convert string IDs to integers
    const intIds = ids.map(id => parseInt(id, 10));

    // ✅ Normalize status to match enum in DB
    const normalizedStatus = status.toUpperCase();

    // Pass cleaned values to model
    const result = await BillingDB.updateBillsStatusInDB(intIds, normalizedStatus);

    // Invalidate billing-related caches
    await invalidatePattern('billing:*');

    return ResponseUtils.sendSuccess(res, {
      data: { updatedCount: result.count },
      message: 'Bill status updated successfully',
    });
  } catch (error) {
    console.error('Error updating bill status:', error);
    return ResponseUtils.handleControllerError(error, res, 'Update Bill Status');
  }
};

export const updateBillStatusByMonth = async (req, res) => {
  try {
    const { billMonth, billYear, status } = req.body;

    if (!billMonth || !billYear) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'billMonth and billYear are required',
        hint: 'Please provide both billMonth and billYear in the request body',
      });
    }
    if (!status) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'status is required',
        hint: 'Please provide the status field in the request body',
      });
    }

    // Apply location filter if available
    const locationFilter = req.locationFilter || { isAdmin: true };

    const result = await BillingDB.updateBillsStatusByMonth(
      billMonth,
      billYear,
      status,
      locationFilter
    );

    // Invalidate billing-related caches
    await invalidatePattern('billing:*');

    return ResponseUtils.sendSuccess(res, {
      data: { updatedCount: result.count },
      message: 'Bill status updated successfully by month',
    });
  } catch (error) {
    console.error('❌ updateBillStatusByMonth:', error);
    return ResponseUtils.handleControllerError(error, res, 'Update Bill Status By Month');
  }
};

export const generateMonthlyBills = async (req, res) => {
  try {
    const { billingMonth, billingYear } = req.body;
    let targetMonth, targetYear;

    // 1. Decide billing month/year
    if (billingMonth && billingYear) {
      targetMonth = billingMonth;
      targetYear = billingYear;
    } else {
      const now = new Date();
      targetMonth = now.getMonth();
      targetYear = now.getFullYear();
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
    const dueDate = new Date(nextYear, nextMonth - 1, 9);

    const meters = await BillingDB.getActiveMeters();
    const generatedBills = [];

    // 2. Loop through each meter
    for (const meter of meters) {
      try {
        const openingReading = await BillingDB.getReadingByDate(meter.id, startOfMonth);
        const closingReading = await BillingDB.getReadingByDate(meter.id, endOfMonth);

        // Handle missing readings
        const opening = openingReading || { kVAh: 0, kVA: 0 };
        const closing = closingReading || { kVAh: 0, kVA: 0 };
        const unitsConsumed = (closing.kVAh || 0) - (opening.kVAh || 0);

        // Contracted load & demand
        const contractedLoad = meter.locations.consumers.sanctionedLoad || 0;
        const rmd = closing.kVA || 0;

        // ✅ Fetch tariff from DB
        const tariffId = meter.locations.consumers.tariff_id; // assuming FK on consumer
        const { tariff, slabs } = await BillingDB.getTariffWithSlabs(tariffId);

        if (!tariff) {
          console.warn(`⚠️ No tariff found for meter ${meter.meterNumber}`);
          continue;
        }

        // ✅ Energy charges (slab-wise)
        let remainingUnits = unitsConsumed;
        let baseEnergyCharges = 0;

        for (const slab of slabs) {
          if (remainingUnits <= 0) break;
          const unitsInSlab = Math.min(remainingUnits, slab.unit_limit);
          baseEnergyCharges += unitsInSlab * slab.unit_rate;
          remainingUnits -= unitsInSlab;
        }

        // Apply energy multiplier for RMD penalties
        const energyCharges = baseEnergyCharges * energyMultiplier;

        // ✅ Electricity duty
        const electricityDuty = tariff.elec_duty_unit_rate
          ? unitsConsumed * tariff.elec_duty_unit_rate
          : 0;

        // ✅ IMC charges (using tariff configuration)
        const imcCharges = tariff.ims ? unitsConsumed * tariff.base_unit_rate * tariff.ims : 0;

        // ✅ Calculate RMD penalties and demand charges using centralized functions
        const { rmdPercentage, energyMultiplier } = calculateRMDPenalties(rmd, contractedLoad);
        const { demandCharges, demandForBilling: bmd } = calculateDemandCharges(
          contractedLoad,
          rmd,
          Number(tariff.normal_demand_rate || 475),
          Number(tariff.penalty_demand_rate || 950)
        );

        // ✅ Subtotal & GST
        const subTotal = demandCharges + energyCharges + electricityDuty + imcCharges;
        const gst = tariff.gst ? subTotal * (tariff.gst / 100) : 0;
        const totalCharges = subTotal + gst;

        // ✅ Skip if bill already exists
        const existingBill = await BillingDB.getExistingBill(meter.id, targetMonth, targetYear);
        if (existingBill) continue;

        // ✅ Build bill object
        const billData = {
          billNumber: generateBillNumber(meter.meterNumber, startOfMonth),
          meterId: meter.id,
          consumerId: meter.locations.consumers.id,
          billMonth: targetMonth,
          billYear: targetYear,
          fromDate: startOfMonth,
          toDate: endOfMonth,
          dueDate,
          previousReading: opening.kVAh,
          currentReading: closing.kVAh,
          unitsConsumed,
          fixedCharge: demandCharges,
          energyCharge: energyCharges,
          otherCharges: { electricityDuty, imc: imcCharges },
          subTotal,
          taxes: { gst },
          totalAmount: totalCharges,
          status: 'GENERATED',
          isPaid: false,
          paidAmount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const newBill = await BillingDB.createBill(billData);
        generatedBills.push(newBill);
      } catch (err) {
        console.error(`❌ Error for meter ${meter.meterNumber}:`, err.message);
      }
    }

    const totalAmount = generatedBills.reduce(
      (sum, bill) => sum + Number(bill.totalAmount || 0),
      0
    );

    // Invalidate billing-related caches after generating bills
    await invalidatePattern('billing:*');

    return ResponseUtils.sendSuccess(res, {
      data: {
        bills: generatedBills,
        totalAmount: totalAmount.toFixed(2),
        count: generatedBills.length,
      },
      message: `Generated ${generatedBills.length} bills for ${targetMonth}/${targetYear}. Total: ${totalAmount.toFixed(2)}`,
    });
  } catch (error) {
    console.error('❌ generateMonthlyBills:', error);
    return ResponseUtils.handleControllerError(error, res, 'Generate Monthly Bills');
  }
};

export const createPaymentLink = async (req, res) => {
  try {
    const { billId, amount } = req.body;

    if (!billId || !amount) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Bill ID and amount are required',
        hint: 'Please provide both billId and amount in the request body',
      });
    }

    // Get bill details
    const bill = await BillingDB.getBillById(billId);
    if (!bill) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Bill not found',
        hint: 'Please verify the bill ID and try again',
      });
    }

    // Check if payment link already exists
    const existingPaymentLink = await BillingDB.getPaymentLink(billId);
    if (existingPaymentLink) {
      return ResponseUtils.sendSuccess(res, {
        data: {
          invoice_url: existingPaymentLink,
          order_id: bill.orderId,
          amount: amount,
          currency: 'INR',
          is_existing_order: true,
        },
      });
    }

    // Create Razorpay order
    const options = {
      amount: Math.round(amount * 100), // Convert to paise
      currency: 'INR',
      receipt: bill.billNumber,
      notes: {
        bill_id: billId,
        bill_number: bill.billNumber,
        consumer_id: bill.consumerId,
        consumer_name: bill.consumers?.name,
        consumer_phone: bill.consumers?.primaryPhone,
        consumer_email: bill.consumers?.email,
        meter_serial: bill.meters?.serialNumber,
        billing_period: `${bill.billMonth}/${bill.billYear}`,
      },
    };

    const order = await razorpay.orders.create(options);

    // Store payment link in database
    await BillingDB.updatePaymentLink(billId, order.id, order.id);

    return ResponseUtils.sendSuccess(res, {
      data: {
        invoice_url: order.id,
        order_id: order.id,
        amount: amount,
        currency: 'INR',
        is_existing_order: false,
      },
      message: 'Payment link created successfully',
    });
  } catch (error) {
    console.error('❌ createPaymentLink: Error creating payment link:', error);
    return ResponseUtils.handleControllerError(error, res, 'Create Payment Link');
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bill_id } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bill_id) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Missing required payment verification parameters',
        hint: 'Please provide razorpay_order_id, razorpay_payment_id, razorpay_signature, and bill_id',
      });
    }

    // Verify signature
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    const isAuthentic = expectedSignature === razorpay_signature;

    if (!isAuthentic) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid payment signature',
        hint: 'Please verify the payment signature and try again',
      });
    }

    // Check if payment was already processed
    const paymentExists = await BillingDB.checkPaymentProcessed(razorpay_payment_id);
    if (paymentExists) {
      return ResponseUtils.sendSuccess(res, {
        message: 'Payment already processed',
      });
    }

    // Get payment details from Razorpay
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    // Get bill details
    const bill = await BillingDB.getBillById(bill_id);
    if (!bill) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Bill not found',
        hint: 'Please verify the bill ID and try again',
      });
    }

    if (payment.status === 'captured') {
      const billAmount = parseFloat(bill.totalAmount);
      const paidAmount = parseFloat(payment.amount) / 100; // Convert from paise to rupees
      const updatedPaidAmount = parseFloat(bill.paidAmount || 0) + paidAmount;

      // Check if this is a test payment (₹1.00)
      const isTestPayment = paidAmount === 1.0;
      let status;
      let updatedDueAmount;

      if (isTestPayment) {
        // For test payments, mark as VERIFIED (paid) regardless of amount
        status = 'VERIFIED';
        updatedDueAmount = 0;
      } else {
        // For real payments, use normal logic
        updatedDueAmount = Math.max(0, billAmount - updatedPaidAmount);
        status = updatedDueAmount > 0 ? 'GENERATED' : 'VERIFIED';
      }

      // Update bill status
      await BillingDB.updateBillPaymentStatus(bill_id, {
        amount: billAmount,
        paidAmount: updatedPaidAmount,
        status: status,
      });

      // Record payment transaction
      await BillingDB.recordPayment({
        paymentId: razorpay_payment_id,
        billId: bill_id,
        amount: paidAmount,
        paymentMode: 'UPI', // Default to UPI, can be enhanced based on payment method
        paymentStatus: 'SUCCESS',
        gatewayResponse: payment,
        receiptNumber: razorpay_payment_id,
      });

      return ResponseUtils.sendSuccess(res, {
        data: {
          payment_id: razorpay_payment_id,
          amount_paid: paidAmount,
          remaining_amount: updatedDueAmount,
          bill_status: status,
          is_test_payment: isTestPayment,
        },
        message: isTestPayment
          ? 'Test payment verified and processed successfully'
          : 'Payment verified and processed successfully',
      });
    }

    return ResponseUtils.sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Payment not captured',
      hint: 'The payment was not successfully captured. Please try again.',
    });
  } catch (error) {
    console.error('❌ verifyPayment: Error verifying payment:', error);
    return ResponseUtils.handleControllerError(error, res, 'Verify Payment');
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    const { billId } = req.params;

    const bill = await BillingDB.getBillById(billId);
    if (!bill) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Bill not found',
        hint: 'Please verify the bill ID and try again',
      });
    }

    const totalAmount = parseFloat(bill.totalAmount || 0);
    const paidAmount = parseFloat(bill.paidAmount || 0);
    const dueAmount = totalAmount - paidAmount;

    return ResponseUtils.sendSuccess(res, {
      data: {
        bill_id: billId,
        bill_number: bill.billNumber,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        due_amount: dueAmount,
        status: bill.status,
        is_paid: bill.isPaid,
        payment_link: bill.paymentLink,
        order_id: bill.orderId,
      },
      message: 'Payment status retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getPaymentStatus: Error fetching payment status:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Payment Status');
  }
};

export const getBillsByConsumerId = async (req, res) => {
  try {
    const { consumerId } = req.params;
    const { page, pageSize } = PaginationService.validatePaginationParams(
      req.query.page,
      req.query.pageSize,
      req.query.limit
    );
    const limit = pageSize; // Keep for backward compatibility with BillingDB

    if (!consumerId) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Consumer ID is required',
        hint: 'Please provide the consumerId path parameter',
      });
    }

    // Cache key for consumer bills (2 minutes TTL)
    const cacheKey = generateCacheKey('billing:consumer-bills', { consumerId, page, limit });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const dbResult = await BillingDB.getBillsByConsumerId(parseInt(consumerId), page, limit);

        // Format bills data for frontend
        const formattedBills = dbResult.bills.map(bill => ({
          id: bill.id,
          billMonth: `${bill.billMonth}/${bill.billYear}`,
          invoiceNo: bill.billNumber,
          billDate: new Date(bill.fromDate).toLocaleDateString('en-IN'),
          toDate: new Date(bill.toDate).toLocaleDateString('en-IN'),
          dueDate: new Date(bill.dueDate).toLocaleDateString('en-IN'),
          paidStatus: bill.isPaid
            ? 'Paid'
            : new Date() > new Date(bill.dueDate)
              ? 'Overdue'
              : 'Unpaid',
          noOfUnits: bill.unitsConsumed || 0,
          totalBill: bill.totalAmount || 0,
          billId: bill.id,
          consumerId: bill.consumerId,
          status: bill.status,
          paidAmount: bill.paidAmount || 0,
          paymentLink: bill.paymentLink,
        }));

        return {
          success: true,
          data: formattedBills,
          pagination: dbResult.pagination,
        };
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        pagination: result.pagination,
      },
      message: 'Bills retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getBillsByConsumerId: Error fetching bills by consumer:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Bills By Consumer ID');
  }
};

export const getBillForPDF = async (req, res) => {
  try {
    const { id, billNumber } = req.query;

    if (!id && !billNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Bill ID or Bill Number is required',
        hint: 'Please provide either id or billNumber query parameter',
      });
    }

    let bill;
    if (id) {
      bill = await BillingDB.getBillById(parseInt(id));
    } else {
      bill = await BillingDB.getBillByBillNumber(billNumber);
    }

    if (!bill) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Bill not found',
        hint: 'Please verify the bill ID or bill number and try again',
      });
    }

    // Get tariff information for GST
    let tariff = null;
    if (bill.consumers?.category && bill.consumers?.connectionType) {
      try {
        tariff = await BillingDB.getTariffByCategoryAndType(
          bill.consumers.category,
          bill.consumers.connectionType,
          bill.fromDate
        );
      } catch (error) {
        console.warn('Failed to fetch tariff for GST calculation:', error.message);
      }
    }

    const totalElectricityCharges = bill.totalAmount;
    const unitRate =
      bill.unitsConsumed > 0
        ? (bill.energyCharge / bill.unitsConsumed).toFixed(2)
        : bill.otherCharges?.electricityDuty || 0;

    // Calculate GST from tariff or use default
    const gstPercentage = tariff?.tariff?.gst || 18;
    const gstAmount = bill.otherCharges?.gst || (totalElectricityCharges * gstPercentage) / 100;

    // Get location name using coordinates from database
    let address = bill.consumers?.locations?.name || 'N/A';
    let locationName = 'N/A';

    // Try to get location details using coordinates from locations table
    if (bill.consumers?.locations?.latitude && bill.consumers?.locations?.longitude) {
      try {
        const locationDetails = await BillingDB.getLocationByCoordinates(
          bill.consumers.locations.latitude,
          bill.consumers.locations.longitude
        );

        if (locationDetails && locationDetails.name) {
          locationName = locationDetails.name;
          // Use the geocoded address if available, otherwise use the stored address
          address = locationDetails.address || address;
        }
      } catch (error) {
        console.warn('Failed to get location name from coordinates:', error.message);
        // Fall back to database location name if geocoding fails
        locationName = bill.consumers?.locations?.name || 'N/A';
      }
    } else {
      // If no coordinates available, use the location name from database
      locationName = bill.consumers?.locations?.name || 'N/A';
    }

    // Calculate statement period
    const statementPeriod =
      bill.fromDate && bill.toDate
        ? `${new Date(bill.fromDate).toLocaleDateString('en-IN')} to ${new Date(
            bill.toDate
          ).toLocaleDateString('en-IN')}`
        : 'N/A';

    const consumer = {
      id: bill.consumers?.id || null,
      uid: bill.consumers?.uid || 'N/A',
      consumerNumber: bill.consumers?.consumerNumber || 'N/A',
      name: bill.consumers?.name || 'N/A',
      email: bill.consumers?.email || 'N/A',
      primaryPhone: bill.consumers?.primaryPhone || 'N/A',
      alternatePhone: bill.consumers?.alternatePhone || 'N/A',
      idType: bill.consumers?.idType || 'N/A',
      idNumber: bill.consumers?.idNumber || 'N/A',
      connectionType: bill.consumers?.connectionType || 'N/A',
      category: bill.consumers?.category || 'N/A',
      sanctionedLoad: bill.consumers?.sanctionedLoad || 0,
      connectionDate: bill.consumers?.connectionDate || null,
      billingCycle: bill.consumers?.billingCycle || 'N/A',
    };

    const formattedBill = {
      billNumber: bill.billNumber,
      billType: bill.meters?.type || 'POSTPAID',
      aldCompanyCode: bill.consumers?.uid || bill.consumers?.consumerNumber || 'N/A',
      unitName: bill.consumers?.name || 'N/A',
      Address: address,
      LocationName: locationName,
      EmailAddress: bill.consumers?.email || 'N/A',
      PhoneNumber: bill.consumers?.primaryPhone || 'N/A',
      meterSerial: bill.meters?.meterNumber || 'N/A',
      meterType: bill.meters?.type || 'N/A',
      StatementDate: bill.createdAt ? new Date(bill.createdAt).toISOString().split('T')[0] : null,
      StatementPeriod: statementPeriod,
      totalElectricityCharges: totalElectricityCharges,
      dueDate: bill.dueDate ? new Date(bill.dueDate).toISOString().split('T')[0] : null,
      ServiceType1: bill.consumers?.connectionType || 'N/A',
      previousReading1: bill.previousReading || 0,
      closingReading: bill.currentReading || 0,
      consumption: bill.unitsConsumed || 0,
      unitRate: unitRate,
      totalCharges: bill.energyCharge || totalElectricityCharges,
      TotalAmount: totalElectricityCharges,
      gst: gstAmount,
      gst_percent: gstPercentage,
      consumer: consumer,
      billing_period_start: bill.fromDate
        ? new Date(bill.fromDate).toISOString().split('T')[0]
        : null,
      billing_period_end: bill.toDate ? new Date(bill.toDate).toISOString().split('T')[0] : null,
      amountInWords: `Rupees ${totalElectricityCharges.toFixed(2)} only`,
      electricity_duty_unit_rate: unitRate,
      electricity_charge: bill.energyCharge || totalElectricityCharges,
      previous_balance: 0, // This would need to be calculated from previous bills
      payments: bill.paidAmount || 0, // This would need to be calculated from payments
      due_amount: bill.totalAmount - (bill.paidAmount || 0),
      receipts: [], // This would need to be populated from payments
      receiptsTotal: bill.paidAmount || 0,
    };

    return ResponseUtils.sendSuccess(res, {
      data: formattedBill,
      message: 'Bill data retrieved successfully for PDF',
    });
  } catch (error) {
    console.error('getBillForPDF: Error fetching bill for PDF:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Bill For PDF');
  }
};

/**
 * GET /api/billing/?uid=USER123
 * Returns latest bill for USER123
 * GET /api/billing/?uid=USER123&month=10&year=2024
 * Returns Oct 2024 bill for USER123
 */
export const getUserBill = async (req, res) => {
  try {
    const { uid, month, year } = req.query;

    if (!uid) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'User ID (uid) is required',
        hint: 'Please provide the uid query parameter',
      });
    }

    // Cache key for user bill (2 minutes TTL)
    const cacheKey = generateCacheKey('billing:user-bill', { uid, month, year });
    const result = await getOrSet(
      cacheKey,
      async () => {
        // Get consumer by consumer number (uid)
        const consumer = await BillingDB.getConsumerByNumber(uid);
        if (!consumer) {
          return {
            success: false,
            message: 'Consumer not found',
            statusCode: 404,
          };
        }

        // Get bill (latest if no month/year, specific period if provided)
        const bill = await BillingDB.getConsumerBill(
          consumer.id,
          month ? parseInt(month) : null,
          year ? parseInt(year) : null
        );

        if (!bill) {
          return {
            success: false,
            message:
              month && year
                ? `No bill found for ${month}/${year}`
                : 'No bills found for this consumer',
            statusCode: 404,
          };
        }

        // Format bill response
        const formattedBill = {
          id: bill.id,
          billNumber: bill.billNumber,
          consumerId: bill.consumerId,
          consumerNumber: consumer.consumerNumber,
          consumerName: consumer.name,
          meterNumber: bill.meters?.meterNumber,
          billMonth: bill.billMonth,
          billYear: bill.billYear,
          billingPeriod: `${bill.billMonth}/${bill.billYear}`,
          fromDate: bill.fromDate,
          toDate: bill.toDate,
          dueDate: bill.dueDate,
          previousReading: bill.previousReading,
          currentReading: bill.currentReading,
          unitsConsumed: bill.unitsConsumed,
          fixedCharge: bill.fixedCharge,
          energyCharge: bill.energyCharge,
          otherCharges: bill.otherCharges,
          subTotal: bill.subTotal,
          taxes: bill.taxes,
          totalAmount: bill.totalAmount,
          paidAmount: bill.paidAmount || 0,
          dueAmount: bill.totalAmount - (bill.paidAmount || 0),
          status: bill.status,
          isPaid: bill.isPaid,
          paymentLink: bill.paymentLink,
          createdAt: bill.createdAt,
          updatedAt: bill.updatedAt,
        };

        return {
          success: true,
          data: formattedBill,
          message: month && year ? `Bill for ${month}/${year}` : 'Latest bill',
        };
      },
      120
    ); // Cache for 2 minutes

    // Handle error responses from cache
    if (!result.success && result.statusCode) {
      return ResponseUtils.sendError(res, {
        statusCode: result.statusCode,
        code: result.statusCode === 404 ? 'NOT_FOUND' : 'ERROR',
        message: result.message,
        hint: result.statusCode === 404 ? 'Please verify the uid and try again' : undefined,
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: result.message || 'User bill retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getUserBill: Error fetching user bill:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get User Bill');
  }
};
