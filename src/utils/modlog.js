const { EmbedBuilder } = require('discord.js');
const { db, getNextCaseId } = require('../database/db');
const config = require('../../config');
const logger = require('./logger');

const ACTION_COLORS = {
  BAN: 0xed4245,
  UNBAN: 0x2ecc71,
  KICK: 0xe67e22,
  MUTE: 0xfee75c,
  UNMUTE: 0x57f287,
  WARN: 0xf1c40f,
  PURGE: 0x3498db,
  SOFTBAN: 0xe74c3c,
  LOCK: 0x95a5a6,
  UNLOCK: 0x2ecc71,
  AUTOMOD: 0xff6b6b,
  NICK: 0x3498db,
  DEAFEN: 0xe67e22,
  UNDEAFEN: 0x57f287,
  MOVE: 0x3498db,
  MASSBAN: 0xed4245,
  RAIDMODE: 0xff0000,
};

/**
 * Log a moderation action to the mod-log channel and store in the database.
 * @param {import('discord.js').Guild} guild
 * @param {object} opts
 * @param {string} opts.action
 * @param {import('discord.js').User} opts.moderator
 * @param {import('discord.js').User} opts.target
 * @param {string} [opts.reason]
 * @param {string} [opts.duration]
 * @param {Array<{name:string,value:string,inline?:boolean}>} [opts.extraFields]
 * @returns {number|null} case ID
 */
async function sendModLog(guild, { action, moderator, target, reason, duration, extraFields }) {
  // Store in database
  let caseId = null;
  try {
    caseId = getNextCaseId(guild.id);
    db.prepare(
      'INSERT INTO mod_cases (guild_id, case_id, action, user_id, moderator_id, reason, duration) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(guild.id, caseId, action, target.id, moderator.id, reason || null, duration || null);
  } catch (err) {
    logger.error(`Failed to store mod case:`, err.message);
  }

  // Find log channel
  const row = db.prepare('SELECT log_channel FROM guild_config WHERE guild_id = ?').get(guild.id);
  const channelId = row?.log_channel;
  if (!channelId) return caseId;

  const channel = guild.channels.cache.get(channelId);
  if (!channel) return caseId;

  const embed = new EmbedBuilder()
    .setColor(ACTION_COLORS[action] ?? config.botColor)
    .setTitle(`Case #${caseId} | ${action}`)
    .addFields(
      { name: 'Moderator', value: `${moderator} (${moderator.tag})`, inline: true },
      { name: 'Target', value: `${target} (${target.tag})`, inline: true },
      { name: 'Reason', value: reason || 'No reason provided', inline: false }
    )
    .setFooter({ text: `Target ID: ${target.id}` })
    .setTimestamp();

  if (duration) embed.addFields({ name: 'Duration', value: duration, inline: true });
  if (extraFields) embed.addFields(...extraFields);

  try {
    await channel.send({ embeds: [embed] });
  } catch (err) {
    logger.error(`Failed to send mod log in ${guild.name}:`, err.message);
  }

  return caseId;
}

module.exports = { sendModLog };
