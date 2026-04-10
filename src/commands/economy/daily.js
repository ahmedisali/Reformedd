const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const BASE_REWARD = 200;
const STREAK_BONUS = 50;
const MAX_STREAK_BONUS = 500;
const ONE_DAY = 86400000;
const TWO_DAYS = 172800000;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('daily')
    .setDescription('Claim your daily coin reward.'),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, last_daily, daily_streak FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    const now = Date.now();
    const lastDaily = profile.last_daily ? new Date(profile.last_daily).getTime() : null;
    const elapsed = lastDaily ? now - lastDaily : null;

    // Already claimed today
    if (elapsed !== null && elapsed < ONE_DAY) {
      const remaining = ONE_DAY - elapsed;
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      return interaction.editReply({
        embeds: [errorEmbed(`You already claimed your daily reward! Come back in **${hours}h ${minutes}m**.`)],
      });
    }

    let streak = profile.daily_streak || 0;

    if (elapsed === null || elapsed >= TWO_DAYS) {
      // First time or streak broken (more than 48h)
      streak = 1;
    } else {
      // Between 24h and 48h — increment streak
      streak += 1;
    }

    const streakBonus = Math.min(STREAK_BONUS * (streak - 1), MAX_STREAK_BONUS);
    const totalReward = BASE_REWARD + streakBonus;

    db.prepare(
      'UPDATE user_profiles SET coins = coins + ?, last_daily = ?, daily_streak = ? WHERE guild_id = ? AND user_id = ?',
    ).run(totalReward, new Date(now).toISOString(), streak, guildId, userId);

    const embed = createEmbed('economy', {
      title: 'Daily Reward Claimed!',
      description: [
        `You received **${totalReward.toLocaleString()} coins**!`,
        streakBonus > 0 ? `Streak bonus: +${streakBonus.toLocaleString()} coins` : null,
        `Current streak: **${streak} day${streak !== 1 ? 's' : ''}**`,
      ].filter(Boolean).join('\n'),
      footer: 'Come back tomorrow to keep your streak!',
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
