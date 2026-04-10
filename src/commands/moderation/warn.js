const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Manage warnings for server members.')
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Issue a warning to a member.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to warn.')
            .setRequired(true),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for the warning.')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('View all warnings for a member.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to check warnings for.')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('delete')
        .setDescription('Delete a specific warning by its ID.')
        .addIntegerOption(option =>
          option
            .setName('id')
            .setDescription('The warning ID to delete.')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('clear')
        .setDescription('Clear all warnings for a member.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to clear warnings for.')
            .setRequired(true),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  permissions: [PermissionFlagsBits.ModerateMembers],
  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case 'add':
        return this.handleAdd(interaction);
      case 'list':
        return this.handleList(interaction);
      case 'delete':
        return this.handleDelete(interaction);
      case 'clear':
        return this.handleClear(interaction);
    }
  },

  async handleAdd(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');

    if (user.id === interaction.user.id) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot warn yourself.')] });
    }

    if (user.bot) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot warn a bot.')] });
    }

    const guildId = interaction.guild.id;
    const userId = user.id;
    const modId = interaction.user.id;

    db.prepare('INSERT INTO warnings (guild_id, user_id, moderator_id, reason) VALUES (?, ?, ?, ?)').run(guildId, userId, modId, reason);

    const { count } = db.prepare('SELECT COUNT(*) as count FROM warnings WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    await user.send({
      embeds: [errorEmbed(`You have been warned in **${interaction.guild.name}**.\nReason: ${reason}\n\nYou now have **${count}** warning(s).`)],
    }).catch(() => null);

    await sendModLog(interaction.guild, {
      action: 'WARN',
      moderator: interaction.user,
      target: user,
      reason,
      extraFields: [
        { name: 'Total Warnings', value: `${count}`, inline: true },
      ],
    });

    return interaction.editReply({
      embeds: [successEmbed(`**${user.tag}** has been warned.\nReason: ${reason}\nTotal warnings: **${count}**`)],
    });
  },

  async handleList(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const guildId = interaction.guild.id;

    const rows = db.prepare(
      'SELECT id, moderator_id, reason, created_at FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC',
    ).all(guildId, user.id);

    if (rows.length === 0) {
      return interaction.editReply({ embeds: [errorEmbed(`**${user.tag}** has no warnings.`)] });
    }

    const perPage = 10;
    const pages = [];

    for (let i = 0; i < rows.length; i += perPage) {
      const slice = rows.slice(i, i + perPage);
      const description = slice
        .map(w => {
          const date = new Date(w.created_at + 'Z');
          const timestamp = `<t:${Math.floor(date.getTime() / 1000)}:R>`;
          return `**ID:** ${w.id} | **Moderator:** <@${w.moderator_id}>\n**Reason:** ${w.reason}\n**Date:** ${timestamp}`;
        })
        .join('\n\n');

      pages.push(description);
    }

    // If only one page, send a simple embed
    if (pages.length === 1) {
      return interaction.editReply({
        embeds: [
          createEmbed({
            title: `Warnings for ${user.tag}`,
            description: pages[0],
            footer: `Total warnings: ${rows.length}`,
            thumbnail: user.displayAvatarURL({ dynamic: true }),
          }),
        ],
      });
    }

    // Multiple pages: use button-based pagination
    let currentPage = 0;

    function buildEmbed(page) {
      return createEmbed({
        title: `Warnings for ${user.tag}`,
        description: pages[page],
        footer: `Page ${page + 1} of ${pages.length} | Total warnings: ${rows.length}`,
        thumbnail: user.displayAvatarURL({ dynamic: true }),
      });
    }

    function buildRow(page) {
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('warnings_prev')
          .setLabel('Previous')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === 0),
        new ButtonBuilder()
          .setCustomId('warnings_next')
          .setLabel('Next')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === pages.length - 1),
      );
    }

    const message = await interaction.editReply({
      embeds: [buildEmbed(currentPage)],
      components: [buildRow(currentPage)],
    });

    const collector = message.createMessageComponentCollector({
      filter: i => i.user.id === interaction.user.id,
      time: 120000,
    });

    collector.on('collect', async i => {
      if (i.customId === 'warnings_prev') currentPage--;
      if (i.customId === 'warnings_next') currentPage++;

      await i.update({
        embeds: [buildEmbed(currentPage)],
        components: [buildRow(currentPage)],
      });
    });

    collector.on('end', () => {
      interaction.editReply({ components: [] }).catch(() => null);
    });
  },

  async handleDelete(interaction) {
    await interaction.deferReply();

    const warningId = interaction.options.getInteger('id');
    const guildId = interaction.guild.id;

    const result = db.prepare('DELETE FROM warnings WHERE id = ? AND guild_id = ?').run(warningId, guildId);

    if (result.changes === 0) {
      return interaction.editReply({ embeds: [errorEmbed('Warning not found.')] });
    }

    return interaction.editReply({
      embeds: [successEmbed(`Warning **#${warningId}** has been deleted.`)],
    });
  },

  async handleClear(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const guildId = interaction.guild.id;

    const result = db.prepare('DELETE FROM warnings WHERE guild_id = ? AND user_id = ?').run(guildId, user.id);

    if (result.changes === 0) {
      return interaction.editReply({ embeds: [errorEmbed('This user has no warnings.')] });
    }

    return interaction.editReply({
      embeds: [successEmbed(`Cleared **${result.changes}** warning(s) for **${user.tag}**.`)],
    });
  },
};
