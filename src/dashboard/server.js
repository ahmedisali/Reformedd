const express = require('express');
const session = require('express-session');
const passport = require('passport');
const { Strategy } = require('passport-discord');
const path = require('path');
const config = require('../../config');
const logger = require('../utils/logger');

function start(client) {
  const app = express();

  // Store client reference for routes
  app.set('client', client);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Middleware
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 86400000 }
  }));

  // Passport Discord OAuth2
  passport.serializeUser((user, done) => done(null, user));
  passport.deserializeUser((user, done) => done(null, user));
  passport.use(new Strategy({
    clientID: config.clientId,
    clientSecret: config.clientSecret,
    callbackURL: `${config.dashboardUrl}/auth/callback`,
    scope: ['identify', 'guilds']
  }, (accessToken, refreshToken, profile, done) => done(null, profile)));

  app.use(passport.initialize());
  app.use(passport.session());

  // Make user and client available in all templates
  app.use((req, res, next) => {
    res.locals.user = req.user || null;
    res.locals.client = client;
    next();
  });

  // Routes
  app.use('/', require('./routes/index'));
  app.use('/auth', require('./routes/auth'));
  app.use('/dashboard', require('./routes/dashboard'));
  app.use('/api', require('./routes/api'));

  app.listen(config.dashboardPort, () => {
    logger.info(`Dashboard running at ${config.dashboardUrl}`);
  });
}

module.exports = { start };
