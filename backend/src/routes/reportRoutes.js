const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);
router.get('/', reportController.generateReport);

module.exports = router;
