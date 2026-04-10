const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('View your or another member\'s coin balance.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to check the balance of.')
        .setRequired(false),
    ),

  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user') || interaction.user;
    const guildId = interaction.guild.id;
    const userId = user.id;

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, bank FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    const wallet = profile.coins || 0;
    const bank = profile.bank || 0;
    const total = wallet + bank;

    const embed = createEmbed('economy', {
      author: {
        name: `${user.username}'s Balance`,
        iconURL: user.displayAvatarURL({ dynamic: true }),
      },
      thumbnail: user.displayAvatarURL({ dynamic: true, size: 256 }),
      fields: [
        { name: 'Wallet', value: `${wallet.toLocaleString()} coins`, inline: true },
        { name: 'Bank', value: `${bank.toLocaleString()} coins`, inline: true },
        { name: 'Total', value: `${total.toLocaleString()} coins`, inline: true },
      ],
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
