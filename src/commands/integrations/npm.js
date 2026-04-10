const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('npm')
    .setDescription('Look up an npm package')
    .addStringOption((opt) =>
      opt
        .setName('package')
        .setDescription('The package name to look up')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const pkg = interaction.options.getString('package');

    await interaction.deferReply();

    try {
      const { data } = await axios.get(`https://registry.npmjs.org/${encodeURIComponent(pkg)}`);

      const latest = data['dist-tags']?.latest;
      const latestInfo = latest ? data.versions?.[latest] : null;

      // Fetch weekly downloads
      let downloads = 'N/A';
      try {
        const dlRes = await axios.get(`https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(pkg)}`);
        downloads = dlRes.data.downloads?.toLocaleString() ?? 'N/A';
      } catch {
        // ignore download fetch errors
      }

      const author = typeof data.author === 'string'
        ? data.author
        : data.author?.name || latestInfo?.author?.name || 'Unknown';

      const keywords = (data.keywords || []).slice(0, 5).join(', ') || 'None';

      const embed = createEmbed('info', {
        title: data.name,
        description: data.description || 'No description provided.',
        fields: [
          { name: 'Version', value: latest || 'Unknown', inline: true },
          { name: 'Author', value: author, inline: true },
          { name: 'License', value: data.license || latestInfo?.license || 'N/A', inline: true },
          { name: 'Weekly Downloads', value: downloads, inline: true },
          { name: 'Homepage', value: data.homepage ? `[Link](${data.homepage})` : 'N/A', inline: true },
          { name: 'Keywords', value: keywords, inline: false },
        ],
        footer: 'npm Registry',
      });

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      const msg = err.response?.status === 404
        ? `Package **${pkg}** not found on npm.`
        : 'Failed to fetch package data. Please try again later.';
      return interaction.editReply({ embeds: [errorEmbed(msg)] });
    }
  },
};
