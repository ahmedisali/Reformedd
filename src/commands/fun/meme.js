const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meme')
    .setDescription('Fetch a random meme from Reddit.'),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const response = await axios.get('https://www.reddit.com/r/memes/random/.json', {
        headers: { 'User-Agent': 'DiscordBot/1.0' },
      });

      const post = response.data[0]?.data?.children?.[0]?.data;

      if (!post || !post.url) {
        const fallback = createEmbed('default', {
          title: 'Random Meme',
          description: 'Could not fetch meme, try again later.',
          footer: `Requested by ${interaction.user.tag}`,
        });
        return interaction.editReply({ embeds: [fallback] });
      }

      const embed = createEmbed('default', {
        title: post.title,
        image: post.url,
        footer: `👍 ${post.ups} upvotes | u/${post.author}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch {
      const fallback = createEmbed('default', {
        title: 'Random Meme',
        description: 'Could not fetch meme, try again later.',
        footer: `Requested by ${interaction.user.tag}`,
      });
      await interaction.editReply({ embeds: [fallback] });
    }
  },
};
