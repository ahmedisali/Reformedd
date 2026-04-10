const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('View all current server configuration')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  permissions: ['ManageGuild'],
  cooldown: 10,

  async execute(interaction) {
    const guildId = interaction.guild.id;
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);
    const c = db.prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(guildId);

    const ch = (id) => (id ? `<#${id}>` : 'Not set');
    const yn = (val) => (val ? 'Enabled' : 'Disabled');

    const badWords = db.prepare('SELECT COUNT(*) as count FROM bad_words WHERE guild_id = ?').get(guildId);
    const levelRoles = db.prepare('SELECT COUNT(*) as count FROM level_roles WHERE guild_id = ?').get(guildId);
    const schedules = db.prepare('SELECT COUNT(*) as count FROM schedules WHERE guild_id = ? AND active = 1').get(guildId);

    const embed = createEmbed('info', {
      title: `Server Settings — ${interaction.guild.name}`,
      fields: [
        {
          name: 'Logging',
          value: [
            `Mod Log: ${ch(c.log_channel)}`,
            `Message Log: ${ch(c.message_log_channel)}`,
            `Member Log: ${ch(c.member_log_channel)}`,
            `Voice Log: ${ch(c.voice_log_channel)}`,
            `Role Log: ${ch(c.role_log_channel)}`,
            `Server Log: ${ch(c.server_log_channel)}`,
          ].join('\n'),
          inline: false,
        },
        {
          name: 'Welcome & Goodbye',
          value: [
            `Welcome: ${ch(c.welcome_channel)}`,
            `Goodbye: ${ch(c.goodbye_channel)}`,
            `Autorole: ${c.autorole_id ? `<@&${c.autorole_id}>` : 'Not set'}`,
          ].join('\n'),
          inline: true,
        },
        {
          name: 'Leveling',
          value: [
            `Level-up Channel: ${ch(c.levelup_channel)}`,
            `Level Roles: ${levelRoles.count}`,
          ].join('\n'),
          inline: true,
        },
        {
          name: 'Moderation',
          value: [
            `Auto-mod: ${yn(c.automod_enabled)}`,
            `Bad Words: ${badWords.count}`,
            `Join Gate: ${c.join_gate_days > 0 ? `${c.join_gate_days} days` : 'Disabled'}`,
            `Raid Threshold: ${c.raid_threshold} joins / ${c.raid_interval}s`,
          ].join('\n'),
          inline: true,
        },
        {
          name: 'Features',
          value: [
            `Starboard: ${ch(c.starboard_channel)} (${c.starboard_threshold} stars)`,
            `Boost Msg: ${ch(c.boost_channel)}`,
            `AI: ${yn(c.ai_enabled)} (${c.ai_model})`,
            `Economy Start: ${c.economy_starting_balance} coins`,
            `Timezone: ${c.timezone}`,
            `Active Schedules: ${schedules.count}`,
          ].join('\n'),
          inline: false,
        },
      ],
      thumbnail: interaction.guild.iconURL(),
    });

    await interaction.reply({ embeds: [embed] });
  },
};
