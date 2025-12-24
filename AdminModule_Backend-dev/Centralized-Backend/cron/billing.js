import BillingDB from '../models/BillingDB.js';

export async function generateMonthlyBillsTask(prisma, billingMonth = 9, billingYear = 2025) {
    try {
        console.log('🕐 [CRON-BILLING] Starting scheduled bill generation...');
        console.log('⏰ [CRON-BILLING] Timestamp:', new Date().toISOString());
        
        if (billingMonth && billingYear) {
            console.log(`📅 [CRON-BILLING] Generating bills for ${billingMonth}/${billingYear}`);
        } else {
            console.log('📅 [CRON-BILLING] Generating bills for previous month (default)');
        }
        
        const result = await BillingDB.generateMonthlyBills(billingMonth, billingYear);
        
        console.log('✅ [CRON-BILLING] Bill generation completed successfully');
        console.log(`📊 [CRON-BILLING] ${result.message}`);
        
        if (result.bills && result.bills.length > 0) {
            const totalAmount = result.bills.reduce((sum, bill) => sum + Number(bill.totalAmount || 0), 0);
            console.log(`💰 [CRON-BILLING] Total amount generated: ₹${totalAmount.toFixed(2)}`);
            
            for (const bill of result.bills) {
                console.log(`📋 [CRON-BILLING] Bill generated for consumer ${bill.consumerId}: ₹${bill.totalAmount}`);
            }
        }
        
        return result;
    } catch (error) {
        console.error('❌ [CRON-BILLING] Bill generation failed:', error);
        throw error;
    }
}

export default generateMonthlyBillsTask; 