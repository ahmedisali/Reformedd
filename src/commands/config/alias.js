const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed, paginatedEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('alias')
    .setDescription('Manage command aliases')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Create an alias for a built-in command')
        .addStringOption((opt) =>
          opt
            .setName('command')
            .setDescription('The original command name to alias')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('alias')
            .setDescription('The alias name')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('Remove a command alias')
        .addStringOption((opt) =>
          opt
            .setName('alias')
            .setDescription('The alias to remove')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('List all command aliases')
    ),

  permissions: ['ManageGuild'],
  cooldown: 5,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'add') {
      const command = interaction.options.getString('command').toLowerCase().trim();
      const alias = interaction.options.getString('alias').toLowerCase().trim();

      if (!/^[a-z0-9_-]+$/.test(alias)) {
        return interaction.reply({
          embeds: [errorEmbed('Alias name can only contain lowercase letters, numbers, hyphens, and underscores.')],
          ephemeral: true,
        });
      }

      if (alias === command) {
        return interaction.reply({
          embeds: [errorEmbed('The alias cannot be the same as the command name.')],
          ephemeral: true,
        });
      }

      // Check that the alias doesn't conflict with an existing custom command
      const existingCustomCmd = db.prepare(
        'SELECT name FROM custom_commands WHERE guild_id = ? AND name = ?',
      ).get(guildId, alias);

      if (existingCustomCmd) {
        return interaction.reply({
          embeds: [errorEmbed(`**${alias}** is already used as a custom command name.`)],
          ephemeral: true,
        });
      }

      try {
        db.prepare(
          'INSERT INTO command_aliases (guild_id, alias, command) VALUES (?, ?, ?)',
        ).run(guildId, alias, command);
      } catch {
        return interaction.reply({
          embeds: [errorEmbed(`The alias **${alias}** already exists.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Alias **${alias}** now points to **${command}**.\nUse it with \`!${alias}\`.`)],
      });
    }

    if (sub === 'delete') {
      const alias = interaction.options.getString('alias').toLowerCase().trim();

      const result = db.prepare(
        'DELETE FROM command_aliases WHERE guild_id = ? AND alias = ?',
      ).run(guildId, alias);

      if (result.changes === 0) {
        return interaction.reply({
          embeds: [errorEmbed(`No alias named **${alias}** was found.`)],
          ephemeral: true,
        });
      }

      return interaction.reply({
        embeds: [successEmbed(`Alias **${alias}** has been deleted.`)],
      });
    }

    if (sub === 'list') {
      await interaction.deferReply();

      const aliases = db.prepare(
        'SELECT alias, command FROM command_aliases WHERE guild_id = ? ORDER BY alias ASC',
      ).all(guildId);

      if (!aliases.length) {
        return interaction.editReply({
          embeds: [createEmbed('info', { description: 'No command aliases have been created yet.' })],
        });
      }

      const perPage = 10;
      const pages = [];

      for (let i = 0; i < aliases.length; i += perPage) {
        const chunk = aliases.slice(i, i + perPage);
        const desc = chunk
          .map((a) => `**!${a.alias}** -> **${a.command}**`)
          .join('\n');

        pages.push(
          createEmbed('info', {
            title: `Command Aliases — ${interaction.guild.name}`,
            description: desc,
            footer: `Total: ${aliases.length} alias(es) | Page ${Math.floor(i / perPage) + 1}/${Math.ceil(aliases.length / perPage)}`,
          }),
        );
      }

      await paginatedEmbed(interaction, pages);
    }
  },
};
