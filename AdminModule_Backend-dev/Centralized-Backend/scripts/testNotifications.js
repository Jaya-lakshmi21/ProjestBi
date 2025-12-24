#!/usr/bin/env node

/**
 * Test script for the notification system
 * Run this script to verify that notifications are working correctly
 */

import { PrismaClient } from '@prisma/client';
import NotificationDB from '../models/NotificationDB.js';

const prisma = new PrismaClient();

async function testNotificationSystem() {
    console.log('🧪 Testing Notification System...\n');

    try {
        // Test 1: Database Connection
        console.log('1. Testing Database Connection...');
        await prisma.$connect();
        console.log('✅ Database connection successful\n');

        // Test 2: Create Test Notification
        console.log('2. Testing Notification Creation...');
        const testNotification = await NotificationDB.createNotification({
            consumerId: 1, // Assuming user ID 1 exists
            type: 'TEST',
            title: 'Test Notification',
            message: 'This is a test notification to verify the system is working.',
            priority: 'HIGH',
            channels: ['PUSH', 'EMAIL']
        });
        console.log('✅ Test notification created:', testNotification.id);
        console.log('   Title:', testNotification.title);
        console.log('   Message:', testNotification.message);
        console.log('   Priority:', testNotification.priority);
        console.log('   Channels:', testNotification.channels);
        console.log('');

        // Test 3: Fetch Notifications
        console.log('3. Testing Notification Retrieval...');
        const notifications = await prisma.notifications.findMany({
            where: { consumerId: 1 },
            orderBy: { createdAt: 'desc' },
            take: 5
        });
        console.log(`✅ Retrieved ${notifications.length} notifications for user 1`);
        notifications.forEach((notification, index) => {
            console.log(`   ${index + 1}. ${notification.title} (${notification.type})`);
        });
        console.log('');

        // Test 4: Update Notification
        console.log('4. Testing Notification Update...');
        const updatedNotification = await prisma.notifications.update({
            where: { id: testNotification.id },
            data: { read: true }
        });
        console.log('✅ Notification marked as read:', updatedNotification.read);
        console.log('');

        // Test 5: Notification Statistics
        console.log('5. Testing Notification Statistics...');
        const [total, unread, read] = await Promise.all([
            prisma.notifications.count({ where: { consumerId: 1 } }),
            prisma.notifications.count({ where: { consumerId: 1, read: false } }),
            prisma.notifications.count({ where: { consumerId: 1, read: true } })
        ]);
        console.log('✅ Statistics retrieved:');
        console.log('   Total notifications:', total);
        console.log('   Unread notifications:', unread);
        console.log('   Read notifications:', read);
        console.log('');

        // Test 6: Socket Integration (Mock test)
        console.log('6. Testing Socket Integration...');
        console.log('⚠️  Socket integration requires active socket server');
        console.log('   - Socket server will be initialized automatically');
        console.log('   - Notifications will be sent via existing socket system');
        console.log('');

        // Test 7: Cleanup Test Data
        console.log('7. Cleaning up test data...');
        await prisma.notifications.delete({
            where: { id: testNotification.id }
        });
        console.log('✅ Test notification deleted');
        console.log('');

        console.log('🎉 All tests completed successfully!');
        console.log('📱 The notification system is working correctly.');
        console.log('');
        console.log('Next steps:');
        console.log('1. Start your backend server');
        console.log('2. Connect to the socket server');
        console.log('3. Test real-time notifications');
        console.log('4. Check the NOTIFICATION_SYSTEM_README.md for integration details');

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        console.error('Stack trace:', error.stack);
        
        if (error.code === 'P2002') {
            console.error('💡 Hint: This might be a database constraint error. Check your database schema.');
        } else if (error.code === 'P2025') {
            console.error('💡 Hint: Record not found. Make sure the test data exists.');
        }
    } finally {
        await prisma.$disconnect();
        console.log('\n🔌 Database connection closed');
    }

}

// Run the test if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    testNotificationSystem();
}

export default testNotificationSystem;
