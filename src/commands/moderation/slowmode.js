const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Set the slowmode interval for a channel.')
    .addIntegerOption(option =>
      option
        .setName('seconds')
        .setDescription('Slowmode interval in seconds (0 to disable, max 21600).')
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600),
    )
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('The channel to set slowmode in (defaults to current channel).')
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  permissions: [PermissionFlagsBits.ManageChannels],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const seconds = interaction.options.getInteger('seconds');
    const channel = interaction.options.getChannel('channel') ?? interaction.channel;

    if (!channel.isTextBased() || !('setRateLimitPerUser' in channel)) {
      return interaction.editReply({
        embeds: [errorEmbed('Slowmode can only be set on text-based channels.')],
      });
    }

    await channel.setRateLimitPerUser(seconds, `Set by ${interaction.user.tag}`);

    const description = seconds === 0
      ? `Slowmode has been **disabled** in ${channel}.`
      : `Slowmode set to **${seconds}s** in ${channel}.`;

    await sendModLog(interaction.guild, {
      action: seconds === 0 ? 'UNLOCK' : 'LOCK',
      moderator: interaction.user,
      target: interaction.user,
      reason: seconds === 0
        ? `Disabled slowmode in #${channel.name}`
        : `Set slowmode to ${seconds}s in #${channel.name}`,
      extraFields: [
        { name: 'Channel', value: `${channel} (${channel.name})`, inline: true },
        { name: 'Interval', value: `${seconds}s`, inline: true },
      ],
    });

    return interaction.editReply({ embeds: [successEmbed(description)] });
  },
};
