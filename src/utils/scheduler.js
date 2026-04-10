const cron = require('node-cron');
const { db } = require('../database/db');
const logger = require('./logger');

/** Active cron jobs: scheduleId -> CronTask */
const activeJobs = new Map();

/** @type {import('discord.js').Client} */
let botClient;

/**
 * Start the scheduler — loads scheduled messages, checks reminders/temp actions/giveaways.
 * @param {import('discord.js').Client} client
 */
function startScheduler(client) {
  botClient = client;

  // Load existing scheduled messages
  const schedules = db.prepare('SELECT * FROM schedules WHERE active = 1').all();
  for (const s of schedules) {
    registerCron(s);
  }
  logger.info(`Scheduler: loaded ${schedules.length} scheduled messages`);

  // Check reminders every 30s
  setInterval(() => processReminders(), 30_000);

  // Check temp actions every 30s
  setInterval(() => processTempActions(), 30_000);

  // Check giveaways every 30s
  setInterval(() => processGiveaways(), 30_000);
}

/**
 * Register a cron job for a schedule row.
 * @param {object} schedule
 */
function registerCron(schedule) {
  if (!cron.validate(schedule.cron_expression)) {
    logger.warn(`Invalid cron expression for schedule ${schedule.id}: ${schedule.cron_expression}`);
    return;
  }

  const task = cron.schedule(schedule.cron_expression, async () => {
    try {
      const channel = await botClient.channels.fetch(schedule.channel_id).catch(() => null);
      if (channel) {
        await channel.send(schedule.message);
      }
    } catch (err) {
      logger.error(`Scheduler: failed to send schedule ${schedule.id}:`, err.message);
    }
  });

  activeJobs.set(schedule.id, task);
}

/**
 * Add a new scheduled message.
 * @returns {number} the schedule ID
 */
function addSchedule(guildId, channelId, cronExpr, message, createdBy) {
  const result = db
    .prepare('INSERT INTO schedules (guild_id, channel_id, cron_expression, message, created_by) VALUES (?, ?, ?, ?, ?)')
    .run(guildId, channelId, cronExpr, message, createdBy);

  const schedule = db.prepare('SELECT * FROM schedules WHERE id = ?').get(result.lastInsertRowid);
  registerCron(schedule);
  return schedule.id;
}

/**
 * Remove a scheduled message.
 */
function removeSchedule(id) {
  const job = activeJobs.get(id);
  if (job) {
    job.stop();
    activeJobs.delete(id);
  }
  db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
}

/** Process due reminders — send DM and delete. */
async function processReminders() {
  const now = new Date().toISOString();
  const due = db.prepare('SELECT * FROM reminders WHERE remind_at <= ?').all(now);

  for (const reminder of due) {
    try {
      const user = await botClient.users.fetch(reminder.user_id).catch(() => null);
      if (user) {
        await user.send(`⏰ **Reminder:** ${reminder.message}`).catch(() => {});
      }
    } catch {
      // ignore
    }
    db.prepare('DELETE FROM reminders WHERE id = ?').run(reminder.id);
  }
}

/** Process expired temp actions — unban, unmute, remove roles. */
async function processTempActions() {
  const now = new Date().toISOString();
  const expired = db.prepare('SELECT * FROM temp_actions WHERE expires_at <= ?').all(now);

  for (const action of expired) {
    try {
      const guild = await botClient.guilds.fetch(action.guild_id).catch(() => null);
      if (!guild) continue;

      if (action.action === 'ban') {
        await guild.bans.remove(action.user_id, 'Temp ban expired').catch(() => {});
      } else if (action.action === 'mute') {
        const member = await guild.members.fetch(action.user_id).catch(() => null);
        if (member) await member.timeout(null, 'Temp mute expired').catch(() => {});
      } else if (action.action === 'role' && action.role_id) {
        const member = await guild.members.fetch(action.user_id).catch(() => null);
        if (member) await member.roles.remove(action.role_id, 'Temp role expired').catch(() => {});
      }
    } catch {
      // ignore
    }
    db.prepare('DELETE FROM temp_actions WHERE id = ?').run(action.id);
  }
}

/** Process ended giveaways. */
async function processGiveaways() {
  const now = new Date().toISOString();
  const ended = db.prepare('SELECT * FROM giveaways WHERE ended = 0 AND ends_at <= ?').all(now);

  for (const giveaway of ended) {
    try {
      const entries = db
        .prepare('SELECT user_id FROM giveaway_entries WHERE giveaway_id = ?')
        .all(giveaway.id)
        .map((r) => r.user_id);

      const winnerCount = Math.min(giveaway.winners, entries.length);
      const winners = [];
      const pool = [...entries];
      for (let i = 0; i < winnerCount; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        winners.push(pool.splice(idx, 1)[0]);
      }

      const channel = await botClient.channels.fetch(giveaway.channel_id).catch(() => null);
      if (channel) {
        const winnerMentions = winners.length
          ? winners.map((id) => `<@${id}>`).join(', ')
          : 'No entries';
        await channel.send(`🎉 **Giveaway ended!** Prize: **${giveaway.prize}**\nWinners: ${winnerMentions}`);
      }

      db.prepare('UPDATE giveaways SET ended = 1 WHERE id = ?').run(giveaway.id);
    } catch (err) {
      logger.error(`Scheduler: failed to process giveaway ${giveaway.id}:`, err.message);
    }
  }
}

module.exports = { startScheduler, addSchedule, removeSchedule };
