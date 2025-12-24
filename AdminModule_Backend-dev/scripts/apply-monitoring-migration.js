import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

async function applyMigration() {
  try {
    const migrationPath = path.join(
      __dirname,
      "../prisma/migrations/20251118123046_add_monitoring_incidents/migration.sql"
    );
    
    const sql = fs.readFileSync(migrationPath, "utf8");
    
    console.log("Applying monitoring_incidents table migration...");
    
    // Execute the SQL
    await prisma.$executeRawUnsafe(sql);
    
    console.log("✅ Migration applied successfully!");
    console.log("✅ Table 'monitoring_incidents' created without affecting existing data.");
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log("ℹ️  Table 'monitoring_incidents' already exists. Skipping migration.");
    } else {
      console.error("❌ Error applying migration:", error.message);
      throw error;
    }
  } finally {
    await prisma.$disconnect();
  }
}

applyMigration();

