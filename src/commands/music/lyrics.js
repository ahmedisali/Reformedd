const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { createEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');

const CHARS_PER_PAGE = 4000;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lyrics')
    .setDescription('Search for song lyrics.')
    .addStringOption((opt) =>
      opt
        .setName('song')
        .setDescription('Song name (defaults to the current track)')
        .setRequired(false),
    ),

  cooldown: 10,

  async execute(interaction) {
    const queue = interaction.client.musicQueues.get(interaction.guild.id);
    const songOption = interaction.options.getString('song');

    let searchTitle = songOption;

    if (!searchTitle) {
      if (!queue || !queue.current) {
        return interaction.reply({
          embeds: [errorEmbed('Nothing is playing and no song name was provided.')],
          ephemeral: true,
        });
      }
      searchTitle = queue.current.title;
    }

    await interaction.deferReply();

    // Clean the title for better search results:
    // remove common YouTube suffixes like (Official Video), [Lyrics], etc.
    const cleaned = searchTitle
      .replace(/\(.*?\)/g, '')
      .replace(/\[.*?\]/g, '')
      .replace(/official\s*(music\s*)?video/gi, '')
      .replace(/lyrics?\s*video/gi, '')
      .replace(/audio/gi, '')
      .replace(/HD|HQ|4K/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    // Split into artist / title if there is a dash separator
    const parts = cleaned.split(/\s*[-\u2013\u2014]\s*/);
    let artist;
    let title;

    if (parts.length >= 2) {
      artist = parts[0].trim();
      title = parts.slice(1).join(' ').trim();
    } else {
      artist = cleaned;
      title = cleaned;
    }

    try {
      const { data } = await axios.get(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
        { timeout: 10000 },
      );

      if (!data.lyrics) {
        return interaction.editReply({
          embeds: [errorEmbed('Lyrics not found.')],
        });
      }

      const lyrics = data.lyrics.trim();

      // Split into pages if lyrics exceed the character limit
      if (lyrics.length <= CHARS_PER_PAGE) {
        const embed = createEmbed('music', {
          title: `Lyrics - ${cleaned}`,
          description: lyrics,
        });
        return interaction.editReply({ embeds: [embed] });
      }

      const pages = [];
      let start = 0;

      while (start < lyrics.length) {
        let end = start + CHARS_PER_PAGE;

        // Try to break at a newline so we don't split mid-line
        if (end < lyrics.length) {
          const lastNewline = lyrics.lastIndexOf('\n', end);
          if (lastNewline > start) {
            end = lastNewline;
          }
        }

        const chunk = lyrics.slice(start, end).trim();
        const pageNum = pages.length + 1;

        pages.push(
          createEmbed('music', {
            title: `Lyrics - ${cleaned}`,
            description: chunk,
            footer: `Page ${pageNum}`,
          }),
        );

        start = end;
      }

      // Update footer with total pages
      pages.forEach((embed, i) => {
        embed.setFooter({ text: `Page ${i + 1} / ${pages.length}` });
      });

      return paginatedEmbed(interaction, pages);
    } catch {
      return interaction.editReply({
        embeds: [errorEmbed('Lyrics not found.')],
      });
    }
  },
};
