import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../utils/passwordUtils.js';

const prisma = new PrismaClient();

// Create default test user for sub-app authentication
export const createTestUser = async () => {
  try {
    const testEmail = 'test@adminmodule.com';
    const existingUser = await prisma.users.findUnique({
      where: { email: testEmail },
    });

    if (!existingUser) {
      // Hash the password securely using centralized utility
      // Note: Using a valid password that meets security requirements
      const testPassword = 'Test@123'; // Meets requirements: uppercase, lowercase, number, special char
      const hashedPassword = await hashPassword(testPassword);

      await prisma.users.create({
        data: {
          username: 'testuser',
          email: testEmail,
          password: hashedPassword,
          firstName: 'Test',
          lastName: 'User',
          isActive: true,
          accessLevel: 'NORMAL',
          updatedAt: new Date(),
        },
      });

      console.log('✅ Test user created successfully');
      console.log('👤 Username: testuser');
      console.log('📧 Email: test@adminmodule.com');
      console.log('🔑 Password: Test@123');
      console.log('💡 You can login with either username or email');
      console.log('⚠️  Please change the default password after first login');
      console.log(
        '🔒 Password meets security requirements (uppercase, lowercase, number, special char)'
      );
    } else {
      console.log('ℹ️  Test user already exists');
    }
  } catch (error) {
    console.error('❌ Error creating test user:', error.message);
  } finally {
    await prisma.$disconnect();
  }
};

// Run immediately if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  createTestUser();
}
