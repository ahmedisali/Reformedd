const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shuffle')
    .setDescription('Shuffle the upcoming tracks in the queue.'),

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

    if (queue.tracks.length < 2) {
      return interaction.reply({
        embeds: [errorEmbed('Not enough tracks in the queue to shuffle.')],
        ephemeral: true,
      });
    }

    queue.shuffle();

    return interaction.reply({
      embeds: [successEmbed(`Shuffled **${queue.tracks.length}** upcoming tracks.`)],
    });
  },
};
