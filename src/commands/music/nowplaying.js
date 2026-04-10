const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

const LOOP_LABELS = {
  off: 'Off',
  track: 'Track',
  queue: 'Queue',
};

/**
 * Format milliseconds into mm:ss.
 * @param {number} ms
 * @returns {string}
 */
function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Parse a duration string like "3:45" or "12:05" into milliseconds.
 * @param {string} raw
 * @returns {number}
 */
function parseDurationToMs(raw) {
  if (!raw) return 0;
  const parts = raw.split(':').map(Number);
  if (parts.length === 3) {
    return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  if (parts.length === 2) {
    return (parts[0] * 60 + parts[1]) * 1000;
  }
  return (parts[0] || 0) * 1000;
}

/**
 * Build a text-based progress bar.
 * @param {number} elapsed  - elapsed ms
 * @param {number} total    - total ms
 * @param {number} length   - bar character count
 * @returns {string}
 */
function progressBar(elapsed, total, length = 20) {
  if (total <= 0) return ''.padStart(length, '\u25AC');
  const ratio = Math.min(elapsed / total, 1);
  const pos = Math.round(ratio * (length - 1));
  return '\u25AC'.repeat(pos) + '\uD83D\uDD18' + '\u25AC'.repeat(length - 1 - pos);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show details about the current track.'),

  cooldown: 3,

  async execute(interaction) {
    const queue = interaction.client.musicQueues.get(interaction.guild.id);
    if (!queue) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is playing right now.')],
        ephemeral: true,
      });
    }

    const track = queue.current;
    if (!track) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is playing right now.')],
        ephemeral: true,
      });
    }

    const elapsedMs = queue.player.state.resource?.playbackDuration ?? 0;
    const totalMs = parseDurationToMs(track.duration);
    const bar = progressBar(elapsedMs, totalMs);

    const embed = createEmbed('music', {
      title: 'Now Playing',
      description: `[${track.title}](${track.url})\n\n${bar}\n\`${formatTime(elapsedMs)} / ${track.duration || 'Live'}\``,
      fields: [
        { name: 'Requested by', value: track.requester, inline: true },
        { name: 'Volume', value: `${queue.volume}%`, inline: true },
        { name: 'Loop', value: LOOP_LABELS[queue.loop] || 'Off', inline: true },
      ],
    });

    return interaction.reply({ embeds: [embed] });
  },
};
