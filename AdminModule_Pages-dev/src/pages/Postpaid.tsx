import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import BACKEND_URL from '../config';
const Page = lazy(() => import('SuperAdmin/Page'));
import { fillPDFForm } from "../utils/pdfFormFiller";
declare global {
  interface Window {
    Razorpay: any;
  }
}

const dummyTableData = [
  {
    sNo: 1,
    id: 0,
    billNumber: 'N/A',
    billMonth: 0,
    billYear: 0,
    consumerNumber: 'N/A',
    consumerName: 'N/A',
    meterNumber: 'N/A',
    location: 'N/A',
    fromDate: 'N/A',
    toDate: 'N/A',
    dueDate: 'N/A',
    previousReading: 0,
    currentReading: 0,
    unitsConsumed: 0,
    totalAmount: '0.00',
    paidAmount: '0.00',
    outstandingAmount: '0.00',
    status: 'N/A',
    isPaid: false,
    paymentLink: null,
  },
];

const filterPaymentStatusOptions = [
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
];

// Bulk status options (modal)
const bulkPaymentStatusOptions = [
  { value: 'paid', label: 'Paid' },
  { value: 'unpaid', label: 'Unpaid' },
];

export default function Postpaid() {
  const navigate = useNavigate();
  const [amountRange, setAmountRange] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [_errorMessgae, _setErrors] = useState<any[]>([]);

  // Dynamic amount range options from backend
  const [amountRangeOptions, setAmountRangeOptions] = useState<
    Array<{ value: string; label: string; min?: number; max?: number }>
  >([{ value: '', label: 'Select Amount Range' }]);

  // Payment related states
  const [_isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const [isGeneratingBills, setIsGeneratingBills] = useState(false);
  const [billGenerationMessage, setBillGenerationMessage] = useState('');

  // Modal states for bulk status
  const [isBulkStatusModalOpen, setIsBulkStatusModalOpen] = useState(false);
  const [bulkStatusSelection, setBulkStatusSelection] = useState('');
  const [isInvoiceLoadingModalOpen, setIsInvoiceLoadingModalOpen] = useState(false);

  // Selection states for checkboxes
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  // Filter button state - start with all columns selected
  const [appliedFilters, setAppliedFilters] = useState<string[]>([]);

  // Table columns definition matching backend response structure
  const tableColumns = [
    { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
    { key: 'billNumber', label: 'Bill Number', compact: 'tight' },
    {
      key: 'billMonthYear',
      label: 'Bill Month',
      render: (_value: any, row: any) => {
        if (row.billMonth && row.billYear) {
          const monthName = new Date(row.billYear, row.billMonth - 1).toLocaleDateString('en-US', {
            month: 'long',
          });
          return `${monthName} ${row.billYear}`;
        }
        return 'N/A';
      },
    },
    { key: 'consumerNumber', label: 'Consumer Number', compact: 'tight' },
    { key: 'consumerName', label: 'Consumer Name' },
    { key: 'meterNumber', label: 'Meter Number', compact: 'tight' },
    { key: 'location', label: 'Location' },
    {
      key: 'fromDate',
      label: 'From Date',
      align: 'left',
    },
    {
      key: 'toDate',
      label: 'To Date',
      align: 'left',
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      align: 'left',
    },
    { key: 'previousReading', label: 'Previous Reading', align: 'right' },
    { key: 'currentReading', label: 'Current Reading', align: 'right' },
    { key: 'unitsConsumed', label: 'Units Consumed', align: 'right' },
    {
      key: 'totalAmount',
      label: 'Total Amount (Rs.)',
      align: 'right',
      render: (value: any) => {
        const amount = typeof value === 'string' ? parseFloat(value) : value;
        return `₹${amount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}`;
      },
    },
    {
      key: 'paidAmount',
      label: 'Paid Amount (Rs.)',
      align: 'right',
      render: (value: any) => {
        const amount = typeof value === 'string' ? parseFloat(value) : value;
        return `₹${amount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}`;
      },
    },
    {
      key: 'outstandingAmount',
      label: 'Outstanding Amount (Rs.)',
      align: 'right',
      render: (value: any) => {
        const amount = typeof value === 'string' ? parseFloat(value) : value;
        return `₹${amount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}`;
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (value: string) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            value === 'Paid'
              ? 'bg-secondary-light text-secondary'
              : value === 'Overdue'
              ? 'bg-danger-light text-danger'
              : value === 'Outstanding'
              ? 'bg-warning-light text-warning'
              : 'bg-gray-100 text-gray-800'
          }`}
        >
          {value || 'N/A'}
        </span>
      ),
    },
  ];

  // Enhanced API state management (same pattern as Users page)
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // ⬇ State for API data with smart fallbacks
  const [postpaidStats, setPostpaidStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Helper function to format amount with rupee symbol
  const formatAmount = (amount: any) => {
    if (!amount || amount === '0' || amount === 0) return '₹0';
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(numAmount)) return '₹0';
    return `₹${numAmount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // Enhanced card data with smart fallbacks and conditional rendering
  const cardData = [
    {
      title: 'Total Bill Amount',
      value: formatAmount(postpaidStats?.totalAmount),
      icon: 'icons/total-recharge-collection.svg',
      subtitle1: postpaidStats
        ? `Generated for ${postpaidStats.totalBills || 0} Bills`
        : 'Generated for 0 Bills',
      subtitle2: postpaidStats
        ? `vs. ${formatAmount(postpaidStats.previousTotalAmount)} Last Month`
        : 'vs. ₹0 Last Month',
    },
    {
      title: 'Outstanding Amount',
      value: formatAmount(postpaidStats?.outstandingAmount),
      icon: 'icons/wallet.svg',
      subtitle1: postpaidStats
        ? `From ${postpaidStats.pendingCount || 0} Pending Bills`
        : 'From 0 Pending Bills',
      subtitle2: postpaidStats ? `Due in ${postpaidStats.daysUntilDue || 0} days` : 'Due in 0 days',
    },
    {
      title: 'Overdue Amount',
      value: formatAmount(postpaidStats?.overdueAmount),
      icon: 'icons/credit-issued.svg',
      subtitle1: postpaidStats
        ? `From ${postpaidStats.overdueCount || 0} Overdue Bills`
        : 'From 0 Overdue Bills',
      subtitle2: postpaidStats
        ? `Average ${postpaidStats.averageOverdueDays || 0} days late`
        : 'Average 0 days late',
    },
    {
      title: 'Total Amount Paid',
      value: formatAmount(postpaidStats?.paidAmount),
      icon: 'icons/paid.svg',
      subtitle1: postpaidStats
        ? `From ${postpaidStats.paidBills || 0} Paid Bills`
        : 'From 0 Paid Bills',
      subtitle2: postpaidStats
        ? `vs. ${formatAmount(postpaidStats.previousPaidAmount)} Last Month`
        : 'vs. ₹0 Last Month',
    },
  ];

  // ⬇ State for API data
  const [tableData, setTableData] = useState(dummyTableData);
  const [filteredData, setFilteredData] = useState(dummyTableData);
  const [isBillsLoading, setIsBillsLoading] = useState(true);

  // View handler - fetch invoice data and generate PDF
  const handleViewBill = async (bill: any) => {
    try {
      // Clear any previous errors
      setPaymentError('');
      setIsInvoiceLoadingModalOpen(true);

      // Get bill number
      const billNumber = bill.billNumber || bill.id || bill.billId;
      if (!billNumber) {
        throw new Error('Bill number not found');
      }

      console.log('📄 Fetching invoice for bill:', billNumber);

      // Call API with bill number
      const apiUrl = `${BACKEND_URL}/billing/invoice?billNumber=${billNumber}`;
      const response = await fetch(apiUrl, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch invoice: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      // Console the API data
      console.log('✅ API Response:', result);

      // Get invoice data
      const invoiceData = result.data || result;

      if (!invoiceData || Object.keys(invoiceData).length === 0) {
        throw new Error('Invoice data is empty or invalid');
      }

      console.log('📝 Generating PDF with invoice data...');

      // Generate PDF with the invoice data
      const pdfUrl = await fillPDFForm(invoiceData);

      if (!pdfUrl) {
        throw new Error('Failed to generate PDF URL');
      }

      console.log('✅ PDF generated successfully, opening in new tab...');

      // Open the PDF in a new tab
      try {
        const pdfWindow = window.open(pdfUrl, '_blank');

        if (!pdfWindow) {
          // Popup was blocked - try iframe approach first
          console.warn('⚠️ Popup blocked by browser. Trying iframe approach...');

          // Try to open in same window using iframe
          const iframe = document.createElement('iframe');
          iframe.src = pdfUrl;
          iframe.style.width = '100%';
          iframe.style.height = '100vh';
          iframe.style.position = 'fixed';
          iframe.style.top = '0';
          iframe.style.left = '0';
          iframe.style.zIndex = '9999';
          iframe.style.border = 'none';
          iframe.style.backgroundColor = 'white';

          // Add close button
          const closeBtn = document.createElement('button');
          closeBtn.textContent = '✕ Close';
          closeBtn.style.position = 'fixed';
          closeBtn.style.top = '10px';
          closeBtn.style.right = '10px';
          closeBtn.style.zIndex = '10000';
          closeBtn.style.padding = '10px 20px';
          closeBtn.style.backgroundColor = '#333';
          closeBtn.style.color = 'white';
          closeBtn.style.border = 'none';
          closeBtn.style.borderRadius = '5px';
          closeBtn.style.cursor = 'pointer';
          closeBtn.onclick = () => {
            document.body.removeChild(iframe);
            document.body.removeChild(closeBtn);
            try {
              URL.revokeObjectURL(pdfUrl);
            } catch (e) {
              console.warn('Error revoking URL:', e);
            }
          };

          document.body.appendChild(iframe);
          document.body.appendChild(closeBtn);

          // Fallback: download if iframe also fails
          setTimeout(() => {
            try {
              const link = document.createElement('a');
              link.href = pdfUrl;
              link.download = `invoice_${billNumber}.pdf`;
              link.style.display = 'none';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              console.log('📥 PDF download initiated as fallback');
            } catch (err) {
              console.error('Failed to download PDF:', err);
            }
          }, 1000);
        } else {
          // Successfully opened - verify it's working
          pdfWindow.addEventListener('load', () => {
            console.log('✅ PDF window loaded successfully');
          });

          pdfWindow.addEventListener('error', () => {
            console.error('❌ PDF window failed to load');
            // Fallback to download
            const link = document.createElement('a');
            link.href = pdfUrl;
            link.download = `invoice_${billNumber}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          });

          // Clean up the blob URL after 5 minutes (longer for user to view)
          setTimeout(() => {
            try {
              URL.revokeObjectURL(pdfUrl);
              console.log('🧹 Cleaned up PDF blob URL');
            } catch (err) {
              console.warn('⚠️ Error revoking blob URL:', err);
            }
          }, 300000); // 5 minutes
        }
      } catch (windowError) {
        console.error('❌ Error opening PDF window:', windowError);
        // Last resort: force download
        const link = document.createElement('a');
        link.href = pdfUrl;
        link.download = `invoice_${billNumber}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      const errorMsg =
        'Error generating invoice: ' + (err instanceof Error ? err.message : 'Unknown error');
      console.error('❌ Error:', errorMsg, err);
      setPaymentError(errorMsg);

      // Show alert for critical errors
      if (err instanceof Error && err.message.includes('template')) {
        alert(
          'PDF Template Error: ' +
            err.message +
            '\n\nPlease ensure invoice_pdf.pdf is in the public/invoice/ folder.'
        );
      }
    } finally {
      setIsInvoiceLoadingModalOpen(false);
    }
  };

  // Retry specific API function
  const retrySpecificAPI = (apiId: string) => {
    const api = failedApis.find((a) => a.id === apiId);
    if (api) {
      api.retryFunction();
    }
  };

  // Enhanced retry function for Stats API
  const retryStatsAPI = async () => {
    setStatsLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedDate) {
        const d = new Date(selectedDate);
        params.set('billMonth', String(d.getMonth() + 1));
        params.set('billYear', String(d.getFullYear()));
      }
      const url = params.toString()
        ? `${BACKEND_URL}/billing/postpaid/stats?${params.toString()}`
        : `${BACKEND_URL}/billing/postpaid/stats`;
      const res = await fetch(url, {
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setPostpaidStats(data?.data || null);

      // Update amount range options from backend
      if (data?.data?.amountRanges && data.data.amountRanges.length > 0) {
        setAmountRangeOptions([...data.data.amountRanges]);
      } else {
        // Reset to default if no ranges
        setAmountRangeOptions([]);
      }

      // Reset amount range filter when data refreshes
      setAmountRange('');

      // Remove from failed APIs on success
      setFailedApis((prev) => prev.filter((api) => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Postpaid Stats:', err);
      // Set null data on retry failure
      setPostpaidStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setStatsLoading(false);
    }
  };

  // Enhanced retry function for Bills API
  const retryBillsAPI = async () => {
    setIsBillsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', '1');
      params.set('limit', '50');
      if (selectedDate) {
        const d = new Date(selectedDate);
        const month = (d.getMonth() + 1).toString();
        const year = d.getFullYear().toString();
        params.set('billMonth', month);
        params.set('billYear', year);
      }
      // Add payment status filter to API call
      if (paymentStatus) {
        params.set('paymentStatus', paymentStatus);
      }
      // Add search filter to API call
      if (search && search.trim()) {
        params.set('search', search.trim());
      }

      const retryUrl = `${BACKEND_URL}/billing/postpaid/table?${params.toString()}`;
      const res = await fetch(retryUrl, {
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(`Bills API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Bills API returned non-JSON response');
      }
      const data = await res.json();

      // Check response status
      if (data.status !== 'success') {
        throw new Error(data.error?.message || data.meta?.message || 'Failed to fetch billing table');
      }

      // Handle the paginated response structure
      const billsData = data?.data?.data || data?.data || dummyTableData;

      // Add S.No to each row
      const billsDataWithSNo = billsData.map((bill: any, index: number) => ({
        ...bill,
        sNo: index + 1,
      }));

      setTableData(billsDataWithSNo);
      setFilteredData(billsDataWithSNo);
      setSelectedRows([]);

      // Remove from failed APIs on success
      setFailedApis((prev) => prev.filter((api) => api.id !== 'bills'));
    } catch (err: any) {
      console.error('❌ Error in Bills Table Retry:', err);
      // Set dummy data on retry failure
      setTableData(dummyTableData);
      setFilteredData(dummyTableData);
    } finally {
      setIsBillsLoading(false);
    }
  };

  // Fetch Postpaid Stats (combines all data)
  useEffect(() => {
    const fetchPostpaidStats = async () => {
      setStatsLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedDate) {
          const d = new Date(selectedDate);
          params.set('billMonth', String(d.getMonth() + 1));
          params.set('billYear', String(d.getFullYear()));
        }
        const url = params.toString()
          ? `${BACKEND_URL}/billing/postpaid/stats?${params.toString()}`
          : `${BACKEND_URL}/billing/postpaid/stats`;
        const response = await fetch(url, {
          credentials: 'include',
        });
        if (!response.ok) throw new Error('Failed to fetch postpaid stats');
        const result = await response.json();
        if (result.status !== 'success') {
          throw new Error(result.error?.message || result.meta?.message || 'Failed to fetch postpaid stats');
        }
        setPostpaidStats(result.data);

        // Update amount range options from backend
        if (result.data.amountRanges && result.data.amountRanges.length > 0) {
          setAmountRangeOptions([...result.data.amountRanges]);
        } else {
          // Reset to default if no ranges
          setAmountRangeOptions([]);
        }

        // Reset amount range filter when data refreshes
        setAmountRange('');

        // Remove from failed APIs if successful
        setFailedApis((prev) => prev.filter((api) => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch postpaid stats');
        setPostpaidStats(null);
        // Add to failed APIs
        setFailedApis((prev) => {
          if (!prev.find((api) => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Postpaid Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Postpaid Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchPostpaidStats();
  }, [selectedDate]);

  // Fetch Bills Table Data
  useEffect(() => {
    const fetchBills = async () => {
      setIsBillsLoading(true);
      try {
        // Use the correct API endpoint with pagination parameters
        const params = new URLSearchParams();
        params.set('page', '1');
        params.set('limit', '50');
        if (selectedDate) {
          const d = new Date(selectedDate);
          const month = (d.getMonth() + 1).toString();
          const year = d.getFullYear().toString();
          params.set('billMonth', month);
          params.set('billYear', year);
        }
        // Add payment status filter to API call
        if (paymentStatus) {
          params.set('paymentStatus', paymentStatus);
        }
        // Add search filter to API call
        if (search && search.trim()) {
          params.set('search', search.trim());
        }

        const apiUrl = `${BACKEND_URL}/billing/postpaid/table?${params.toString()}`;
        const res = await fetch(apiUrl, {
          credentials: 'include',
        });

        if (!res.ok) {
          throw new Error(`Bills API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Bills API returned non-JSON response');
        }

        const data = await res.json();

        // Check response status
        if (data.status !== 'success') {
          throw new Error(data.error?.message || data.meta?.message || 'Failed to fetch billing table');
        }

        // Handle the paginated response structure
        // Backend returns: { status: 'success', data: { data: [...], pagination: {...} } }
        const billsData = data?.data?.data || data?.data || dummyTableData;

        // 🔍 DEBUG: Log first bill if exists
        if (billsData && billsData.length > 0) {
          console.log('=== FIRST BILL SAMPLE ===');
          console.log('First bill object:', billsData[0]);
          console.log('First bill keys:', Object.keys(billsData[0]));
          console.log('=========================');
        }

        // Add S.No to each row
        const billsDataWithSNo = billsData.map((bill: any, index: number) => ({
          ...bill,
          sNo: index + 1,
        }));

        setTableData(billsDataWithSNo);
        setFilteredData(billsDataWithSNo);

        // Clear selected rows when data refreshes
        setSelectedRows([]);

        // Remove from failed APIs if successful
        setFailedApis((prev) => prev.filter((api) => api.id !== 'bills'));
      } catch (err: any) {
        console.error('❌ Error in Bills Table:', err);
        console.error('❌ Error Details:', {
          message: err.message,
          stack: err.stack,
          name: err.name,
        });

        // Set N/A data from dummy data
        setTableData(dummyTableData);
        setFilteredData(dummyTableData);

        // Add to failed APIs
        setFailedApis((prev) => {
          if (!prev.find((api) => api.id === 'bills')) {
            return [
              ...prev,
              {
                id: 'bills',
                name: 'Bill Data',
                retryFunction: retryBillsAPI,
                errorMessage: 'Failed to load Bills Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsBillsLoading(false);
      }
    };

    fetchBills();
  }, [selectedDate, paymentStatus, search]);

  // Add function to load Razorpay script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Handle bill generation
  const handleGenerateBills = async () => {
    try {
      setIsGeneratingBills(true);
      setBillGenerationMessage('');

      const response = await fetch(`${BACKEND_URL}/billing/generate-monthly`, {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to generate bills: ${response.status}`);
      }

      const result = await response.json();

      if (result.status === 'success') {
        setBillGenerationMessage(`Successfully generated ${result.data.generatedBills} bills!`);
        // Refresh the bills data
        window.location.reload();
      } else {
        throw new Error(result.error?.message || result.meta?.message || 'Failed to generate bills');
      }
    } catch (error) {
      console.error('Error generating bills:', error);
      setBillGenerationMessage(
        `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setIsGeneratingBills(false);
    }
  };

  const handlePayBill = async (bill: any) => {
    // Fixed amount for testing - ₹1.00
    const testAmount = 1.0;

    try {
      setIsProcessingPayment(true);
      setPaymentError('');

      // Load Razorpay script
      const res = await loadRazorpayScript();
      if (!res) {
        throw new Error('Razorpay SDK failed to load');
      }

      // Create payment link on your backend
      const orderResponse = await fetch(`${BACKEND_URL}/billing/payment/create-link`, {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          billId: bill.id || bill.billId,
          amount: testAmount, // Using fixed test amount instead of bill.totalCharges
        }),
      });

      if (!orderResponse.ok) {
        throw new Error(`Failed to create payment link: ${orderResponse.status}`);
      }

      const orderData = await orderResponse.json();

      if (orderData.status !== 'success') {
        throw new Error(orderData.error?.message || orderData.meta?.message || 'Failed to create payment link');
      }

      const { order_id, currency } = orderData.data;

      if (!order_id) {
        throw new Error('Failed to create payment order');
      }

      // Initialize Razorpay
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: Math.round(testAmount * 100), // Convert to paise - using test amount
        currency: currency || 'INR',
        name: 'GMR Energy',
        description: `Test Payment - ${bill.unitName} (₹${testAmount})`,
        order_id: order_id,
        handler: async function (response: any) {
          try {
            // Verify payment on backend
            const verifyResponse = await fetch(`${BACKEND_URL}/billing/payment/verify`, {
              credentials: 'include',
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                bill_id: bill.id || bill.billId,
              }),
            });

            const verifyData = await verifyResponse.json();

            if (verifyData.status === 'success') {
              // Show success message
              const isTestPayment = verifyData.data?.is_test_payment;
              const message = isTestPayment
                ? `Test Payment successful! Amount: ₹${testAmount}`
                : `Payment successful! Amount: ₹${testAmount}`;
              alert(message);

              // Add a small delay to ensure backend processing is complete
              setTimeout(() => {
                retryBillsAPI();
                retryStatsAPI();
              }, 1000);
            } else {
              throw new Error(verifyData.error?.message || verifyData.meta?.message || 'Payment verification failed');
            }
          } catch (error) {
            console.error('Payment verification error:', error);
            setPaymentError('Payment verification failed. Please contact support.');
          } finally {
            setIsProcessingPayment(false);
          }
        },
        prefill: {
          name: bill.aldCompanyName,
          email: bill.aldCompanyEmail || '',
          contact: bill.aldCompanyPhone || '',
        },
        theme: {
          color: '#3399cc',
        },
        modal: {
          ondismiss: function () {
            setIsProcessingPayment(false);
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on('payment.failed', function (_response: any) {
        setPaymentError('Payment failed. Please try again.');
        setIsProcessingPayment(false);
      });

      razorpay.open();
    } catch (error: any) {
      setPaymentError(`Failed to process payment: ${error.message || 'Unknown error'}`);
      setIsProcessingPayment(false);
    }
  };

  // Handle Excel export - fetch all data from backend with applied filters
  const handleExportToExcel = async () => {
    try {
      // Fetch all data from backend for export (not paginated)
      // Apply all active filters to export
      const params = new URLSearchParams();
      params.set('page', '1');
      params.set('limit', '10000'); // Large limit to get all data
      if (selectedDate) {
        const d = new Date(selectedDate);
        const month = (d.getMonth() + 1).toString();
        const year = d.getFullYear().toString();
        params.set('billMonth', month);
        params.set('billYear', year);
      }
      // Add payment status filter to export
      if (paymentStatus) {
        params.set('paymentStatus', paymentStatus);
      }
      // Add search filter to export
      if (search && search.trim()) {
        params.set('search', search.trim());
      }

      const exportUrl = `${BACKEND_URL}/billing/postpaid/table?${params.toString()}`;

      const res = await fetch(exportUrl, {
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(`Export API failed with status ${res.status}`);
      }

      const data = await res.json();

      // Check response status
      if (data.status !== 'success') {
        throw new Error(data.error?.message || data.meta?.message || 'Export API returned unsuccessful response');
      }

      // Handle the paginated response structure
      let allBillsData = data?.data?.data || data?.data || [];

      if (!allBillsData || allBillsData.length === 0) {
        throw new Error('No data available for export');
      }

      // Apply amount range filter client-side (backend doesn't support it)
      if (amountRange) {
        const selectedRange = amountRangeOptions.find((opt) => opt.value === amountRange);
        if (selectedRange && selectedRange.min !== undefined && selectedRange.max !== undefined) {
          allBillsData = allBillsData.filter((item: any) => {
            const totalAmount = parseFloat(item.totalAmount) || 0;
            return totalAmount >= selectedRange.min! && totalAmount <= selectedRange.max!;
          });
        }
      }

      const billsDataWithSNo = allBillsData.map((bill: any, index: number) => ({
        ...bill,
        sNo: index + 1,
      }));

      const exportData = billsDataWithSNo.map((row: any, index: number) => ({
        'S.No': row.sNo || index + 1,
        'Bill Number': row.billNumber || 'N/A',
        'Bill Month':
          row.billMonth && row.billYear
            ? `${new Date(row.billYear, row.billMonth - 1).toLocaleDateString('en-US', {
                month: 'long',
              })} ${row.billYear}`
            : 'N/A',
        'Consumer Number': row.consumerNumber || 'N/A',
        'Consumer Name': row.consumerName || 'N/A',
        'Meter Number': row.meterNumber || 'N/A',
        Location: row.location || 'N/A',
        'From Date': row.fromDate || 'N/A',
        'To Date': row.toDate || 'N/A',
        'Due Date': row.dueDate || 'N/A',
        'Previous Reading': row.previousReading || 'N/A',
        'Current Reading': row.currentReading || 'N/A',
        'Units Consumed': row.unitsConsumed || 'N/A',
        'Total Amount (Rs.)': row.totalAmount || 'N/A',
        'Paid Amount (Rs.)': row.paidAmount || 'N/A',
        'Outstanding Amount (Rs.)': row.outstandingAmount || 'N/A',
        Status: row.status || 'N/A',
      }));

      // Create workbook and worksheet
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Set column widths for better readability
      const colWidths = [
        { wch: 8 }, // S.No
        { wch: 18 }, // Bill Number
        { wch: 15 }, // Bill Month
        { wch: 15 }, // Consumer Number
        { wch: 20 }, // Consumer Name
        { wch: 15 }, // Meter Number
        { wch: 15 }, // Location
        { wch: 15 }, // From Date
        { wch: 15 }, // To Date
        { wch: 15 }, // Due Date
        { wch: 18 }, // Previous Reading
        { wch: 18 }, // Current Reading
        { wch: 15 }, // Units Consumed
        { wch: 18 }, // Total Amount
        { wch: 18 }, // Paid Amount
        { wch: 20 }, // Outstanding Amount
        { wch: 12 }, // Status
      ];
      ws['!cols'] = colWidths;

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(wb, ws, 'Postpaid Bills');

      // Generate filename with current date
      const currentDate = new Date().toISOString().split('T')[0];
      const filename = `Postpaid_Bills_${currentDate}.xlsx`;
      // Save the file
      XLSX.writeFile(wb, filename);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export data. Please try again.');
    }
  };

  const handleFilterChange = (itemId: string) => {
    // Apply filters based on selection
    if (itemId === 'bulkStatus') {
      setIsBulkStatusModalOpen(true);
    } else if (itemId === 'paid' || itemId === 'unpaid' || itemId === 'overdue') {
      setPaymentStatus(itemId);
    } else if (itemId === 'high-amount') {
      setAmountRange('5000+');
    } else if (itemId === 'low-amount') {
      setAmountRange('0-1000');
    } else if (itemId === 'all') {
      // Reset all filters
      setPaymentStatus('');
      setAmountRange('');
      setSelectedDate('');
      setSearch('');
    }
  };

  // Handle bulk status modal functions
  const handleApplyBulkStatus = async (formData: any) => {
    try {
      const selectedStatus = formData.paymentStatus || bulkStatusSelection;
      const dateValue = formData.selectedDate || selectedDate;

      if (!selectedStatus) {
        alert('Please select a status to update');
        return;
      }

      if (!dateValue) {
        alert('Please select a month to apply bulk status');
        return;
      }

      const d = new Date(dateValue);
      const billMonth = d.getMonth() + 1;
      const billYear = d.getFullYear();

      const confirmed = window.confirm(
        `Apply status '${selectedStatus}' to all bills of ${d.toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        })}?`
      );
      if (!confirmed) return;

      const response = await fetch(`${BACKEND_URL}/billing/update-status-by-month`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billMonth,
          billYear,
          status: selectedStatus,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.message || `Failed with status ${response.status}`);
      }

      const result = await response.json();
      alert(`Updated ${result.updatedCount || 0} bill(s) to '${selectedStatus}'.`);

      // Refresh data
      retryBillsAPI();
      retryStatsAPI();
    } catch (error: any) {
      console.error('Bulk status update failed:', error);
      alert(`Bulk status update failed: ${error?.message || 'Unknown error'}`);
    } finally {
      setIsBulkStatusModalOpen(false);
      setBulkStatusSelection('');
    }
  };

  const handleCloseBulkModal = () => {
    setIsBulkStatusModalOpen(false);
    setBulkStatusSelection('');
  };

  const handleAmountRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setAmountRange(e.target.value);
  };

  const handlePaymentStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPaymentStatus(e.target.value);
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedDate(e.target.value);
  };

  // Checkbox selection handlers
  const handleSelectionChange = (selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  };

  // Status options for bulk operations
  const statusOptions = [
    { value: '', label: 'Select Status' },
    { value: 'paid', label: 'Paid' },
    { value: 'unpaid', label: 'Unpaid' },
  ];

  const handleStatusSubmit = async (selectedIds: string[], status: string) => {
    if (selectedIds.length === 0) {
      alert('Please select at least one bill to update status');
      return;
    }

    if (!status) {
      alert('Please select a status to update');
      return;
    }

    console.log('Updating status for selected bills:', selectedIds, 'to status:', status);

    const confirmed = window.confirm(
      `Are you sure you want to update ${selectedIds.length} bill(s) to ${status}?`
    );

    if (confirmed) {
      try {
        // Make API call to backend
        const response = await fetch(`${BACKEND_URL}/billing/update-status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds, status }),
        });

        if (!response.ok) {
          throw new Error('Failed to update status');
        }

        const result = await response.json();

        alert(`Successfully updated ${result.updatedCount} bill(s) to ${status}!`);

        setSelectedRows([]); // Clear selection
        retryBillsAPI(); // Refresh bill list from DB
      } catch (error) {
        console.error('Error updating status:', error);
        alert('Failed to update status. Please try again.');
      }
    }
  };

  // Apply client-side filters (only for filters not supported by backend)
  // Note: search, paymentStatus, and selectedDate are now handled by backend API
  useEffect(() => {
    let filtered = [...tableData];

    // Apply amount range filter (client-side only, backend doesn't support this)
    if (amountRange) {
      // Find the selected range option to get min/max values
      const selectedRange = amountRangeOptions.find((opt) => opt.value === amountRange);
      if (selectedRange && selectedRange.min !== undefined && selectedRange.max !== undefined) {
        filtered = filtered.filter((item) => {
          const totalAmount = parseFloat(item.totalAmount) || 0;
          return totalAmount >= selectedRange.min! && totalAmount <= selectedRange.max!;
        });
      }
    }

    setFilteredData(filtered);

    // Clear selected rows when filters change to avoid stale selections
    if (selectedRows.length > 0) {
      setSelectedRows([]);
    }
  }, [tableData, amountRange, amountRangeOptions]);

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <Page
        sections={[
          // Page Header Section
          {
            layout: {
              type: 'column',
              gap: 'gap-4',
              rows: [
                {
                  layout: 'column',
                  columns: [
                    // Show stacked error effect when there are failed APIs
                    ...(failedApis.length > 0
                      ? [
                          {
                            name: 'Error',
                            props: {
                              visibleErrors: failedApis.map((api) => api.errorMessage),
                              showRetry: true,
                              maxVisibleErrors: 3, // Show max 3 errors at once
                              failedApis: failedApis, // Pass all failed APIs for individual retry
                              onRetrySpecific: retrySpecificAPI, // Pass the retry function
                            },
                          },
                        ]
                      : []),
                    // Show payment error if any
                    ...(paymentError
                      ? [
                          {
                            name: 'Error',
                            props: {
                              visibleErrors: [paymentError],
                              showRetry: false,
                              maxVisibleErrors: 1,
                              onClose: () => setPaymentError(''),
                            },
                          },
                        ]
                      : []),
                    // Show bill generation message if any
                    ...(billGenerationMessage
                      ? [
                          {
                            name: 'Success',
                            props: {
                              visibleErrors: [billGenerationMessage],
                              showRetry: false,
                              maxVisibleErrors: 1,
                              onClose: () => setBillGenerationMessage(''),
                            },
                          },
                        ]
                      : []),
                    {
                      name: 'PageHeader',
                      props: {
                        title: 'Bills Postpaid',
                        onBackClick: () => navigate('/dashboard'),
                        backButtonText: 'Back to Dashboard',
                        buttonsLabel: 'Export',
                        variant: 'primary',
                        onClick: handleExportToExcel,
                        showMenu: true,
                        showDropdown: true,
                        menuItems: [
                          {
                            id: 'generate',
                            label: isGeneratingBills ? 'Generating...' : 'Generate Bills',
                            onClick: handleGenerateBills,
                            disabled: isGeneratingBills,
                          },
                          {
                            id: 'bulkStatus',
                            label: 'Bulk Status',
                          },
                        ],
                        onMenuItemClick: handleFilterChange,
                      },
                    },
                  ],
                },
              ],
            },
          },
          // Overview Cards Section
          {
            layout: {
              type: 'column',
              gap: 'gap-4',
              rows: [
                {
                  layout: 'grid',
                  gridColumns: 4,
                  gap: 'gap-4',
                  columns: cardData.slice(0, 4).map((card) => ({
                    name: 'Card',
                    props: {
                      ...card,
                      bg: 'bg-stat-icon-gradient',
                      loading: statsLoading,
                    },
                  })),
                },
              ],
            },
          },

          // Filters Section
          {
            layout: {
              type: 'column',
              gap: 'gap-4',
              rows: [
                {
                  layout: 'row',
                  className: 'flex flex-col md:flex-row md:items-center md:gap-4 gap-4',
                  columns: [
                    {
                      name: 'Dropdown',
                      props: {
                        name: 'amountRange',
                        value: amountRange,
                        onChange: handleAmountRangeChange,
                        options: amountRangeOptions,
                        className: 'w-full md:w-1/3',
                        searchable: false,
                      },
                    },
                    {
                      name: 'Calendar',
                      props: {
                        value: selectedDate,
                        onChange: handleDateChange,
                        placeholder: 'Filter by Month',
                        className: 'w-full md:w-1/3',
                        selectionMode: 'month',
                      },
                    },
                    {
                      name: 'Dropdown',
                      props: {
                        name: 'paymentStatus',
                        value: paymentStatus,
                        onChange: handlePaymentStatusChange,
                        options: filterPaymentStatusOptions,
                        className: 'w-full md:w-1/3',
                        searchable: false,
                      },
                    },
                  ],
                },
              ],
            },
          },

          // Bills Table Section
          {
            layout: {
              type: 'column',
              gap: 'gap-4',
              rows: [
                {
                  layout: 'grid',
                  gridColumns: 1,
                  className: 'pb-4',
                  columns: [
                    {
                      name: 'Table',
                      props: {
                        data: filteredData,
                        columns: tableColumns,

                        minColumnWidth: 120,
                        searchable: true,
                        selectable: true,
                        showFilterButton: true,
                        onFilterApply: (selectedIds: string[]) => {
                          setAppliedFilters(selectedIds);
                        },
                        appliedFilters: appliedFilters,
                        selectedRows: selectedRows,
                        onSelectionChange: handleSelectionChange,
                        statusOptions: statusOptions,
                        onStatusSubmit: handleStatusSubmit,
                        statusDropdownPlaceholder: 'Select Status for Bulk Update',
                        pagination: true,
                        rowsPerPageOptions: [5, 10, 15, 25, 50],

                        search: true,
                        onSearch: (searchTerm: string) => {
                          setSearch(searchTerm);
                        },
                        initialRowsPerPage: 10,
                        itemsPerPage: 10,
                        showPagination: true,
                        pageSize: 10,
                        emptyMessage:
                          search || amountRange || paymentStatus || selectedDate
                            ? 'No bills found matching your filters'
                            : 'No Bills Found',
                        showHeader: true,
                        headerTitle: `Bills Management${
                          selectedDate
                            ? ` - ${new Date(selectedDate).toLocaleDateString('en-US', {
                                month: 'long',
                                year: 'numeric',
                              })}`
                            : ''
                        }`,
                        isLoading: isBillsLoading,
                        className: 'w-full',
                        onPayment: handlePayBill,
                        onView: handleViewBill,
                        showActions: true,
                        showDownload: true,
                        downloadFileName: 'postpaid-bills',
                        enableHorizontalScroll: true,
                      },
                    },
                  ],
                },
              ],
            },
          },
          // Bulk Status Modal Section
          {
            layout: {
              type: 'column',
              gap: 'gap-0',
              rows: [
                {
                  layout: 'row',
                  columns: [
                    {
                      name: 'Modal',
                      props: {
                        isOpen: isBulkStatusModalOpen,
                        onClose: handleCloseBulkModal,
                        title: 'Bulk Status Update',
                        size: 'sm',
                        showCloseIcon: true,
                        backdropClosable: true,
                        centered: true,
                        showForm: true,
                        formFields: [
                          {
                            type: 'dropdown' as const,
                            label: 'Payment Status',
                            name: 'paymentStatus',
                            searchable: false,
                            value: bulkStatusSelection,
                            required: true,
                            options: bulkPaymentStatusOptions,
                            onChange: (value: string) => setBulkStatusSelection(value),
                          },
                          {
                            type: 'calendar' as const,
                            label: 'Filter by Month',
                            name: 'selectedDate',
                            placeholder: 'Select billing period',
                            selectionMode: 'month',
                            value: selectedDate,
                            required: false,
                            onChange: (value: string) => setSelectedDate(value),
                          },
                        ],
                        onSave: handleApplyBulkStatus,
                        saveButtonLabel: 'Submit',
                        cancelButtonLabel: 'Cancel',
                        gridLayout: {
                          gridRows: 1,
                          gridColumns: 1,
                          gap: 'gap-4',
                        },
                      },
                    },
                  ],
                },
              ],
            },
          },
          ...(isInvoiceLoadingModalOpen
            ? [
                {
                  layout: {
                    type: 'column',
                    gap: 'gap-0',
                    rows: [
                      {
                        layout: 'row',
                        columns: [
                          {
                            name: 'Spinner',
                            props: {
                              showAsModal: true,
                              size: 'lg',
                            },
                          },
                        ],
                      },
                    ],
                  },
                },
              ]
            : []),
        ]}
      />
    </Suspense>
  );
}
