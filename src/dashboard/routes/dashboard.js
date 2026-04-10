const router = require('express').Router();
const { db } = require('../../database/db');
const { PermissionsBitField } = require('discord.js');

// Auth middleware
function isAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/auth/login');
}

// Check user has MANAGE_GUILD permission and bot is in the guild
function canManage(req, res, next) {
  const client = req.app.get('client');
  const guildId = req.params.id;
  const userGuild = req.user.guilds.find(g => g.id === guildId);

  if (!userGuild) {
    return res.status(403).render('error', { title: 'Forbidden', message: 'You are not in this server.' });
  }

  const perms = new PermissionsBitField(BigInt(userGuild.permissions));
  if (!perms.has(PermissionsBitField.Flags.ManageGuild) && !perms.has(PermissionsBitField.Flags.Administrator)) {
    return res.status(403).render('error', { title: 'Forbidden', message: 'You do not have permission to manage this server.' });
  }

  if (!client.guilds.cache.has(guildId)) {
    return res.status(404).render('error', { title: 'Not Found', message: 'The bot is not in this server.' });
  }

  next();
}

// GET /dashboard — list guilds user can manage
router.get('/', isAuthenticated, (req, res) => {
  const client = req.app.get('client');
  const manageableGuilds = req.user.guilds
    .filter(g => {
      const perms = new PermissionsBitField(BigInt(g.permissions));
      return perms.has(PermissionsBitField.Flags.ManageGuild) || perms.has(PermissionsBitField.Flags.Administrator);
    })
    .map(g => ({
      ...g,
      botIn: client.guilds.cache.has(g.id),
      icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : null
    }));

  res.render('dashboard', { title: 'Dashboard', guilds: manageableGuilds });
});

// GET /dashboard/:id — guild config panel
router.get('/:id', isAuthenticated, canManage, (req, res) => {
  const client = req.app.get('client');
  const guild = client.guilds.cache.get(req.params.id);

  // Ensure guild_config row exists
  const existing = db.prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(req.params.id);
  if (!existing) {
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(req.params.id);
  }
  const config = db.prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(req.params.id);

  const channels = guild.channels.cache
    .filter(c => c.type === 0)
    .sort((a, b) => a.position - b.position)
    .map(c => ({ id: c.id, name: c.name }));

  const roles = guild.roles.cache
    .filter(r => r.id !== guild.id)
    .sort((a, b) => b.position - a.position)
    .map(r => ({ id: r.id, name: r.name, color: r.hexColor }));

  res.render('guild', {
    title: guild.name,
    guild,
    config,
    channels,
    roles,
    success: req.query.success || null,
    error: req.query.error || null
  });
});

// POST /dashboard/:id — save config changes
router.post('/:id', isAuthenticated, canManage, (req, res) => {
  const data = req.body;
  const guildId = req.params.id;

  try {
    // Ensure row exists
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    db.prepare(`
      UPDATE guild_config SET
        log_channel = ?,
        message_log_channel = ?,
        member_log_channel = ?,
        voice_log_channel = ?,
        welcome_channel = ?,
        welcome_message = ?,
        goodbye_channel = ?,
        goodbye_message = ?,
        levelup_channel = ?,
        starboard_channel = ?,
        starboard_threshold = ?,
        autorole_id = ?,
        boost_channel = ?,
        boost_message = ?,
        timezone = ?,
        economy_starting_balance = ?
      WHERE guild_id = ?
    `).run(
      data.log_channel || null,
      data.message_log_channel || null,
      data.member_log_channel || null,
      data.voice_log_channel || null,
      data.welcome_channel || null,
      data.welcome_message || 'Welcome to the server, {user}!',
      data.goodbye_channel || null,
      data.goodbye_message || 'Goodbye, {username}!',
      data.levelup_channel || null,
      data.starboard_channel || null,
      parseInt(data.starboard_threshold) || 3,
      data.autorole_id || null,
      data.boost_channel || null,
      data.boost_message || null,
      data.timezone || 'UTC',
      parseInt(data.economy_starting_balance) || 0,
      guildId
    );

    res.redirect(`/dashboard/${guildId}?success=Settings saved successfully.`);
  } catch (err) {
    res.redirect(`/dashboard/${guildId}?error=Failed to save settings.`);
  }
});

// GET /dashboard/:id/moderation — auto-mod settings
router.get('/:id/moderation', isAuthenticated, canManage, (req, res) => {
  const client = req.app.get('client');
  const guild = client.guilds.cache.get(req.params.id);

  const existing = db.prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(req.params.id);
  if (!existing) {
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(req.params.id);
  }
  const config = db.prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(req.params.id);

  const badWords = db.prepare('SELECT * FROM bad_words WHERE guild_id = ?').all(req.params.id);

  res.render('moderation', {
    title: `${guild.name} - Moderation`,
    guild,
    config,
    badWords,
    success: req.query.success || null,
    error: req.query.error || null
  });
});

// POST /dashboard/:id/moderation — save auto-mod settings
router.post('/:id/moderation', isAuthenticated, canManage, (req, res) => {
  const data = req.body;
  const guildId = req.params.id;

  try {
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    db.prepare(`
      UPDATE guild_config SET
        automod_enabled = ?,
        join_gate_days = ?,
        raid_threshold = ?,
        raid_interval = ?
      WHERE guild_id = ?
    `).run(
      data.automod_enabled ? 1 : 0,
      parseInt(data.join_gate_days) || 0,
      parseInt(data.raid_threshold) || 10,
      parseInt(data.raid_interval) || 10,
      guildId
    );

    // Handle bad words: clear and re-insert
    if (data.bad_words !== undefined) {
      db.prepare('DELETE FROM bad_words WHERE guild_id = ?').run(guildId);
      const words = data.bad_words.split('\n').map(w => w.trim()).filter(Boolean);
      const insert = db.prepare('INSERT OR IGNORE INTO bad_words (guild_id, word) VALUES (?, ?)');
      for (const word of words) {
        insert.run(guildId, word.toLowerCase());
      }
    }

    res.redirect(`/dashboard/${guildId}/moderation?success=Moderation settings saved.`);
  } catch (err) {
    res.redirect(`/dashboard/${guildId}/moderation?error=Failed to save settings.`);
  }
});

// GET /dashboard/:id/warnings — list warnings
router.get('/:id/warnings', isAuthenticated, canManage, (req, res) => {
  const client = req.app.get('client');
  const guild = client.guilds.cache.get(req.params.id);

  const warnings = db.prepare('SELECT * FROM warnings WHERE guild_id = ? ORDER BY created_at DESC').all(req.params.id);

  res.render('warnings', {
    title: `${guild.name} - Warnings`,
    guild,
    warnings,
    success: req.query.success || null,
    error: req.query.error || null
  });
});

// POST /dashboard/:id/warnings/delete — delete a warning
router.post('/:id/warnings/delete', isAuthenticated, canManage, (req, res) => {
  const guildId = req.params.id;
  const warningId = req.body.warning_id;

  try {
    db.prepare('DELETE FROM warnings WHERE id = ? AND guild_id = ?').run(warningId, guildId);
    res.redirect(`/dashboard/${guildId}/warnings?success=Warning deleted.`);
  } catch (err) {
    res.redirect(`/dashboard/${guildId}/warnings?error=Failed to delete warning.`);
  }
});

module.exports = router;
