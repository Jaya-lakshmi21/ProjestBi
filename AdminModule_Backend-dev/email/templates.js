export function renderDownTemplate({ projectName, checks, issues, time }) {
  const formattedTime = new Date(time).toLocaleString();
  const supportEmail = process.env.EMAIL_TO;
  const statusColor = (status) => {
    if (status === 'ok') return '#4ec16e';
    if (status === 'degraded') return '#ff9800';
    return '#f44336';
  };
  
  const statusLabel = (status) => {
    if (status === 'ok') return 'OPERATIONAL';
    if (status === 'degraded') return 'DEGRADED';
    return 'UNAVAILABLE';
  };
  
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🚨 ${projectName} is DOWN</title>
  <link href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0; padding:0; background:#f6f9fb; font-family: 'Google Sans', Arial, sans-serif;">
    <table width="100%" bgcolor="#f6f9fb" cellpadding="0" cellspacing="0" style="min-height:100vh;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#fff; margin-top:40px; border-radius:6px; box-shadow:0 2px 8px rgba(0,0,0,0.03);">
          <!-- Header -->
          <tr>
            <td style="padding:24px 32px 16px 32px; border-radius:6px 6px 0 0; border-bottom:1px solid #f0f0f0;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                    <td align="left">
                        <img src="https://www.abcd.graphics/images/BI.svg"" alt="Best Infra Logo" style="height:40px;">
                    </td>
                  <td align="right">
                    <span style="color:#f44336; font-size:14px; font-weight:600; margin-right:16px;">ALERT</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:32px 32px 16px 32px;">
              <p style="margin:0 0 16px 0; color:#222; font-size:15px;">Dear Support Team,</p>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px; font-weight:600;">This is to inform you that <strong>${projectName}</strong> is currently experiencing a service interruption.</p>
              <div style="background:#fff3f3; padding:20px; border-radius:8px; border-left:4px solid #f44336; margin:24px 0;">
                <p style="margin:0 0 12px 0; color:#222; font-size:14px; font-weight:600;">Detected Issues:</p>
                <p style="margin:0 0 0 0; color:#f44336; font-size:15px; font-weight:500;">${issues.join(', ') || 'Unknown issues detected'}</p>
              </div>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px;">Time: <strong>${formattedTime}</strong></p>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px; font-weight:600;">Service Status:</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;">
                <tr>
                  <td style="padding:12px; background:#f6f9fb; border-radius:6px; margin-bottom:8px;">
                    <span style="color:#222; font-size:14px; font-weight:500;">Frontend:</span>
                    <span style="color:${statusColor(checks.frontend)}; font-size:14px; font-weight:600; margin-left:8px;">${statusLabel(checks.frontend)}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px; background:#f6f9fb; border-radius:6px; margin-bottom:8px;">
                    <span style="color:#222; font-size:14px; font-weight:500;">Backend:</span>
                    <span style="color:${statusColor(checks.backend)}; font-size:14px; font-weight:600; margin-left:8px;">${statusLabel(checks.backend)}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px; background:#f6f9fb; border-radius:6px;">
                    <span style="color:#222; font-size:14px; font-weight:500;">Database:</span>
                    <span style="color:${statusColor(checks.database)}; font-size:14px; font-weight:600; margin-left:8px;">${statusLabel(checks.database)}</span>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0 0; color:#222; font-weight:600; font-size:15px;">Best Regards,<br>BestInfra Monitor</p>
            </td>
          </tr>
          <!-- Info Box -->
          <tr>
            <td style="padding:24px 32px 16px 32px; background: #F6FAFF; border-radius:0 0 6px 6px;">
              <p style="margin:0 0 8px 0; color:#222; font-size:13px; font-weight:600;">Action Required:</p>
              <p style="margin:0 0 8px 0; color:#222; font-size:13px;">Please investigate and resolve the service interruption as soon as possible.<br>This incident has been automatically logged in the monitoring system.</p>
              <p style="margin:0 0 4px 0; color:#222; font-size:13px;">For support: <a href="mailto:${supportEmail}" style="color:#4ec16e; text-decoration:none;">${supportEmail}</a></p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:12px 32px 12px 32px; background: #E4F0FF; border-radius:0 0 6px 6px; text-align:center; font-size:12px; color:#888;">
              <p style="margin:0 0 8px 0;">© 2025 BestInfra. All Rights Reserved.</p>
              <p style="margin:0 0 0 0; font-size:11px; color:#888;">This is an automated monitoring alert from BestInfra Monitor System.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

export function renderUpTemplate({ projectName, time }) {
  const formattedTime = new Date(time).toLocaleString();
  const supportEmail = process.env.EMAIL_TO || 'support@bestinfr.tech';
  
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>✅ ${projectName} Recovered</title>
  <link href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0; padding:0; background:#f6f9fb; font-family: 'Google Sans', Arial, sans-serif;">
    <table width="100%" bgcolor="#f6f9fb" cellpadding="0" cellspacing="0" style="min-height:100vh;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#fff; margin-top:40px; border-radius:6px; box-shadow:0 2px 8px rgba(0,0,0,0.03);">
          <!-- Header -->
          <tr>
            <td style="padding:24px 32px 16px 32px; border-radius:6px 6px 0 0; border-bottom:1px solid #f0f0f0;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                    <td align="left">
                        <img src="https://www.abcd.graphics/images/BI.svg" alt="Best Infra Logo" style="height:40px;">
                    </td>
                  <td align="right">
                    <span style="color:#4ec16e; font-size:14px; font-weight:600; margin-right:16px;">RESOLVED</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:32px 32px 16px 32px;">
              <p style="margin:0 0 16px 0; color:#222; font-size:15px;">Dear Support Team,</p>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px; font-weight:600;">This is to inform you that <strong>${projectName}</strong> service has been restored and is now fully operational.</p>
              <div style="background:#f0fdf4; padding:20px; border-radius:8px; border-left:4px solid #4ec16e; margin:24px 0; text-align:center;">
                <p style="margin:0 0 8px 0; color:#222; font-size:14px; font-weight:600;">All systems are operational</p>
                <p style="margin:0 0 0 0; color:#4ec16e; font-size:15px; font-weight:500;">Frontend: OK | Backend: OK | Database: OK</p>
              </div>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px;">Service Restoration Time: <strong>${formattedTime}</strong></p>
              <p style="margin:0 0 16px 0; color:#222; font-size:15px;">The incident has been automatically resolved and closed in the monitoring system.</p>
              <p style="margin:24px 0 0 0; color:#222; font-weight:600; font-size:15px;">Best Regards,<br>BestInfra Monitor</p>
            </td>
          </tr>
          <!-- Info Box -->
          <tr>
            <td style="padding:24px 32px 16px 32px; background: #F6FAFF; border-radius:0 0 6px 6px;">
              <p style="margin:0 0 8px 0; color:#222; font-size:13px; font-weight:600;">System Status:</p>
              <p style="margin:0 0 8px 0; color:#222; font-size:13px;">All monitoring checks are passing. The system is running normally.</p>
              <p style="margin:0 0 4px 0; color:#222; font-size:13px;">For support: <a href="mailto:${supportEmail}" style="color:#4ec16e; text-decoration:none;">${supportEmail}</a></p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:12px 32px 12px 32px; background: #E4F0FF; border-radius:0 0 6px 6px; text-align:center; font-size:12px; color:#888;">
              <p style="margin:0 0 8px 0;">© 2025 BestInfra. All Rights Reserved.</p>
              <p style="margin:0 0 0 0; font-size:11px; color:#888;">This is an automated monitoring alert from BestInfra Monitor System.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

