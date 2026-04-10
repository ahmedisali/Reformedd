const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

const LOOP_LABELS = {
  off: 'Off',
  track: 'Track',
  queue: 'Queue',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Set the loop mode.')
    .addStringOption((opt) =>
      opt
        .setName('mode')
        .setDescription('Loop mode')
        .setRequired(true)
        .addChoices(
          { name: 'Off', value: 'off' },
          { name: 'Track', value: 'track' },
          { name: 'Queue', value: 'queue' },
        ),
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

    const mode = interaction.options.getString('mode');
    queue.loop = mode;

    return interaction.reply({
      embeds: [successEmbed(`Loop mode set to **${LOOP_LABELS[mode]}**.`)],
    });
  },
};
