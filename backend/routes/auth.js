const router = require('express').Router();
const { verifyToken } = require('../middleware/authMiddleware');
const { signup, login, logout } = require('../controllers/authController');

router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', verifyToken, logout);

module.exports = router;
