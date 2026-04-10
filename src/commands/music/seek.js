const { SlashCommandBuilder } = require('discord.js');
const play = require('play-dl');
const { createAudioResource } = require('@discordjs/voice');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

/**
 * Parse a timestamp string into seconds.
 * Accepts "1:30" (mm:ss), "1:02:30" (hh:mm:ss), or plain seconds "90".
 * @param {string} input
 * @returns {number|null}
 */
function parseTimestamp(input) {
  const trimmed = input.trim();

  // Plain number of seconds
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  // mm:ss or hh:mm:ss
  const parts = trimmed.split(':').map(Number);
  if (parts.some(isNaN)) return null;

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  return null;
}

/**
 * Format seconds into mm:ss.
 * @param {number} secs
 * @returns {string}
 */
function formatSeconds(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('seek')
    .setDescription('Seek to a specific timestamp in the current track.')
    .addStringOption((opt) =>
      opt
        .setName('timestamp')
        .setDescription('Timestamp to seek to (e.g. "1:30" or "90")')
        .setRequired(true),
    ),

  cooldown: 5,

  async execute(interaction) {
    const queue = interaction.client.musicQueues.get(interaction.guild.id);
    if (!queue) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is playing right now.')],
        ephemeral: true,
      });
    }

    const vc = interaction.member.voice.channel;
    if (!vc || vc.id !== queue.voiceChannel.id) {
      return interaction.reply({
        embeds: [errorEmbed('You must be in the same voice channel.')],
        ephemeral: true,
      });
    }

    if (!queue.current) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is playing right now.')],
        ephemeral: true,
      });
    }

    const input = interaction.options.getString('timestamp');
    const seconds = parseTimestamp(input);

    if (seconds === null || seconds < 0) {
      return interaction.reply({
        embeds: [errorEmbed('Invalid timestamp. Use a format like `1:30` or `90`.')],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    try {
      const stream = await play.stream(queue.current.url, { seek: seconds });
      const resource = createAudioResource(stream.stream, {
        inputType: stream.type,
        inlineVolume: true,
      });
      resource.volume.setVolume(queue.volume / 100);
      queue.player.play(resource);

      return interaction.editReply({
        embeds: [successEmbed(`Seeked to **${formatSeconds(seconds)}**.`)],
      });
    } catch (err) {
      return interaction.editReply({
        embeds: [errorEmbed(`Failed to seek: ${err.message}`)],
      });
    }
  },
};
