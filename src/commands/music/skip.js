const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current track (or multiple tracks).')
    .addIntegerOption((opt) =>
      opt
        .setName('amount')
        .setDescription('Number of tracks to skip')
        .setMinValue(1)
        .setRequired(false),
    ),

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

    if (!queue || !queue.current) {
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

    const amount = interaction.options.getInteger('amount') ?? 1;
    const skippedTitle = queue.current.title;

    queue.skip(amount);

    const description =
      amount === 1
        ? `Skipped **${skippedTitle}**.`
        : `Skipped **${amount}** tracks.`;

    return interaction.reply({
      embeds: [successEmbed(description)],
    });
  },
};
