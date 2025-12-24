import { getTransporter, resetTransporter } from '../config/emailTransporter.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const msg91 = require('msg91');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Email configuration
const EMAIL_CONFIG = {
    APP_NAME: process.env.APP_NAME || 'Admin Module',
    EMAIL_FROM: process.env.EMAIL_FROM || process.env.SMTP_USER
};

// Email rate limiting
const lastEmailSent = new Map();
const MIN_EMAIL_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes


const MSG91_CONFIG = {
    AUTH_TOKEN: process.env.MSG_AUTH_TOKEN,
    SENDER_ID: process.env.MSG_SENDER_ID,
    TEMPLATE_ID: process.env.MSG_TEMPLATE_ID,
    DLT_TE_ID: process.env.DLT_TE_ID
};

// Initialize MSG91 client
let msg91Client = null;
if (msg91 && msg91.default) {
    try {
        // MSG91 exports a singleton instance in the default property
        msg91Client = msg91.default;
        if (MSG91_CONFIG.AUTH_TOKEN) {
            msg91Client.initialize({
                authKey: MSG91_CONFIG.AUTH_TOKEN
            });
        }
    } catch (error) {
        console.error('Failed to initialize MSG91 client:', error);
    }
}

class EmailService {
    // Static properties for error state tracking
    static previousErrorStates = new Map();
    static lastEmailSent = new Map();




    // MSG91 SMS Methods (exactly like TGNPDCL_Backend)
    
    // Send SMS using MSG91 package
    static async sendSMS(mobile, templateId, variables = {}) {
        try {
            if (!MSG91_CONFIG.AUTH_TOKEN) {
                throw new Error('MSG91_AUTH_TOKEN not configured');
            }

            if (!msg91Client || !msg91Client.initialized) {
                throw new Error('MSG91 client not initialized properly');
            }

            // Extract variables from the variables object - CONSISTENT MAPPING
            const dtrNumber = variables.var || '';           // ##var## -> DTR number
            const meterNumber = variables.var1 || '';        // ##var1## -> Meter number  
            const abnormalityType = variables.var2 || '';    // ##var2## -> Abnormality type
            const timestamp = variables.var3 || '';          // ##var3## -> Timestamp
            const lastCommDate = variables.var4 || '';      // ##var4## -> Last comm date
            const abnormalityReadings = variables.var5 || ''; // ##var5## -> Abnormality readings
            const message = variables.var6 || '';            // ##var6## -> Full message
            const DLT_TE_ID = variables.DLT_TE_ID;

            // Debug logging to troubleshoot template variable mapping
            console.log('📱 [SMS DEBUG] Template variables:', {
                templateId: templateId || MSG91_CONFIG.TEMPLATE_ID,
                'var': dtrNumber || '',
                'var1': meterNumber || '',
                'var2': abnormalityType || '',
                'var3': timestamp || '',
                'var4': lastCommDate || '',
                'var5': abnormalityReadings || '',
                'var6': message || ''
            });

            // Use MSG91 package to send SMS with template
            const smsInstance = msg91Client.getSMS();
            
            // Prepare the recipient data with variables - CONSISTENT FORMAT
            const recipientData = {
                mobile: mobile,
                // MSG91 template variables
                var: dtrNumber || '',            // DTR number
                var1: meterNumber || '',         // Meter number  
                var2: abnormalityType || '',     // Abnormality type
                var3: timestamp || '',           // Timestamp
                var4: lastCommDate || '',        // Last comm date
                var5: abnormalityReadings || '', // Abnormality readings
                var6: message || '',             // Full message
                
                // Alternative formats for compatibility
                VAR1: dtrNumber || '',
                VAR2: meterNumber || '',
                VAR3: abnormalityType || '',
                VAR4: timestamp || '',
                
                // Direct values
                dtrNumber: dtrNumber || '',
                meterNumber: meterNumber || '',
                abnormalityType: abnormalityType || '',
                timestamp: timestamp || ''
            };
            
            // Debug: Log the exact data being sent to MSG91
            console.log('📱 [SMS DEBUG] Recipient data for MSG91:', recipientData);
            console.log('📱 [SMS DEBUG] Template ID:', templateId || MSG91_CONFIG.TEMPLATE_ID);
            console.log('📱 [SMS DEBUG] Sender ID:', MSG91_CONFIG.SENDER_ID);
            
            const result = await smsInstance.send(
                templateId || MSG91_CONFIG.TEMPLATE_ID, // flow_id
                recipientData,
                {
                    senderId: MSG91_CONFIG.SENDER_ID,
                    shortURL: false
                }
            );
            
            // Debug logging for MSG91 response
            console.log('📱 [SMS DEBUG] MSG91 Package Response:', {
                mobile,
                response: result
            });
            
            if (result && result.message) {
                console.log(`SMS sent successfully to ${mobile}:`, result.message);
                return result;
            } else {
                console.error(`SMS failed for ${mobile}:`, result?.message || 'Unknown error');
                
                // Additional debugging for template variable issues
                if (result?.message && result.message.includes('template')) {
                    console.error('📱 [SMS DEBUG] Template configuration issue detected. Please check:');
                    console.error('   - Template ID is correct');
                    console.error('   - Template is configured to accept variables');
                    console.error('   - Template variables are properly set up in MSG91 dashboard');
                }
                
                throw new Error(result?.message || 'SMS sending failed');
            }
        } catch (error) {
            console.error('SMS service error:', error);
            throw error;
        }
    }

    // Send bulk SMS to multiple recipients
    static async sendBulkSMS(templateId, recipients, options = {}) {
        try {
            const results = [];
            const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

            for (const recipient of recipients) {
                try {
                    const result = await this.sendSMS(recipient.mobile, templateId, recipient);
                    results.push({ success: true, mobile: recipient.mobile, result });
                } catch (error) {
                    results.push({ success: false, mobile: recipient.mobile, error: error.message });
                }

                // Add delay between SMS to avoid rate limiting
                if (recipients.indexOf(recipient) < recipients.length - 1) {
                    await delay(1000); // 1 second delay
                }
            }

            return results;
        } catch (error) {
            console.error('Bulk SMS sending failed:', error);
            throw error;
        }
    }

    // Get MSG91 configuration status
    static getMSG91Status() {
        return {
            authToken: MSG91_CONFIG.AUTH_TOKEN ? 'Configured' : 'Not Configured',
            senderId: MSG91_CONFIG.SENDER_ID || 'Not Set',
            templateId: MSG91_CONFIG.TEMPLATE_ID || 'Not Set',
            dltTeId: MSG91_CONFIG.DLT_TE_ID || 'Not Set',
            clientInitialized: msg91Client ? msg91Client.initialized : false,
            packageLoaded: !!msg91
        };
    }





    // Send meter abnormality alert (exactly like TGNPDCL implementation)
    static async sendMeterAbnormalityAlert(meterSerial, feederName, dtrName, abnormalityType, powerData, emailRecipients = []) {
        try {
            console.log(`🚨 [EMAIL] Starting meter abnormality alert for meter ${meterSerial}`);
    
            // Check rate limiting
            const lastSent = this.lastEmailSent.get(meterSerial);
            if (lastSent && (Date.now() - lastSent.getTime()) < MIN_EMAIL_INTERVAL_MS) {
                console.log(`⏰ [EMAIL] Rate limit active for meter ${meterSerial}, skipping email`);
                return null;
            }
    
            const transporter = await getTransporter();
            if (!transporter) {
                throw new Error('Email transporter not available');
            }
    
            // Read email template
            const templatePath = path.join(__dirname, '../templates/emails/meterAbnormalityAlert.html');
            let template = fs.readFileSync(templatePath, 'utf8');
    
            // Replace placeholders
            template = template.replace(/<!-- DTR_NAME -->/g, dtrName);
            template = template.replace(/<!-- FEEDER_NAME -->/g, feederName);
            template = template.replace(/<!-- METER_SERIAL -->/g, meterSerial);
            template = template.replace(/<!-- ABNORMALITY_TYPE -->/g, abnormalityType);
            template = template.replace(/<!-- POWER_DATA -->/g, JSON.stringify(powerData, null, 2));
    
            const now = new Date();
            const timestamp = now.toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit'
            });
            template = template.replace('<!-- TIMESTAMP -->', timestamp);
    
            // Convert recipients array to comma-separated string
            const toEmails = emailRecipients.length > 0 ? emailRecipients.join(', ') : 'madhu.bestinfra@gmail.com';
    
            const mailOptions = {
                from: EMAIL_CONFIG.EMAIL_FROM || EMAIL_CONFIG.SMTP_USER,
                to: toEmails,
                subject: `⚠️ Alert: Meter Abnormality Detected for ${meterSerial}`,
                html: template
            };
    
            const info = await transporter.sendMail(mailOptions);
    
            
            this.lastEmailSent.set(meterSerial, now);
            return info;
    
        } catch (error) {
            console.error(`Failed to send meter abnormality alert for meter ${meterSerial}:`, error);
            throw error;
        }
    }
    


    // New method for sending SMS to individual users
    static async sendMeterAbnormalityAlertSMSToUser(dtrNumber, meterNumber, abnormalityType, powerData, user) {
        try {
            console.log(`📱 [SMS] Starting meter abnormality alert SMS to user ${user.firstName} ${user.lastName}...`);
            
            if (!user.phone) {
                throw new Error(`No phone number available for user ${user.firstName} ${user.lastName}`);
            }
            
            // Format phone number - ensure it has country code
            let phoneNumber = user.phone.trim();
            if (!phoneNumber.startsWith('+')) {
                if (phoneNumber.startsWith('91')) {
                    phoneNumber = '+' + phoneNumber;
                } else {
                    phoneNumber = '+91' + phoneNumber;
                }
            }
            
            console.log(`📱 [SMS] Original phone: ${user.phone}, Formatted phone: ${phoneNumber}`);
            
            // Format last communication date properly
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
            } else if (powerData?.tamper_datetime) {
                // Try tamper_datetime as fallback
                const date = new Date(powerData.tamper_datetime);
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
            
            console.log(`📱 [SMS] Power data readingDate:`, powerData?.readingDate);
            console.log(`📱 [SMS] Power data tamper_datetime:`, powerData?.tamper_datetime);
            console.log(`📱 [SMS] Formatted lastCommDate:`, lastCommDate);
            
            // Format power data for SMS - include key abnormality readings
            const abnormalityReadings = this.formatAbnormalityReadingsForSMS(powerData, abnormalityType);
            
            const recipient = {
                mobile: phoneNumber,
                var: dtrNumber,                    // VAR1: DTR Number (Near DTR)
                var1: meterNumber,                 // VAR2: Meter Number (Feeder Name) 
                var2: abnormalityType,             // VAR3: Abnormality Type (Abnormality values)
                var3: lastCommDate,                // VAR4: Last Communication Date (Occured at)
                var4: abnormalityReadings,         // VAR5: Abnormality Readings Data
                DLT_TE_ID: MSG91_CONFIG.DLT_TE_ID
            };

            console.log('📱 [SMS] Recipient prepared with abnormality data:', recipient);
            console.log('📱 [SMS] MSG91 Config check:', {
                AUTH_TOKEN: MSG91_CONFIG.AUTH_TOKEN ? 'SET' : 'NOT_SET',
                SENDER_ID: MSG91_CONFIG.SENDER_ID,
                TEMPLATE_ID: MSG91_CONFIG.TEMPLATE_ID,
                DLT_TE_ID: MSG91_CONFIG.DLT_TE_ID
            });
            
            return await this.sendBulkSMS(MSG91_CONFIG.TEMPLATE_ID, [recipient]);
        } catch (error) {
            console.error(`Failed to send meter abnormality alert SMS to user ${user.firstName} ${user.lastName}:`, error);
            throw error;
        }
    }


    // Format abnormality readings for SMS display
    static formatAbnormalityReadingsForSMS(powerData, abnormalityType) {
        try {
            if (!powerData) return 'No reading data available';
            
            // If abnormalityType already contains values (from getAbnormalitySummaryWithValues), return it directly
            if (abnormalityType && abnormalityType.includes('(') && abnormalityType.includes(')')) {
                return abnormalityType;
            }
            
            // Extract key readings based on abnormality type
            let readings = [];
            
            if (abnormalityType.includes('Fuse Blown')) {
                // For fuse blown, show average voltage and current readings
                if (powerData.voltageR !== undefined) readings.push(`Avg Voltage: ${powerData.voltageR || 0}V`);
                if (powerData.currentR !== undefined) readings.push(`Avg Current: ${powerData.currentR || 0}A`);
                if (powerData.powerFactor !== undefined) readings.push(`PF: ${powerData.powerFactor || 0}`);
            } else if (abnormalityType.includes('Zero')) {
                // For zero values, show the specific zero readings
                if (powerData.kwh === 0) readings.push('kWh: 0');
                if (powerData.kvah === 0) readings.push('kVAh: 0');
                if (powerData.kw === 0) readings.push('kW: 0');
                if (powerData.kva === 0) readings.push('kVA: 0');
            } else {
                // For other abnormalities, show general power data
                if (powerData.kwh !== undefined) readings.push(`kWh: ${powerData.kwh}`);
                if (powerData.kvah !== undefined) readings.push(`kVAh: ${powerData.kvah}`);
                if (powerData.kw !== undefined) readings.push(`kW: ${powerData.kw}`);
                if (powerData.kva !== undefined) readings.push(`kVA: ${powerData.kva}`);
                if (powerData.powerFactor !== undefined) readings.push(`PF: ${powerData.powerFactor}`);
                if (powerData.voltageR !== undefined) readings.push(`Voltage: ${powerData.voltageR}V`);
                if (powerData.currentR !== undefined) readings.push(`Current: ${powerData.currentR}A`);
            }
            
            // Add timestamp if available
            if (powerData.readingDate) {
                const readingDate = new Date(powerData.readingDate);
                readings.push(`Time: ${readingDate.toLocaleString()}`);
            }
            
            return readings.length > 0 ? readings.join(', ') : 'Reading data unavailable';
        } catch (error) {
            console.error('Error formatting abnormality readings for SMS:', error);
            return 'Error formatting readings';
        }
    }
}

export default EmailService;
