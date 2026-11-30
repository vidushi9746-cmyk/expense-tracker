const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { listRecurring, createRecurring, deleteRecurring } = require('../controllers/recurringController');

const router = express.Router();
router.use(protect);
router.get('/', listRecurring);
router.post('/', createRecurring);
router.delete('/:id', deleteRecurring);

module.exports = router;
