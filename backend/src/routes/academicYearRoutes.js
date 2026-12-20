const express = require('express');
const academicYearController = require('../controllers/academicYearController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);

router.get('/', academicYearController.listAcademicYears);
router.get('/active', academicYearController.getActiveAcademicYear);
router.post('/', academicYearController.createAcademicYear);
router.put('/:id', academicYearController.updateAcademicYear);
router.patch('/:id/activate', academicYearController.activateAcademicYear);
router.patch('/:id/archive', academicYearController.archiveAcademicYear);

module.exports = router;
