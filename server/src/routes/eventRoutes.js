const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, optionalAuth, allowRoles } = require('../middleware/auth');
const { CATEGORIES } = require('../models/Event');
const events = require('../controllers/eventController');
const registrations = require('../controllers/registrationController');
const checkIns = require('../controllers/checkInController');

const router = express.Router();
const organizerOnly = [protect, allowRoles('organizer')];
const idRule = param('id').isMongoId().withMessage('Invalid event ID');

// Rules for creating an event (all fields required) or editing one (all optional).
function eventRules({ partial }) {
  const field = (name) => (partial ? body(name).optional() : body(name));
  return [
    field('title').isString().trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3–100 characters'),
    field('description')
      .isString()
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Description must be 10–2000 characters'),
    field('venue').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Venue must be 2–120 characters'),
    body('category').optional().isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
    field('capacity').isInt({ min: 1, max: 100000 }).withMessage('Capacity must be a whole number from 1 to 100,000').toInt(),
    field('startsAt')
      .isISO8601()
      .withMessage('Start time must be a valid date')
      .bail()
      .custom((value) => partial || new Date(value) > new Date())
      .withMessage('Start time must be in the future'),
    field('endsAt')
      .isISO8601()
      .withMessage('End time must be a valid date')
      .bail()
      .custom((value, { req }) => !req.body.startsAt || new Date(value) > new Date(req.body.startsAt))
      .withMessage('End time must be after the start time'),
  ];
}

// Public
router.get(
  '/',
  [
    query('when').optional().isIn(['upcoming', 'past', 'all']).withMessage('when must be upcoming, past or all'),
    query('category').optional().isIn(CATEGORIES).withMessage('Unknown category'),
    query('q').optional().isString().isLength({ max: 100 }),
  ],
  validate,
  events.listEvents
);

// Organiser dashboard (must be declared before "/:id")
router.get('/mine', organizerOnly, events.myEvents);

router.get('/:id', [idRule], validate, optionalAuth, events.getEvent);

// Organiser: manage events
router.post('/', organizerOnly, eventRules({ partial: false }), validate, events.createEvent);
router.patch('/:id', organizerOnly, [idRule, ...eventRules({ partial: true })], validate, events.updateEvent);
router.post('/:id/cancel', organizerOnly, [idRule], validate, events.cancelEvent);

// Attendee: register / cancel
router.post('/:id/register', protect, [idRule], validate, registrations.registerForEvent);
router.delete('/:id/register', protect, [idRule], validate, registrations.cancelRegistration);

// Organiser: attendees and check-in
router.get(
  '/:id/attendees',
  organizerOnly,
  [idRule, query('filter').optional().isIn(['all', 'checked-in', 'pending'])],
  validate,
  checkIns.listAttendees
);
router.get('/:id/attendees/export', organizerOnly, [idRule], validate, checkIns.exportAttendees);
router.post(
  '/:id/check-in',
  organizerOnly,
  [idRule, body('ticketCode').isString().withMessage('Ticket code is required').trim().notEmpty().withMessage('Ticket code is required')],
  validate,
  checkIns.checkIn
);
router.delete(
  '/:id/check-in/:registrationId',
  organizerOnly,
  [idRule, param('registrationId').isMongoId().withMessage('Invalid registration ID')],
  validate,
  checkIns.undoCheckIn
);

module.exports = router;
