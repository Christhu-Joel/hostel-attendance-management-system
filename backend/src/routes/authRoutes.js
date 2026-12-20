const express = require('express');
const authController = require('../controllers/authController');
const { authenticateWarden } = require('../middleware/authMiddleware');
const { loginLimiter, passwordResetLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.post('/login', loginLimiter, authController.login);
router.post('/forgot-password', passwordResetLimiter, authController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, authController.resetPassword);

router.get('/me', authenticateWarden, authController.getProfile);
router.post('/logout', authenticateWarden, authController.logout);
router.post('/change-password', authenticateWarden, authController.changePassword);

module.exports = router;
