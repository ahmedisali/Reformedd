const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('deafen')
    .setDescription('Server-deafen or undeafen a member in a voice channel.')
    .addSubcommand(sub =>
      sub
        .setName('on')
        .setDescription('Server-deafen a member in a voice channel.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to deafen.')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for the deafen.')
            .setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('off')
        .setDescription('Remove server-deafen from a member in a voice channel.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to undeafen.')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for the undeafen.')
            .setRequired(false),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.DeafenMembers),

  permissions: [PermissionFlagsBits.DeafenMembers],
  cooldown: 3,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'on') {
      await this.deafenMember(interaction);
    } else {
      await this.undeafenMember(interaction);
    }
  },

  async deafenMember(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (!member.voice.channel) {
      return interaction.editReply({ embeds: [errorEmbed('That member is not in a voice channel.')] });
    }

    if (member.voice.serverDeaf) {
      return interaction.editReply({ embeds: [errorEmbed('That member is already server-deafened.')] });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
    }

    await member.voice.setDeaf(true, `${reason} | Deafened by ${interaction.user.tag}`);

    await sendModLog(interaction.guild, {
      action: 'DEAFEN',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been server-deafened.\nReason: ${reason}`)],
    });
  },

  async undeafenMember(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (!member.voice.channel) {
      return interaction.editReply({ embeds: [errorEmbed('That member is not in a voice channel.')] });
    }

    if (!member.voice.serverDeaf) {
      return interaction.editReply({ embeds: [errorEmbed('That member is not server-deafened.')] });
    }

    await member.voice.setDeaf(false, `${reason} | Undeafened by ${interaction.user.tag}`);

    await sendModLog(interaction.guild, {
      action: 'UNDEAFEN',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been undeafened.\nReason: ${reason}`)],
    });
  },
};
