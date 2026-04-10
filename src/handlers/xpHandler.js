const { db } = require('../database/db');
const { createEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

const XP_COOLDOWN = 60000; // 1 minute
const XP_MIN = 15;
const XP_MAX = 25;

function xpForLevel(level) {
  return 5 * (level * level) + 50 * level + 100;
}

async function handleXp(message) {
  if (message.author.bot || !message.guild) return;

  const guildId = message.guild.id;
  const userId = message.author.id;

  // Ensure profile exists
  db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

  const profile = db.prepare('SELECT * FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

  // Check cooldown
  if (profile.last_xp_at) {
    const lastXp = new Date(profile.last_xp_at).getTime();
    if (Date.now() - lastXp < XP_COOLDOWN) return;
  }

  // Calculate XP with multiplier
  let xpGain = Math.floor(Math.random() * (XP_MAX - XP_MIN + 1)) + XP_MIN;

  // Check role multipliers
  const multipliers = db.prepare('SELECT * FROM xp_multipliers WHERE guild_id = ?').all(guildId);
  for (const mult of multipliers) {
    if (message.member.roles.cache.has(mult.role_id)) {
      xpGain = Math.floor(xpGain * mult.multiplier);
      break; // Only apply highest multiplier
    }
  }

  const newXp = profile.xp + xpGain;
  const newMessages = profile.messages + 1;
  let newLevel = profile.level;

  // Check level up
  while (newXp >= xpForLevel(newLevel)) {
    newLevel++;
  }

  db.prepare('UPDATE user_profiles SET xp = ?, level = ?, messages = ?, last_xp_at = datetime(\'now\') WHERE guild_id = ? AND user_id = ?')
    .run(newXp, newLevel, newMessages, guildId, userId);

  // Level up announcement
  if (newLevel > profile.level) {
    const config = db.prepare('SELECT levelup_channel FROM guild_config WHERE guild_id = ?').get(guildId);
    const channelId = config?.levelup_channel;
    const channel = channelId ? message.guild.channels.cache.get(channelId) : message.channel;

    if (channel) {
      const embed = createEmbed('level', {
        title: 'Level Up!',
        description: `Congratulations ${message.author}! You reached **Level ${newLevel}**!`,
        thumbnail: message.author.displayAvatarURL(),
      });
      await channel.send({ embeds: [embed] }).catch(() => {});
    }

    // Check level roles
    const levelRole = db.prepare('SELECT role_id FROM level_roles WHERE guild_id = ? AND level = ?').get(guildId, newLevel);
    if (levelRole) {
      await message.member.roles.add(levelRole.role_id).catch(() => {});
    }
  }
}

module.exports = { handleXp, xpForLevel };
