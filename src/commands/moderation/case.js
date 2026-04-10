const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('case')
    .setDescription('Look up a specific moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addIntegerOption((opt) =>
      opt.setName('id').setDescription('The case ID').setRequired(true).setMinValue(1)
    ),

  permissions: ['ModerateMembers'],
  cooldown: 3,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    await interaction.deferReply();

    const caseId = interaction.options.getInteger('id');
    const row = db
      .prepare('SELECT * FROM mod_cases WHERE guild_id = ? AND case_id = ?')
      .get(interaction.guild.id, caseId);

    if (!row) {
      return interaction.editReply({ embeds: [errorEmbed(`Case #${caseId} not found.`)] });
    }

    const target = await interaction.client.users.fetch(row.user_id).catch(() => null);
    const mod = await interaction.client.users.fetch(row.moderator_id).catch(() => null);
    const time = `<t:${Math.floor(new Date(row.created_at).getTime() / 1000)}:F>`;

    const fields = [
      { name: 'Action', value: row.action, inline: true },
      { name: 'Moderator', value: mod ? `${mod.tag} (${mod.id})` : row.moderator_id, inline: true },
      { name: 'Target', value: target ? `${target.tag} (${target.id})` : row.user_id, inline: true },
      { name: 'Reason', value: row.reason || 'No reason provided', inline: false },
      { name: 'Date', value: time, inline: true },
    ];

    if (row.duration) fields.push({ name: 'Duration', value: row.duration, inline: true });

    const embed = createEmbed('mod', {
      title: `Case #${caseId}`,
      fields,
      thumbnail: target?.displayAvatarURL(),
    });

    await interaction.editReply({ embeds: [embed] });
  },
};
