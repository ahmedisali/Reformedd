const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { db } = require('../../database/db');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configextra')
    .setDescription('Additional server configuration')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('goodbye')
        .setDescription('Set goodbye channel and message')
        .addChannelOption((opt) => opt.setName('channel').setDescription('Goodbye channel (omit to disable)').addChannelTypes(ChannelType.GuildText))
        .addStringOption((opt) => opt.setName('message').setDescription('Goodbye message. Use {user}, {username}, {server}, {memberCount}'))
    )
    .addSubcommand((sub) =>
      sub
        .setName('starboard')
        .setDescription('Configure starboard')
        .addChannelOption((opt) => opt.setName('channel').setDescription('Starboard channel (omit to disable)').addChannelTypes(ChannelType.GuildText))
        .addIntegerOption((opt) => opt.setName('threshold').setDescription('Stars needed to post (default: 3)').setMinValue(1).setMaxValue(50))
    )
    .addSubcommand((sub) =>
      sub
        .setName('joingate')
        .setDescription('Set minimum account age to join')
        .addIntegerOption((opt) => opt.setName('days').setDescription('Minimum account age in days (0 to disable)').setRequired(true).setMinValue(0).setMaxValue(365))
    )
    .addSubcommand((sub) =>
      sub
        .setName('economy')
        .setDescription('Set economy starting balance')
        .addIntegerOption((opt) => opt.setName('balance').setDescription('Starting coin balance for new users').setRequired(true).setMinValue(0).setMaxValue(100000))
    )
    .addSubcommand((sub) =>
      sub
        .setName('ai')
        .setDescription('Configure AI features')
        .addStringOption((opt) =>
          opt.setName('toggle').setDescription('Enable or disable AI').addChoices({ name: 'Enable', value: 'on' }, { name: 'Disable', value: 'off' })
        )
        .addStringOption((opt) =>
          opt.setName('model').setDescription('AI model').addChoices(
            { name: 'GPT-4', value: 'gpt-4' },
            { name: 'GPT-3.5', value: 'gpt-3.5-turbo' },
            { name: 'Claude', value: 'claude' }
          )
        )
        .addIntegerOption((opt) => opt.setName('max-tokens').setDescription('Max tokens per response').setMinValue(100).setMaxValue(4000))
    )
    .addSubcommand((sub) =>
      sub
        .setName('timezone')
        .setDescription('Set server timezone')
        .addStringOption((opt) => opt.setName('tz').setDescription('Timezone (e.g. America/New_York, Europe/London, UTC)').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('boostmsg')
        .setDescription('Set boost announcement channel and message')
        .addChannelOption((opt) => opt.setName('channel').setDescription('Boost channel (omit to disable)').addChannelTypes(ChannelType.GuildText))
        .addStringOption((opt) => opt.setName('message').setDescription('Boost message. Use {user}, {server}'))
    )
    .addSubcommand((sub) =>
      sub
        .setName('raidprotection')
        .setDescription('Configure raid detection thresholds')
        .addIntegerOption((opt) => opt.setName('joins').setDescription('Number of joins to trigger lockdown').setRequired(true).setMinValue(3).setMaxValue(50))
        .addIntegerOption((opt) => opt.setName('seconds').setDescription('Time window in seconds').setRequired(true).setMinValue(5).setMaxValue(60))
    ),

  permissions: ['ManageGuild'],
  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    if (sub === 'goodbye') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');
      if (!channel) {
        db.prepare('UPDATE guild_config SET goodbye_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Goodbye messages disabled.')] });
      }
      db.prepare('UPDATE guild_config SET goodbye_channel = ?, goodbye_message = ? WHERE guild_id = ?')
        .run(channel.id, message || 'Goodbye, {username}!', guildId);
      return interaction.reply({ embeds: [successEmbed(`Goodbye channel set to ${channel}`)] });
    }

    if (sub === 'starboard') {
      const channel = interaction.options.getChannel('channel');
      const threshold = interaction.options.getInteger('threshold');
      if (!channel) {
        db.prepare('UPDATE guild_config SET starboard_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Starboard disabled.')] });
      }
      db.prepare('UPDATE guild_config SET starboard_channel = ?, starboard_threshold = ? WHERE guild_id = ?')
        .run(channel.id, threshold || 3, guildId);
      return interaction.reply({ embeds: [successEmbed(`Starboard set to ${channel} (${threshold || 3} stars required)`)] });
    }

    if (sub === 'joingate') {
      const days = interaction.options.getInteger('days');
      db.prepare('UPDATE guild_config SET join_gate_days = ? WHERE guild_id = ?').run(days, guildId);
      return interaction.reply({ embeds: [successEmbed(days ? `Join gate set to **${days} days** minimum account age.` : 'Join gate **disabled**.')] });
    }

    if (sub === 'economy') {
      const balance = interaction.options.getInteger('balance');
      db.prepare('UPDATE guild_config SET economy_starting_balance = ? WHERE guild_id = ?').run(balance, guildId);
      return interaction.reply({ embeds: [successEmbed(`Economy starting balance set to **${balance}** coins.`)] });
    }

    if (sub === 'ai') {
      const toggle = interaction.options.getString('toggle');
      const model = interaction.options.getString('model');
      const maxTokens = interaction.options.getInteger('max-tokens');
      const updates = [];
      if (toggle) {
        db.prepare('UPDATE guild_config SET ai_enabled = ? WHERE guild_id = ?').run(toggle === 'on' ? 1 : 0, guildId);
        updates.push(`AI ${toggle === 'on' ? 'enabled' : 'disabled'}`);
      }
      if (model) {
        db.prepare('UPDATE guild_config SET ai_model = ? WHERE guild_id = ?').run(model, guildId);
        updates.push(`Model: ${model}`);
      }
      if (maxTokens) {
        db.prepare('UPDATE guild_config SET ai_max_tokens = ? WHERE guild_id = ?').run(maxTokens, guildId);
        updates.push(`Max tokens: ${maxTokens}`);
      }
      if (!updates.length) return interaction.reply({ embeds: [errorEmbed('No changes specified.')], ephemeral: true });
      return interaction.reply({ embeds: [successEmbed(updates.join('\n'))] });
    }

    if (sub === 'timezone') {
      const tz = interaction.options.getString('tz');
      db.prepare('UPDATE guild_config SET timezone = ? WHERE guild_id = ?').run(tz, guildId);
      return interaction.reply({ embeds: [successEmbed(`Timezone set to **${tz}**.`)] });
    }

    if (sub === 'boostmsg') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');
      if (!channel) {
        db.prepare('UPDATE guild_config SET boost_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Boost announcements disabled.')] });
      }
      db.prepare('UPDATE guild_config SET boost_channel = ?, boost_message = ? WHERE guild_id = ?')
        .run(channel.id, message || '{user} just boosted the server!', guildId);
      return interaction.reply({ embeds: [successEmbed(`Boost announcements set to ${channel}`)] });
    }

    if (sub === 'raidprotection') {
      const joins = interaction.options.getInteger('joins');
      const seconds = interaction.options.getInteger('seconds');
      db.prepare('UPDATE guild_config SET raid_threshold = ?, raid_interval = ? WHERE guild_id = ?').run(joins, seconds, guildId);
      return interaction.reply({ embeds: [successEmbed(`Raid protection: **${joins}** joins in **${seconds}s** triggers lockdown.`)] });
    }
  },
};
