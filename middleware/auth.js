const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { setFlash } = require('./flash');

const COOKIE_NAME = 'auth_token';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-secret-change-in-production';
}

function setAuthCookie(res, userId, rememberMe) {
  const token = jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: rememberMe ? '30d' : '1d'
  });

  const publicUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '';
  const options = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && publicUrl.startsWith('https://')
  };

  if (rememberMe) {
    options.maxAge = 30 * 24 * 60 * 60 * 1000;
  }

  res.cookie(COOKIE_NAME, token, options);
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

async function requireActiveUser(req, res, next) {
  const token = req.cookies[COOKIE_NAME];

  if (!token) {
    return res.redirect('/login');
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch (err) {
    clearAuthCookie(res);
    setFlash(res, 'warning', 'Your session has expired. Please sign in again.');
    return res.redirect('/login');
  }

  try {
    const user = await User.findByPk(payload.id);

    if (!user) {
      clearAuthCookie(res);
      setFlash(res, 'danger', 'Your account has been deleted.');
      return res.redirect('/login');
    }

    if (user.status === 'blocked') {
      clearAuthCookie(res);
      setFlash(res, 'danger', 'Your account has been blocked.');
      return res.redirect('/login');
    }

    req.user = user;
    res.locals.currentUser = user;
    res.locals.currentUserInitials = user.name
      ? user.name
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0].toUpperCase())
          .join('')
      : '?';
    next();
  } catch (err) {
    next(err);
  }
}

async function redirectIfAuthenticated(req, res, next) {
  const token = req.cookies[COOKIE_NAME];

  if (!token) {
    return next();
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findByPk(payload.id);

    if (user && user.status !== 'blocked') {
      return res.redirect('/users');
    }

    clearAuthCookie(res);
  } catch (err) {
    clearAuthCookie(res);
  }

  next();
}

module.exports = {
  COOKIE_NAME,
  setAuthCookie,
  clearAuthCookie,
  requireActiveUser,
  redirectIfAuthenticated
};
