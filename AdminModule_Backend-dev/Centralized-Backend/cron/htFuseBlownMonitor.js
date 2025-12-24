import { PrismaClient } from '@prisma/client';
import EmailService from '../utils/emailService.js';
import { escalationLevels } from './utils/escalationLevels.js';

const prisma = new PrismaClient();

export async function checkHtFuseBlownIncidents() {
    try {
        const meters = await prisma.meters.findMany({
            where: { status: 'ACTIVE', isInUse: true },
            include: {
                locations: { include: { dtrs: { select: { dtrNumber: true } } } },
                dtrs: { select: { dtrNumber: true } },
                meter_readings: {
                    orderBy: { readingDate: 'desc' },
                    take: 2 // Get last 2 readings for each meter
                }
            }
        });

        let total = 0, newIncidents = 0, resolved = 0;

        for (const meter of meters) {
            const readings = meter.meter_readings;

            if (!readings || readings.length < 2) continue;

            const [latestReading, prevReading] = readings;

            let dtrNumber = meter.dtrs?.dtrNumber 
                || meter.locations?.dtrs?.[0]?.dtrNumber 
                || (meter.dtrId ? `DTR-${meter.dtrId}` : 'Unknown DTR');
            const meterNumber = meter.meterNumber || 'Unknown Meter';

            const isBlownLatest = (
                (latestReading.voltageR !== null && latestReading.voltageR < 132) ||
                (latestReading.voltageY !== null && latestReading.voltageY < 132) ||
                (latestReading.voltageB !== null && latestReading.voltageB < 132)
            );

            const isBlownPrev = (
                (prevReading.voltageR !== null && prevReading.voltageR < 132) ||
                (prevReading.voltageY !== null && prevReading.voltageY < 132) ||
                (prevReading.voltageB !== null && prevReading.voltageB < 132)
            );

            // Only count as blown if BOTH latest & previous readings show blown condition
            // This prevents false alarms from temporary voltage drops
            const isBlown = isBlownLatest && isBlownPrev;

            const activeIncident = await getActiveHtFuseIncident(meter.id);

            if (isBlown) {
                total++;
                if (!activeIncident) {
                    // New incident detected
                    newIncidents++;
                    await createHtFuseIncident(meter, latestReading, dtrNumber, meterNumber);
                    await sendHtFuseNotification(meter, latestReading, dtrNumber, meterNumber, 'new_incident');
                } else {
                    // Existing incident - check if escalation needed
                    const elapsed = Date.now() - new Date(activeIncident.incident_start_time).getTime();
                    if (elapsed > 30 * 60 * 1000 && !activeIncident.notification_sent) {
                        await sendHtFuseNotification(meter, latestReading, dtrNumber, meterNumber, '30min_active');
                        await prisma.ht_fuse_incidents.update({
                            where: { id: activeIncident.id },
                            data: { notification_sent: true }
                        });
                    }
                }
            } else if (activeIncident) {
                // Voltage restored - resolve incident
                resolved++;
                await resolveHtFuseIncident(meter.id);
            }
        }

        return { total, newIncidents, resolved, timestamp: new Date().toISOString() };

    } catch (err) {
        console.error('❌ Critical error in HT fuse monitoring:', err);
        throw err;
    }
}

// --- Incident DB ops ---
async function createHtFuseIncident(meter, reading, dtrNumber, meterNumber) {
    return prisma.ht_fuse_incidents.create({
        data: {
            meter_id: meter.id,
            dtr_number: dtrNumber,
            meter_number: meterNumber,
            voltage_r: reading.voltageR,
            voltage_y: reading.voltageY,
            voltage_b: reading.voltageB,
            status: 'active',
            notification_sent: false
        }
    });
}

async function getActiveHtFuseIncident(meterId) {
    return prisma.ht_fuse_incidents.findFirst({
        where: { meter_id: meterId, status: 'active' },
        orderBy: { incident_start_time: 'desc' }
    });
}

async function resolveHtFuseIncident(meterId) {
    return prisma.ht_fuse_incidents.updateMany({
        where: { meter_id: meterId, status: 'active' },
        data: { status: 'resolved', incident_end_time: new Date() }
    });
}

// --- Notifications ---
async function sendHtFuseNotification(meter, reading, dtrNumber, meterNumber, type) {
    try {
        const phoneNumbers = getAllEscalationPhoneNumbers();
        if (!phoneNumbers.length) {
            return;
        }

        let message, templateId;
        if (type === 'new_incident') {
            message = `HT Fuse Blown: DTR ${dtrNumber}, Meter ${meterNumber} - Voltage <132V (2 consecutive readings)`;
            templateId = process.env.HT_FUSE_ALERT_TEMPLATE_ID;
        } else {
            message = `HT Fuse Critical: DTR ${dtrNumber}, Meter ${meterNumber} - >30min`;
            templateId = process.env.HT_FUSE_CRITICAL_TEMPLATE_ID;
        }

        const smsVars = {
            var: dtrNumber,
            var1: meterNumber,
            var2: `R:${reading.voltageR || 'N/A'}V Y:${reading.voltageY || 'N/A'}V B:${reading.voltageB || 'N/A'}V`,
            var3: new Date().toLocaleString(),
            var4: reading.readingDate ? reading.readingDate.toLocaleString() : 'N/A',
            var5: type === '30min_active' ? 'CRITICAL' : 'ALERT',
            var6: message
        };

        // Send SMS notifications
        for (const phone of phoneNumbers) {
            await EmailService.sendSMS(phone, templateId, smsVars).catch(err =>
                console.error(`❌ SMS to ${phone} failed:`, err)
            );
        }

        // Send email notification
        await EmailService.sendHtFuseBlownAlert(meterNumber, dtrNumber, reading, type)
            .catch(err => console.error('❌ Email alert failed:', err));

    } catch (err) {
        console.error('❌ Error sending notification:', err);
    }
}

function getAllEscalationPhoneNumbers() {
    const phones = new Set();
    escalationLevels.forEach(lvl => lvl.contacts.forEach(c => c.phone && phones.add(c.phone)));
    return [...phones];
}

export async function getHtFuseBlownStats() {
    try {
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const thirtyMinsAgo = new Date(now.getTime() - 30 * 60 * 1000);

        const todayIncidents = await prisma.ht_fuse_incidents.count({
            where: { incident_start_time: { gte: startOfDay } }
        });
        const activeIncidents = await prisma.ht_fuse_incidents.count({ where: { status: 'active' } });
        const criticalIncidents = await prisma.ht_fuse_incidents.count({
            where: { status: 'active', incident_start_time: { lt: thirtyMinsAgo } }
        });

        return { todayIncidents, activeIncidents, criticalIncidents, timestamp: now.toISOString() };
    } catch (error) {
        console.error('Error fetching HT fuse blown stats:', error);
        return { todayIncidents: 0, activeIncidents: 0, criticalIncidents: 0, timestamp: new Date().toISOString() };
    }
}

export default { checkHtFuseBlownIncidents, getHtFuseBlownStats };
