const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

const MAX_TIMEOUT_MS = 28 * 86400000; // 28 days

/**
 * Parse a human-readable duration string into milliseconds.
 * Supports: "10s", "30m", "2h", "7d"
 * @param {string} str
 * @returns {number|null}
 */
function parseDuration(str) {
  const match = str.match(/^(\d+)(s|m|h|d)$/);
  if (!match) return null;
  const num = parseInt(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return num * multipliers[unit];
}

/**
 * Format milliseconds into a human-readable string.
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
  if (ms >= 86400000) return `${ms / 86400000} day(s)`;
  if (ms >= 3600000) return `${ms / 3600000} hour(s)`;
  if (ms >= 60000) return `${ms / 60000} minute(s)`;
  return `${ms / 1000} second(s)`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Mute or unmute a member.')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Timeout a member for a specified duration.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to mute.')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('duration')
            .setDescription('Duration of the mute (e.g. 10m, 1h, 1d).')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for the mute.')
            .setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove a timeout from a member.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to unmute.')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for the unmute.')
            .setRequired(false),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  permissions: [PermissionFlagsBits.ModerateMembers],
  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'set') {
      await this.muteMember(interaction);
    } else {
      await this.unmuteMember(interaction);
    }
  },

  async muteMember(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const durationStr = interaction.options.getString('duration');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    const durationMs = parseDuration(durationStr);

    if (!durationMs) {
      return interaction.editReply({
        embeds: [errorEmbed('Invalid duration format. Use a number followed by s, m, h, or d (e.g. 10m, 1h, 7d).')],
      });
    }

    if (durationMs > MAX_TIMEOUT_MS) {
      return interaction.editReply({
        embeds: [errorEmbed('Timeout duration cannot exceed 28 days.')],
      });
    }

    if (user.id === interaction.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot mute yourself.')] });
    }

    if (user.id === interaction.client.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot mute myself.')] });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot target a member with equal or higher role.')] });
    }

    if (!member.moderatable) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot mute this member. Check my role position.')] });
    }

    const durationDisplay = formatDuration(durationMs);

    await member.send({
      embeds: [errorEmbed(`You have been muted in **${interaction.guild.name}** for ${durationDisplay}.\nReason: ${reason}`)],
    }).catch(() => null);

    await member.timeout(durationMs, `${reason} | Muted by ${interaction.user.tag}`);

    await sendModLog(interaction.guild, {
      action: 'MUTE',
      moderator: interaction.user,
      target: user,
      reason,
      duration: durationDisplay,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been muted for ${durationDisplay}.\nReason: ${reason}`)],
    });
  },

  async unmuteMember(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.editReply({ embeds: [errorEmbed('That user is not in this server.')] });
    }

    if (!member.isCommunicationDisabled()) {
      return interaction.editReply({ embeds: [errorEmbed('That member is not currently muted.')] });
    }

    if (!member.moderatable) {
      return interaction.editReply({ embeds: [errorEmbed('I cannot unmute this member. Check my role position.')] });
    }

    await member.timeout(null, `${reason} | Unmuted by ${interaction.user.tag}`);

    await member.send({
      embeds: [successEmbed(`You have been unmuted in **${interaction.guild.name}**.\nReason: ${reason}`)],
    }).catch(() => null);

    await sendModLog(interaction.guild, {
      action: 'UNMUTE',
      moderator: interaction.user,
      target: user,
      reason,
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been unmuted.\nReason: ${reason}`)],
    });
  },
};
