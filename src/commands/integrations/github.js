const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('github')
    .setDescription('Look up a GitHub repository or user')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('User/repo (e.g. "facebook/react") or username')
        .setRequired(true)
    ),

  cooldown: 10,

  async execute(interaction) {
    const query = interaction.options.getString('query');

    await interaction.deferReply();

    // Try as repository first
    try {
      const { data } = await axios.get(`https://api.github.com/repos/${query}`, {
        headers: { Accept: 'application/vnd.github.v3+json' },
      });

      const embed = createEmbed('info', {
        title: data.full_name,
        description: data.description || 'No description provided.',
        thumbnail: data.owner.avatar_url,
        fields: [
          { name: 'Stars', value: data.stargazers_count.toLocaleString(), inline: true },
          { name: 'Forks', value: data.forks_count.toLocaleString(), inline: true },
          { name: 'Language', value: data.language || 'N/A', inline: true },
          { name: 'Open Issues', value: data.open_issues_count.toLocaleString(), inline: true },
          { name: 'License', value: data.license?.spdx_id || 'None', inline: true },
          { name: 'Created', value: `<t:${Math.floor(new Date(data.created_at).getTime() / 1000)}:D>`, inline: true },
          { name: 'Last Push', value: `<t:${Math.floor(new Date(data.pushed_at).getTime() / 1000)}:R>`, inline: true },
        ],
        footer: `GitHub Repository`,
      });

      return interaction.editReply({ embeds: [embed] });
    } catch {
      // If repo lookup fails, try as user
    }

    try {
      const { data } = await axios.get(`https://api.github.com/users/${query}`, {
        headers: { Accept: 'application/vnd.github.v3+json' },
      });

      const embed = createEmbed('info', {
        title: data.login,
        description: data.bio || 'No bio provided.',
        thumbnail: data.avatar_url,
        fields: [
          { name: 'Name', value: data.name || 'N/A', inline: true },
          { name: 'Public Repos', value: data.public_repos.toLocaleString(), inline: true },
          { name: 'Followers', value: data.followers.toLocaleString(), inline: true },
          { name: 'Following', value: data.following.toLocaleString(), inline: true },
          { name: 'Company', value: data.company || 'N/A', inline: true },
          { name: 'Location', value: data.location || 'N/A', inline: true },
          { name: 'Created', value: `<t:${Math.floor(new Date(data.created_at).getTime() / 1000)}:D>`, inline: true },
        ],
        footer: `GitHub User`,
      });

      return interaction.editReply({ embeds: [embed] });
    } catch {
      return interaction.editReply({ embeds: [errorEmbed(`Could not find a GitHub repository or user matching **${query}**.`)] });
    }
  },
};
