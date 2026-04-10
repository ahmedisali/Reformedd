const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const WEEKLY_REWARD = 1000;
const WEEKLY_COOLDOWN = 604800000; // 7 days in ms

module.exports = {
  data: new SlashCommandBuilder()
    .setName('weekly')
    .setDescription('Claim your weekly coin reward.'),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, last_weekly FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    const now = Date.now();
    const lastWeekly = profile.last_weekly ? new Date(profile.last_weekly).getTime() : null;
    const elapsed = lastWeekly ? now - lastWeekly : null;

    if (elapsed !== null && elapsed < WEEKLY_COOLDOWN) {
      const remaining = WEEKLY_COOLDOWN - elapsed;
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      return interaction.editReply({
        embeds: [errorEmbed(`You already claimed your weekly reward! Come back in **${days}d ${hours}h ${minutes}m**.`)],
      });
    }

    db.prepare(
      'UPDATE user_profiles SET coins = coins + ?, last_weekly = ? WHERE guild_id = ? AND user_id = ?',
    ).run(WEEKLY_REWARD, new Date(now).toISOString(), guildId, userId);

    const embed = createEmbed('economy', {
      title: 'Weekly Reward Claimed!',
      description: `You received **${WEEKLY_REWARD.toLocaleString()} coins**!`,
      footer: 'Come back next week for another reward!',
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
