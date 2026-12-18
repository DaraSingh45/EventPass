const express = require('express');
const { param } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { myTickets, getTicket } = require('../controllers/registrationController');

const router = express.Router();

router.use(protect);
router.get('/', myTickets);
router.get('/:id', [param('id').isMongoId().withMessage('Invalid ticket ID')], validate, getTicket);

module.exports = router;
