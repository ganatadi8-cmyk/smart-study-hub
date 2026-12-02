const router = require('express').Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  getPlannerItems,
  createPlannerItem,
  updatePlannerItem,
  deletePlannerItem,
} = require('../controllers/plannerController');

router.use(verifyToken);
router.get('/', getPlannerItems);
router.post('/', createPlannerItem);
router.patch('/:id', updatePlannerItem);
router.delete('/:id', deletePlannerItem);

module.exports = router;
