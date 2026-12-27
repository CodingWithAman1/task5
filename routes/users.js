const express = require('express');
const { Op } = require('sequelize');
const User = require('../models/user');
const { requireActiveUser, clearAuthCookie } = require('../middleware/auth');
const { setFlash } = require('../middleware/flash');
const { formatRelativeTime, formatFullDateTime, formatShortDate, getInitials } = require('../utils/time');

const router = express.Router();

const SORT_COLUMNS = {
  name: 'name',
  email: 'email',
  status: 'status',
  last_login: 'last_login_at'
};

function parseSelectedIds(rawIds) {
  if (!rawIds) {
    return [];
  }
  const values = Array.isArray(rawIds) ? rawIds : [rawIds];
  return values
    .map((id) => Number.parseInt(id, 10))
    .filter((id) => Number.isInteger(id) && id > 0);
}

router.use(requireActiveUser);

router.get('/', async (req, res, next) => {
  const sortKey = Object.prototype.hasOwnProperty.call(SORT_COLUMNS, req.query.sort) ? req.query.sort : 'last_login';
  const sortDir = req.query.dir === 'asc' ? 'asc' : req.query.dir === 'desc' ? 'desc' : sortKey === 'last_login' ? 'desc' : 'asc';
  const column = SORT_COLUMNS[sortKey];
  const directionSql = sortDir.toUpperCase();

  try {
    await req.user.update({ lastActivityAt: new Date() });

    const order =
      sortKey === 'last_login'
        ? [[column, `${directionSql} NULLS LAST`], ['id', 'DESC']]
        : [[column, directionSql], ['id', 'ASC']];

    const users = await User.findAll({ order });
    const stats = {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      unverified: users.filter((u) => u.status === 'unverified').length,
      blocked: users.filter((u) => u.status === 'blocked').length
    };

    res.render('users', {
      title: 'Directory',
      users,
      stats,
      unverifiedCount: stats.unverified,
      sortKey,
      sortDir,
      formatRelativeTime,
      formatFullDateTime,
      formatShortDate,
      getInitials
    });
  } catch (err) {
    next(err);
  }
});

router.post('/block', async (req, res, next) => {
  const ids = parseSelectedIds(req.body.userIds);

  if (ids.length === 0) {
    setFlash(res, 'warning', 'Select at least one user to block.');
    return res.redirect('/users');
  }

  try {
    const [updatedCount] = await User.update(
      { status: 'blocked' },
      { where: { id: { [Op.in]: ids } } }
    );

    if (ids.includes(req.user.id)) {
      clearAuthCookie(res);
      setFlash(res, 'warning', 'You have blocked your own account and were signed out.');
      return res.redirect('/login');
    }

    setFlash(res, 'success', `Blocked ${updatedCount} user${updatedCount === 1 ? '' : 's'}.`);
    res.redirect('/users');
  } catch (err) {
    next(err);
  }
});

router.post('/unblock', async (req, res, next) => {
  const ids = parseSelectedIds(req.body.userIds);

  if (ids.length === 0) {
    setFlash(res, 'warning', 'Select at least one user to unblock.');
    return res.redirect('/users');
  }

  try {
    const [updatedCount] = await User.update(
      { status: 'active' },
      { where: { id: { [Op.in]: ids }, status: 'blocked' } }
    );

    if (updatedCount === 0) {
      setFlash(res, 'info', 'No blocked users were among the selected accounts.');
    } else {
      setFlash(res, 'success', `Unblocked ${updatedCount} user${updatedCount === 1 ? '' : 's'}.`);
    }

    res.redirect('/users');
  } catch (err) {
    next(err);
  }
});

router.post('/delete', async (req, res, next) => {
  const ids = parseSelectedIds(req.body.userIds);

  if (ids.length === 0) {
    setFlash(res, 'warning', 'Select at least one user to delete.');
    return res.redirect('/users');
  }

  try {
    const deletedCount = await User.destroy({
      where: { id: { [Op.in]: ids } }
    });

    if (ids.includes(req.user.id)) {
      clearAuthCookie(res);
      setFlash(res, 'info', 'Your account has been permanently deleted.');
      return res.redirect('/login');
    }

    setFlash(res, 'success', `Deleted ${deletedCount} user${deletedCount === 1 ? '' : 's'}.`);
    res.redirect('/users');
  } catch (err) {
    next(err);
  }
});

router.post('/delete-unverified', async (req, res, next) => {
  try {
    const currentUserWasUnverified = req.user.status === 'unverified';
    const deletedCount = await User.destroy({
      where: { status: 'unverified' }
    });

    if (currentUserWasUnverified) {
      clearAuthCookie(res);
      setFlash(res, 'info', 'Unverified accounts, including yours, have been deleted.');
      return res.redirect('/login');
    }

    if (deletedCount === 0) {
      setFlash(res, 'info', 'There are no unverified users to delete.');
    } else {
      setFlash(res, 'success', `Deleted ${deletedCount} unverified user${deletedCount === 1 ? '' : 's'}.`);
    }

    res.redirect('/users');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
