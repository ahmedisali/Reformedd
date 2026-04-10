const { SlashCommandBuilder } = require('discord.js');
const { successEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('Set your AFK status.')
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('The reason for going AFK.'),
    ),

  cooldown: 10,

  async execute(interaction) {
    const reason = interaction.options.getString('reason') || 'AFK';

    db.prepare('INSERT OR REPLACE INTO afk_status (guild_id, user_id, reason) VALUES (?, ?, ?)').run(
      interaction.guild.id,
      interaction.user.id,
      reason,
    );

    await interaction.reply({ embeds: [successEmbed(`You are now AFK: ${reason}`)] });
  },
};
