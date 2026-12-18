const express = require('express');
const { body } = require('express-validator');
const { rateLimit } = require('express-rate-limit');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { register, login, me } = require('../controllers/authController');
const { env } = require('../config/env');

const router = express.Router();

// Slows down password guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

const emailRule = body('email')
  .trim()
  .isEmail()
  .withMessage('Enter a valid email address')
  .toLowerCase();

router.post(
  '/register',
  authLimiter,
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Name is required')
      .isLength({ max: 60 })
      .withMessage('Name must be 60 characters or fewer'),
    emailRule,
    body('password')
      .isString()
      .isLength({ min: 8, max: 72 })
      .withMessage('Password must be 8–72 characters'),
    body('role')
      .optional()
      .isIn(['attendee', 'organizer'])
      .withMessage('Role must be attendee or organizer'),
  ],
  validate,
  register
);

router.post(
  '/login',
  authLimiter,
  [emailRule, body('password').isString().notEmpty().withMessage('Password is required')],
  validate,
  login
);

router.get('/me', protect, me);

module.exports = router;
