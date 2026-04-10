const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a track from the queue by its position.')
    .addIntegerOption((opt) =>
      opt
        .setName('position')
        .setDescription('Position of the track in the queue (1 = first upcoming)')
        .setMinValue(1)
        .setRequired(true),
    ),

  cooldown: 3,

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

    const position = interaction.options.getInteger('position');
    const index = position - 1;

    if (index >= queue.tracks.length) {
      return interaction.reply({
        embeds: [errorEmbed(`Invalid position. The queue only has **${queue.tracks.length}** track${queue.tracks.length === 1 ? '' : 's'}.`)],
        ephemeral: true,
      });
    }

    const [removed] = queue.tracks.splice(index, 1);

    return interaction.reply({
      embeds: [successEmbed(`Removed **${removed.title}** from position **${position}**.`)],
    });
  },
};
