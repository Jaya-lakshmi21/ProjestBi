import express from 'express';
import dashboard from './dashboard.js';
import dtrs from './dtrs.js';
import assets from './assets.js';
import tickets from './tickets.js';
import meters from './meters.js';
import users from './users.js';
import roles from './roles.js';
import subAppAuth from './subAppAuth.js';

const router = express.Router();

router.use('/dashboard', dashboard);
router.use('/dtrs', dtrs);
router.use('/assets', assets);
router.use('/tickets', tickets);
router.use('/meters', meters);
router.use('/users', users);
router.use('/roles', roles);
router.use('/sub-app/auth', subAppAuth);

// Health check endpoint
router.get('/health', (req, res) => res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Application Backend API is running'
}));

export default router;