const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop playback, clear the queue, and disconnect.'),

  cooldown: 3,

  async execute(interaction) {
    const voiceChannel = interaction.member.voice.channel;

    if (!voiceChannel) {
      return interaction.reply({
        embeds: [errorEmbed('You must be in a voice channel to use this command.')],
        ephemeral: true,
      });
    }

    const queue = interaction.client.musicQueues.get(interaction.guild.id);

    if (!queue) {
      return interaction.reply({
        embeds: [errorEmbed('Nothing is currently playing.')],
        ephemeral: true,
      });
    }

    if (voiceChannel.id !== queue.voiceChannel.id) {
      return interaction.reply({
        embeds: [errorEmbed('You must be in the same voice channel as the bot.')],
        ephemeral: true,
      });
    }

    queue.stop();

    return interaction.reply({
      embeds: [successEmbed('Stopped playback and cleared the queue.')],
    });
  },
};
