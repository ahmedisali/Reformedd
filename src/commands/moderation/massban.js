const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('massban')
    .setDescription('Ban multiple users by ID')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((opt) =>
      opt.setName('user-ids').setDescription('Space-separated user IDs').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('reason').setDescription('Reason for the mass ban')
    ),

  permissions: ['BanMembers'],
  cooldown: 10,
  ownerOnly: true,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    await interaction.deferReply();

    const raw = interaction.options.getString('user-ids');
    const reason = interaction.options.getString('reason') || 'Mass ban';
    const ids = raw.split(/[\s,]+/).filter((id) => /^\d{17,20}$/.test(id));

    if (!ids.length) {
      return interaction.editReply({ embeds: [errorEmbed('No valid user IDs provided.')] });
    }

    const results = { banned: [], failed: [] };

    for (const id of ids) {
      try {
        await interaction.guild.members.ban(id, { reason, deleteMessageSeconds: 86400 });
        results.banned.push(id);
      } catch {
        results.failed.push(id);
      }
    }

    const desc = [
      `**Banned:** ${results.banned.length} user(s)`,
      results.failed.length ? `**Failed:** ${results.failed.length} (${results.failed.join(', ')})` : null,
    ]
      .filter(Boolean)
      .join('\n');

    await interaction.editReply({ embeds: [successEmbed(desc)] });

    if (results.banned.length) {
      // Log as a single entry — use first banned as target for the log
      const firstUser = await interaction.client.users.fetch(results.banned[0]).catch(() => null);
      if (firstUser) {
        await sendModLog(interaction.guild, {
          action: 'MASSBAN',
          moderator: interaction.user,
          target: firstUser,
          reason,
          extraFields: [
            { name: 'Total Banned', value: `${results.banned.length}`, inline: true },
            { name: 'IDs', value: results.banned.join(', ').slice(0, 1024), inline: false },
          ],
        });
      }
    }
  },
};
