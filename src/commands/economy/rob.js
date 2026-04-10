const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const ROB_COOLDOWN = 14400000; // 4 hours in ms
const SUCCESS_RATE = 0.5;
const STEAL_MIN_PERCENT = 0.1;
const STEAL_MAX_PERCENT = 0.5;
const FINE_MIN = 100;
const FINE_MAX = 300;
const TARGET_MIN_COINS = 100;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rob')
    .setDescription('Attempt to rob another user\'s wallet.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The user to rob.')
        .setRequired(true),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const target = interaction.options.getUser('user');

    // Validation
    if (target.id === userId) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot rob yourself!')] });
    }

    if (target.bot) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot rob a bot!')] });
    }

    // Ensure both profiles exist
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, target.id);

    const robber = db.prepare('SELECT coins, last_rob FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
    const victim = db.prepare('SELECT coins FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, target.id);

    // Cooldown check
    const now = Date.now();
    const lastRob = robber.last_rob ? new Date(robber.last_rob).getTime() : null;
    const elapsed = lastRob ? now - lastRob : null;

    if (elapsed !== null && elapsed < ROB_COOLDOWN) {
      const remaining = ROB_COOLDOWN - elapsed;
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      return interaction.editReply({
        embeds: [errorEmbed(`You need to wait before robbing again! Try in **${hours}h ${minutes}m**.`)],
      });
    }

    // Target must have enough coins
    if ((victim.coins || 0) < TARGET_MIN_COINS) {
      return interaction.editReply({
        embeds: [errorEmbed(`**${target.username}** doesn't have enough coins to rob (minimum ${TARGET_MIN_COINS}).`)],
      });
    }

    const success = Math.random() < SUCCESS_RATE;

    // Update last_rob timestamp regardless of outcome
    db.prepare('UPDATE user_profiles SET last_rob = ? WHERE guild_id = ? AND user_id = ?')
      .run(new Date(now).toISOString(), guildId, userId);

    if (success) {
      const stealPercent = STEAL_MIN_PERCENT + Math.random() * (STEAL_MAX_PERCENT - STEAL_MIN_PERCENT);
      const stolen = Math.floor(victim.coins * stealPercent);

      db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(stolen, guildId, userId);
      db.prepare('UPDATE user_profiles SET coins = coins - ? WHERE guild_id = ? AND user_id = ?').run(stolen, guildId, target.id);

      const embed = createEmbed('economy', {
        title: 'Robbery Successful!',
        description: `You stole **${stolen.toLocaleString()} coins** from **${target.username}**!`,
        footer: 'You can rob again in 4 hours.',
      });

      return interaction.editReply({ embeds: [embed] });
    } else {
      const fine = Math.floor(Math.random() * (FINE_MAX - FINE_MIN + 1)) + FINE_MIN;
      const actualFine = Math.min(fine, robber.coins || 0);

      db.prepare('UPDATE user_profiles SET coins = MAX(0, coins - ?) WHERE guild_id = ? AND user_id = ?').run(fine, guildId, userId);
      db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(actualFine, guildId, target.id);

      const embed = createEmbed('error', {
        title: 'Robbery Failed!',
        description: `You were caught trying to rob **${target.username}** and paid a fine of **${actualFine.toLocaleString()} coins** to them!`,
        footer: 'You can try again in 4 hours.',
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
