import { PrismaClient } from '@prisma/client';
import prisma from '../config/prisma.js';
import EmailService from '../utils/emailService.js';
import { escalationLevels } from './utils/escalationLevels.js';
import { emitToAll } from '../sockets/index.js';

const previousErrorStates = new Map();

const scheduledNotifications = new Map();

const getAllEscalationPhoneNumbers = () => {
  const phoneNumbers = new Set();
  escalationLevels.forEach((level) => {
    level.contacts.forEach((contact) => {
      if (contact.phone) {
        phoneNumbers.add(contact.phone);
      }
    });
  });
  return Array.from(phoneNumbers);
};

const checkIfTamperEventActive = async (meterId) => {
  try {
    const latestTamperStart = await prisma.tamper_events.findFirst({
      where: {
        meterId: meterId,
        isProcessed: false,
        tamperStatus: 0,
      },
      orderBy: { tamperDatetime: 'desc' },
    });

    if (!latestTamperStart) {
      return false;
    }

    const tamperEndEvent = await prisma.tamper_events.findFirst({
      where: {
        meterId: meterId,
        tamperType: latestTamperStart.tamperType,
        tamperStatus: 1,
        tamperDatetime: { gte: latestTamperStart.tamperDatetime },
      },
      orderBy: { tamperDatetime: 'asc' },
    });

    return !tamperEndEvent;
  } catch (error) {
    return false;
  }
};

const cancelScheduledNotifications = (meterId) => {
  let cancelledCount = 0;

  for (const [key, timeoutId] of scheduledNotifications.entries()) {
    if (key.startsWith(`${meterId}-`)) {
      clearTimeout(timeoutId);
      scheduledNotifications.delete(key);
      cancelledCount++;
    }
  }

  if (cancelledCount > 0) {
  }
};

const getTamperTypeDescription = async (tamperType) => {
  try {
    const tamperCode = await prisma.tamper_code_desc.findUnique({
      where: { tamperCode: tamperType },
      select: { tamperDesc: true },
    });

    return tamperCode?.tamperDesc || `Unknown Tamper Type (${tamperType})`;
  } catch (error) {
    return `Unknown Tamper Type (${tamperType})`;
  }
};

const getTamperStatusDescription = (tamperStatus) => {
  const tamperStatuses = {
    0: 'Tamper Start',
    1: 'Tamper End',
  };

  return tamperStatuses[tamperStatus] || `Unknown Status (${tamperStatus})`;
};

const getNeutralCurrentAt = async (meterId, tamperDatetime) => {
  try {
    let reading = await prisma.meter_readings.findFirst({
      where: {
        meterId: meterId,
        readingDate: { lte: tamperDatetime },
      },
      orderBy: { readingDate: 'desc' },
      select: { neutralcurrent: true },
    });

    if (!reading) {
      reading = await prisma.meter_readings.findFirst({
        where: {
          meterId: meterId,
          readingDate: { gte: tamperDatetime },
        },
        orderBy: { readingDate: 'asc' },
        select: { neutralcurrent: true },
      });
    }

    return reading?.neutralcurrent ?? null;
  } catch (err) {
    return null;
  }
};

const sendLevelNotification = async (notification, phoneNumbers, levelName) => {
  try {
    if (!notification) {
      return;
    }

    if (!notification.meterid) {
      return;
    }

    const latestTamperEvent = await prisma.tamper_events.findFirst({
      where: { meterId: notification.meterid },
      orderBy: { tamperDatetime: 'desc' },
      select: {
        tamperDatetime: true,
        kwh: true,
        kwhImport: true,
        kwhExport: true,
        kwhNet: true,
        kwhTotal: true,
        kwImport: true,
        kwExport: true,
        kvaImport: true,
        kvaExport: true,
        avgPowerFactor: true,
        avgVoltage: true,
        avgCurrent: true,
        voltageR: true,
        voltageY: true,
        voltageB: true,
        currentR: true,
        currentY: true,
        currentB: true,
        powerFactorR: true,
        powerFactorY: true,
        powerFactorB: true,
        frequency: true,
      },
    });

    if (!latestTamperEvent) {
    }

    const lastCommDate = latestTamperEvent?.tamperDatetime
      ? latestTamperEvent.tamperDatetime.toLocaleString()
      : 'Unknown';

    let powerData = latestTamperEvent
      ? {
          tamperDatetime: latestTamperEvent.tamperDatetime,
          kwh: latestTamperEvent.kwh,
          kwhImport: latestTamperEvent.kwhImport,
          kwhExport: latestTamperEvent.kwhExport,
          kwhNet: latestTamperEvent.kwhNet,
          kwhTotal: latestTamperEvent.kwhTotal,
          kwImport: latestTamperEvent.kwImport,
          kwExport: latestTamperEvent.kwExport,
          kvaImport: latestTamperEvent.kvaImport,
          kvaExport: latestTamperEvent.kvaExport,
          powerFactor: latestTamperEvent.avgPowerFactor,
          voltageR: latestTamperEvent.voltageR,
          voltageY: latestTamperEvent.voltageY,
          voltageB: latestTamperEvent.voltageB,
          currentR: latestTamperEvent.currentR,
          currentY: latestTamperEvent.currentY,
          currentB: latestTamperEvent.currentB,
          powerFactorR: latestTamperEvent.powerFactorR,
          powerFactorY: latestTamperEvent.powerFactorY,
          powerFactorB: latestTamperEvent.powerFactorB,
          frequency: latestTamperEvent.frequency,
        }
      : null;

    if (notification.abnormalitytype && /load\s*imbalance/i.test(notification.abnormalitytype)) {
      const neutralCurrent = await getNeutralCurrentAt(
        notification.meterid,
        latestTamperEvent?.tamperDatetime || new Date()
      );
      if (neutralCurrent !== null && neutralCurrent !== undefined) {
        powerData = powerData || {};
        powerData.neutral_current = Number(neutralCurrent).toFixed(3);
      }
    }

    const smsVariables = {
      var: notification.dtrnumber || 'Unknown DTR',
      var1: notification.meternumber || 'Unknown Meter',
      var2: notification.abnormalitytype || 'Unknown',
      var3: latestTamperEvent?.tamperDatetime
        ? latestTamperEvent.tamperDatetime.toLocaleString()
        : new Date().toLocaleString(),
      var4: lastCommDate,
      var5: notification.level.toString(),
      var6: notification.message,
    };

    if (notification.status !== 'sent') {
      for (const phone of phoneNumbers) {
        try {
          await EmailService.sendSMS(phone, process.env.MSG_TEMPLATE_ID, smsVariables);
        } catch (smsError) {}
      }
    } else {
    }

    try {
      await EmailService.sendTamperEventEmailOnly(
        notification.meternumber,
        notification.meternumber,
        notification.dtrnumber,
        notification.abnormalitytype,
        powerData
      );
    } catch (emailError) {}

    await prisma.escalation_notifications.update({
      where: { id: notification.id },
      data: {
        sentat: new Date(),
        status: 'sent',
      },
    });
  } catch (smsError) {}
};

export async function checkTamperEvents() {
  try {
    const tamperEvents = await prisma.tamper_events.findMany({
      where: {
        isProcessed: false,
        tamperStatus: 0,
      },
      include: {
        meters: {
          include: {
            locations: {
              include: {
                dtrs: {
                  select: {
                    dtrNumber: true,
                  },
                },
              },
            },
            dtrs: {
              select: {
                dtrNumber: true,
              },
            },
          },
        },
      },
      orderBy: {
        tamperDatetime: 'desc',
      },
    });

    let totalTamperEvents = 0;
    let alertsSent = 0;

    for (const tamperEvent of tamperEvents) {
      try {
        const meter = tamperEvent.meters;

        if (!meter) {
          continue;
        }

        let dtrNumber = meter.dtrs?.dtrNumber;

        if (!dtrNumber && meter.locations?.dtrs && meter.locations.dtrs.length > 0) {
          dtrNumber = meter.locations.dtrs[0]?.dtrNumber;
        }

        if (!dtrNumber && meter.dtrId) {
          dtrNumber = `DTR-${meter.dtrId}`;
        }

        dtrNumber = dtrNumber || 'Unknown DTR';

        const meterNumber = meter.meterNumber || 'Unknown Meter';
        let tamperTypeDescription = await getTamperTypeDescription(tamperEvent.tamperType);
        const tamperStatusDescription = getTamperStatusDescription(tamperEvent.tamperStatus);

        if (/load\s*imbalance/i.test(tamperTypeDescription)) {
          const neutralCurrent = await getNeutralCurrentAt(
            tamperEvent.meterId,
            tamperEvent.tamperDatetime
          );
          if (neutralCurrent !== null && neutralCurrent !== undefined) {
            tamperTypeDescription = `${tamperTypeDescription} (Neutral Current: ${Number(
              neutralCurrent
            ).toFixed(3)} A)`;
          }
        }

        totalTamperEvents++;

        const errorSignature = `${tamperEvent.meterId}-${tamperEvent.tamperType}-${
          tamperEvent.tamperStatus
        }-${tamperEvent.tamperDatetime.getTime()}`;

        const previousSignature = previousErrorStates.get(meter.serialNumber);

        if (previousSignature !== errorSignature) {
          try {
            const existingNotifications = await prisma.escalation_notifications.findMany({
              where: {
                meterid: meter.id,
                status: 'active',
                resolvedat: null,
              },
            });

            if (existingNotifications.length === 0) {
              const phoneNumbers = getAllEscalationPhoneNumbers();

              if (phoneNumbers && phoneNumbers.length > 0) {
                const notification = await prisma.escalation_notifications.create({
                  data: {
                    meterid: meter.id,
                    type: tamperTypeDescription,
                    level: 0,
                    message: `Level 0: ${tamperTypeDescription} (${tamperStatusDescription}) detected for DTR: ${dtrNumber}, Meter: ${meterNumber}`,
                    status: 'active',
                    createdat: new Date(),
                    scheduledfor: new Date(),
                    dtrnumber: dtrNumber,
                    meternumber: meterNumber,
                    abnormalitytype: tamperTypeDescription,
                  },
                });

                try {
                  const alertData = {
                    eventType: 'tamper-alert-new',
                    dtrNumber: dtrNumber,
                    meterNumber: meterNumber,
                    meterId: meter.id,
                    dtrId: meter.dtrs?.id,
                    tamperType: tamperEvent.tamperType,
                    tamperTypeDescription: tamperTypeDescription,
                    tamperDatetime: tamperEvent.tamperDatetime,
                    tamperStatus: tamperEvent.tamperStatus, // 0 = start/active, 1 = end/resolved
                    escalationLevel: 0,
                    timestamp: new Date().toISOString(),
                    message: `${
                      tamperEvent.tamperStatus === 0 ? 'New' : 'Resolved'
                    } tamper event: ${tamperTypeDescription} at ${dtrNumber}`,
                  };

                  emitToAll('dtr-alert-update', alertData);
                } catch (socketError) {}

                await sendLevelNotification(notification, phoneNumbers, 'Level 0');

                for (let levelIndex = 1; levelIndex < escalationLevels.length; levelIndex++) {
                  const levelConfig = escalationLevels[levelIndex];
                  if (levelConfig.timeToEscalate > 0) {
                    const delayMs = levelConfig.timeToEscalate * 60 * 1000;
                    const timeoutId = setTimeout(async () => {
                      const isStillActive = await checkIfTamperEventActive(meter.id);
                      if (isStillActive) {
                        const updated = await prisma.escalation_notifications.update({
                          where: { id: notification.id },
                          data: {
                            level: levelIndex,
                            message: `Level ${levelIndex}: ${tamperTypeDescription} (${tamperStatusDescription}) detected for DTR: ${dtrNumber}, Meter: ${meterNumber}`,
                            scheduledfor: new Date(),
                          },
                        });
                        await sendLevelNotification(updated, phoneNumbers, `Level ${levelIndex}`);
                      } else {
                        await prisma.escalation_notifications.update({
                          where: { id: notification.id },
                          data: {
                            status: 'resolved',
                            resolvedat: new Date(),
                          },
                        });
                      }
                    }, delayMs);

                    const key = `${meter.id}-${levelIndex}`;
                    scheduledNotifications.set(key, timeoutId);
                  }
                }
              }

              await prisma.tamper_events.update({
                where: { id: tamperEvent.id },
                data: { isProcessed: true },
              });
            }

            previousErrorStates.set(meter.serialNumber, errorSignature);

            alertsSent++;
          } catch (alertError) {}
        } else {
          await prisma.tamper_events.update({
            where: { id: tamperEvent.id },
            data: { isProcessed: true },
          });
        }
      } catch (error) {}
    }

    const resolvedTamperEvents = await prisma.tamper_events.findMany({
      where: {
        isProcessed: true,
        tamperStatus: 1,
      },
      include: {
        meters: true,
      },
    });

    for (const tamperEvent of resolvedTamperEvents) {
      try {
        await prisma.escalation_notifications.updateMany({
          where: {
            meterid: tamperEvent.meterId,
            status: { in: ['active', 'sent'] },
            resolvedat: null,
          },
          data: {
            status: 'resolved',
            resolvedat: new Date(),
          },
        });

        cancelScheduledNotifications(tamperEvent.meterId);

        if (previousErrorStates.has(tamperEvent.meters.serialNumber)) {
          previousErrorStates.delete(tamperEvent.meters.serialNumber);
        }
      } catch (resolveError) {}
    }

    return {
      totalTamperEvents: tamperEvents.length,
      processedTamperEvents: totalTamperEvents,
      alertsSent: alertsSent,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    throw error;
  }
}

export default {
  checkTamperEvents,
};
