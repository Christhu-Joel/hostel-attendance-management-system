const express = require('express');
const studentController = require('../controllers/studentController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);

router.get('/', studentController.listStudents);
router.get('/:id', studentController.getStudentProfile);
router.post('/', studentController.createStudent);
router.put('/:id', studentController.updateStudent);
router.patch('/:id/status', studentController.toggleStatus);
router.post('/:id/room', studentController.assignOrTransferRoom);
router.delete('/:id', studentController.deleteStudent);

module.exports = router;
