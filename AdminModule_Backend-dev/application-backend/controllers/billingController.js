import BillingDB from "../models/BillingDB.js";
import razorpay from "../config/razorpay.config.js";
import crypto from "crypto";

export const getPostpaidBillingStats = async (req, res) => {
  try {
    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    const stats = await BillingDB.getPostpaidBillingStats(locationFilter);
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error(
      "getPostpaidBillingStats: Error fetching billing stats:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch billing statistics",
      error: error.message,
    });
  }
};

export const getPostpaidBillingTable = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const filters = {
      status: req.query.status,
      consumerNumber: req.query.consumerNumber,
      billNumber: req.query.billNumber,
      billMonth: req.query.billMonth
        ? parseInt(req.query.billMonth)
        : undefined,
      billYear: req.query.billYear ? parseInt(req.query.billYear) : undefined,
    };

    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    const billingData = await BillingDB.getPostpaidBillingTable(
      page,
      limit,
      filters,
      locationFilter,
    );
    console.log(billingData);

    res.json({
      success: true,
      data: billingData,
    });
  } catch (error) {
    console.error(
      "❌ getPostpaidBillingTable: Error fetching billing table:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch billing table",
      error: error.message,
    });
  }
};

export const generateMonthlyBills = async (req, res) => {
  try {
    const { billingMonth, billingYear } = req.body;
    const result = await BillingDB.generateMonthlyBills(
      billingMonth,
      billingYear,
    );

    res.json({
      success: true,
      message: result.message,
      data: {
        generatedBills: result.bills.length,
        bills: result.bills,
      },
    });
  } catch (error) {
    console.error("❌ generateMonthlyBills: Error generating bills:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate monthly bills",
      error: error.message,
    });
  }
};

export const createPaymentLink = async (req, res) => {
  try {
    const { billId, amount } = req.body;

    if (!billId || !amount) {
      return res.status(400).json({
        success: false,
        message: "Bill ID and amount are required",
      });
    }

    // Get bill details
    const bill = await BillingDB.getBillById(billId);
    if (!bill) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    // Check if payment link already exists
    const existingPaymentLink = await BillingDB.getPaymentLink(billId);
    if (existingPaymentLink) {
      return res.json({
        success: true,
        data: {
          invoice_url: existingPaymentLink,
          order_id: bill.orderId,
          amount: amount,
          currency: "INR",
          is_existing_order: true,
        },
      });
    }

    // Create Razorpay order
    const options = {
      amount: Math.round(amount * 100), // Convert to paise
      currency: "INR",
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

    res.json({
      success: true,
      data: {
        invoice_url: order.id,
        order_id: order.id,
        amount: amount,
        currency: "INR",
        is_existing_order: false,
      },
    });
  } catch (error) {
    console.error("❌ createPaymentLink: Error creating payment link:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create payment link",
      error: error.message,
    });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bill_id,
    } = req.body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !bill_id
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing required payment verification parameters",
      });
    }

    // Verify signature
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    const isAuthentic = expectedSignature === razorpay_signature;

    if (!isAuthentic) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    // Check if payment was already processed
    const paymentExists =
      await BillingDB.checkPaymentProcessed(razorpay_payment_id);
    if (paymentExists) {
      return res.json({
        success: true,
        message: "Payment already processed",
      });
    }

    // Get payment details from Razorpay
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    // Get bill details
    const bill = await BillingDB.getBillById(bill_id);
    if (!bill) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    if (payment.status === "captured") {
      const billAmount = parseFloat(bill.totalAmount);
      const paidAmount = parseFloat(payment.amount) / 100; // Convert from paise to rupees
      const updatedPaidAmount = parseFloat(bill.paidAmount || 0) + paidAmount;

      // Check if this is a test payment (₹1.00)
      const isTestPayment = paidAmount === 1.0;
      let status;
      let updatedDueAmount;

      if (isTestPayment) {
        // For test payments, mark as VERIFIED (paid) regardless of amount
        status = "VERIFIED";
        updatedDueAmount = 0;
      } else {
        // For real payments, use normal logic
        updatedDueAmount = Math.max(0, billAmount - updatedPaidAmount);
        status = updatedDueAmount > 0 ? "GENERATED" : "VERIFIED";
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
        paymentMode: "UPI", // Default to UPI, can be enhanced based on payment method
        paymentStatus: "SUCCESS",
        gatewayResponse: payment,
        receiptNumber: razorpay_payment_id,
      });

      return res.json({
        success: true,
        message: isTestPayment
          ? "Test payment verified and processed successfully"
          : "Payment verified and processed successfully",
        data: {
          payment_id: razorpay_payment_id,
          amount_paid: paidAmount,
          remaining_amount: updatedDueAmount,
          bill_status: status,
          is_test_payment: isTestPayment,
        },
      });
    }

    return res.status(400).json({
      success: false,
      message: "Payment not captured",
    });
  } catch (error) {
    console.error("❌ verifyPayment: Error verifying payment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify payment",
      error: error.message,
    });
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    const { billId } = req.params;

    const bill = await BillingDB.getBillById(billId);
    if (!bill) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    const totalAmount = parseFloat(bill.totalAmount || 0);
    const paidAmount = parseFloat(bill.paidAmount || 0);
    const dueAmount = totalAmount - paidAmount;

    res.json({
      success: true,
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
    });
  } catch (error) {
    console.error("❌ getPaymentStatus: Error fetching payment status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment status",
      error: error.message,
    });
  }
};

export const getBillsByConsumerId = async (req, res) => {
  try {
    const { consumerId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    if (!consumerId) {
      return res.status(400).json({
        success: false,
        message: "Consumer ID is required",
      });
    }

    const result = await BillingDB.getBillsByConsumerId(
      parseInt(consumerId),
      page,
      limit,
    );

    // Format bills data for frontend
    const formattedBills = result.bills.map((bill) => ({
      id: bill.id,
      billMonth: `${bill.billMonth}/${bill.billYear}`,
      invoiceNo: bill.billNumber,
      billDate: new Date(bill.fromDate).toLocaleDateString("en-IN"),
      toDate: new Date(bill.toDate).toLocaleDateString("en-IN"),
      dueDate: new Date(bill.dueDate).toLocaleDateString("en-IN"),
      paidStatus: bill.isPaid
        ? "Paid"
        : new Date() > new Date(bill.dueDate)
          ? "Overdue"
          : "Unpaid",
      noOfUnits: bill.unitsConsumed || 0,
      totalBill: bill.totalAmount || 0,
      billId: bill.id,
      consumerId: bill.consumerId,
      status: bill.status,
      paidAmount: bill.paidAmount || 0,
      paymentLink: bill.paymentLink,
    }));

    res.json({
      success: true,
      data: formattedBills,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error(
      "❌ getBillsByConsumerId: Error fetching bills by consumer:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch bills for consumer",
      error: error.message,
    });
  }
};

export const getBillForPDF = async (req, res) => {
  try {
    const { id, billNumber } = req.query;

    if (!id && !billNumber) {
      return res.status(400).json({
        success: false,
        message: "Bill ID or Bill Number is required",
      });
    }

    let bill;
    if (id) {
      bill = await BillingDB.getBillById(parseInt(id));
    } else {
      bill = await BillingDB.getBillByBillNumber(billNumber);
    }

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: "Bill not found",
      });
    }

    // Format bill data for PDF generation
    const formattedBill = {
      bill_date: bill.fromDate
        ? new Date(bill.fromDate).toISOString().split("T")[0]
        : null,
      invoice_id: bill.billNumber,
      billing_period_start: bill.fromDate
        ? new Date(bill.fromDate).toISOString().split("T")[0]
        : null,
      billing_period_end: bill.toDate
        ? new Date(bill.toDate).toISOString().split("T")[0]
        : null,
      due_date: bill.dueDate
        ? new Date(bill.dueDate).toISOString().split("T")[0]
        : null,
      amount: bill.totalAmount,
      amountInWords: `Rupees ${bill.totalAmount} only`,
      UnitName: bill.consumers?.name || "N/A",
      CompanyName: bill.consumers?.name || "N/A",
      address2: bill.consumers?.locations?.name || "N/A",
      email: bill.consumers?.email || "N/A",
      phone: bill.consumers?.primaryPhone || "N/A",
      meter_no: bill.meters?.meterNumber || "N/A",
      uid: bill.consumers?.consumerNumber || "N/A",
      previous_reading: bill.previousReading,
      current_reading: bill.currentReading,
      consumption: bill.unitsConsumed,
      electricity_duty_unit_rate: bill.otherCharges?.electricityDuty || 0,
      electricity_charge: bill.energyCharge,
      previous_balance: 0, // This would need to be calculated from previous bills
      payments: 0, // This would need to be calculated from payments
      due_amount: bill.totalAmount - (bill.paidAmount || 0),
      gst: bill.otherCharges?.gst || 0,
      gst_percent: 18, // Default GST percentage
      receipts: [], // This would need to be populated from payments
      receiptsTotal: bill.paidAmount || 0,
    };

    res.json({
      success: true,
      data: formattedBill,
    });
  } catch (error) {
    console.error("❌ getBillForPDF: Error fetching bill for PDF:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch bill for PDF",
      error: error.message,
    });
  }
};
