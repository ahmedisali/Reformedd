const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('move')
    .setDescription('Move a member to a different voice channel.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to move.')
        .setRequired(true),
    )
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('The voice channel to move the member to.')
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(true),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers),

  permissions: [PermissionFlagsBits.MoveMembers],
  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const channel = interaction.options.getChannel('channel');

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (!member.voice.channel) {
      return interaction.editReply({ embeds: [errorEmbed('That member is not in a voice channel.')] });
    }

    if (member.voice.channelId === channel.id) {
      return interaction.editReply({ embeds: [errorEmbed('That member is already in that voice channel.')] });
    }

    const reason = `Moved by ${interaction.user.tag}`;

    await member.voice.setChannel(channel, reason);

    await sendModLog(interaction.guild, {
      action: 'MOVE',
      moderator: interaction.user,
      target: user,
      reason,
      extraFields: [
        { name: 'Moved To', value: `${channel} (${channel.name})`, inline: true },
      ],
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been moved to **${channel.name}**.`)],
    });
  },
};
