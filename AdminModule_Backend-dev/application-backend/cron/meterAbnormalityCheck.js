import { PrismaClient } from "@prisma/client";
import {
  analyzeMeterReadings,
  hasAbnormalities,
  getAbnormalitySummary,
  formatPowerDataForAlerts,
  convertToISTMail,
  generateErrorSignature,
} from "../utils/abnormalityUtils.js";
import EmailService from "../utils/emailService.js";

const prisma = new PrismaClient();

const previousErrorStates = new Map();
const notificationRateLimit = new Map(); // Track notification timestamps per meter

// Validation functions
const isValidPhoneNumber = (phone) => {
  const phoneRegex = /^[6-9]\d{9}$/;
  return phoneRegex.test(phone.replace(/\D/g, ""));
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Rate limiting function to prevent notification spam
const canSendNotification = (meterId, abnormalityType) => {
  const now = Date.now();
  const rateLimitKey = `${meterId}-${abnormalityType}`;
  const lastNotification = notificationRateLimit.get(rateLimitKey);

  // Rate limit: 1 notification per abnormality type per meter every 5 minutes
  const rateLimitMs = 5 * 60 * 1000; // 5 minutes

  if (!lastNotification || now - lastNotification > rateLimitMs) {
    notificationRateLimit.set(rateLimitKey, now);
    return true;
  }

  return false;
};

const getNotificationRecipients = () => {
  const rawPhoneNumbers = [
    // '917702667474',
    // '918801711851',
    // '919121224479',
    "916303457002",
  ];

  const rawEmailAddresses = [
    // 'Appanna.Talada@gmrgroup.in',
    // 'Venkatesh.kodeti@gmrgroup.in',
    // 'Fmgmr@orionrayfm.com',
    "madhu.bestinfra@gmail.com",
  ];

  // Filter and validate phone numbers
  const phoneNumbers = rawPhoneNumbers.filter((phone) => {
    if (isValidPhoneNumber(phone)) {
      return true;
    } else {
      console.warn(`⚠️ [CRON-METER] Invalid phone number format: ${phone}`);
      return false;
    }
  });

  // Filter and validate email addresses
  const emailAddresses = rawEmailAddresses.filter((email) => {
    if (isValidEmail(email)) {
      return true;
    } else {
      console.warn(`⚠️ [CRON-METER] Invalid email format: ${email}`);
      return false;
    }
  });

  return {
    phoneNumbers,
    emailAddresses,
  };
};

// Helper function to check if abnormality is still active for a meter
const checkIfAbnormalityActive = async (meterId) => {
  try {
    // Get the latest reading for this meter
    const latestReading = await prisma.meter_readings.findFirst({
      where: { meterId: meterId },
      orderBy: { readingDate: "desc" },
    });

    if (!latestReading) {
      return false; // No reading means no abnormality
    }

    // Analyze the reading for abnormalities
    const abnormalities = analyzeMeterReadings(latestReading);
    const hasAbnormalitiesDetected = hasAbnormalities(abnormalities);

    return hasAbnormalitiesDetected;
  } catch (error) {
    console.error(
      `❌ [CRON-METER] Error checking abnormality status for meter ${meterId}:`,
      error,
    );
    return false; // Assume resolved if error
  }
};

const scheduledNotifications = new Map();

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
    console.log(
      `🧹 [CRON-METER] Cancelled ${cancelledCount} scheduled notifications for meter ${meterId}`,
    );
  }
};

// Cleanup function to prevent memory leaks
const cleanupOldStates = () => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  const rateLimitMaxAge = 60 * 60 * 1000; // 1 hour for rate limiting

  // Clean up old error states (if they have timestamps)
  for (const [key, value] of previousErrorStates.entries()) {
    if (value && value.timestamp && now - value.timestamp > maxAge) {
      previousErrorStates.delete(key);
    }
  }

  // Clean up old rate limiting entries
  for (const [key, timestamp] of notificationRateLimit.entries()) {
    if (now - timestamp > rateLimitMaxAge) {
      notificationRateLimit.delete(key);
    }
  }

  // Clean up expired scheduled notifications
  for (const [key, timeoutId] of scheduledNotifications.entries()) {
    if (timeoutId && typeof timeoutId === "number") {
      // Check if timeout is still valid
      try {
        clearTimeout(timeoutId);
      } catch (e) {
        // Timeout already cleared or invalid
        scheduledNotifications.delete(key);
      }
    }
  }

  console.log(
    `🧹 [CRON-METER] Cleanup completed. Error states: ${previousErrorStates.size}, Rate limits: ${notificationRateLimit.size}, Scheduled notifications: ${scheduledNotifications.size}`,
  );
};

// Helper function to send direct notifications to hardcoded recipients
const sendDirectNotification = async (
  notification,
  abnormalityType,
  powerData = null,
) => {
  try {
    // Add safety checks for notification object
    if (!notification) {
      console.error("❌ [CRON-METER] Notification object is null or undefined");
      return;
    }

    if (!notification.meta?.meterId) {
      console.error(
        "❌ [CRON-METER] Notification missing meterId in meta:",
        notification,
      );
      return;
    }

    console.log(
      `📱 [CRON-METER] Sending direct notification for ${abnormalityType} to hardcoded recipients`,
    );
    console.log(`📱 [CRON-METER] Notification details:`, {
      id: notification.id,
      meterId: notification.meta?.meterId,
      meterNumber: notification.meta?.meterNumber,
      dtrNumber: notification.meta?.dtrNumber,
      abnormalityType: notification.meta?.abnormalityType,
    });

    // Use provided powerData or fetch if not provided
    let latestReading = null;
    if (!powerData) {
      latestReading = await prisma.meter_readings.findFirst({
        where: { meterId: notification.meta.meterId },
        orderBy: { readingDate: "desc" },
        select: {
          readingDate: true,
          kWh: true,
          kVAh: true,
          kW: true,
          kVA: true,
          averagePF: true,
          averageVoltage: true,
          averageCurrent: true,
        },
      });

      if (!latestReading) {
        console.warn(
          `⚠️ [CRON-METER] No readings found for meter ${notification.meta.meterId}`,
        );
      }
    }

    const lastCommDate = powerData?.readingDate
      ? powerData.readingDate.toLocaleString()
      : latestReading?.readingDate
        ? latestReading.readingDate.toLocaleString()
        : "Unknown";

    // Use provided powerData or create from latestReading
    const finalPowerData =
      powerData ||
      (latestReading
        ? {
            readingDate: latestReading.readingDate,
            kwh: latestReading.kWh,
            kvah: latestReading.kVAh,
            kw: latestReading.kW,
            kva: latestReading.kVA,
            powerFactor: latestReading.averagePF,
            voltageR: latestReading.averageVoltage,
            voltageY: latestReading.averageVoltage,
            voltageB: latestReading.averageVoltage,
            currentR: latestReading.averageCurrent,
            currentY: latestReading.averageCurrent,
            currentB: latestReading.averageCurrent,
          }
        : null);

    console.log(`📱 [CRON-METER] Power data for SMS:`, finalPowerData);

    const smsVariables = {
      var: notification.meta?.meterNumber || "Unknown Meter", // ##var## -> Meter number
      var1: notification.meta?.meterNumber || "Unknown Meter", // ##var1## -> Meter number
      var2: notification.meta?.abnormalityType || "Unknown", // ##var2## -> Abnormality Values
      var3: new Date().toLocaleString(), // ##var3## -> Occurred at (timestamp)
      var4: lastCommDate, // ##var4## -> Last communication date
      var5: "Direct", // ##var5## -> Notification type (no levels)
      var6: notification.message, // ##var6## -> Full message
    };

    console.log(
      `📱 [SMS DEBUG] Variables for direct notification:`,
      smsVariables,
    );

    // Get hardcoded recipients
    const recipients = getNotificationRecipients();

    // Send SMS to all hardcoded phone numbers
    for (const phoneNumber of recipients.phoneNumbers) {
      try {
        await EmailService.sendMeterAbnormalityAlertSMSToUser(
          notification.meta?.meterNumber,
          notification.meta?.meterNumber,
          notification.meta?.abnormalityType,
          finalPowerData,
          { phone: phoneNumber, firstName: "User", lastName: "" },
        );
        console.log(
          `✅ [CRON-METER] Direct notification SMS sent to ${phoneNumber}`,
        );
      } catch (smsError) {
        console.error(
          `❌ [CRON-METER] Failed to send direct notification SMS to ${phoneNumber}:`,
          smsError,
        );
      }
    }

    // Send email alert to all hardcoded email addresses
    for (const emailAddress of recipients.emailAddresses) {
      try {
        console.log(
          `📧 [CRON-METER] Sending direct email alert for meter ${notification.meta?.meterNumber} to ${emailAddress}`,
        );

        await EmailService.sendMeterAbnormalityAlert(
          notification.meta?.meterNumber, // meterSerial
          notification.meta?.meterNumber, // feederName (using meter number as feeder)
          notification.meta?.meterNumber, // dtrName (using meter number instead of DTR)
          notification.meta?.abnormalityType, // abnormalityType
          finalPowerData, // powerData
        );

        console.log(
          `✅ [CRON-METER] Direct email alert sent successfully to ${emailAddress}`,
        );
      } catch (emailError) {
        console.error(
          `❌ [CRON-METER] Failed to send direct email alert to ${emailAddress}:`,
          emailError,
        );
      }
    }

    // Mark notification as sent (update meta to track sent status)
    await prisma.notifications.update({
      where: { id: notification.id },
      data: {
        meta: {
          ...notification.meta,
          sentAt: new Date(),
          status: "sent",
        },
      },
    });

    console.log(`✅ [CRON-METER] Direct notification marked as sent`);
  } catch (error) {
    console.error(`❌ [CRON-METER] Failed to send direct notification:`, error);
    console.error(`❌ [CRON-METER] Notification object:`, notification);
  }
};

/**
 * Check meter readings for abnormalities and send alerts directly
 * This cron job runs every minute to monitor all meters
 * EXACTLY like TGNPDCL_Backend implementation
 */
export async function checkMeterAbnormalities() {
  try {
    // Cleanup old states to prevent memory leaks
    cleanupOldStates();

    // Get all active meters with their latest readings (like TGNPDCL_Backend)
    const meters = await prisma.meters.findMany({
      where: {
        status: "ACTIVE",
        isInUse: true,
      },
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
        meter_readings: {
          orderBy: {
            readingDate: "desc",
          },
          take: 1,
        },
      },
    });

    let totalAbnormalities = 0;
    let alertsSent = 0;

    for (const meter of meters) {
      try {
        if (!meter.meter_readings || meter.meter_readings.length === 0) {
          continue;
        }

        const latestReading = meter.meter_readings[0];

        // Try to get DTR number from the meter's DTR relationship
        let dtrNumber = meter.dtrs?.dtrNumber;

        // If no DTR found, try to get it from the location's DTRs
        if (
          !dtrNumber &&
          meter.locations?.dtrs &&
          meter.locations.dtrs.length > 0
        ) {
          dtrNumber = meter.locations.dtrs[0]?.dtrNumber;
        }

        // If still no DTR, try to get it from the meter's dtrId field
        if (!dtrNumber && meter.dtrId) {
          dtrNumber = `DTR-${meter.dtrId}`;
        }

        // Final fallback - use meter number instead of "Unknown DTR"
        const meterNumber = meter.meterNumber || "Unknown Meter";
        dtrNumber = dtrNumber || meterNumber;

        // Analyze the reading for abnormalities (like TGNPDCL_Backend)
        const abnormalities = analyzeMeterReadings(latestReading);
        const hasAbnormalitiesDetected = hasAbnormalities(abnormalities);

        if (hasAbnormalitiesDetected) {
          totalAbnormalities++;

          // Format power data for alerts (like TGNPDCL_Backend)
          const powerData = formatPowerDataForAlerts(latestReading);

          // Generate error signature based on actual meter reading VALUES
          const errorSignature = generateErrorSignature(
            abnormalities,
            powerData,
          );

          // Check if this exact reading state has already been alerted
          const previousSignature = previousErrorStates.get(meter.serialNumber);

          if (previousSignature !== errorSignature) {
            try {
              // Check if we already have active notifications for this meter
              const existingNotifications = await prisma.notifications.findMany(
                {
                  where: {
                    AND: [
                      {
                        meta: {
                          path: ["meterId"],
                          equals: meter.id,
                        },
                      },
                      {
                        is_read: false,
                      },
                      {
                        expires_at: {
                          gt: new Date(),
                        },
                      },
                    ],
                  },
                },
              );

              if (existingNotifications.length === 0) {
                // No active notifications, create new ones

                const abnormalityType = getAbnormalitySummary(abnormalities);
                const recipients = getNotificationRecipients();

                if (
                  recipients.phoneNumbers.length > 0 ||
                  recipients.emailAddresses.length > 0
                ) {
                  // Send notifications to hardcoded recipients
                  const individualAbnormalities = Array.isArray(abnormalityType)
                    ? abnormalityType
                    : [abnormalityType];

                  for (const abnormality of individualAbnormalities) {
                    try {
                      // Check rate limiting
                      if (!canSendNotification(meter.id, abnormality)) {
                        console.log(
                          `⏭️ [CRON-METER] Rate limited - skipping notification for ${abnormality} on meter ${meter.meterNumber}`,
                        );
                        continue;
                      }

                      // Create a single notification record (we'll use a dummy user_id since we're not using user-based notifications)
                      const notification = await prisma.notifications.create({
                        data: {
                          user_id: 1, // Dummy user ID since we're using hardcoded recipients
                          title: `Meter Abnormality Alert - ${meterNumber}`,
                          message: `${abnormality} detected for Meter: ${meterNumber}`,
                          type: "METER_ABNORMALITY",
                          is_read: false,
                          redirect_url: `/meters/${meter.id}`,
                          meta: {
                            meterId: meter.id,
                            meterNumber: meterNumber,
                            dtrNumber: dtrNumber,
                            abnormalityType: abnormality,
                            severity: "HIGH",
                          },
                          created_at: new Date(),
                          read_at: null,
                          expires_at: new Date(
                            Date.now() + 7 * 24 * 60 * 60 * 1000,
                          ), // 7 days from now
                        },
                      });

                      // Send notification to all hardcoded recipients
                      await sendDirectNotification(
                        notification,
                        abnormality,
                        powerData,
                      );

                      console.log(
                        `✅ [CRON-METER] Sent notification for ${abnormality} to all hardcoded recipients`,
                      );
                    } catch (notificationError) {
                      console.error(
                        `❌ [CRON-METER] Failed to send notification for ${abnormality}:`,
                        notificationError,
                      );
                    }
                  }
                } else {
                  console.log(
                    `⚠️ [CRON-METER] No recipients configured for notifications`,
                  );
                }
              } else {
                console.log(
                  `⏭️ [CRON-METER] Skipping - active notifications already exist for meter ${meter.meterNumber}`,
                );
              }

              // Update the error state signature
              previousErrorStates.set(meter.serialNumber, errorSignature);

              console.log(
                `✅ [CRON-METER] Escalation notifications handled for meter ${meter.meterNumber}`,
              );
              alertsSent++;
            } catch (alertError) {
              console.error(
                `❌ [CRON-METER] Failed to handle escalation notifications for meter ${meter.meterNumber}:`,
                alertError,
              );
            }
          } else {
            console.log(
              `⏭️ [CRON-METER] Skipping - all abnormalities are duplicates for meter ${meter.meterNumber}`,
            );
          }
        } else {
          // Clear previous error state if no abnormalities detected (like TGNPDCL_Backend)
          if (previousErrorStates.has(meter.serialNumber)) {
            previousErrorStates.delete(meter.serialNumber);

            // Mark all active notifications as resolved
            try {
              await prisma.notifications.updateMany({
                where: {
                  AND: [
                    {
                      meta: {
                        path: ["meterId"],
                        equals: meter.id,
                      },
                    },
                    {
                      is_read: false,
                    },
                    {
                      expires_at: {
                        gt: new Date(),
                      },
                    },
                  ],
                },
                data: {
                  is_read: true,
                  read_at: new Date(),
                  meta: {
                    status: "resolved",
                    resolvedAt: new Date(),
                  },
                },
              });

              // Cancel all scheduled notifications for this meter
              cancelScheduledNotifications(meter.id);
            } catch (resolveError) {
              console.error(
                `❌ [CRON-METER] Failed to resolve notifications for meter ${meter.meterNumber}:`,
                resolveError,
              );
            }
          }
        }
      } catch (error) {
        console.error(
          `❌ [CRON-METER] Error processing meter ${meter.meterNumber}:`,
          error,
        );
      }
    }

    return {
      totalMeters: meters.length,
      metersWithAbnormalities: totalAbnormalities,
      alertsSent: alertsSent,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error(
      "❌ [CRON-METER] Critical error in meter abnormality check:",
      error,
    );
    throw error;
  }
}

/**
 * Get meter readings for a specific meter
 * @param {number} meterId - The meter ID
 * @param {number} limit - Number of readings to return
 * @returns {Array} - Array of meter readings
 */
export async function getMeterReadings(meterId, limit = 10) {
  try {
    const readings = await prisma.meter_readings.findMany({
      where: { meterId: parseInt(meterId) },
      orderBy: { readingDate: "desc" },
      take: parseInt(limit),
    });

    return readings;
  } catch (error) {
    console.error("Error fetching meter readings:", error);
    throw error;
  }
}

/**
 * Get the latest meter reading for a specific meter
 * @param {number} meterId - The meter ID
 * @returns {Object|null} - The latest meter reading or null
 */
export async function getLatestMeterReading(meterId) {
  try {
    const reading = await prisma.meter_readings.findFirst({
      where: { meterId: parseInt(meterId) },
      orderBy: { readingDate: "desc" },
    });

    return reading;
  } catch (error) {
    console.error("Error fetching latest meter reading:", error);
    throw error;
  }
}

/**
 * Check abnormalities for a specific meter
 * @param {number} meterId - The meter ID
 * @returns {Object} - Analysis result for the meter
 */
export async function checkSpecificMeterAbnormalities(meterId) {
  try {
    const meter = await prisma.meters.findUnique({
      where: { id: parseInt(meterId) },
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
        meter_readings: {
          orderBy: {
            readingDate: "desc",
          },
          take: 1,
        },
      },
    });

    if (!meter) {
      throw new Error("Meter not found");
    }

    if (!meter.meter_readings || meter.meter_readings.length === 0) {
      throw new Error("No readings found for this meter");
    }

    const latestReading = meter.meter_readings[0];

    // Try to get DTR number from the meter's DTR relationship
    let dtrName = meter.dtrs?.dtrNumber;

    // If no DTR found, try to get it from the location's DTRs
    if (!dtrName && meter.locations?.dtrs && meter.locations.dtrs.length > 0) {
      dtrName = meter.locations.dtrs[0]?.dtrNumber;
    }

    // If still no DTR, try to get it from the meter's dtrId field
    if (!dtrName && meter.dtrId) {
      dtrName = `DTR-${meter.dtrId}`;
    }

    // Final fallback - use meter number instead of "Unknown DTR"
    const feederName = meter.locations?.name || "Unknown Feeder";
    dtrName = dtrName || meter.meterNumber || "Unknown Meter";

    // Analyze the reading for abnormalities
    const abnormalities = analyzeMeterReadings(latestReading);
    const hasAbnormalitiesDetected = hasAbnormalities(abnormalities);
    const powerData = formatPowerDataForAlerts(latestReading);

    return {
      meterId: parseInt(meterId),
      meterNumber: meter.meterNumber,
      serialNumber: meter.serialNumber,
      dtrName,
      feederName,
      readingDate: latestReading.readingDate,
      abnormalities,
      hasAbnormalities: hasAbnormalitiesDetected,
      abnormalitySummary: getAbnormalitySummary(abnormalities),
      powerData,
      errorSignature: generateErrorSignature(abnormalities, powerData),
    };
  } catch (error) {
    console.error("Error checking specific meter abnormalities:", error);
    throw error;
  }
}

export default {
  checkMeterAbnormalities,
};
