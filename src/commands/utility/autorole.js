const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed, createEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autorole')
    .setDescription('Manage the role automatically assigned to new members.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Set the autorole for new members.')
        .addRoleOption((opt) =>
          opt.setName('role').setDescription('The role to assign automatically.').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub.setName('remove').setDescription('Remove the autorole.'),
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('Show the current autorole.'),
    ),

  permissions: ['ManageRoles'],
  cooldown: 5,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    // Ensure guild config row exists
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    if (sub === 'add') {
      const role = interaction.options.getRole('role');

      // Validate the role is assignable
      if (role.managed) {
        return interaction.reply({
          embeds: [errorEmbed('That role is managed by an integration and cannot be assigned.')],
          ephemeral: true,
        });
      }

      if (role.position >= interaction.guild.members.me.roles.highest.position) {
        return interaction.reply({
          embeds: [errorEmbed('I cannot assign a role that is equal to or higher than my highest role.')],
          ephemeral: true,
        });
      }

      db.prepare('UPDATE guild_config SET autorole_id = ? WHERE guild_id = ?').run(role.id, guildId);

      return interaction.reply({
        embeds: [successEmbed(`Autorole set to ${role}. New members will automatically receive this role.`)],
      });
    }

    if (sub === 'remove') {
      db.prepare('UPDATE guild_config SET autorole_id = NULL WHERE guild_id = ?').run(guildId);

      return interaction.reply({
        embeds: [successEmbed('Autorole has been removed. New members will no longer receive an automatic role.')],
      });
    }

    if (sub === 'list') {
      const row = db.prepare('SELECT autorole_id FROM guild_config WHERE guild_id = ?').get(guildId);

      if (!row?.autorole_id) {
        return interaction.reply({
          embeds: [createEmbed('info', {
            title: 'Autorole',
            description: 'No autorole is currently set. Use `/autorole add` to set one.',
          })],
        });
      }

      const role = interaction.guild.roles.cache.get(row.autorole_id);
      const roleName = role ? `${role}` : `Unknown role (${row.autorole_id})`;

      return interaction.reply({
        embeds: [createEmbed('info', {
          title: 'Autorole',
          description: `Current autorole: ${roleName}`,
        })],
      });
    }
  },
};
