const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { db } = require('../../database/db');
const { successEmbed, errorEmbed, createEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Configure server settings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommandGroup((group) =>
      group
        .setName('logs')
        .setDescription('Mod log settings')
        .addSubcommand((sub) =>
          sub
            .setName('set')
            .setDescription('Set the mod log channel')
            .addChannelOption((opt) =>
              opt
                .setName('channel')
                .setDescription('The channel for mod logs')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
            )
        )
        .addSubcommand((sub) => sub.setName('disable').setDescription('Disable mod log channel'))
    )
    .addSubcommandGroup((group) =>
      group
        .setName('welcome')
        .setDescription('Welcome message settings')
        .addSubcommand((sub) =>
          sub
            .setName('set')
            .setDescription('Set welcome channel and message')
            .addChannelOption((opt) =>
              opt
                .setName('channel')
                .setDescription('The welcome channel')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
            )
            .addStringOption((opt) =>
              opt
                .setName('message')
                .setDescription('Welcome message. Use {user} for mention, {server} for server name')
                .setRequired(false)
            )
        )
        .addSubcommand((sub) => sub.setName('disable').setDescription('Disable welcome messages'))
    )
    .addSubcommandGroup((group) =>
      group
        .setName('levelup')
        .setDescription('Level-up announcement settings')
        .addSubcommand((sub) =>
          sub
            .setName('set')
            .setDescription('Set the level-up announcement channel')
            .addChannelOption((opt) =>
              opt
                .setName('channel')
                .setDescription('The channel for level-up announcements')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
            )
        )
        .addSubcommand((sub) => sub.setName('disable').setDescription('Disable level-up announcements'))
    )
    .addSubcommandGroup((group) =>
      group
        .setName('automod')
        .setDescription('Auto-moderation settings')
        .addSubcommand((sub) => sub.setName('enable').setDescription('Enable auto-moderation'))
        .addSubcommand((sub) => sub.setName('disable').setDescription('Disable auto-moderation'))
        .addSubcommand((sub) => sub.setName('status').setDescription('View auto-mod status'))
    )
    .addSubcommandGroup((group) =>
      group
        .setName('badwords')
        .setDescription('Manage the bad words filter')
        .addSubcommand((sub) =>
          sub
            .setName('add')
            .setDescription('Add a word to the filter')
            .addStringOption((opt) => opt.setName('word').setDescription('The word to block').setRequired(true))
        )
        .addSubcommand((sub) =>
          sub
            .setName('remove')
            .setDescription('Remove a word from the filter')
            .addStringOption((opt) => opt.setName('word').setDescription('The word to unblock').setRequired(true))
        )
        .addSubcommand((sub) => sub.setName('list').setDescription('List all blocked words'))
    ),

  permissions: ['ManageGuild'],
  cooldown: 3,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const group = interaction.options.getSubcommandGroup();
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    // Ensure guild config row exists
    db.prepare('INSERT OR IGNORE INTO guild_config (guild_id) VALUES (?)').run(guildId);

    // --- LOGS ---
    if (group === 'logs') {
      if (sub === 'set') {
        const channel = interaction.options.getChannel('channel');
        db.prepare('UPDATE guild_config SET log_channel = ? WHERE guild_id = ?').run(channel.id, guildId);
        return interaction.reply({ embeds: [successEmbed(`Mod log channel set to ${channel}`)] });
      }
      if (sub === 'disable') {
        db.prepare('UPDATE guild_config SET log_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Mod log channel disabled.')] });
      }
    }

    // --- WELCOME ---
    if (group === 'welcome') {
      if (sub === 'set') {
        const channel = interaction.options.getChannel('channel');
        const message = interaction.options.getString('message') || 'Welcome to the server, {user}!';
        db.prepare('UPDATE guild_config SET welcome_channel = ?, welcome_message = ? WHERE guild_id = ?').run(
          channel.id,
          message,
          guildId
        );
        return interaction.reply({
          embeds: [successEmbed(`Welcome channel set to ${channel}\nMessage: ${message}`)],
        });
      }
      if (sub === 'disable') {
        db.prepare('UPDATE guild_config SET welcome_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Welcome messages disabled.')] });
      }
    }

    // --- LEVELUP ---
    if (group === 'levelup') {
      if (sub === 'set') {
        const channel = interaction.options.getChannel('channel');
        db.prepare('UPDATE guild_config SET levelup_channel = ? WHERE guild_id = ?').run(channel.id, guildId);
        return interaction.reply({ embeds: [successEmbed(`Level-up channel set to ${channel}`)] });
      }
      if (sub === 'disable') {
        db.prepare('UPDATE guild_config SET levelup_channel = NULL WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Level-up announcements disabled.')] });
      }
    }

    // --- AUTOMOD ---
    if (group === 'automod') {
      if (sub === 'enable') {
        db.prepare('UPDATE guild_config SET automod_enabled = 1 WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Auto-moderation **enabled**.')]});
      }
      if (sub === 'disable') {
        db.prepare('UPDATE guild_config SET automod_enabled = 0 WHERE guild_id = ?').run(guildId);
        return interaction.reply({ embeds: [successEmbed('Auto-moderation **disabled**.')] });
      }
      if (sub === 'status') {
        const row = db.prepare('SELECT automod_enabled FROM guild_config WHERE guild_id = ?').get(guildId);
        const status = row?.automod_enabled ? 'Enabled' : 'Disabled';
        return interaction.reply({
          embeds: [createEmbed({ title: 'Auto-Mod Status', description: `Auto-moderation is currently **${status}**.` })],
        });
      }
    }

    // --- BADWORDS ---
    if (group === 'badwords') {
      if (sub === 'add') {
        const word = interaction.options.getString('word').toLowerCase().trim();
        try {
          db.prepare('INSERT INTO bad_words (guild_id, word) VALUES (?, ?)').run(guildId, word);
          return interaction.reply({ embeds: [successEmbed(`Added **${word}** to the filter.`)], ephemeral: true });
        } catch {
          return interaction.reply({ embeds: [errorEmbed('That word is already in the filter.')], ephemeral: true });
        }
      }
      if (sub === 'remove') {
        const word = interaction.options.getString('word').toLowerCase().trim();
        const result = db.prepare('DELETE FROM bad_words WHERE guild_id = ? AND word = ?').run(guildId, word);
        if (result.changes === 0) {
          return interaction.reply({ embeds: [errorEmbed('That word is not in the filter.')], ephemeral: true });
        }
        return interaction.reply({ embeds: [successEmbed(`Removed **${word}** from the filter.`)], ephemeral: true });
      }
      if (sub === 'list') {
        const words = db.prepare('SELECT word FROM bad_words WHERE guild_id = ?').all(guildId);
        if (!words.length) {
          return interaction.reply({ embeds: [createEmbed({ title: 'Bad Words Filter', description: 'No words in the filter.' })], ephemeral: true });
        }
        const list = words.map((r) => `\`${r.word}\``).join(', ');
        return interaction.reply({
          embeds: [createEmbed({ title: 'Bad Words Filter', description: list })],
          ephemeral: true,
        });
      }
    }
  },
};
