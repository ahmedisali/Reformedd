const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wiki')
    .setDescription('Search Wikipedia for an article')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('The topic to search for')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const query = interaction.options.getString('query');

    await interaction.deferReply();

    try {
      const { data } = await axios.get(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`
      );

      if (data.type === 'disambiguation') {
        return interaction.editReply({
          embeds: [errorEmbed(`**${query}** is a disambiguation page. Please be more specific.`)],
        });
      }

      const embed = createEmbed('info', {
        title: data.title,
        description: data.extract || 'No summary available.',
        thumbnail: data.thumbnail?.source || null,
        footer: 'Wikipedia',
      });

      if (data.content_urls?.desktop?.page) {
        embed.setURL(data.content_urls.desktop.page);
      }

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      const msg = err.response?.status === 404
        ? `No Wikipedia article found for **${query}**.`
        : 'Failed to fetch data from Wikipedia. Please try again later.';
      return interaction.editReply({ embeds: [errorEmbed(msg)] });
    }
  },
};
