const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pay')
    .setDescription('Transfer coins from your wallet to another user.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The user to pay.')
        .setRequired(true),
    )
    .addIntegerOption(option =>
      option
        .setName('amount')
        .setDescription('The amount of coins to pay.')
        .setRequired(true)
        .setMinValue(1),
    ),

  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const target = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');

    if (target.id === userId) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot pay yourself!')] });
    }

    // Ensure both profiles exist
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, target.id);

    const sender = db.prepare('SELECT coins FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    if ((sender.coins || 0) < amount) {
      return interaction.editReply({
        embeds: [errorEmbed(`You don't have enough coins! You only have **${(sender.coins || 0).toLocaleString()} coins** in your wallet.`)],
      });
    }

    db.prepare('UPDATE user_profiles SET coins = coins - ? WHERE guild_id = ? AND user_id = ?').run(amount, guildId, userId);
    db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(amount, guildId, target.id);

    const embed = createEmbed('economy', {
      title: 'Payment Sent!',
      description: `You paid **${amount.toLocaleString()} coins** to **${target.username}**.`,
      fields: [
        { name: 'Your Remaining Balance', value: `${(sender.coins - amount).toLocaleString()} coins`, inline: true },
      ],
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
