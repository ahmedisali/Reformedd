const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('urban')
    .setDescription('Look up a term on Urban Dictionary')
    .addStringOption((opt) =>
      opt
        .setName('term')
        .setDescription('The term to look up')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const term = interaction.options.getString('term');

    await interaction.deferReply();

    try {
      const { data } = await axios.get('https://api.urbandictionary.com/v0/define', {
        params: { term },
      });

      if (!data.list || data.list.length === 0) {
        return interaction.editReply({ embeds: [errorEmbed(`No results found for **${term}**.`)] });
      }

      const entry = data.list[0];
      const definition = entry.definition.length > 1024
        ? entry.definition.substring(0, 1021) + '...'
        : entry.definition;
      const example = entry.example
        ? (entry.example.length > 1024 ? entry.example.substring(0, 1021) + '...' : entry.example)
        : 'No example provided.';

      const embed = createEmbed('info', {
        title: entry.word,
        fields: [
          { name: 'Definition', value: definition, inline: false },
          { name: 'Example', value: example, inline: false },
          { name: 'Thumbs Up', value: entry.thumbs_up?.toLocaleString() ?? '0', inline: true },
          { name: 'Thumbs Down', value: entry.thumbs_down?.toLocaleString() ?? '0', inline: true },
          { name: 'Author', value: entry.author || 'Unknown', inline: true },
        ],
        footer: 'Urban Dictionary',
      });

      return interaction.editReply({ embeds: [embed] });
    } catch {
      return interaction.editReply({ embeds: [errorEmbed('Failed to fetch data from Urban Dictionary. Please try again later.')] });
    }
  },
};
