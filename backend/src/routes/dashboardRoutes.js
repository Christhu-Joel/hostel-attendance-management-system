const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);
router.get('/', dashboardController.getDashboard);

module.exports = router;
