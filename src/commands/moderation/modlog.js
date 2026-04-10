const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('modlog')
    .setDescription('View moderation history for a user')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('user').setDescription('The user to look up').setRequired(true)
    ),

  permissions: ['ModerateMembers'],
  cooldown: 5,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const cases = db
      .prepare('SELECT * FROM mod_cases WHERE guild_id = ? AND user_id = ? ORDER BY case_id DESC')
      .all(interaction.guild.id, user.id);

    if (!cases.length) {
      return interaction.editReply({ embeds: [errorEmbed(`No moderation history found for ${user.tag}.`)] });
    }

    const perPage = 5;
    const pages = [];

    for (let i = 0; i < cases.length; i += perPage) {
      const chunk = cases.slice(i, i + perPage);
      const desc = chunk
        .map((c) => {
          const mod = `<@${c.moderator_id}>`;
          const time = `<t:${Math.floor(new Date(c.created_at).getTime() / 1000)}:R>`;
          let line = `**Case #${c.case_id}** | **${c.action}** ${time}\nModerator: ${mod}\nReason: ${c.reason || 'None'}`;
          if (c.duration) line += `\nDuration: ${c.duration}`;
          return line;
        })
        .join('\n\n');

      pages.push(
        createEmbed('mod', {
          title: `Mod Log — ${user.tag}`,
          description: desc,
          footer: `Total: ${cases.length} case(s) | Page ${Math.floor(i / perPage) + 1}/${Math.ceil(cases.length / perPage)}`,
          thumbnail: user.displayAvatarURL(),
        })
      );
    }

    await paginatedEmbed(interaction, pages);
  },
};
