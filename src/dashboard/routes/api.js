const router = require('express').Router();
const { db } = require('../../database/db');

// GET /api/stats — bot statistics
router.get('/stats', (req, res) => {
  const client = req.app.get('client');
  res.json({
    guilds: client.guilds.cache.size,
    users: client.guilds.cache.reduce((a, g) => a + g.memberCount, 0),
    commands: client.commands.size
  });
});

// GET /api/leaderboard/:id — XP leaderboard for a guild (public)
router.get('/leaderboard/:id', (req, res) => {
  const guildId = req.params.id;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 25));
  const offset = (page - 1) * limit;

  const total = db.prepare('SELECT COUNT(*) as count FROM user_profiles WHERE guild_id = ? AND xp > 0').get(guildId);
  const rows = db.prepare(
    'SELECT user_id, xp, level, messages FROM user_profiles WHERE guild_id = ? AND xp > 0 ORDER BY xp DESC LIMIT ? OFFSET ?'
  ).all(guildId, limit, offset);

  res.json({
    guild_id: guildId,
    page,
    total_entries: total.count,
    leaderboard: rows
  });
});

module.exports = router;
