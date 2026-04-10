const { db } = require('../database/db');
const logger = require('./logger');

/** Join tracker: guildId -> { timestamps: number[], lockdownActive: boolean } */
const joinTracker = new Map();

/**
 * Track a member join and check if it constitutes a raid.
 * @param {import('discord.js').GuildMember} member
 * @returns {{ isRaid: boolean, joinCount: number }}
 */
function trackJoin(member) {
  const guildId = member.guild.id;
  const config = db.prepare('SELECT raid_threshold, raid_interval FROM guild_config WHERE guild_id = ?').get(guildId);
  const threshold = config?.raid_threshold || 10;
  const interval = (config?.raid_interval || 10) * 1000;

  if (!joinTracker.has(guildId)) {
    joinTracker.set(guildId, { timestamps: [], lockdownActive: false });
  }

  const data = joinTracker.get(guildId);
  const now = Date.now();

  // Prune old timestamps
  data.timestamps = data.timestamps.filter((t) => now - t < interval);
  data.timestamps.push(now);

  if (data.timestamps.length >= threshold && !data.lockdownActive) {
    data.lockdownActive = true;
    return { isRaid: true, joinCount: data.timestamps.length };
  }

  return { isRaid: false, joinCount: data.timestamps.length };
}

/**
 * Lock down a guild — deny SendMessages for @everyone in all text channels.
 * @param {import('discord.js').Guild} guild
 * @param {string} reason
 */
async function lockdownGuild(guild, reason) {
  const channels = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread());
  const everyone = guild.roles.everyone;

  for (const [, channel] of channels) {
    await channel.permissionOverwrites
      .edit(everyone, { SendMessages: false }, { reason })
      .catch(() => {});
  }

  logger.warn(`Raid lockdown activated in ${guild.name}: ${reason}`);

  const data = joinTracker.get(guild.id);
  if (data) data.lockdownActive = true;
}

/**
 * Lift lockdown — reset SendMessages for @everyone in all text channels.
 * @param {import('discord.js').Guild} guild
 */
async function unlockGuild(guild) {
  const channels = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread());
  const everyone = guild.roles.everyone;

  for (const [, channel] of channels) {
    await channel.permissionOverwrites
      .edit(everyone, { SendMessages: null }, { reason: 'Raid lockdown lifted' })
      .catch(() => {});
  }

  logger.info(`Raid lockdown lifted in ${guild.name}`);

  const data = joinTracker.get(guild.id);
  if (data) data.lockdownActive = false;
}

module.exports = { trackJoin, lockdownGuild, unlockGuild };
