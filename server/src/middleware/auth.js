const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function userFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Your session has expired. Please log in again.', 401);
  }
  const user = await User.findById(payload.id);
  if (!user) throw new AppError('This account no longer exists', 401);
  return user;
}

// Route requires a logged-in user -> sets req.user
async function protect(req, res, next) {
  const token = readToken(req);
  if (!token) throw new AppError('Please log in to continue', 401);
  req.user = await userFromToken(token);
  next();
}

// Route works for guests too, but knows who you are if you are logged in
// (e.g. event page shows "You're registered").
async function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = await userFromToken(token);
    } catch {
      req.user = null; // a bad token on a public page shouldn't block the page
    }
  }
  next();
}

// Use after protect: allowRoles('organizer')
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to do this', 403);
    }
    next();
  };
}

function signToken(userId) {
  return jwt.sign({ id: userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = { protect, optionalAuth, allowRoles, signToken };
