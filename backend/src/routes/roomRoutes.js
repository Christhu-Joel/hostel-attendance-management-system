const express = require('express');
const roomController = require('../controllers/roomController');
const { authenticateWarden } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateWarden);

router.get('/', roomController.listRooms);
router.get('/:id', roomController.getRoomDetails);
router.post('/', roomController.createRoom);
router.put('/:id', roomController.updateRoom);
router.delete('/:id', roomController.deleteRoom);

router.post('/:id/assign', roomController.assignStudent);
router.post('/transfer', roomController.transferStudent);
router.post('/unassign', roomController.unassignStudent);

module.exports = router;
