const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const config = require('../../../config');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('weather')
    .setDescription('Get current weather for a city')
    .addStringOption((opt) =>
      opt
        .setName('city')
        .setDescription('The city to check weather for')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const city = interaction.options.getString('city');

    if (!config.weatherKey) {
      return interaction.reply({ embeds: [errorEmbed('Weather API key is not configured.')], ephemeral: true });
    }

    await interaction.deferReply();

    try {
      const { data } = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
        params: {
          q: city,
          appid: config.weatherKey,
          units: 'metric',
        },
      });

      const iconUrl = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;

      const embed = createEmbed('info', {
        title: `Weather in ${data.name}, ${data.sys.country}`,
        description: data.weather[0].description.charAt(0).toUpperCase() + data.weather[0].description.slice(1),
        thumbnail: iconUrl,
        fields: [
          { name: 'Temperature', value: `${data.main.temp}\u00B0C`, inline: true },
          { name: 'Feels Like', value: `${data.main.feels_like}\u00B0C`, inline: true },
          { name: 'Humidity', value: `${data.main.humidity}%`, inline: true },
          { name: 'Wind', value: `${data.wind.speed} m/s`, inline: true },
        ],
      });

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      const msg = err.response?.status === 404
        ? `City **${city}** not found.`
        : 'Failed to fetch weather data. Please try again later.';
      return interaction.editReply({ embeds: [errorEmbed(msg)] });
    }
  },
};
