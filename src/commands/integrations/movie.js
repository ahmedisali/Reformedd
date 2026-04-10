const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const config = require('../../../config');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('movie')
    .setDescription('Look up a movie on OMDB')
    .addStringOption((opt) =>
      opt
        .setName('title')
        .setDescription('The movie title to search for')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const title = interaction.options.getString('title');

    if (!config.omdbKey) {
      return interaction.reply({ embeds: [errorEmbed('OMDB API key is not configured.')], ephemeral: true });
    }

    await interaction.deferReply();

    try {
      const { data } = await axios.get('https://www.omdbapi.com/', {
        params: {
          t: title,
          apikey: config.omdbKey,
        },
      });

      if (data.Response === 'False') {
        return interaction.editReply({ embeds: [errorEmbed(data.Error || `Movie **${title}** not found.`)] });
      }

      const embed = createEmbed('info', {
        title: `${data.Title} (${data.Year})`,
        description: data.Plot || 'No plot available.',
        thumbnail: data.Poster !== 'N/A' ? data.Poster : null,
        fields: [
          { name: 'Rated', value: data.Rated || 'N/A', inline: true },
          { name: 'Runtime', value: data.Runtime || 'N/A', inline: true },
          { name: 'Genre', value: data.Genre || 'N/A', inline: true },
          { name: 'Director', value: data.Director || 'N/A', inline: true },
          { name: 'Actors', value: data.Actors || 'N/A', inline: true },
          { name: 'IMDB Rating', value: data.imdbRating || 'N/A', inline: true },
          { name: 'Box Office', value: data.BoxOffice || 'N/A', inline: true },
        ],
        footer: 'OMDB',
      });

      return interaction.editReply({ embeds: [embed] });
    } catch {
      return interaction.editReply({ embeds: [errorEmbed('Failed to fetch movie data. Please try again later.')] });
    }
  },
};
