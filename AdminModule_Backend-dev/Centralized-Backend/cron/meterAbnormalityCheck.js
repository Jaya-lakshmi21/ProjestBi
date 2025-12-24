import { PrismaClient } from '@prisma/client';
import { 
    analyzeMeterReadings, 
    hasAbnormalities, 
    getAbnormalitySummary,
    getAbnormalitySummaryWithValues,
    formatPowerDataForAlerts,
    generateErrorSignature
} from '../utils/abnormalityUtils.js';
import EmailService from '../utils/emailService.js';


const prisma = new PrismaClient();

const previousErrorStates = new Map();
const notificationRateLimit = new Map();

// Validation functions
const isValidPhoneNumber = (phone) => {
    // Remove all non-digits
    const cleanPhone = phone.replace(/\D/g, '');
    
    // Accept 10 digits (Indian mobile) or 12 digits (with country code 91)
    const phoneRegex = /^(91)?[6-9]\d{9}$/;
    return phoneRegex.test(cleanPhone);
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
    
    if (!lastNotification || (now - lastNotification) > rateLimitMs) {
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
        '6303457002'
    ];
    
    const rawEmailAddresses = [
         'Appanna.Talada@gmrgroup.in',
         'Venkatesh.kodeti@gmrgroup.in',
         'Fmgmr@orionrayfm.com',
        'madhu.bestinfra@gmail.com',
        'harikiran.vasupalli@bestinfra.tech'
    ];
    
    // Filter and validate phone numbers
    const phoneNumbers = rawPhoneNumbers.filter(phone => {
        if (isValidPhoneNumber(phone)) {
            return true;
        } else {
            console.warn(`⚠️ [CRON-METER] Invalid phone number format: ${phone}`);
            return false;
        }
    });
    
    // Filter and validate email addresses
    const emailAddresses = rawEmailAddresses.filter(email => {
        if (isValidEmail(email)) {
            return true;
        } else {
            console.warn(`⚠️ [CRON-METER] Invalid email format: ${email}`);
            return false;
        }
    });
    
    return {
        phoneNumbers,
        emailAddresses
    };
};



// Cleanup function to prevent memory leaks (ESSENTIAL)
const cleanupOldStates = () => {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    const rateLimitMaxAge = 60 * 60 * 1000; // 1 hour for rate limiting
    
    try {
        // Clean up old error states (if they have timestamps)
        for (const [key, value] of previousErrorStates.entries()) {
            if (value && value.timestamp && (now - value.timestamp) > maxAge) {
                previousErrorStates.delete(key);
            }
        }
        
        // Clean up old rate limiting entries
        for (const [key, timestamp] of notificationRateLimit.entries()) {
            if ((now - timestamp) > rateLimitMaxAge) {
                notificationRateLimit.delete(key);
            }
        }
        
        console.log(`🧹 [CRON-METER] Memory cleanup completed - Error states: ${previousErrorStates.size}, Rate limits: ${notificationRateLimit.size}`);
        
    } catch (cleanupError) {
        console.error(`❌ [CRON-METER] Memory cleanup failed:`, cleanupError);
    }
};

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000; // 2 seconds

// Helper function to retry operations with exponential backoff
const retryOperation = async (operation, operationName, maxRetries = MAX_RETRIES) => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await operation();
        } catch (error) {
            console.error(`❌ [CRON-METER] ${operationName} attempt ${attempt} failed:`, error.message);
            
            if (attempt === maxRetries) {
                throw new Error(`${operationName} failed after ${maxRetries} attempts: ${error.message}`);
            }
            
            // Exponential backoff: 2s, 4s, 8s
            const delay = RETRY_DELAY_MS * Math.pow(2, attempt - 1);
            console.log(`⏳ [CRON-METER] Retrying ${operationName} in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
};

// Resolve the assigned user and consumer UID for a given meter
const findAssignedUserAndUid = async (meter) => {
    let resolvedUserId = null;
    let resolvedUid = null;

    try {
        // Prefer users assigned to the same location as the meter
        if (meter?.locationId) {
            const user = await prisma.users.findFirst({
                where: { locationId: meter.locationId, isActive: true },
                orderBy: { id: 'asc' },
                select: { id: true }
            });
            if (user) {
                resolvedUserId = user.id;
            }
        }

        // Fetch consumer UID linked to this meter (if any)
        if (meter?.consumerid) {
            const consumer = await prisma.consumers.findUnique({
                where: { id: meter.consumerid },
                select: { uid: true }
            });
            if (consumer?.uid) {
                resolvedUid = consumer.uid;
            }
        }
    } catch (resolveError) {
        console.warn('⚠️ [CRON-METER] Failed to resolve assigned user/uid for meter', meter?.meterNumber, resolveError);
    }

    return { userId: resolvedUserId, uid: resolvedUid };
};

// Helper function to send direct notifications to hardcoded recipients
const sendDirectNotification = async (notification, abnormalityType, powerData = null) => {
    try {
        // Add safety checks for notification object
        if (!notification) {
            console.error('❌ [CRON-METER] Notification object is null or undefined');
            return;
        }
        
        if (!notification.meta?.meterId) {
            console.error('❌ [CRON-METER] Notification missing meterId in meta:', notification);
            return;
        }
        
        console.log(`📱 [CRON-METER] Sending direct notification for ${abnormalityType} to hardcoded recipients`);
        console.log(`📱 [CRON-METER] Notification details:`, {
            id: notification.id,
            meterId: notification.meta?.meterId,
            meterNumber: notification.meta?.meterNumber,
            dtrNumber: notification.meta?.dtrNumber,
            abnormalityType: notification.meta?.abnormalityType
        });
        
        // Use provided powerData or fetch if not provided
        let latestReading = null;
        if (!powerData) {
            latestReading = await prisma.meter_readings.findFirst({
                where: { meterId: notification.meta.meterId },
                orderBy: { readingDate: 'desc' },
                select: { 
                    readingDate: true,
                    kWh: true,
                    kVAh: true,
                    kW: true,
                    kVA: true,
                    averagePF: true,
                    averageVoltage: true,
                    averageCurrent: true
                }
            });
            
            if (!latestReading) {
                console.warn(`⚠️ [CRON-METER] No readings found for meter ${notification.meta.meterId}`);
            }
        }
        
        // Format the last communication date properly
        let lastCommDate = 'Unknown';
        if (powerData?.readingDate) {
            const date = new Date(powerData.readingDate);
            lastCommDate = isNaN(date.getTime()) ? 'Invalid Date' : date.toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        } else if (latestReading?.readingDate) {
            const date = new Date(latestReading.readingDate);
            lastCommDate = isNaN(date.getTime()) ? 'Invalid Date' : date.toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        }
        
        // Use provided powerData or create from latestReading with consistent formatting
        const finalPowerData = powerData || (latestReading ? {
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
            // Additional fields for consistency with formatPowerDataForAlerts
            rphPowerFactor: latestReading.averagePF,
            yphPowerFactor: latestReading.averagePF,
            bphPowerFactor: latestReading.averagePF,
            frequency: latestReading.frequency || 0,
            tamper_datetime: latestReading.readingDate // Add tamper_datetime for backward compatibility
        } : null);
        
        // Format current timestamp for SMS
        const currentTimestamp = new Date().toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        
        console.log(`📱 [CRON-METER] Power data for SMS:`, finalPowerData);
        console.log(`📱 [CRON-METER] Last communication date:`, lastCommDate);
        console.log(`📱 [CRON-METER] Current timestamp:`, currentTimestamp);
         
         const smsVariables = {
             var: notification.meta?.meterNumber || 'Unknown Meter',      // ##var## -> Meter number
             var1: notification.meta?.meterNumber || 'Unknown Meter',     // ##var1## -> Meter number
             var2: abnormalityType,                                      // ##var2## -> Abnormality Type with Values
             var3: currentTimestamp,                                     // ##var3## -> Occurred at (current timestamp)
             var4: lastCommDate,                                        // ##var4## -> Last communication date
             var5: 'Direct',                                            // ##var5## -> Notification type (no levels)
             var6: notification.message                                  // ##var6## -> Full message
         };
        
                 console.log(`📱 [SMS DEBUG] Variables for direct notification:`, smsVariables);
         
         // Get hardcoded recipients
         const recipients = getNotificationRecipients();
         
         // Send SMS to all hardcoded phone numbers with retry logic
         for (const phoneNumber of recipients.phoneNumbers) {
             try {
                 await retryOperation(
                     () => EmailService.sendMeterAbnormalityAlertSMSToUser(
                         notification.meta?.meterNumber,
                         notification.meta?.meterNumber,
                         abnormalityType,
                         finalPowerData,
                         { phone: phoneNumber, firstName: 'User', lastName: '' }
                     ),
                     `SMS to ${phoneNumber}`
                 );
                 console.log(`✅ [CRON-METER] Direct notification SMS sent to ${phoneNumber}`);
             } catch (smsError) {
                 console.error(`❌ [CRON-METER] Failed to send direct notification SMS to ${phoneNumber} after retries:`, smsError);
                 
                 // Mark notification as failed in database
                 try {
                     await prisma.notifications.update({
                         where: { id: notification.id },
                         data: { 
                             meta: {
                                 ...notification.meta,
                                 smsStatus: 'failed',
                                 smsError: smsError.message,
                                 lastAttempt: new Date()
                             }
                         }
                     });
                 } catch (updateError) {
                     console.error(`❌ [CRON-METER] Failed to update notification status:`, updateError);
                 }
             }
         }
         
        // Send email alert to all hardcoded email addresses with retry logic
        if (recipients.emailAddresses.length > 0) {
            try {
                console.log(`📧 [CRON-METER] Sending direct email alert for meter ${notification.meta?.meterNumber} to ${recipients.emailAddresses.join(', ')}`);
                
                await retryOperation(
                    () => EmailService.sendMeterAbnormalityAlert(
                        notification.meta?.meterNumber,           // meterSerial
                        notification.meta?.meterNumber,           // feederName (using meter number as feeder)
                        notification.meta?.meterNumber,           // dtrName (using meter number instead of DTR)
                        abnormalityType,                         // abnormalityType with values
                        finalPowerData,                          // powerData
                        recipients.emailAddresses                // emailRecipients
                    ),
                    `Email to ${recipients.emailAddresses.join(', ')}`
                );
                
                console.log(`✅ [CRON-METER] Direct email alert sent successfully to ${recipients.emailAddresses.join(', ')}`);
            } catch (emailError) {
                console.error(`❌ [CRON-METER] Failed to send direct email alert after retries:`, emailError);
                
                // Mark notification as failed in database
                try {
                    await prisma.notifications.update({
                        where: { id: notification.id },
                        data: { 
                            meta: {
                                ...notification.meta,
                                emailStatus: 'failed',
                                emailError: emailError.message,
                                lastAttempt: new Date()
                            }
                        }
                    });
                } catch (updateError) {
                    console.error(`❌ [CRON-METER] Failed to update notification status:`, updateError);
                }
            }
        }
        
                 // Mark notification as sent (update meta to track sent status)
         await prisma.notifications.update({
             where: { id: notification.id },
             data: { 
                 meta: {
                     ...notification.meta,
                     sentAt: new Date(),
                     status: 'sent'
                 }
             }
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
                status: 'ACTIVE',
                isInUse: true
            },
            include: {
                locations: {
                    include: {
                        dtrs: {
                    select: {
                                dtrNumber: true
                            }
                        }
                    }
                },
                dtrs: {
                    select: {
                        dtrNumber: true
                    }
                },
                meter_readings: {
                    orderBy: {
                        readingDate: 'desc'
                    },
                    take: 1
                }
            }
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
                if (!dtrNumber && meter.locations?.dtrs && meter.locations.dtrs.length > 0) {
                    dtrNumber = meter.locations.dtrs[0]?.dtrNumber;
                }
                
                // If still no DTR, try to get it from the meter's dtrId field
                if (!dtrNumber && meter.dtrId) {
                    dtrNumber = `DTR-${meter.dtrId}`;
                }
                
                // Final fallback - use meter number instead of "Unknown DTR"
                const meterNumber = meter.meterNumber || 'Unknown Meter';
                dtrNumber = dtrNumber || meterNumber;
                




                // Analyze the reading for abnormalities (like TGNPDCL_Backend)
                const abnormalities = analyzeMeterReadings(latestReading);
                const hasAbnormalitiesDetected = hasAbnormalities(abnormalities);



                if (hasAbnormalitiesDetected) {
                    totalAbnormalities++;

                    // Format power data for alerts (like TGNPDCL_Backend)
                    const powerData = formatPowerDataForAlerts(latestReading);
                    
                    // Generate error signature based on actual meter reading VALUES
                    const errorSignature = generateErrorSignature(abnormalities, powerData);
                    
                    // Check if this exact reading state has already been alerted
                    const previousSignature = previousErrorStates.get(meter.serialNumber);
                    
                    if (previousSignature !== errorSignature) {
                        try {
                            // Get abnormality types with values from current reading
                            const abnormalityTypesWithValues = getAbnormalitySummaryWithValues(abnormalities, latestReading);
                            const individualAbnormalities = abnormalityTypesWithValues;
                            
                            // Check which abnormality types are already being monitored
                            const existingNotifications = await prisma.notifications.findMany({
                                where: {
                                    AND: [
                                        {
                                            meta: {
                                                path: ['meterId'],
                                                equals: meter.id
                                            }
                                        },
                                        {
                                            is_read: false
                                        },
                                        {
                                            expires_at: {
                                                gt: new Date()
                                            }
                                        }
                                    ]
                                },
                                select: {
                                    meta: true
                                }
                            });
                            
                            // Extract already alerted abnormality types
                            const alreadyAlertedTypes = existingNotifications
                                .map(notif => notif.meta?.abnormalityType)
                                .filter(type => type);
                            
                            // Filter out abnormality types that are already being monitored
                            const newAbnormalities = individualAbnormalities.filter(
                                abnormality => !alreadyAlertedTypes.includes(abnormality)
                            );
                            
                            if (newAbnormalities.length > 0) {
                                console.log(`🆕 [CRON-METER] New abnormalities detected for meter ${meter.meterNumber}:`, newAbnormalities);
                                console.log(`📋 [CRON-METER] Already monitoring:`, alreadyAlertedTypes);
                                
                                const recipients = getNotificationRecipients();
                                
                                if (recipients.phoneNumbers.length > 0 || recipients.emailAddresses.length > 0) {
                                    // Send notifications only for NEW abnormality types
                                    for (const abnormality of newAbnormalities) {
                                        try {
                                            // Check rate limiting
                                            if (!canSendNotification(meter.id, abnormality)) {
                                                console.log(`⏭️ [CRON-METER] Rate limited - skipping notification for ${abnormality} on meter ${meter.meterNumber}`);
                                                continue;
                                            }
                                            
                                            // Create a single notification record (we'll use a dummy user_id since we're not using user-based notifications)
                                            // Resolve assigned user and consumer uid for this meter
                                            const { userId: assignedUserId, uid: consumerUid } = await findAssignedUserAndUid(meter);

                                            const notification = await prisma.notifications.create({
                                                data: {
                                                    user_id: assignedUserId, // Assigned user for this meter (if found)
                                                    uid: consumerUid,        // Consumer UID linked to the meter (if any)
                                                    title: `Meter Abnormality Alert - ${meterNumber}`,
                                                    message: `${abnormality} detected for Meter: ${meterNumber}`,
                                                    type: 'METER_ABNORMALITY',
                                                    is_read: false,
                                                    redirect_url: `/meters/${meter.id}`,
                                                    meta: {
                                                        meterId: meter.id,
                                                        meterNumber: meterNumber,
                                                        dtrNumber: dtrNumber,
                                                        abnormalityType: abnormality,
                                                        severity: 'HIGH'
                                                    },
                                                    created_at: new Date(),
                                                    read_at: null,
                                                    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
                                                }
                                            });

                                            // Send notification to all hardcoded recipients
                                            await sendDirectNotification(notification, abnormality, powerData);
                                            
                                            console.log(`✅ [CRON-METER] Sent notification for NEW abnormality ${abnormality} to all hardcoded recipients`);
                                        } catch (notificationError) {
                                            console.error(`❌ [CRON-METER] Failed to send notification for ${abnormality}:`, notificationError);
                                        }
                                    }
                                } else {
                                    console.log(`⚠️ [CRON-METER] No recipients configured for notifications`);
                                }
                            } else {
                                console.log(`⏭️ [CRON-METER] All abnormalities already being monitored for meter ${meter.meterNumber}`);
                            }

                            // Update the error state signature
                            previousErrorStates.set(meter.serialNumber, errorSignature);
                            
                            console.log(`✅ [CRON-METER] Escalation notifications handled for meter ${meter.meterNumber}`);
                            alertsSent++;
                        } catch (alertError) {
                            console.error(`❌ [CRON-METER] Failed to handle escalation notifications for meter ${meter.meterNumber}:`, alertError);
                        }
                    } else {
                        console.log(`⏭️ [CRON-METER] Skipping - all abnormalities are duplicates for meter ${meter.meterNumber}`);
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
                                                 path: ['meterId'],
                                                 equals: meter.id
                                             }
                                         },
                                         {
                                             is_read: false
                                         },
                                         {
                                             expires_at: {
                                                 gt: new Date()
                                             }
                                         }
                                     ]
                                 },
                                 data: {
                                     is_read: true,
                                     read_at: new Date(),
                                     meta: {
                                         status: 'resolved',
                                         resolvedAt: new Date()
                                     }
                                 }
                             });
                            
                        } catch (resolveError) {
                            console.error(`❌ [CRON-METER] Failed to resolve notifications for meter ${meter.meterNumber}:`, resolveError);
                        }
                    }
                }

            } catch (error) {
                console.error(`❌ [CRON-METER] Error processing meter ${meter.meterNumber}:`, error);
            }
        }


        return {
            totalMeters: meters.length,
            metersWithAbnormalities: totalAbnormalities,
            alertsSent: alertsSent,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('❌ [CRON-METER] Critical error in meter abnormality check:', error);
        throw error;
    }
}


export default {
    checkMeterAbnormalities
};
