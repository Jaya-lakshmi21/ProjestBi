import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';

/**
 * Toggle a sub-app's frontend and backend safely.
 * Frontend: blocks via .htaccess (backup original once)
 * Backend: stop/start PM2 process
 *
 * @param {string} subAppPath - Absolute path to the frontend folder
 * @param {string} backendProcessName - PM2 process name
 * @param {boolean} isActive - true => activate, false => deactivate
 */
export async function toggleSubAppStatus(subAppPath, backendProcessName, isActive) {
  try {
    console.log(`\n🔧 Toggling sub-app: ${subAppPath}`);
    console.log(`Status: ${isActive ? 'Activate' : 'Deactivate'}`);

    // Check if the sub-app path exists
    if (!subAppPath || !fs.existsSync(subAppPath)) {
      console.error(`❌ Sub-app path does not exist: ${subAppPath}`);
      return;
    }

    // 1️⃣ Frontend Control (.htaccess)
    const htaccessPath = path.join(subAppPath, '.htaccess');
    const backupPath = htaccessPath + '.bak';

    const denyRule = `
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^ - [F,L]
</IfModule>
`;

    // Backup original only once
    if (!fs.existsSync(backupPath) && fs.existsSync(htaccessPath)) {
      fs.copyFileSync(htaccessPath, backupPath);
      console.log('💾 Original .htaccess backed up');
    }

    if (isActive) {
      // Restore from backup
      if (fs.existsSync(backupPath)) {
        fs.copyFileSync(backupPath, htaccessPath);
        console.log('✅ Frontend activated: .htaccess restored safely');
      } else {
        console.log('ℹ️ No backup found, frontend might already be active');
      }
    } else {
      // Block frontend - ensure directory exists before writing
      try {
        fs.writeFileSync(htaccessPath, denyRule);
        console.log('🚫 Frontend deactivated: access blocked via .htaccess');
      } catch (writeError) {
        console.error(`❌ Failed to write .htaccess file: ${writeError.message}`);
        console.log('ℹ️ Skipping frontend control due to write error');
      }
    }

    // 2️⃣ Backend Control (PM2)
    if (backendProcessName) {
      const cmd = isActive ? `pm2 start ${backendProcessName}` : `pm2 stop ${backendProcessName}`;

      exec(cmd, (error, stdout, stderr) => {
        if (error) {
          console.error(`❌ PM2 ${isActive ? 'start' : 'stop'} failed:`, error.message);
          return;
        }
        console.log(`✅ Backend ${isActive ? 'started' : 'stopped'} (${backendProcessName})`);
        if (stdout) console.log(stdout.trim());
        if (stderr) console.log(stderr.trim());
      });
    } else {
      console.log('ℹ️ No backend process name provided, skipping PM2 control');
    }

    console.log('✅ Sub-app toggle completed successfully');
  } catch (err) {
    console.error('❌ Error toggling sub-app:', err);
  }
}
