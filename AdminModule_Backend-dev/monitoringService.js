import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import { PrismaClient } from "@prisma/client";
import { Client } from "pg";
import { createMailer, sendMail } from './email/mailer.js';
import { renderDownTemplate, renderUpTemplate } from './email/templates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();
const projectsPath = path.join(__dirname, "projects.json");
export const projects = JSON.parse(fs.readFileSync(projectsPath, "utf8"));

const lastStatus = {}; // memory for each project status
const transporter = createMailer();

async function openIncident(projectId, status, reason) {
  await prisma.monitoringIncident.create({
    data: { projectId, status, reason, startedAt: new Date() }
  });
}

async function closeOpenIncident(projectId) {
  const incident = await prisma.monitoringIncident.findFirst({
    where: { projectId, endedAt: null },
    orderBy: { startedAt: "desc" }
  });
  if (incident) {
    await prisma.monitoringIncident.update({
      where: { id: incident.id },
      data: { endedAt: new Date() }
    });
  }
}

async function checkDatabase(databaseUrl) {
  if (!databaseUrl) {
    return { status: "unknown" };
  }

  let client;
  try {
    // Parse the database URL and create a client
    client = new Client({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 5000,
    });
    
    await client.connect();
    await client.query("SELECT 1");
    await client.end();
    return { status: "ok" };
  } catch (error) {
    if (client) {
      try {
        await client.end();
      } catch (e) {
        // Ignore cleanup errors
      }
    }
    return { status: "down" };
  }
}

export async function checkProject(project) {
  const result = {
    id: project.id,
    name: project.name,
    checkedAt: new Date().toISOString(),
    frontend: { status: "unknown" },
    backend: { status: "unknown" },
    database: { status: "unknown" },
    overallStatus: "unknown"
  };

  // FRONTEND
  try {
    const res = await axios.get(project.frontendUrl, { timeout: 5000 });
    result.frontend.status = res.status === 200 ? "ok" : "degraded";
  } catch (e) {
    result.frontend.status = "down";
  }

  // BACKEND
  try {
    const res = await axios.get(project.backendUrl, { timeout: 5000 });
    if (res.data?.status) {
      result.backend.status = res.data.status;
    } else {
      result.backend.status = res.status === 200 ? "ok" : "degraded";
    }
  } catch {
    result.backend.status = "down";
  }

  // DATABASE
  const dbStatus = await checkDatabase(project.databaseUrl);
  result.database = dbStatus;

  const s = [result.frontend.status, result.backend.status, result.database.status];
  if (s.includes("down")) result.overallStatus = "down";
  else if (s.includes("degraded")) result.overallStatus = "degraded";
  else result.overallStatus = "ok";

  // INCIDENT MANAGEMENT
  const prev = lastStatus[project.id] || "unknown";
  const now = result.overallStatus;

  if ((prev === "ok" || prev === "unknown") && now !== "ok") {
    const reason = `Frontend: ${result.frontend.status}, Backend: ${result.backend.status}, Database: ${result.database.status}`;
    await openIncident(project.id, now, reason);
    
    // Send email notification for DOWN incident
    try {
      const issues = [];
      if (result.frontend.status !== "ok") issues.push(`Frontend: ${result.frontend.status}`);
      if (result.backend.status !== "ok") issues.push(`Backend: ${result.backend.status}`);
      if (result.database.status !== "ok") issues.push(`Database: ${result.database.status}`);
      
      const html = renderDownTemplate({
        projectName: result.name,
        checks: {
          frontend: result.frontend.status,
          backend: result.backend.status,
          database: result.database.status,
        },
        issues,
        time: new Date().toISOString(),
      });

      await sendMail({
        transporter,
        subject: `Alert: ${result.name} Service Interruption`,
        html,
        text: `Project ${result.name} is currently unavailable. Issues: ${issues.join(', ')}`,
      });
    } catch (error) {
      console.error('Failed to send email notification:', error);
    }
  } else if (prev !== "ok" && now === "ok") {
    await closeOpenIncident(project.id);
    
    // Send email notification for recovery
    try {
      const html = renderUpTemplate({
        projectName: result.name,
        time: new Date().toISOString(),
      });

      await sendMail({
        transporter,
        subject: `Resolved: ${result.name} Service Operational`,
        html,
        text: `Project ${result.name} is now operational and all services have been restored.`,
      });
    } catch (error) {
      console.error('Failed to send email notification:', error);
    }
  }

  lastStatus[project.id] = now;

  return result;
}

export async function getUptimeStats(projectId, windowType = "24h") {
  const now = new Date();
  let from, to;

  if (windowType === "today") {
    const t = new Date(now);
    t.setHours(0, 0, 0, 0);
    from = t;
    to = now;
  } else if (windowType === "year") {
    const t = new Date(now);
    t.setMonth(0, 1); // January
    t.setHours(0, 0, 0, 0);
    from = t;
    to = now;
  } else {
    // Default to 24h
    from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    to = now;
  }

  const total = to - from;

  const incidents = await prisma.monitoringIncident.findMany({
    where: {
      projectId,
      startedAt: { lt: to },
      OR: [{ endedAt: null }, { endedAt: { gt: from } }]
    }
  });

  let downtime = 0;

  for (const inc of incidents) {
    const start = Math.max(inc.startedAt.getTime(), from.getTime());
    const end = Math.min((inc.endedAt || now).getTime(), to.getTime());
    if (end > start) downtime += end - start;
  }

  const up = total - downtime;

  return {
    windowType,
    from,
    to,
    uptimeMs: up,
    downtimeMs: downtime,
    uptimePercent: Number(((up / total) * 100).toFixed(2)),
    downtimePercent: Number(((downtime / total) * 100).toFixed(2))
  };
}

