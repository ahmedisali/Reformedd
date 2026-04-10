const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bank')
    .setDescription('Deposit or withdraw coins from the bank.')
    .addSubcommand(sub =>
      sub
        .setName('deposit')
        .setDescription('Deposit coins from your wallet into the bank.')
        .addStringOption(option =>
          option
            .setName('amount')
            .setDescription('The amount to deposit (number or "all").')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('withdraw')
        .setDescription('Withdraw coins from the bank into your wallet.')
        .addStringOption(option =>
          option
            .setName('amount')
            .setDescription('The amount to withdraw (number or "all").')
            .setRequired(true),
        ),
    ),

  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply();

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const amountInput = interaction.options.getString('amount').toLowerCase().trim();

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, bank FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    if (sub === 'deposit') {
      const wallet = profile.coins || 0;
      let amount;

      if (amountInput === 'all') {
        amount = wallet;
      } else {
        amount = parseInt(amountInput, 10);
        if (isNaN(amount) || amount < 1) {
          return interaction.editReply({
            embeds: [errorEmbed('Please enter a valid amount (a positive number or "all").')],
          });
        }
      }

      if (amount === 0) {
        return interaction.editReply({ embeds: [errorEmbed('You have no coins to deposit!')] });
      }

      if (amount > wallet) {
        return interaction.editReply({
          embeds: [errorEmbed(`You don't have enough coins! You only have **${wallet.toLocaleString()} coins** in your wallet.`)],
        });
      }

      db.prepare(
        'UPDATE user_profiles SET coins = coins - ?, bank = bank + ? WHERE guild_id = ? AND user_id = ?',
      ).run(amount, amount, guildId, userId);

      const embed = createEmbed('economy', {
        title: 'Deposit Successful!',
        description: `You deposited **${amount.toLocaleString()} coins** into the bank.`,
        fields: [
          { name: 'Wallet', value: `${(wallet - amount).toLocaleString()} coins`, inline: true },
          { name: 'Bank', value: `${((profile.bank || 0) + amount).toLocaleString()} coins`, inline: true },
        ],
      });

      return interaction.editReply({ embeds: [embed] });

    } else if (sub === 'withdraw') {
      const bank = profile.bank || 0;
      let amount;

      if (amountInput === 'all') {
        amount = bank;
      } else {
        amount = parseInt(amountInput, 10);
        if (isNaN(amount) || amount < 1) {
          return interaction.editReply({
            embeds: [errorEmbed('Please enter a valid amount (a positive number or "all").')],
          });
        }
      }

      if (amount === 0) {
        return interaction.editReply({ embeds: [errorEmbed('You have no coins in the bank to withdraw!')] });
      }

      if (amount > bank) {
        return interaction.editReply({
          embeds: [errorEmbed(`You don't have enough coins in the bank! You only have **${bank.toLocaleString()} coins**.`)],
        });
      }

      db.prepare(
        'UPDATE user_profiles SET coins = coins + ?, bank = bank - ? WHERE guild_id = ? AND user_id = ?',
      ).run(amount, amount, guildId, userId);

      const embed = createEmbed('economy', {
        title: 'Withdrawal Successful!',
        description: `You withdrew **${amount.toLocaleString()} coins** from the bank.`,
        fields: [
          { name: 'Wallet', value: `${((profile.coins || 0) + amount).toLocaleString()} coins`, inline: true },
          { name: 'Bank', value: `${(bank - amount).toLocaleString()} coins`, inline: true },
        ],
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
