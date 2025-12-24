import nodemailer from 'nodemailer';

export function createMailer() {
  // Support both SMTP_* and EMAIL_* naming conventions
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 587);
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_APP_PASSWORD || process.env.EMAIL_PASS;
  
  // For port 587, use STARTTLS (secure: false), for 465 use SSL (secure: true)
  const portNum = port;
  const secure = portNum === 465 || 
    process.env.SMTP_SECURE === 'true' || 
    (process.env.EMAIL_SECURE === 'true' && portNum !== 587);

  return nodemailer.createTransport({
    host,
    port: portNum,
    secure,
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false, // Allow self-signed certificates
    },
  });
}

export async function sendMail({ transporter, subject, html, text }) {
  // Support both EMAIL_FROM and EMAIL_FROM_NAME + EMAIL_USER
  const from = process.env.EMAIL_FROM || 
    (process.env.EMAIL_FROM_NAME && process.env.EMAIL_USER 
      ? `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_USER}>`
      : process.env.EMAIL_USER);

  return transporter.sendMail({
    from,
    to: process.env.EMAIL_TO,
    subject,
    html,
    text,
  });
}

