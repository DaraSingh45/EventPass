const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');

async function register(req, res) {
  const { name, email, password, role } = req.body;

  const exists = await User.exists({ email });
  if (exists) throw new AppError('This email is already registered', 409);

  const user = await User.create({ name, email, password, role });
  res.status(201).json({ token: signToken(user._id), user: user.toPublic() });
}

async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for "no such email" and "wrong password", so the API
  // never reveals which emails have accounts.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  res.json({ token: signToken(user._id), user: user.toPublic() });
}

async function me(req, res) {
  res.json({ user: req.user.toPublic() });
}

module.exports = { register, login, me };
