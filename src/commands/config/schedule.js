const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const cron = require('node-cron');
const { db } = require('../../database/db');
const { addSchedule, removeSchedule } = require('../../utils/scheduler');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('schedule')
    .setDescription('Manage scheduled messages')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('Create a new scheduled message')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Channel to send the message in')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('cron')
            .setDescription('Cron expression (e.g. "0 9 * * *" for daily at 9 AM)')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('message')
            .setDescription('The message to send')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('List all active schedules for this server')
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('Delete a scheduled message')
        .addIntegerOption((opt) =>
          opt
            .setName('id')
            .setDescription('The schedule ID to delete')
            .setRequired(true)
        )
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'create') {
      const channel = interaction.options.getChannel('channel');
      const cronExpr = interaction.options.getString('cron');
      const message = interaction.options.getString('message');

      if (!cron.validate(cronExpr)) {
        return interaction.reply({ embeds: [errorEmbed('Invalid cron expression. Example: `0 9 * * *` (daily at 9 AM).')], ephemeral: true });
      }

      const id = addSchedule(interaction.guild.id, channel.id, cronExpr, message, interaction.user.id);

      const embed = successEmbed(`Scheduled message created with ID **${id}**.`);
      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'list') {
      const schedules = db
        .prepare('SELECT * FROM schedules WHERE guild_id = ? AND active = 1')
        .all(interaction.guild.id);

      if (schedules.length === 0) {
        return interaction.reply({ embeds: [errorEmbed('No active schedules found for this server.')], ephemeral: true });
      }

      const lines = schedules.map(
        (s) => `**ID ${s.id}** | <#${s.channel_id}> | \`${s.cron_expression}\`\n${s.message.substring(0, 80)}${s.message.length > 80 ? '...' : ''}`
      );

      const embed = createEmbed('info', {
        title: 'Active Schedules',
        description: lines.join('\n\n'),
        footer: `${schedules.length} schedule(s)`,
      });

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'delete') {
      const id = interaction.options.getInteger('id');

      const schedule = db
        .prepare('SELECT * FROM schedules WHERE id = ? AND guild_id = ?')
        .get(id, interaction.guild.id);

      if (!schedule) {
        return interaction.reply({ embeds: [errorEmbed('Schedule not found or does not belong to this server.')], ephemeral: true });
      }

      removeSchedule(id);
      return interaction.reply({ embeds: [successEmbed(`Schedule **#${id}** has been deleted.`)] });
    }
  },
};
