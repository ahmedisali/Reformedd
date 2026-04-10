const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user from the server.')
    .addStringOption(option =>
      option
        .setName('user-id')
        .setDescription('The ID of the user to unban.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for the unban.')
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  permissions: [PermissionFlagsBits.BanMembers],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const userId = interaction.options.getString('user-id');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.editReply({ embeds: [errorEmbed('Invalid user ID. Must be a 17-20 digit number.')] });
    }

    let user;
    try {
      user = await interaction.client.users.fetch(userId);
    } catch {
      return interaction.editReply({ embeds: [errorEmbed('Could not find a user with that ID.')] });
    }

    try {
      await interaction.guild.bans.remove(userId, `${reason} | Unbanned by ${interaction.user.tag}`);
    } catch {
      return interaction.editReply({ embeds: [errorEmbed('This user is not banned or I cannot unban them.')] });
    }

    await sendModLog(interaction.guild, {
      action: 'UNBAN',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been unbanned.\nReason: ${reason}`)],
    });
  },
};
