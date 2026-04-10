const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('customcmd')
    .setDescription('Manage custom text commands')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Create a new custom command')
        .addStringOption((opt) =>
          opt
            .setName('name')
            .setDescription('The command name (used as !name)')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('response')
            .setDescription('The response text. Supports {user}, {username}, {server}, {membercount}, {channel}, {random:a|b|c}')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('edit')
        .setDescription('Edit an existing custom command')
        .addStringOption((opt) =>
          opt
            .setName('name')
            .setDescription('The command name to edit')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('response')
            .setDescription('The new response text')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('Delete a custom command')
        .addStringOption((opt) =>
          opt
            .setName('name')
            .setDescription('The command name to delete')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('List all custom commands')
    ),

  permissions: ['ManageGuild'],
  cooldown: 5,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'add') {
      const name = interaction.options.getString('name').toLowerCase().trim();
      const response = interaction.options.getString('response');

      if (!/^[a-z0-9_-]+$/.test(name)) {
        return interaction.reply({
          embeds: [errorEmbed('Command name can only contain lowercase letters, numbers, hyphens, and underscores.')],
          ephemeral: true,
        });
      }

      try {
        db.prepare(
          'INSERT INTO custom_commands (guild_id, name, content, created_by) VALUES (?, ?, ?, ?)',
        ).run(guildId, name, response, interaction.user.id);
      } catch {
        return interaction.reply({
          embeds: [errorEmbed(`A custom command named **${name}** already exists.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Custom command **${name}** has been created.\nTrigger it with \`!${name}\`.`)],
      });
    }

    if (sub === 'edit') {
      const name = interaction.options.getString('name').toLowerCase().trim();
      const response = interaction.options.getString('response');

      const result = db.prepare(
        'UPDATE custom_commands SET content = ? WHERE guild_id = ? AND name = ?',
      ).run(response, guildId, name);

      if (result.changes === 0) {
        return interaction.reply({
          embeds: [errorEmbed(`No custom command named **${name}** was found.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Custom command **${name}** has been updated.`)],
      });
    }

    if (sub === 'delete') {
      const name = interaction.options.getString('name').toLowerCase().trim();

      const result = db.prepare(
        'DELETE FROM custom_commands WHERE guild_id = ? AND name = ?',
      ).run(guildId, name);

      if (result.changes === 0) {
        return interaction.reply({
          embeds: [errorEmbed(`No custom command named **${name}** was found.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Custom command **${name}** has been deleted.`)],
      });
    }

    if (sub === 'list') {
      await interaction.deferReply();

      const commands = db.prepare(
        'SELECT name, content, created_by, created_at FROM custom_commands WHERE guild_id = ? ORDER BY name ASC',
      ).all(guildId);

      if (!commands.length) {
        return interaction.editReply({
          embeds: [createEmbed('info', { description: 'No custom commands have been created yet.' })],
        });
      }

      const perPage = 10;
      const pages = [];

      for (let i = 0; i < commands.length; i += perPage) {
        const chunk = commands.slice(i, i + perPage);
        const desc = chunk
          .map((cmd) => {
            const preview = cmd.content.length > 50 ? cmd.content.slice(0, 47) + '...' : cmd.content;
            return `**!${cmd.name}** — ${preview}`;
          })
          .join('\n');

        pages.push(
          createEmbed('info', {
            title: `Custom Commands — ${interaction.guild.name}`,
            description: desc,
            footer: `Total: ${commands.length} command(s) | Page ${Math.floor(i / perPage) + 1}/${Math.ceil(commands.length / perPage)}`,
          }),
        );
      }

      await paginatedEmbed(interaction, pages);
    }
  },
};
