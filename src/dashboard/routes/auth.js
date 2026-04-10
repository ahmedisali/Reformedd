const router = require('express').Router();
const passport = require('passport');

// Redirect to Discord OAuth2
router.get('/login', passport.authenticate('discord'));

// OAuth2 callback
router.get('/callback',
  passport.authenticate('discord', { failureRedirect: '/' }),
  (req, res) => {
    res.redirect('/dashboard');
  }
);

// Logout
router.get('/logout', (req, res) => {
  req.logout(() => {
    res.redirect('/');
  });
});

module.exports = router;
