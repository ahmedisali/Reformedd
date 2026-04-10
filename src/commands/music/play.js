const { SlashCommandBuilder } = require('discord.js');
const play = require('play-dl');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { MusicQueue } = require('../../utils/musicPlayer');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song from YouTube.')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('YouTube URL or search query')
        .setRequired(true),
    ),

  cooldown: 3,

  async execute(interaction) {
    const member = interaction.member;
    const voiceChannel = member.voice.channel;

    if (!voiceChannel) {
      return interaction.reply({
        embeds: [errorEmbed('You must be in a voice channel to use this command.')],
        ephemeral: true,
      });
    }

    const botMember = interaction.guild.members.me;
    const permissions = voiceChannel.permissionsFor(botMember);
    if (!permissions.has('Connect') || !permissions.has('Speak')) {
      return interaction.reply({
        embeds: [errorEmbed('I need **Connect** and **Speak** permissions in your voice channel.')],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    const query = interaction.options.getString('query');
    let trackInfo;

    try {
      // Determine if query is a URL or search term
      const urlCheck = play.yt_validate(query);

      if (urlCheck === 'video') {
        const info = await play.video_basic_info(query);
        trackInfo = {
          title: info.video_details.title,
          url: info.video_details.url,
          duration: info.video_details.durationRaw,
          requester: interaction.user.tag,
        };
      } else {
        // Search YouTube
        const results = await play.search(query, { limit: 1 });
        if (!results.length) {
          return interaction.editReply({
            embeds: [errorEmbed('No results found for that query.')],
          });
        }

        const video = results[0];
        trackInfo = {
          title: video.title,
          url: video.url,
          duration: video.durationRaw,
          requester: interaction.user.tag,
        };
      }
    } catch (err) {
      return interaction.editReply({
        embeds: [errorEmbed(`Failed to look up track: ${err.message}`)],
      });
    }

    let queue = interaction.client.musicQueues.get(interaction.guild.id);

    if (!queue) {
      queue = new MusicQueue(interaction.guild, interaction.channel, voiceChannel);
      interaction.client.musicQueues.set(interaction.guild.id, queue);

      try {
        await queue.connect();
      } catch (err) {
        interaction.client.musicQueues.delete(interaction.guild.id);
        return interaction.editReply({
          embeds: [errorEmbed(err.message)],
        });
      }
    }

    await queue.addTrack(trackInfo);

    const position = queue.tracks.length;
    const isNowPlaying = queue.current?.url === trackInfo.url && position === 0;

    const embed = createEmbed('music', {
      title: isNowPlaying ? 'Now Playing' : 'Added to Queue',
      description: `[${trackInfo.title}](${trackInfo.url})`,
      fields: [
        { name: 'Duration', value: trackInfo.duration || 'Live', inline: true },
        {
          name: 'Position',
          value: isNowPlaying ? 'Now' : `${position}`,
          inline: true,
        },
        { name: 'Requested by', value: trackInfo.requester, inline: true },
      ],
      footer: `Queue: ${queue.tracks.length} track${queue.tracks.length === 1 ? '' : 's'}`,
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
