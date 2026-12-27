const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { setAuthCookie, clearAuthCookie, redirectIfAuthenticated } = require('../middleware/auth');
const { setFlash } = require('../middleware/flash');
const { sendVerificationEmail } = require('../utils/mailer');

const router = express.Router();

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getBaseUrl(req) {
  const configuredUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host')}`;
}

function isUniqueConstraintError(err) {
  return (
    err.name === 'SequelizeUniqueConstraintError' ||
    (err.original && err.original.code === '23505') ||
    (err.parent && err.parent.code === '23505')
  );
}

router.get('/login', redirectIfAuthenticated, (req, res) => {
  res.render('login', {
    title: 'Sign In',
    email: ''
  });
});

router.post('/login', async (req, res, next) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const rememberMe = req.body.rememberMe === 'on';

  if (!email || !password) {
    return res.status(400).render('login', {
      title: 'Sign In',
      email,
      flash: { type: 'danger', message: 'Please enter both email and password.' }
    });
  }

  try {
    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(401).render('login', {
        title: 'Sign In',
        email,
        flash: { type: 'danger', message: 'Invalid email or password.' }
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).render('login', {
        title: 'Sign In',
        email,
        flash: { type: 'danger', message: 'Invalid email or password.' }
      });
    }

    if (user.status === 'blocked') {
      return res.status(403).render('login', {
        title: 'Sign In',
        email,
        flash: { type: 'danger', message: 'Your account is blocked and cannot sign in.' }
      });
    }

    const now = new Date();
    await user.update({ lastLoginAt: now, lastActivityAt: now });

    setAuthCookie(res, user.id, rememberMe);
    return res.redirect('/users');
  } catch (err) {
    next(err);
  }
});

router.get('/register', redirectIfAuthenticated, (req, res) => {
  res.render('register', {
    title: 'Sign Up',
    form: { name: '', email: '', position: '' }
  });
});

router.post('/register', async (req, res, next) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const position = (req.body.position || '').trim();
  const password = req.body.password || '';
  const form = { name, email, position };

  if (!name) {
    return res.status(400).render('register', {
      title: 'Sign Up',
      form,
      flash: { type: 'danger', message: 'Name is required.' }
    });
  }

  if (!email || !isValidEmail(email)) {
    return res.status(400).render('register', {
      title: 'Sign Up',
      form,
      flash: { type: 'danger', message: 'Please enter a valid email address.' }
    });
  }

  if (password.length === 0) {
    return res.status(400).render('register', {
      title: 'Sign Up',
      form,
      flash: { type: 'danger', message: 'Password cannot be empty.' }
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const now = new Date();

    const user = await User.create({
      name,
      email,
      position,
      passwordHash,
      status: 'unverified',
      verificationToken,
      lastLoginAt: now,
      lastActivityAt: now
    });

    const baseUrl = getBaseUrl(req);
    setImmediate(() => {
      sendVerificationEmail(user.email, user.name, verificationToken, baseUrl).catch((err) => {
        console.error('Failed to send verification email:', err.message);
      });
    });

    setAuthCookie(res, user.id, false);
    setFlash(res, 'success', 'Registration successful. A confirmation email is being sent to your address.');
    return res.redirect('/users');
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return res.status(409).render('register', {
        title: 'Sign Up',
        form,
        flash: { type: 'danger', message: 'An account with this email already exists.' }
      });
    }
    next(err);
  }
});

router.get('/verify-email', async (req, res, next) => {
  const token = (req.query.token || '').trim();

  if (!token) {
    setFlash(res, 'danger', 'Invalid confirmation link.');
    return res.redirect('/login');
  }

  try {
    const user = await User.findOne({ where: { verificationToken: token } });

    if (!user) {
      setFlash(res, 'danger', 'Confirmation link is invalid or has already been used.');
      return res.redirect('/login');
    }

    if (user.status === 'blocked') {
      await user.update({ verificationToken: null });
      setFlash(res, 'warning', 'This account is blocked and remains blocked.');
      return res.redirect('/login');
    }

    await user.update({ status: 'active', verificationToken: null });

    if (req.cookies.auth_token) {
      setFlash(res, 'success', 'Your email has been confirmed. Account status is now active.');
      return res.redirect('/users');
    }

    setFlash(res, 'success', 'Your email has been confirmed. You can now sign in.');
    return res.redirect('/login');
  } catch (err) {
    next(err);
  }
});

router.get('/forgot-password', (req, res) => {
  res.render('forgot-password', {
    title: 'Forgot Password'
  });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  setFlash(res, 'info', 'You have been signed out.');
  res.redirect('/login');
});

module.exports = router;
