import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';
import { formatDateSlash } from '../../utils/globalUtils';

const COLORS = {
  background: '#ffffff',
  background2: '#fcfcf9',
  background3: '#f9faf5',
  background4: '#004265',
  background5: '#029447',
  background6: '#dc272c',
  background7: '#ed8c22',
  border: '#f3f5ed',
  border2: '#dcdec5',
  bdrColor: '#000000',
  text: {
    primary: '#3c3c3c',
    secondary: '#424242',
  },
};

const SPACING = {
  xs: 2,
  sm: 5,
  md: 10,
  lg: 20,
  xl: 30,
};

const FONT_SIZES = {
  xs: 8,
  sm: 9,
  md: 10,
  mdl: 20,
  lg: 36,
};

// Styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: COLORS.background,
    padding: SPACING.xl,
    fontFamily: 'Helvetica',
  },
  header: {
    marginBottom: SPACING.lg,
    borderBottom: `1pt solid ${COLORS.border}`,
    paddingBottom: SPACING.md,
  },
  headerTitle: {
    fontSize: FONT_SIZES.mdl,
    textAlign: 'right',
    color: COLORS.text.primary,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  infoSection: {
    flexDirection: 'row',
    marginVertical: 0,
    borderBottom: `1pt solid ${COLORS.border}`,
    paddingBottom: SPACING.lg,
  },
  infoColumn: {
    flex: 1,
    paddingHorizontal: SPACING.xs,
  },
  columnTitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text.primary,
    fontWeight: 700,
    marginBottom: SPACING.md,
  },
  infoText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    marginBottom: SPACING.xs,
    fontWeight: 400,
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: SPACING.sm,
    justifyContent: 'space-between',
  },
  infoLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    fontWeight: 400,
    textAlign: 'left',
  },
  infoValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    fontWeight: 400,
    textAlign: 'left',
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.background4,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 0,
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tableCol: {
    flex: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  tableCell: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    fontWeight: 400,
    textAlign: 'left',
  },
  tableCell2: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.background,
    fontWeight: 400,
    textAlign: 'left',
  },
  totalSection: {
    marginTop: SPACING.lg,
    borderTop: `1pt solid ${COLORS.border}`,
    paddingTop: SPACING.md,
    alignItems: 'flex-end',
  },
  footer: {
    position: 'absolute',
    bottom: SPACING.xl,
    left: SPACING.xl,
    right: SPACING.xl,
    textAlign: 'center',
    color: COLORS.text.secondary,
    fontSize: FONT_SIZES.xs,
    borderTop: `1pt solid ${COLORS.border}`,
    paddingTop: SPACING.md,
    fontWeight: 300,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingVertical: 3,
    paddingBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  totalLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    fontWeight: 700,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    textAlign: 'left',
  },
  totalValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text.secondary,
    fontWeight: 700,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    textAlign: 'right',
  },
  logo: {
    width: 80,
    height: 45,
    objectFit: 'contain',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    height: 100,
  },
});

const BillInfoRow = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const TableRow = ({ label, value, isHeader = false, alignRight = false }) => (
  <View style={styles.tableRow}>
    <View style={styles.tableCol}>
      <Text style={[styles.tableCell, isHeader && { fontWeight: 700 }]}>{label}</Text>
    </View>
    <View style={styles.tableCol}>
      <Text
        style={[
          styles.tableCell,
          { textAlign: alignRight ? 'right' : 'left' },
          isHeader && { fontWeight: 700 },
        ]}
      >
        {value}
      </Text>
    </View>
  </View>
);

// Add number formatting function
const formatNumber = value => {
  if (value === null || value === undefined) return '0.00';
  const num = parseFloat(value);
  return isNaN(num) ? '0.00' : num.toFixed(2);
};

const Documents = ({ billData, invoiceId }) => {
  console.log('Documents component received billData:', billData);
  console.log('Documents component received invoiceId:', invoiceId);
  // Format all numeric values at the start
  const formattedBillData = {
    ...billData,
    previous_reading: formatNumber(billData?.previous_reading),
    current_reading: formatNumber(billData?.current_reading),
    consumption: formatNumber(billData?.consumption),
    contract_md: formatNumber(billData?.contract_md),
    recorded_md: formatNumber(billData?.recorded_md),
    min_billing_demand: formatNumber(billData?.min_billing_demand),
    billed_md: formatNumber(billData?.billed_md),
    electricity_duty_unit_rate: formatNumber(billData?.electricity_duty_unit_rate),
    demand_charge: formatNumber(billData?.demand_charge),
    demand_penality_charge: formatNumber(billData?.demand_penality_charge),
    electricity_charge: formatNumber(billData?.electricity_charge),
    ims_charge: formatNumber(billData?.ims_charge),
    amount: formatNumber(billData?.amount),
    paid_amount: formatNumber(billData?.paid_amount),
    previous_balance: formatNumber(billData?.previous_balance),
    payments: formatNumber(billData?.payments),
    adjustments: formatNumber(billData?.adjustments),
  };
  console.log('formattedBillData--Documents', formattedBillData);
  return (
    <Document>
      <Page size='A4' style={styles.page}>
        <View
          style={[
            styles.tableRow,
            {
              paddingBottom: SPACING.xl,
              marginLeft: 0,
              marginRight: 0,
              alignItems: 'center',
            },
          ]}
        >
          <View style={styles.tableCol}>
            <View style={styles.logoContainer}>
              <Image src='images/bi-logo-latest.png' style={styles.logo} />
            </View>
          </View>
          <View style={[styles.tableCol, { flex: 1, borderBottom: `0pt` }]}>
            <View style={[styles.header, { flex: 1, borderBottom: `0pt` }]}>
              <Text style={styles.headerTitle}>Electricity Charges</Text>
            </View>
          </View>
        </View>
        {/*Bill & Consumer Details Header Section */}
        <View
          style={[
            styles.table,
            {
              marginTop: SPACING.lg,
              flexDirection: 'row',
              justifyContent: 'space-between',
            },
          ]}
        >
          {/* Bill To Column */}
          <View style={{ width: '60%' }}>
            <Text style={styles.columnTitle}>Bill To</Text>
            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Consumer Name
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'center',
                      fontWeight: 400,
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {billData.UnitName ?? ''}
                </Text>
              </View>
            </View>
            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  UID
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'center',
                      fontWeight: 400,
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {billData.uid ?? ''}
                </Text>
              </View>
            </View>
            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Company Name
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'center',
                      fontWeight: 400,
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.xs,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {billData.CompanyName ?? ''}
                </Text>
              </View>
            </View>
          </View>
          {/* {<View style={{ width: '30%' }}> */}
          <Text style={styles.columnTitle}>&nbsp;</Text>
          {/* <View
                            style={[styles.tableRow, { borderBottom: `0pt` }]}>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '30%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    Depot
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    flex: 1,
                                    width: '10%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        {
                                            textAlign: 'center',
                                            fontWeight: 400,
                                        },
                                    ]}>
                                    :
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '60%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    {billData.depot ?? ''}
                                </Text>
                            </View>
                        </View> */}
          {/* <View
                            style={[styles.tableRow, { borderBottom: `0pt` }]}>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '30%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    Station
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    flex: 1,
                                    width: '10%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        {
                                            textAlign: 'center',
                                            fontWeight: 400,
                                        },
                                    ]}>
                                    :
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '60%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    {billData.station_name ?? ''}
                                </Text>
                            </View>
                        </View> */}
          {/* <View
                            style={[styles.tableRow, { borderBottom: `0pt` }]}>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '30%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    QTRS NO
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    flex: 1,
                                    width: '10%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        {
                                            textAlign: 'center',
                                            fontWeight: 400,
                                        },
                                    ]}>
                                    :
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '60%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    {billData.qtr_no ?? ''}
                                </Text>
                            </View>
                        </View> */}
          {/* <View
                            style={[styles.tableRow, { borderBottom: `0pt` }]}>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '30%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    QTRS Type
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    flex: 1,
                                    width: '10%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        {
                                            textAlign: 'center',
                                            fontWeight: 400,
                                        },
                                    ]}>
                                    :
                                </Text>
                            </View>
                            <View
                                style={{
                                    fontSize: FONT_SIZES.xs,
                                    color: COLORS.text.secondary,
                                    fontWeight: 400,
                                    width: '60%',
                                }}>
                                <Text
                                    style={[
                                        styles.tableCell,
                                        { textAlign: 'left', fontWeight: 400 },
                                    ]}>
                                    {billData.consumer_name ?? ''}
                                </Text>
                            </View>
                        </View> */}
          {/* </View> */}

          {/* Details Column */}
          <View style={{ width: '40%' }}>
            <Text style={styles.columnTitle}>Details</Text>
            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Bill No{' '}
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'right',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {invoiceId}
                </Text>
              </View>
            </View>

            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Bill Date
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'right',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {formatDateSlash(billData?.bill_date)}
                </Text>
              </View>
            </View>

            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Due Date
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'right',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {formatDateSlash(billData?.due_date)}
                </Text>
              </View>
            </View>

            <View style={[styles.tableRow, { borderBottom: `0pt` }]}>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '30%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  Status
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  flex: 1,
                  width: '10%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'left',
                      fontWeight: 400,
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  :
                </Text>
              </View>
              <View
                style={{
                  fontSize: FONT_SIZES.sm,
                  color: COLORS.text.secondary,
                  fontWeight: 400,
                  width: '60%',
                }}
              >
                <Text
                  style={[
                    styles.tableCell,
                    {
                      textAlign: 'right',
                      fontWeight: 700,
                      color: (() => {
                        switch (billData?.status) {
                          case 'Paid':
                            return COLORS.background5; // positive
                          case 'Pending':
                            return COLORS.background7; // warning
                          case 'Overdue':
                            return COLORS.background6; // danger
                          case 'PartiallyPaid':
                            return COLORS.background4; // brandblue
                          default:
                            return COLORS.background6; // danger
                        }
                      })(),
                      whiteSpace: 'nowrap',
                    },
                  ]}
                >
                  {billData?.status || 'NOT PAID'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.table, { marginTop: SPACING.lg }]}>
          <View
            style={[
              styles.table,
              {
                alignSelf: 'flex-end',
                width: '45%',
                marginTop: SPACING.md,
              },
            ]}
          >
            <View style={styles.tableHeader}>
              <View style={styles.tableCol}>
                <Text style={[styles.tableCell2, { fontWeight: 700 }]}>Meter Details</Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={[styles.tableCell2, { fontWeight: 700, textAlign: 'right' }]}>
                  Value
                </Text>
              </View>
            </View>
            <TableRow label='Meter No' value={billData?.meter_no} alignRight={true} />
            <TableRow
              label='Previous Reading (kWh)'
              value={formatNumber(billData?.previous_reading)}
              alignRight={true}
            />
            <TableRow
              label='Present Reading (kWh)'
              value={formatNumber(billData?.current_reading)}
              alignRight={true}
            />
            <TableRow
              label='Consumption (kWh)'
              value={formatNumber(billData?.consumption)}
              alignRight={true}
            />
            <TableRow
              label='Contracted MD (kVA)'
              value={formatNumber(billData?.contract_md)}
              alignRight={true}
            />
            <TableRow
              label='Recorded MD(kVA)'
              value={formatNumber(billData?.recorded_md)}
              alignRight={true}
            />
            <TableRow
              label='Min.Billing Demand (kVA)'
              value={formatNumber(billData?.min_billing_demand)}
              alignRight={true}
            />
            <TableRow
              label='Billed MD(kVA)'
              value={formatNumber(billData?.billed_md)}
              alignRight={true}
            />
            <TableRow
              label='Unit Rate / Elec Duty(Rs.)'
              value={formatNumber(billData?.electricity_duty_unit_rate)}
              alignRight={true}
            />
            <TableRow
              label='Demand Charge(Rs.)'
              value={formatNumber(billData?.demand_charge)}
              alignRight={true}
            />
            <TableRow
              label='Demand Penality Charge(Rs.)'
              value={formatNumber(billData?.demand_penality_charge)}
              alignRight={true}
            />
            <TableRow
              label='Energy Charge(Rs.)'
              value={formatNumber(billData?.electricity_charge)}
              alignRight={true}
            />
            <TableRow
              label='IMC Charge(Rs.)'
              value={formatNumber(billData?.ims_charge)}
              alignRight={true}
            />
          </View>
          <View style={[styles.table, { alignSelf: 'flex-end', width: '45%' }]}></View>
        </View>

        <View style={{ flexDirection: 'row' }}>
          <View
            style={[styles.infoColumn, { marginRight: SPACING.md, marginTop: SPACING.lg }]}
          ></View>
        </View>

        <View
          style={[
            styles.table,
            {
              alignSelf: 'flex-end',
              width: '45%',
              marginTop: SPACING.xs,
              backgroundColor: `${COLORS.background4}`,
              borderColor: `${COLORS.bdrColor}`,
              borderTop: `1pt solid ${COLORS.border2}`,
            },
          ]}
        >
          <View style={styles.tableRow}>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'left', fontWeight: 700 }]}>
                Total Payable (Rs.)
              </Text>
            </View>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'center' }]}>:</Text>
            </View>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'right', fontWeight: 700 }]}>
                {formatNumber(billData?.amount)}
              </Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'left', fontWeight: 700 }]}>
                Total Payable With MD (Rs.)
              </Text>
            </View>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'center' }]}>:</Text>
            </View>
            <View style={[styles.tableCol, { flex: 1 }]}>
              <Text style={[styles.tableCell2, { textAlign: 'right', fontWeight: 700 }]}>
                {formatNumber(billData?.paid_amount)}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.table, { marginTop: SPACING.lg, marginBottom: SPACING.lg }]}>
          <View style={styles.tableHeader}>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell2, { fontWeight: 700 }]}>Previous Balance</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell2, { fontWeight: 700 }]}>Payments</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell2, { fontWeight: 700 }]}>Adjustments</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell2, { fontWeight: 700 }]}>This Month Charges</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell2, { fontWeight: 700 }]}>Amount Due</Text>
            </View>
          </View>
          <View style={styles.tableRow}>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell]}>{formatNumber(billData?.previous_balance)}</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell]}>{formatNumber(billData?.payments)}</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell]}>{formatNumber(billData?.adjustments)}</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell]}>{formatNumber(billData?.amount)}</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={[styles.tableCell]}>{formatNumber(billData?.amount)}</Text>
            </View>
          </View>
        </View>

        {/* <View
                    style={[
                        styles.infoColumn,
                        {
                            marginRight: SPACING.md,
                            marginTop: SPACING.xs,
                            fontSize: FONT_SIZES.xs,
                        },
                    ]}>
                    <Text
                        style={[
                            styles.columnTitle,
                            { fontSize: FONT_SIZES.xs },
                        ]}>
                        Bank Details
                    </Text>
                    <Text
                        style={[styles.infoText, { fontSize: FONT_SIZES.xs }]}>
                        Account Name: BEST INFRA
                    </Text>
                    <Text
                        style={[styles.infoText, { fontSize: FONT_SIZES.xs }]}>
                        Account Number: 79260400000286
                    </Text>
                    <Text
                        style={[styles.infoText, { fontSize: FONT_SIZES.xs }]}>
                        IFSC Code: BARB0VJMIYA
                    </Text>
                    <Text
                        style={[styles.infoText, { fontSize: FONT_SIZES.xs }]}>
                        Bank: Bank of Baroda
                    </Text>
                    <Text
                        style={[styles.infoText, { fontSize: FONT_SIZES.xs }]}>
                        Branch: MIYAPUR, HYDERABAD
                    </Text>
                </View> */}

        <View style={styles.footer}>
          <Text style={[styles.infoText, { fontSize: FONT_SIZES.xs, marginBottom: 5 }]}>
            This is system generated bill and is valid for all purposes. Please pay your bill before
            the due date to avoid late fees.
          </Text>
          <Text style={[styles.infoText, { fontSize: FONT_SIZES.sm, fontWeight: 700 }]}>
            Powered by GMR Power 2025
          </Text>
        </View>
      </Page>
    </Document>
  );
};

export default Documents;
