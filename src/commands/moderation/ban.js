const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a member from the server.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to ban.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for the ban.')
        .setRequired(false),
    )
    .addIntegerOption(option =>
      option
        .setName('delete-messages')
        .setDescription('Number of days of messages to delete (0-7).')
        .setRequired(false)
        .addChoices(
          { name: '0 days', value: 0 },
          { name: '1 day', value: 1 },
          { name: '2 days', value: 2 },
          { name: '3 days', value: 3 },
          { name: '4 days', value: 4 },
          { name: '5 days', value: 5 },
          { name: '6 days', value: 6 },
          { name: '7 days', value: 7 },
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  permissions: [PermissionFlagsBits.BanMembers],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';
    const deleteMessageDays = interaction.options.getInteger('delete-messages') ?? 0;

    if (user.id === interaction.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot ban yourself.')] });
    }

    if (user.id === interaction.client.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot ban myself.')] });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (member) {
      if (member.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
      }

      if (!member.bannable) {
        return interaction.editReply({ embeds: [errorEmbed('I cannot ban this member. Check my role position.')] });
      }

      await member.send({
        embeds: [errorEmbed(`You have been banned from **${interaction.guild.name}**.\nReason: ${reason}`)],
      }).catch(() => null);
    }

    await interaction.guild.members.ban(user, {
      deleteMessageSeconds: deleteMessageDays * 86400,
      reason: `${reason} | Banned by ${interaction.user.tag}`,
    });

    await sendModLog(interaction.guild, {
      action: 'Ban',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been banned.\nReason: ${reason}`)],
    });
  },
};
