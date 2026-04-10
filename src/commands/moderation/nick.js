const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nick')
    .setDescription('Change or reset a member\'s nickname.')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to change the nickname of.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('nickname')
        .setDescription('The new nickname. Leave blank to reset.')
        .setMaxLength(32)
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),

  permissions: [PermissionFlagsBits.ManageNicknames],
  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const nickname = interaction.options.getString('nickname') ?? null;

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
    }

    if (!member.manageable) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot change this member\'s nickname. Check my role position.')] });
    }

    const oldNick = member.nickname ?? member.user.username;
    const newNick = nickname ?? member.user.username;
    const reason = nickname
      ? `Nickname changed by ${interaction.user.tag}`
      : `Nickname reset by ${interaction.user.tag}`;

    await member.setNickname(nickname, reason);

    await sendModLog(interaction.guild, {
      action: 'NICK',
      moderator: interaction.user,
      target: user,
      reason,
      extraFields: [
        { name: 'Old Nickname', value: oldNick, inline: true },
        { name: 'New Nickname', value: newNick, inline: true },
      ],
    });

    const description = nickname
      ? `**${user.tag}**'s nickname has been changed to **${nickname}**.`
      : `**${user.tag}**'s nickname has been reset.`;

    return interaction.editReply({
      embeds: [successEmbed(description)],
    });
  },
};
