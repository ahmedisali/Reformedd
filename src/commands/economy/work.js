const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const WORK_COOLDOWN = 3600000; // 1 hour in ms
const MIN_REWARD = 100;
const MAX_REWARD = 500;

const JOB_DESCRIPTIONS = [
  'You worked as a programmer and fixed some bugs',
  'You mowed lawns around the neighborhood',
  'You delivered packages across town',
  'You worked a shift at the local restaurant',
  'You tutored some students in math',
  'You drove for a rideshare service',
  'You walked dogs at the park',
  'You helped someone move to a new apartment',
  'You fixed a leaky faucet for a neighbor',
  'You did freelance graphic design work',
  'You worked as a cashier at the grocery store',
  'You painted a fence for an elderly couple',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('work')
    .setDescription('Work a job to earn some coins.'),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, last_work FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    const now = Date.now();
    const lastWork = profile.last_work ? new Date(profile.last_work).getTime() : null;
    const elapsed = lastWork ? now - lastWork : null;

    if (elapsed !== null && elapsed < WORK_COOLDOWN) {
      const remaining = WORK_COOLDOWN - elapsed;
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      return interaction.editReply({
        embeds: [errorEmbed(`You are too tired to work again! Rest for **${minutes}m ${seconds}s**.`)],
      });
    }

    const reward = Math.floor(Math.random() * (MAX_REWARD - MIN_REWARD + 1)) + MIN_REWARD;
    const job = JOB_DESCRIPTIONS[Math.floor(Math.random() * JOB_DESCRIPTIONS.length)];

    db.prepare(
      'UPDATE user_profiles SET coins = coins + ?, last_work = ? WHERE guild_id = ? AND user_id = ?',
    ).run(reward, new Date(now).toISOString(), guildId, userId);

    const embed = createEmbed('economy', {
      title: 'Work Complete!',
      description: `${job} and earned **${reward.toLocaleString()} coins**!`,
      footer: 'You can work again in 1 hour.',
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
