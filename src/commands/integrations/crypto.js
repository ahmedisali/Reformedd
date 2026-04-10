const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('crypto')
    .setDescription('Get current cryptocurrency price and stats')
    .addStringOption((opt) =>
      opt
        .setName('symbol')
        .setDescription('The coin ID (e.g. bitcoin, ethereum, dogecoin)')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const symbol = interaction.options.getString('symbol').toLowerCase();

    await interaction.deferReply();

    try {
      const { data } = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
        params: {
          ids: symbol,
          vs_currencies: 'usd',
          include_24hr_change: true,
          include_market_cap: true,
        },
      });

      const coin = data[symbol];
      if (!coin) {
        return interaction.editReply({ embeds: [errorEmbed(`Coin **${symbol}** not found. Use the CoinGecko ID (e.g. bitcoin, ethereum).`)] });
      }

      const change = coin.usd_24h_change;
      const changeStr = change !== null && change !== undefined
        ? `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`
        : 'N/A';
      const marketCap = coin.usd_market_cap
        ? `$${coin.usd_market_cap.toLocaleString()}`
        : 'N/A';

      const embed = createEmbed('info', {
        title: symbol.charAt(0).toUpperCase() + symbol.slice(1),
        fields: [
          { name: 'Price', value: `$${coin.usd.toLocaleString()}`, inline: true },
          { name: '24h Change', value: changeStr, inline: true },
          { name: 'Market Cap', value: marketCap, inline: true },
        ],
        footer: 'Data from CoinGecko',
      });

      return interaction.editReply({ embeds: [embed] });
    } catch {
      return interaction.editReply({ embeds: [errorEmbed('Failed to fetch cryptocurrency data. Please try again later.')] });
    }
  },
};
