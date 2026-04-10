const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('Softban a member (ban and immediately unban to clear messages).')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to softban.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for the softban.')
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  permissions: [PermissionFlagsBits.BanMembers],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    if (user.id === interaction.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot softban yourself.')] });
    }

    if (user.id === interaction.client.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot softban myself.')] });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (member) {
      if (member.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
      }

      if (!member.bannable) {
        return interaction.editReply({ embeds: [errorEmbed('I cannot softban this member. Check my role position.')] });
      }

      await member.send({
        embeds: [errorEmbed(`You have been softbanned from **${interaction.guild.name}**.\nReason: ${reason}`)],
      }).catch(() => null);
    }

    await interaction.guild.members.ban(user, {
      deleteMessageSeconds: 7 * 86400,
      reason: `${reason} | Softbanned by ${interaction.user.tag}`,
    });

    await interaction.guild.members.unban(user.id, 'Softban unban');

    await sendModLog(interaction.guild, {
      action: 'Softban',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been softbanned.\nReason: ${reason}`)],
    });
  },
};
