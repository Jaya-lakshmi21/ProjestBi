import dotenv from 'dotenv';
import { createMailer, sendMail } from '../email/mailer.js';
import { renderDownTemplate, renderUpTemplate } from '../email/templates.js';

// Load environment variables
dotenv.config();

const transporter = createMailer();

async function testDownEmail() {
  console.log('📧 Testing DOWN email...');
  
  const fakeResult = {
    name: 'Test Project',
    frontend: { status: 'down' },
    backend: { status: 'degraded' },
    database: { status: 'ok' },
  };

  const issues = [];
  if (fakeResult.frontend.status !== 'ok') issues.push(`Frontend: ${fakeResult.frontend.status}`);
  if (fakeResult.backend.status !== 'ok') issues.push(`Backend: ${fakeResult.backend.status}`);
  if (fakeResult.database.status !== 'ok') issues.push(`Database: ${fakeResult.database.status}`);

  const html = renderDownTemplate({
    projectName: fakeResult.name,
    checks: {
      frontend: fakeResult.frontend.status,
      backend: fakeResult.backend.status,
      database: fakeResult.database.status,
    },
    issues,
    time: new Date().toISOString(),
  });

  try {
    const info = await sendMail({
      transporter,
      subject: `🚨 ${fakeResult.name} DOWN (TEST)`,
      html,
      text: `Project ${fakeResult.name} is DOWN. Issues: ${issues.join(', ')}`,
    });

    console.log('✅ DOWN email sent successfully!');
    console.log('Message ID:', info.messageId);
    console.log('To:', process.env.EMAIL_TO);
  } catch (error) {
    console.error('❌ Failed to send DOWN email:', error.message);
    throw error;
  }
}

async function testUpEmail() {
  console.log('\n📧 Testing RECOVERED email...');

  const fakeResult = {
    name: 'Test Project',
  };

  const html = renderUpTemplate({
    projectName: fakeResult.name,
    time: new Date().toISOString(),
  });

  try {
    const info = await sendMail({
      transporter,
      subject: `✅ ${fakeResult.name} RECOVERED (TEST)`,
      html,
      text: `Project ${fakeResult.name} recovered.`,
    });

    console.log('✅ RECOVERED email sent successfully!');
    console.log('Message ID:', info.messageId);
    console.log('To:', process.env.EMAIL_TO);
  } catch (error) {
    console.error('❌ Failed to send RECOVERED email:', error.message);
    throw error;
  }
}

async function runTests() {
  console.log('🧪 Starting email tests...\n');
  console.log('SMTP Configuration:');
  console.log('  Host:', process.env.SMTP_HOST || 'NOT SET');
  console.log('  Port:', process.env.SMTP_PORT || 'NOT SET');
  console.log('  User:', process.env.SMTP_USER || 'NOT SET');
  console.log('  Pass:', process.env.SMTP_PASS ? '***SET***' : 'NOT SET');
  console.log('  From:', process.env.EMAIL_FROM || 'NOT SET');
  console.log('  To:', process.env.EMAIL_TO || 'NOT SET');
  console.log('');
  
  // Show all email-related env vars for debugging
  console.log('All Email-related Environment Variables:');
  const emailVars = Object.keys(process.env)
    .filter(key => key.toUpperCase().includes('SMTP') || key.toUpperCase().includes('EMAIL'))
    .sort();
  emailVars.forEach(key => {
    const value = key.includes('PASS') ? '***HIDDEN***' : process.env[key];
    console.log(`  ${key}=${value}`);
  });
  console.log('');

  // Check for either SMTP_* or EMAIL_* variables
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const port = process.env.SMTP_PORT || process.env.EMAIL_PORT;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_APP_PASSWORD || process.env.EMAIL_PASS;

  if (!host || !user || !pass) {
    console.error('❌ Missing SMTP configuration in .env file!');
    console.error('Required: (SMTP_HOST or EMAIL_HOST), (SMTP_PORT or EMAIL_PORT), (SMTP_USER or EMAIL_USER), (SMTP_PASS or EMAIL_APP_PASSWORD), EMAIL_TO');
    console.error('\n💡 Your .env file should have either:');
    console.error('   Option 1 (SMTP_*):');
    console.error('     SMTP_HOST=your-smtp-host');
    console.error('     SMTP_PORT=587');
    console.error('     SMTP_USER=your_smtp_username');
    console.error('     SMTP_PASS=your_smtp_password');
    console.error('   Option 2 (EMAIL_*):');
    console.error('     EMAIL_HOST=your-smtp-host');
    console.error('     EMAIL_PORT=587');
    console.error('     EMAIL_USER=your_smtp_username');
    console.error('     EMAIL_APP_PASSWORD=your_smtp_password');
    console.error('   Both require:');
    console.error('     EMAIL_TO=recipient@email.com');
    process.exit(1);
  }

  try {
    await testDownEmail();
    await testUpEmail();
    console.log('\n✅ All email tests completed successfully!');
  } catch (error) {
    console.error('\n❌ Email test failed:', error.message);
    process.exit(1);
  }
}

runTests();

