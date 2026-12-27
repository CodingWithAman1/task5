const FLASH_COOKIE = 'app_flash';

function setFlash(res, type, message) {
  const value = JSON.stringify({ type, message });
  res.cookie(FLASH_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 1000
  });
}

function flashMiddleware(req, res, next) {
  res.locals.flash = null;

  const raw = req.cookies[FLASH_COOKIE];
  if (raw) {
    res.clearCookie(FLASH_COOKIE);
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.message) {
        res.locals.flash = parsed;
      }
    } catch (err) {
      res.locals.flash = null;
    }
  }

  next();
}

module.exports = { setFlash, flashMiddleware };
