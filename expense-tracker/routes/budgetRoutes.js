const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { getBudgets, saveBudget, deleteBudget } = require('../controllers/budgetController');

const router = express.Router();
router.use(protect);
router.get('/', getBudgets);
router.put('/', saveBudget);
router.delete('/:id', deleteBudget);

module.exports = router;
