import cronHandler from '../utils/cronHandler.js';
import { escalateTickets } from './escalation.js';
import { generateMonthlyBillsTask } from './billing.js';
import { checkTamperEvents } from './tamperEventNotification.js';
import { updateCommCount } from './commCount.js';
import { checkHtFuseBlownIncidents } from './htFuseBlownMonitor.js';
import { generateMonthlyBillsTask as generatePrepaidBillsTask } from './billing.js';
import { checkMeterAbnormalities } from './meterAbnormalityCheck.js';
import { cleanupXmlFilesCron } from '../controllers/archiveController.js';
import { cleanupOldLogs } from './logCleanup.js';

export async function initializeCronJobs() {
    try {
        await cronHandler.initialize();

        const jobs = [
            {
                name: 'ticket-escalation',
                schedule: '*/5 * * * *',
                task: escalateTickets,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(`🚨 Critical error in ${jobName}:`, error);
                    }
                }
            },
            {
                name: 'billing-generation',
                schedule: '0 9 5 * *',
                // schedule: '* * * * *',
                task: generateMonthlyBillsTask,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(`🚨 Critical error in ${jobName}:`, error);
                    }
                }
            },
			 {
                name: 'tamper-event-check',
                schedule: '* * * * *', // Every minute
                task: checkTamperEvents,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(`🚨 Critical error in ${jobName}:`, error);
                        console.error(`   🔍 Error details:`, error.message);
                    }
                }
            },
            {
                name: 'prepaid-billing-generation',
                schedule: '0 9 5 * *',
                task: generatePrepaidBillsTask,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(`🚨 Critical error in ${jobName}:`, error);
                    }
                }
            },
            // {
            //     name: 'meter-abnormality-check',
            //     schedule: '* * * * *',
            //     task: checkMeterAbnormalities,
            //     options: {
            //         timezone: 'Asia/Kolkata',
            //         onError: (error, jobName) => {
            //             console.error(`🚨 Critical error in ${jobName}:`, error);
            //         }
            //     }
            // },
            {
                name: 'comm-count-update',
                schedule: '*/15 * * * *', // Every 15 minutes
                task: updateCommCount,
                options: {
                timezone: 'Asia/Kolkata',
                onError: (error, jobName) => {
                    console.error(`🚨 Critical error in ${jobName}:`, error);
                    console.error(`   🔍 Error details:`, error.message);
                }
                }
            },
			{
                name: 'ht-fuse-blown',
                schedule: '*/1 * * * *', // Every 1 minute
                task: checkHtFuseBlownIncidents,
                options: {
                timezone: 'Asia/Kolkata',
                onError: (error, jobName) => {
                    console.error(`🚨 Critical error in ${jobName}:`, error);
                    console.error(`   🔍 Error details:`, error.message);
                }
                }
            },
			{
        name: 'xml-files-cleanup',
        schedule: '0 0 1,15 * *', // At 00:00 on the 1st and 15th of every month
        task: cleanupXmlFilesCron,
        options: {
          timezone: 'Asia/Kolkata',
          onError: (error, jobName) => {
            console.error(`🚨 Critical error in ${jobName}:`, error);
            console.error(`   🔍 Error details:`, error.message);
          },
        },
      },
      {
        name: 'log-cleanup',
        schedule: '0 10 * * *', // At 10:00 every day (10 AM)
        // schedule: '* * * * *', // Every minute
        task: cleanupOldLogs,
        options: {
          timezone: 'Asia/Kolkata',
          onError: (error, jobName) => {
            console.error(`🚨 Critical error in ${jobName}:`, error);
            console.error(`   🔍 Error details:`, error.message);
          },
        },
      },
        ];

        jobs.forEach(job => {
            try {
                cronHandler.addJob(
                    job.name,
                    job.schedule,
                    job.task,
                    job.options
                );
            } catch (error) {
                console.error(`❌ Failed to add job "${job.name}":`, error);
            }
        });

        cronHandler.startAllJobs();
        
        return cronHandler;
    } catch (error) {
        console.error('❌ Failed to initialize cron jobs:', error);
        throw error;
    }
}

export default cronHandler;