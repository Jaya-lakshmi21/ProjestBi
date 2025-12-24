import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../utils/passwordUtils.js';

const prisma = new PrismaClient();

// Create admin user for JWT testing
export const createAdminUser = async () => {
  try {
    const username = 'Ex_Admin';
    const password = 'Best@123';
    const email = 'ex_admin@adminmodule.com';

    // Check if user already exists
    const existingUser = await prisma.users.findUnique({
      where: { username: username },
    });

    if (existingUser) {
      console.log('ℹ️  User already exists. Deleting existing user...');
      await prisma.users.delete({
        where: { username: username },
      });
      console.log('✅ Existing user deleted');
    }

    // Get the ADMIN role
    const adminRole = await prisma.roles.findUnique({
      where: { name: 'ADMIN' },
    });

    if (!adminRole) {
      throw new Error('ADMIN role not found. Please run seed.js first to create roles.');
    }

    console.log('🔑 Found ADMIN role with ID:', adminRole.id);

    // Hash the password securely using centralized utility
    const hashedPassword = await hashPassword(password);

    // Create the user
    const newUser = await prisma.users.create({
      data: {
        username: username,
        email: email,
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'User',
        phone: '+1234567890',
        isActive: true,
        isLocked: false,
        roleId: adminRole.id,
        accessLevel: 'ADMIN',
        updatedAt: new Date(),
      },
      include: {
        roles: true,
      },
    });

    console.log('\n✅ Admin user created successfully!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('👤 Username: Ex_Admin');
    console.log('📧 Email: ex_admin@adminmodule.com');
    console.log('🔑 Password: Best@123');
    console.log('👥 Role: ADMIN');
    console.log('🏷️  Access Level: ADMIN');
    console.log('✅ Status: Active');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\n💡 You can now use these credentials to test JWT authentication.');
    console.log('⚠️  Please change the password after testing if needed.\n');

    return newUser;
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
};

// Run immediately if this file is executed directly
createAdminUser()
  .then(() => {
    console.log('Script completed successfully.');
    process.exit(0);
  })
  .catch(error => {
    console.error('Script failed:', error);
    process.exit(1);
  });
