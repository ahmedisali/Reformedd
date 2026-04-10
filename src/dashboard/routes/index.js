const router = require('express').Router();

router.get('/', (req, res) => {
  const client = req.app.get('client');
  const stats = {
    guilds: client.guilds.cache.size,
    users: client.guilds.cache.reduce((a, g) => a + g.memberCount, 0),
    commands: client.commands.size
  };
  res.render('index', { title: 'Home', stats });
});

module.exports = router;
