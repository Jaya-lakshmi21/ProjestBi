import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';

// Type definitions
interface BillData {
  bill_date?: string;
  invoice_id?: string;
  billing_period_start?: string;
  billing_period_end?: string;
  due_date?: string;
  amount?: string | number;
  amountInWords?: string;
  UnitName?: string;
  CompanyName?: string;
  address2?: string;
  email?: string;
  phone?: string;
  meter_no?: string;
  uid?: string;
  previous_reading?: string | number;
  current_reading?: string | number;
  consumption?: string | number;
  electricity_duty_unit_rate?: string | number;
  electricity_charge?: string | number;
  previous_balance?: string | number;
  payments?: string | number;
  due_amount?: string | number;
  gst?: string | number;
  gst_percent?: string | number;
  receipts?: Receipt[];
  receiptsTotal?: string | number;
}

interface Receipt {
  number?: string;
  date?: string;
  amount?: string | number;
}

interface InvoiceDocumentProps {
  billData?: BillData;
  invoiceId?: string;
}

interface OrgInfo {
  name: string;
  address1: string;
  address2: string;
  phone: string;
  logo: string;
}

interface PoweredByInfo {
  text: string;
  logo: string;
}

interface BillInfo {
  type: string;
  month: string;
  number: string;
  date: string;
  period: string;
  dueDate: string;
  totalAmount: string;
  totalAmountRaw: number;
  amountInWords: string;
}

interface CustomerInfo {
  name: string;
  address1: string;
  address2: string;
  email: string;
  phone: string;
  meterNo: string;
  consumerUID: string;
}

interface ChargeItem {
  service: string;
  prevReading: string;
  finalReading: string;
  consumption: string;
  unitRate: string;
  total: string;
}

interface SummaryInfo {
  previousBalance: string;
  paymentsReceived: string;
  currentCharges: string;
  totalDue: string;
  gst: string;
}

interface QRInfo {
  app: string;
  link: string;
  image: string;
}

interface TableColumn {
  label: string;
  key: string;
  wide?: boolean;
}

// 1. Add color, spacing, and font size constants at the top
const COLORS = {
  background: '#fff',
  border: '#e0e0e0',
  borderDark: '#000',
  blue: '#163b7c',
  lightBlue: '#f2f8ff',
  green: '#2eaf5a',
  red: '#dc272c',
  gray: '#444',
  grayLight: '#eaeaea',
  summaryBorder: '#cce0ff',
  summaryBg: '#f2f8ff',
  summaryDivider: '#d0e3fa',
  customerBoxBg: '#f7fafd',
  customerName: '#2156a5',
  customerAddress: '#4a5a6a',
  customerContact: '#222',
  poweredBy: '#666',
  appSectionBg: '#fafafa',
  appSectionBorder: '#e0e0e0',
  amountDueBg: '#a5bbcd',
  amountDueBorder: '#6F9FCA',
  qrBorder: '#000',
  tableHeaderBg: '#163b7c',
  tableHeaderText: '#fff',
  receiptsHeaderBg: '#e0e0e0',
  summaryBoxBorder: '#cce0ff',
  summaryBoxBg: '#f2f8ff',
  summaryTotal: '#2176ff',
} as const;

const SPACING = {
  xs: 2,
  sm: 4,
  md: 6,
  lg: 10,
  xl: 12,
  xxl: 24,
} as const;

const FONT_SIZES = {
  xs: 7,
  sm: 8,
  md: 9,
  mdl: 10,
  lg: 12,
  xl: 14,
  xxl: 16,
  xxxl: 18,
} as const;

// 2. Refactor StyleSheet.create to use constants and group styles logically
const styles = StyleSheet.create({
  // Layout
  page: {
    padding: SPACING.xxl,
    fontSize: FONT_SIZES.md,
    fontFamily: 'Helvetica',
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 60,
    height: 60,
    backgroundColor: COLORS.background,
    border: `1px solid #041328`,
    borderRadius: 30,
    padding: 10,
    objectFit: 'contain',
  },
  powerdbylogo: {
    width: 40,
    height: 40,
    backgroundColor: COLORS.background,
    border: `1px solid #041328`,
    borderRadius: 20,
    padding: 10,
  },
  powerdbylogoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  powerdbylogoText: {
    fontSize: FONT_SIZES.sm,
    color: '#262626',
    marginBottom: 4,
    textAlign: 'center',
  },
  clubHeader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clubName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  clubAddress: {
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
    marginBottom: 2,
    color: COLORS.gray,
  },
  clubPhone: {
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
    marginTop: 2,
    color: COLORS.gray,
  },
  divider: {
    borderBottom: `3pt solid ${COLORS.borderDark}`,
    marginVertical: 6,
  },
  gstin: {
    fontSize: FONT_SIZES.mdl,
    marginBottom: 2,
    textAlign: 'left',
    fontWeight: 'bold',
  },
  mainTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 6,
    textTransform: 'uppercase',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  box: {
    border: '1pt solid #000',
    padding: 6,
    marginBottom: 6,
  },
  table: {
    width: 'auto',
    borderStyle: 'solid',
    borderWidth: 1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    marginBottom: 6,
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableCol: {
    width: '16%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'center',
    padding: 4,
    fontWeight: 'bold',
    fontSize: 10,
    color: '#222',
  },
  tableColWide: {
    width: '20%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'left',
    padding: 4,
    fontWeight: 'bold',
    fontSize: 10,
    color: '#222',
  },
  bold: {
    fontWeight: 'bold',
  },
  right: {
    textAlign: 'right',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 1,
  },
  appSection: {
    width: 220,
    minHeight: 180,
    border: '1pt solid #e0e0e0',
    borderRadius: 8,
    backgroundColor: '#fafafa',
    padding: 12,
    marginLeft: 24,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  amountDueBox: {
    backgroundColor: '#a5bbcd',
    border: '1pt solid #6F9FCA',
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    width: '100%',
    alignItems: 'center',
  },
  amountDueText: {
    color: '#dc272c',
    fontWeight: 'bold',
    fontSize: 18,
    textAlign: 'center',
  },
  dueDateText: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  qrCodeSection: {
    border: '1pt solid #000',
    padding: 12,
    width: '100%',
    marginTop: 10,
  },
  qrHeader: {
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrAmount: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  qrDueDate: {
    fontSize: 12,
  },
  qrContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrContainer: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    padding: 8,
  },
  qrLeftSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flex: 1,
  },
  qrRightSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  payViaText: {
    fontSize: 8,
    marginBottom: 1,
    color: '#000',
  },
  appText: {
    fontSize: 9,
    fontWeight: 'bold',
    marginBottom: 1,
    color: '#000',
  },
  appLink: {
    fontSize: 8,
    color: '#0066cc',
    textDecoration: 'underline',
    marginBottom: 4,
  },
  qrImage: {
    width: 80,
    height: 80,
  },
  scanText: {
    fontSize: 7,
    color: '#666',
  },
  poweredByContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  poweredByText: {
    fontSize: 7,
    color: '#666',
  },
  poweredByLogo: {
    width: 40,
    height: 10,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerInfoSection: {
    marginBottom: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 4,
    backgroundColor: '#fafafa',
  },
  headerInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerInfoLabel: {
    fontSize: 10,
    color: '#666',
    flex: 1,
  },
  headerInfoValue: {
    fontSize: 10,
    fontWeight: 'bold',
    flex: 2,
  },
  headerInfoDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    marginVertical: 4,
  },
  headerTable: {
    width: '100%',
    marginBottom: 12,
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#163b7c',
  },
  headerTableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0,
  },
  headerTableCell: {
    borderRightWidth: 1,
    borderRightColor: '#000',
    padding: 4,
  },
  headerTableLabel: {
    fontSize: 10,
    marginRight: 4,
    color: '#ffffff',
  },
  headerMonth: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerinoviceNumber: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerTableValue: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  customerDetails: {
    marginBottom: 10,
    fontSize: 10,
  },
  mainRowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  customerName: {
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#000',
  },
  customerAddress: {
    fontSize: 10,
    color: '#000',
    marginBottom: 1,
  },
  customerContact: {
    fontSize: 10,
    color: '#000',
    marginBottom: 1,
  },
  customerEmail: {
    fontSize: 10,
    color: '#000',
    marginBottom: 1,
  },
  // App section
  paymentSection: {
    width: 250,
    border: '1pt solid #000',
    display: 'flex',
    flexDirection: 'column',
  },
  paymentHeader: {
    borderBottom: '1pt solid #000',
    padding: 6,
    display: 'flex',
    flexDirection: 'column',
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  paymentLabel: {
    fontSize: 10,
    color: '#000',
  },
  paymentDueDate: {
    fontSize: 8,
    color: '#dc272c',
  },
  paymentAmount: {
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 2,
  },
  paymentDate: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 2,
  },
  tableContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  amountInWordsContainer: {
    marginBottom: 10,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#163b7c',
  },
  tableHeaderCell: {
    width: '16%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'center',
    padding: 4,
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 10,
  },
  tableHeaderCellWide: {
    width: '20%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'left',
    padding: 4,
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 10,
  },
  amountInWords: {
    color: '#dc272c',
  },
  summaryValue: {
    fontWeight: 'bold',
    fontSize: 10,
  },
  customerDetailsHeader: {
    marginBottom: 10,
    fontSize: 10,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    right: 24,
    textAlign: 'center',
    fontSize: 9,
    color: '#444',
    borderTop: '1pt solid #e0e0e0',
    paddingTop: 6,
  },
  summaryBox: {
    backgroundColor: '#f2f8ff', // light blue
    border: '1pt solid #cce0ff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    minWidth: 260,
  },
  summaryRowLabel: {
    fontSize: 11,
    color: '#222',
  },
  summaryRowValue: {
    fontSize: 12,
    color: '#222',
    fontWeight: 'bold',
  },
  summaryRowValueGreen: {
    fontSize: 12,
    color: '#2eaf5a', // green
    fontWeight: 'bold',
  },
  summaryDivider: {
    borderBottom: '1pt solid #d0e3fa',
    marginVertical: 8,
    marginTop: 8,
    marginBottom: 8,
  },
  summaryTotalLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#111',
  },
  summaryTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2176ff', // blue
  },
  billToLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 4,
  },
  customerBox: {
    backgroundColor: '#f7fafd',
    borderRadius: 10,
    padding: 10,
    minWidth: 260,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  customerNameBlue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#2156a5',
    marginBottom: 2,
  },
  customerAddressGray: {
    fontSize: 10,
    color: '#4a5a6a',
    marginBottom: 2,
  },
  customerContactBlack: {
    fontSize: 10,
    color: '#222',
  },
  customerDivider: {
    borderBottom: '1pt solid #e0e0e0',
    marginVertical: 6,
    marginTop: 8,
    marginBottom: 8,
  },
  customerLabelBold: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#222',
  },
  customerValue: {
    fontSize: 10,
    color: '#222',
    marginLeft: 2,
  },
  totalRowLabel: {
    fontWeight: 'bold',
    fontSize: 12,
    color: '#dc272c',
  },
  totalRowAmount: {
    fontWeight: 'bold',
    textAlign: 'center',

    fontSize: 15,
    color: '#dc272c',
  },
  tableHeaderCol: {
    backgroundColor: '#eaeaea',
    color: '#000000',
  },
  totalRowBg: {
    backgroundColor: '#eaeaea',
  },
  summaryAndReceiptsRow: {
    flexDirection: 'row',
    display: 'flex',
    gap: 12,
    width: '100%',
  },
  summaryBoxWrapper: {
    flex: 1,
  },
  receiptsTableWrapper: {
    flex: 1,
  },
  receiptsTableColWide: {
    width: '40%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'left',
    padding: 4,
    fontWeight: 'bold',
    fontSize: 10,
    color: '#222',
  },
  receiptsTableCol: {
    width: '30%',
    borderStyle: 'solid',
    borderBottomWidth: 1,
    borderRightWidth: 1,
    textAlign: 'center',
    padding: 4,
    fontWeight: 'bold',
    fontSize: 10,
    color: '#222',
  },
  receiptsTableHeaderRow: {
    backgroundColor: '#e0e0e0',
  },
  noteHighlight: {
    fontWeight: '900',
    fontSize: 12,
    color: '#000000',
  },
});

// 3. Optionally, create helper components for repeated row/table structures
const TableHeaderRow: React.FC<{ columns: TableColumn[] }> = ({ columns }) => (
  <View style={styles.tableHeaderRow}>
    {columns.map((col, idx) => (
      <Text
        key={idx}
        style={[col.wide ? styles.tableColWide : styles.tableCol, styles.tableHeaderCol]}
      >
        {col.label}
      </Text>
    ))}
  </View>
);

const TableRow: React.FC<{ row: Record<string, any>; columns: TableColumn[] }> = ({
  row,
  columns,
}) => (
  <View style={styles.tableRow}>
    {columns.map((col, idx) => (
      <Text key={idx} style={col.wide ? styles.tableColWide : styles.tableCol}>
        {String(row[col.key] || '')}
      </Text>
    ))}
  </View>
);

// Remove dummyBillData. Instead, map all fields to billData, fallback to 'NA'.
const getValue = (val: any): string =>
  val !== undefined && val !== null && val !== '' ? String(val) : 'NA';

const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({ billData = {} }) => {
  // Map org info (static as per your request)
  const org: OrgInfo = {
    name: 'GMR GROUP NEW UDAAN BHAWAN',
    address1: 'Opp. Terminal 3, IGI Airport',
    address2: 'New Delhi, India - 110037',
    phone: '8121042251',
    logo: 'images/gmr-logo.png',
  };

  const poweredBy: PoweredByInfo = {
    text: 'Powered by',
    logo: 'images/bi-logo-latest.png',
  };

  // Bill header info
  const bill: BillInfo = {
    type: getValue('Prepaid'),
    month: getValue(billData.bill_date),
    number: getValue(billData.invoice_id),
    date: billData.bill_date
      ? new Date(billData.bill_date).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'NA',
    period:
      billData.billing_period_start && billData.billing_period_end
        ? `${new Date(billData.billing_period_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} to ${new Date(billData.billing_period_end).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`
        : 'NA',
    dueDate: billData.due_date
      ? new Date(billData.due_date).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'NA',
    totalAmount: getValue(billData.amount),
    totalAmountRaw: parseFloat(String(billData.amount)) || 0,
    amountInWords: getValue(billData.amountInWords), // If you have a function to convert to words, use it here
  };

  // Customer info
  const customer: CustomerInfo = {
    name: getValue(billData.UnitName),
    address1: getValue(billData.CompanyName),
    address2: getValue(billData.address2),
    email: getValue(billData.email),
    phone: getValue(billData.phone),
    meterNo: getValue(billData.meter_no),
    consumerUID: getValue(billData.uid),
  };

  // Metered service table (Electricity, Water, Gas, Maintenance, Total)
  const charges: ChargeItem[] = [
    {
      service: 'Electricity',
      prevReading: getValue(billData.previous_reading),
      finalReading: getValue(billData.current_reading),
      consumption: getValue(billData.consumption),
      unitRate: getValue(billData.electricity_duty_unit_rate),
      total: getValue(billData.electricity_charge),
    },
    // {
    //     service: 'Water',
    //     prevReading: 'NA',
    //     finalReading: 'NA',
    //     consumption: 'NA',
    //     unitRate: 'NA',
    //     total: 'NA',
    // },
    // {
    //     service: 'Gas',
    //     prevReading: 'NA',
    //     finalReading: 'NA',
    //     consumption: 'NA',
    //     unitRate: 'NA',
    //     total: 'NA',
    // },
    // {
    //     service: 'Maintenance',
    //     prevReading: 'NA',
    //     finalReading: 'NA',
    //     consumption: 'NA',
    //     unitRate: 'NA',
    //     total: 'NA',
    // },
  ];

  // Add a total row (commented out as it's not used)
  // const totalAmount = charges.reduce((sum, row) => {
  //     const val = parseFloat(row.total);
  //     return sum + (isNaN(val) ? 0 : val);
  // }, 0);

  // Summary
  const summary: SummaryInfo = {
    previousBalance: getValue(billData.previous_balance),
    paymentsReceived: getValue(billData.payments),
    currentCharges: getValue(billData.amount),
    totalDue: getValue(billData.due_amount),
    gst: getValue(billData.gst),
  };

  // Receipts (if any)
  const receipts: Receipt[] = Array.isArray(billData.receipts) ? billData.receipts : [];
  const receiptsTotal = getValue(billData.receiptsTotal);

  // QR/app section (static as before)
  const qr: QRInfo = {
    app: 'Bestinfra App',
    link: 'www.bestinfra.com/pay',
    image: 'images/qr-code.png',
  };

  // Table columns config for helper components
  const chargeColumns: TableColumn[] = [
    { label: 'Metered Service', key: 'service', wide: true },
    { label: 'Previous Reading', key: 'prevReading' },
    { label: 'Final Reading', key: 'finalReading' },
    { label: 'Consumption', key: 'consumption' },
    { label: 'Unit Rate ', key: 'unitRate' },
    { label: 'Total Amount', key: 'total' },
  ];

  const receiptColumns: TableColumn[] = [
    { label: 'Receipt No', key: 'number', wide: true },
    { label: 'Receipt Date', key: 'date' },
    { label: 'Amount', key: 'amount' },
  ];

  // In the note section, update GST (18%) to GST ({gstPercent})
  const gstPercent = getValue(billData.gst_percent) + '%';

  return (
    <Document>
      <Page size='A4' style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image style={styles.logo} src={org.logo} />
          </View>
          <View style={styles.clubHeader}>
            <Text style={styles.clubName}>{org.name}</Text>
            <Text style={styles.clubAddress}>{org.address1}</Text>
            <Text style={styles.clubAddress}>{org.address2}</Text>
            <Text style={styles.clubPhone}>PHONE NO: {org.phone}</Text>
          </View>
          <View style={styles.powerdbylogoContainer}>
            <Text style={styles.powerdbylogoText}>{poweredBy.text}</Text>
            <Image style={styles.powerdbylogo} src={poweredBy.logo} />
          </View>
        </View>
        <View style={styles.divider}></View>
        {/* <Text style={styles.gstin}>GSTIN No.: 36AAEAT6383K1ZO</Text> */}
        <Text style={styles.mainTitle}>MONTHLY STATEMENT</Text>

        {/* Bill Information Header Table */}
        <View style={styles.headerTable}>
          <View style={styles.headerTableRow}>
            <View style={[styles.headerTableCell, { flex: 1 }]}>
              {' '}
              {/* Bill Type */}
              <Text>
                <Text style={styles.headerTableLabel}>Bill Type: </Text>
                <Text style={styles.headerTableValue}>{bill.type}</Text>
              </Text>
            </View>
            <View style={[styles.headerTableCell, { flex: 2 }]}>
              {' '}
              {/* Bill Month */}
              <Text>
                <Text style={styles.headerTableLabel}>Bill for the month: </Text>
                <Text style={styles.headerMonth}>{bill.month}</Text>
              </Text>
            </View>
            <View style={[styles.headerTableCell, { flex: 1 }]}>
              {' '}
              {/* Bill No. */}
              <Text>
                <Text style={styles.headerTableLabel}>Bill No.: </Text>
                <Text style={styles.headerinoviceNumber}>{bill.number}</Text>
              </Text>
            </View>
            <View style={[styles.headerTableCell, { flex: 1, borderRightWidth: 0 }]}>
              {' '}
              {/* Date */}
              <Text>
                <Text style={styles.headerTableLabel}>Date: </Text>
                <Text style={styles.headerTableValue}>{bill.date}</Text>
              </Text>
            </View>
          </View>
        </View>

        {/* Main Content Row: Left = details, Right = app/payment */}
        <View style={styles.mainRow}>
          <View style={{ flex: 1, minWidth: 350 }}>
            <View style={styles.mainRowHeader}>
              {/* Customer Details Section */}
              <View style={styles.customerDetails}>
                <View style={styles.customerBox}>
                  <Text style={styles.billToLabel}>To:</Text>
                  <Text style={styles.customerNameBlue}>{customer.name}</Text>
                  <Text style={styles.customerAddressGray}>{customer.address1}</Text>
                  <Text style={styles.customerAddressGray}>{customer.address2}</Text>
                  <Text style={styles.customerContactBlack}>Email: {customer.email}</Text>
                  <Text style={styles.customerContactBlack}>Phone: {customer.phone}</Text>
                  <View style={styles.customerDivider}></View>
                  <Text>
                    <Text style={styles.customerLabelBold}>Meter No:</Text>
                    <Text style={styles.customerValue}> {customer.meterNo}</Text>
                  </Text>
                  <Text>
                    <Text style={styles.customerLabelBold}>Consumer UID:</Text>
                    <Text style={styles.customerValue}> {customer.consumerUID}</Text>
                  </Text>
                </View>
              </View>
              {/* Payment Section (App/QR) */}
              <View style={styles.paymentSection}>
                <View style={styles.paymentHeader}>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentLabel}>Total Amount Payable:</Text>
                    <Text style={styles.paymentDueDate}>Due Date:</Text>
                  </View>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentAmount}>{bill.totalAmount}</Text>
                    <Text style={styles.paymentDate}>{bill.dueDate}</Text>
                  </View>
                </View>
                {/* Third Party Payment Section */}
                <View style={styles.qrContainer}>
                  {/* Left Section - Text */}
                  <View style={styles.qrLeftSection}>
                    <Text style={styles.payViaText}>Pay via</Text>
                    <Text style={styles.appText}>{qr.app}</Text>
                    <Text style={styles.appLink}>{qr.link}</Text>
                  </View>
                  {/* Right Section - QR Code */}
                  <View style={styles.qrRightSection}>
                    <Image style={styles.qrImage} src={qr.image} />
                    <Text style={styles.scanText}>Scan & pay via any UPI Apps</Text>
                  </View>
                </View>
              </View>
            </View>
            <View style={styles.tableContainer}>
              {/* Billing Table */}
              <View style={styles.table}>
                <TableHeaderRow columns={chargeColumns} />
                {charges.map(row => (
                  <TableRow key={row.service} row={row} columns={chargeColumns} />
                ))}

                {/* Total/Amount Row - Highlighted background */}
                <View style={[styles.tableRow, styles.totalRowBg]}>
                  <Text style={[styles.tableColWide]}>Total :</Text>
                  <Text style={styles.tableCol}></Text>
                  <Text style={styles.tableCol}></Text>
                  <Text style={styles.tableCol}></Text>
                  <Text style={styles.tableCol}></Text>
                  <Text style={[styles.tableCol]}>{bill.totalAmount} </Text>
                </View>
              </View>

              {/* Informational Note */}
              <Text style={[{ fontSize: 9, color: COLORS.gray, marginBottom: 8 }]}>
                <Text style={styles.noteHighlight}>Note:-</Text> The total amount of{' '}
                {bill.totalAmount} /- includes the applied tariff and GST ({gstPercent}) as per the
                current billing policy. Please refer to the tariff policy for detailed rates. All
                amounts are inclusive of taxes unless otherwise specified.
              </Text>

              {/* Amount in Words */}
              {/* <View style={styles.amountInWordsContainer}>
                                <Text style={styles.amountInWords}>Rupees in words : {bill.amountInWords || 'NA'}</Text>
                            </View> */}

              {/* Summary and Receipts Side by Side */}
              <View style={styles.summaryAndReceiptsRow}>
                <View style={styles.summaryBoxWrapper}>
                  <View style={styles.summaryBox}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryRowLabel}>Previous Balance</Text>
                      <Text style={styles.summaryRowValue}>{summary.previousBalance}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryRowLabel}>Payments Received</Text>
                      <Text style={styles.summaryRowValueGreen}>{summary.paymentsReceived}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryRowLabel}>Current Charges</Text>
                      <Text style={styles.summaryRowValue}>{summary.currentCharges}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryRowValue}>{summary.gst}</Text>
                    </View>
                    <View style={styles.summaryDivider}></View>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryTotalLabel}>Total Amount Due</Text>
                      <Text style={styles.summaryTotalValue}>{summary.totalDue}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.receiptsTableWrapper}>
                  <View style={styles.table}>
                    <TableHeaderRow columns={receiptColumns} />
                    {receipts.length > 0 ? (
                      receipts.map((r, idx) => (
                        <TableRow
                          key={r.number || idx}
                          row={{
                            number: getValue(r.number),
                            date: getValue(r.date),
                            amount: getValue(r.amount),
                          }}
                          columns={receiptColumns}
                        />
                      ))
                    ) : (
                      <View style={styles.tableRow}>
                        <Text style={styles.receiptsTableColWide}>NA</Text>
                        <Text style={styles.receiptsTableCol}>NA</Text>
                        <Text style={styles.receiptsTableCol}>NA</Text>
                      </View>
                    )}
                    <View style={styles.tableRow}>
                      <Text style={styles.receiptsTableColWide}>TOTAL AMOUNT RECEIVED :</Text>
                      <Text style={styles.receiptsTableCol}></Text>
                      <Text style={styles.receiptsTableCol}>{receiptsTotal}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
        {/* Footer */}
        <Text style={styles.footer}>
          This is system generated bill and is valid for all purposes. Please pay your bill before
          the due date to avoid late fees.{'\n'}
          Powered by GMR Power 2025
        </Text>
      </Page>
    </Document>
  );
};

export default InvoiceDocument;
