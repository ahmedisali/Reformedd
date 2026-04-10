const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tag')
    .setDescription('Manage and view tags')
    .addSubcommand((sub) =>
      sub
        .setName('view')
        .setDescription('Display a tag')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('The tag name').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('Create a new tag')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('The tag name').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('content').setDescription('The tag content').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('Delete a tag')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('The tag name to delete').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('List all tags')
    )
    .addSubcommand((sub) =>
      sub
        .setName('info')
        .setDescription('View details about a tag')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('The tag name').setRequired(true)
        )
    ),

  permissions: [],
  cooldown: 3,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    // --- VIEW (no permission needed) ---
    if (sub === 'view') {
      const name = interaction.options.getString('name').toLowerCase().trim();

      const tag = db.prepare(
        'SELECT * FROM tags WHERE guild_id = ? AND name = ?',
      ).get(guildId, name);

      if (!tag) {
        return interaction.reply({
          embeds: [errorEmbed(`No tag named **${name}** was found.`)],
          ephemeral: true,
        });
      }

      db.prepare(
        'UPDATE tags SET uses = uses + 1 WHERE guild_id = ? AND name = ?',
      ).run(guildId, name);

      return interaction.reply({ content: tag.content });
    }

    // --- CREATE (ManageMessages) ---
    if (sub === 'create') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({
          embeds: [errorEmbed('You need the **Manage Messages** permission to create tags.')],
          ephemeral: true,
        });
      }

      const name = interaction.options.getString('name').toLowerCase().trim();
      const content = interaction.options.getString('content');

      if (!/^[a-z0-9_-]+$/.test(name)) {
        return interaction.reply({
          embeds: [errorEmbed('Tag name can only contain lowercase letters, numbers, hyphens, and underscores.')],
          ephemeral: true,
        });
      }

      try {
        db.prepare(
          'INSERT INTO tags (guild_id, name, content, created_by) VALUES (?, ?, ?, ?)',
        ).run(guildId, name, content, interaction.user.id);
      } catch {
        return interaction.reply({
          embeds: [errorEmbed(`A tag named **${name}** already exists.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Tag **${name}** has been created.`)],
      });
    }

    // --- DELETE (ManageMessages) ---
    if (sub === 'delete') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({
          embeds: [errorEmbed('You need the **Manage Messages** permission to delete tags.')],
          ephemeral: true,
        });
      }

      const name = interaction.options.getString('name').toLowerCase().trim();

      const result = db.prepare(
        'DELETE FROM tags WHERE guild_id = ? AND name = ?',
      ).run(guildId, name);

      if (result.changes === 0) {
        return interaction.reply({
          embeds: [errorEmbed(`No tag named **${name}** was found.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Tag **${name}** has been deleted.`)],
      });
    }

    // --- LIST ---
    if (sub === 'list') {
      await interaction.deferReply();

      const tags = db.prepare(
        'SELECT name, uses FROM tags WHERE guild_id = ? ORDER BY name ASC',
      ).all(guildId);

      if (!tags.length) {
        return interaction.editReply({
          embeds: [createEmbed('info', { description: 'No tags have been created yet.' })],
        });
      }

      const perPage = 10;
      const pages = [];

      for (let i = 0; i < tags.length; i += perPage) {
        const chunk = tags.slice(i, i + perPage);
        const desc = chunk
          .map((t) => `**${t.name}** — ${t.uses} use(s)`)
          .join('\n');

        pages.push(
          createEmbed('info', {
            title: `Tags — ${interaction.guild.name}`,
            description: desc,
            footer: `Total: ${tags.length} tag(s) | Page ${Math.floor(i / perPage) + 1}/${Math.ceil(tags.length / perPage)}`,
          }),
        );
      }

      await paginatedEmbed(interaction, pages);
    }

    // --- INFO ---
    if (sub === 'info') {
      const name = interaction.options.getString('name').toLowerCase().trim();

      const tag = db.prepare(
        'SELECT * FROM tags WHERE guild_id = ? AND name = ?',
      ).get(guildId, name);

      if (!tag) {
        return interaction.reply({
          embeds: [errorEmbed(`No tag named **${name}** was found.`)],
          ephemeral: true,
        });
      }

      const createdAt = Math.floor(new Date(tag.created_at).getTime() / 1000);

      return interaction.reply({
        embeds: [
          createEmbed('info', {
            title: `Tag: ${tag.name}`,
            fields: [
              { name: 'Creator', value: `<@${tag.created_by}>`, inline: true },
              { name: 'Uses', value: `${tag.uses}`, inline: true },
              { name: 'Created', value: `<t:${createdAt}:R>`, inline: true },
            ],
            description: tag.content.length > 1024
              ? tag.content.slice(0, 1021) + '...'
              : tag.content,
          }),
        ],
      });
    }
  },
};
