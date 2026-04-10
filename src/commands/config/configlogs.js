const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { db } = require('../../database/db');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

const LOG_TYPES = {
  mod: 'log_channel',
  message: 'message_log_channel',
  member: 'member_log_channel',
  voice: 'voice_log_channel',
  role: 'role_log_channel',
  server: 'server_log_channel',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configlogs')
    .setDescription('Configure granular log channels')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((opt) =>
      opt
        .setName('type')
        .setDescription('Log type')
        .setRequired(true)
        .addChoices(
          { name: 'Mod Log', value: 'mod' },
          { name: 'Message Log', value: 'message' },
          { name: 'Member Log', value: 'member' },
          { name: 'Voice Log', value: 'voice' },
          { name: 'Role Log', value: 'role' },
          { name: 'Server Log', value: 'server' }
        )
    )
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('Channel to send logs to (leave empty to disable)')
        .addChannelTypes(ChannelType.GuildText)
    ),

  permissions: ['ManageGuild'],
  cooldown: 5,

  async execute(interaction) {
    const type = interaction.options.getString('type');
    const channel = interaction.options.getChannel('channel');
    const guildId = interaction.guild.id;
    const column = LOG_TYPES[type];

    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    if (channel) {
      db.prepare(`UPDATE guild_config SET ${column} = ? WHERE guild_id = ?`).run(channel.id, guildId);
      return interaction.reply({ embeds: [successEmbed(`**${type}** log channel set to ${channel}`)] });
    } else {
      db.prepare(`UPDATE guild_config SET ${column} = NULL WHERE guild_id = ?`).run(guildId);
      return interaction.reply({ embeds: [successEmbed(`**${type}** log channel disabled.`)] });
    }
  },
};
