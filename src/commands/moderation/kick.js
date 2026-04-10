const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to kick.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for the kick.')
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  permissions: [PermissionFlagsBits.KickMembers],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    if (user.id === interaction.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot kick yourself.')] });
    }

    if (user.id === interaction.client.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot kick myself.')] });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
    }

    if (!member.kickable) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot kick this member. Check my role position.')] });
    }

    await member.send({
      embeds: [errorEmbed(`You have been kicked from **${interaction.guild.name}**.\nReason: ${reason}`)],
    }).catch(() => null);

    await member.kick(`${reason} | Kicked by ${interaction.user.tag}`);

    await sendModLog(interaction.guild, {
      action: 'Kick',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been kicked.\nReason: ${reason}`)],
    });
  },
};
