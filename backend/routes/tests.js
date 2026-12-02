const express = require('express');
const router = express.Router();
const { verifyToken, requireRoles } = require('../middleware/authMiddleware');
const { getTests, createTest, deleteTest, submitTest } = require('../controllers/testController');

router.get('/', getTests);
router.post('/', verifyToken, requireRoles('Faculty', 'Admin'), createTest);
router.delete('/:testId', verifyToken, requireRoles('Faculty', 'Admin'), deleteTest);
router.post('/:testId/submit', verifyToken, requireRoles('Student'), submitTest);

module.exports = router;
