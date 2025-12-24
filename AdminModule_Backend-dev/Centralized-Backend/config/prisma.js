import { PrismaClient } from '@prisma/client';

// Create a single Prisma client instance with optimized connection pool settings
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    }
  },
  // Add connection pool configuration via URL parameters
  // This will be applied to the DATABASE_URL
});

// Configure connection pool settings via environment variables
// These should be set in your .env file or environment
if (!process.env.DATABASE_URL.includes('connection_limit')) {
  console.warn('⚠️  Consider adding connection pool parameters to DATABASE_URL:');
  console.warn('   Add: ?connection_limit=20&pool_timeout=30&connect_timeout=60');
}

// Handle graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export default prisma;
