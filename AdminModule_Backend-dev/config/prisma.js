/**
 * Prisma Client Singleton
 * Ensures only one instance of PrismaClient is created and reused across the application
 */

import { PrismaClient } from '@prisma/client';

// Create a single Prisma client instance with optimized connection pool settings
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' 
    ? ['query', 'error', 'warn'] 
    : ['error'],
});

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

