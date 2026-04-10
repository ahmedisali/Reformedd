const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');

const TRACKS_PER_PAGE = 10;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Show the current music queue.')
    .addIntegerOption((opt) =>
      opt
        .setName('page')
        .setDescription('Page number to display')
        .setMinValue(1)
        .setRequired(false),
    ),

  cooldown: 5,

  async execute(interaction) {
    const queue = interaction.client.musicQueues.get(interaction.guild.id);

    if (!queue || !queue.current) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is currently playing.')],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    const tracks = queue.tracks;
    const totalPages = Math.max(1, Math.ceil(tracks.length / TRACKS_PER_PAGE));

    const nowPlayingLine =
      `**Now Playing:** [${queue.current.title}](${queue.current.url}) ` +
      `\`${queue.current.duration || 'Live'}\` — requested by ${queue.current.requester}`;

    // Build one embed per page
    const pages = [];

    if (tracks.length === 0) {
      // Single page with only the now-playing info
      pages.push(
        createEmbed('music', {
          title: 'Music Queue',
          description: `${nowPlayingLine}\n\nNo upcoming tracks.`,
          footer: `Page 1 / 1 | Loop: ${queue.loop}`,
        }),
      );
    } else {
      for (let i = 0; i < totalPages; i++) {
        const start = i * TRACKS_PER_PAGE;
        const pageTracks = tracks.slice(start, start + TRACKS_PER_PAGE);

        const lines = pageTracks.map(
          (t, idx) =>
            `**${start + idx + 1}.** [${t.title}](${t.url}) \`${t.duration || 'Live'}\` — ${t.requester}`,
        );

        const description = `${nowPlayingLine}\n\n**Up Next:**\n${lines.join('\n')}`;

        pages.push(
          createEmbed('music', {
            title: 'Music Queue',
            description,
            footer: `Page ${i + 1} / ${totalPages} | ${tracks.length} track${tracks.length === 1 ? '' : 's'} in queue | Loop: ${queue.loop}`,
          }),
        );
      }
    }

    // If a specific page was requested, show just that page
    const requestedPage = interaction.options.getInteger('page');

    if (requestedPage) {
      const idx = Math.min(requestedPage, totalPages) - 1;
      return interaction.editReply({ embeds: [pages[idx]] });
    }

    return paginatedEmbed(interaction, pages);
  },
};
