const router = require('express').Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  getUserProfile,
  getAllUsers,
  updateUserRole,
  deleteUser,
  getLeaderboard,
  getBookmarks,
  addBookmark,
  removeBookmark,
} = require('../controllers/userController');

router.use(verifyToken);
router.get('/leaderboard', getLeaderboard);
router.get('/profile', getUserProfile);
router.get('/bookmarks', getBookmarks);
router.post('/bookmarks/:resourceId', addBookmark);
router.delete('/bookmarks/:resourceId', removeBookmark);
router.get('/', getAllUsers);
router.patch('/:id/role', updateUserRole);
router.delete('/:id', deleteUser);

module.exports = router;
