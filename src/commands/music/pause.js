const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause or resume the current track (auto-toggles).'),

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

    if (queue.paused) {
      queue.resume();
      return interaction.reply({
        embeds: [successEmbed('Resumed playback.')],
      });
    }

    queue.pause();
    return interaction.reply({
      embeds: [successEmbed('Paused the current track.')],
    });
  },
};
