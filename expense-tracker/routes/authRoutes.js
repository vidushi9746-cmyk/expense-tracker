const express= require('express');
const router = express.Router();
const{ registerUser, loginUser}= require('../controllers/authController');
const { requestPasswordReset, resetPassword, deleteAccount, getCurrentUser } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimit');

const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const registrationLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });
const resetLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });

router.post('/register', registrationLimiter, registerUser);
router.post('/login', loginLimiter, loginUser);
router.post('/forgot-password', resetLimiter, requestPasswordReset);
router.post('/reset-password', resetLimiter, resetPassword);
router.get('/me', protect, getCurrentUser);
router.delete('/me', protect, deleteAccount);

module.exports = router;
