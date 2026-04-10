const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set the playback volume.')
    .addIntegerOption((opt) =>
      opt
        .setName('level')
        .setDescription('Volume level (0-100)')
        .setMinValue(0)
        .setMaxValue(100)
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

    const level = interaction.options.getInteger('level');
    const oldVolume = queue.volume;
    queue.setVolume(level);

    return interaction.reply({
      embeds: [successEmbed(`Volume changed from **${oldVolume}%** to **${level}%**.`)],
    });
  },
};
