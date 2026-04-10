const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');
const { xpForLevel } = require('../../handlers/xpHandler');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('xpadmin')
    .setDescription('Admin commands for managing XP and levels.')
    .addSubcommand(sub =>
      sub
        .setName('level')
        .setDescription("Set a member's level.")
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to set the level for.')
            .setRequired(true),
        )
        .addIntegerOption(option =>
          option
            .setName('level')
            .setDescription('The level to set (0-1000).')
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(1000),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('xp')
        .setDescription("Set a member's XP.")
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to set XP for.')
            .setRequired(true),
        )
        .addIntegerOption(option =>
          option
            .setName('xp')
            .setDescription('The XP amount to set (0-999999).')
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(999999),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('multiplier')
        .setDescription('Set an XP multiplier for a role.')
        .addRoleOption(option =>
          option
            .setName('role')
            .setDescription('The role to set the multiplier for.')
            .setRequired(true),
        )
        .addNumberOption(option =>
          option
            .setName('multiplier')
            .setDescription('The XP multiplier (0.1-5.0). Set to 1.0 to reset.')
            .setRequired(true)
            .setMinValue(0.1)
            .setMaxValue(5.0),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  permissions: [PermissionFlagsBits.ManageGuild],
  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case 'level':
        return this.handleLevel(interaction);
      case 'xp':
        return this.handleXp(interaction);
      case 'multiplier':
        return this.handleMultiplier(interaction);
    }
  },

  async handleLevel(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const level = interaction.options.getInteger('level');
    const guildId = interaction.guild.id;

    if (user.bot) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot set levels for bots.')] });
    }

    // Calculate XP for the target level (total XP at the start of that level)
    let totalXp = 0;
    for (let i = 0; i < level; i++) {
      totalXp += xpForLevel(i);
    }

    // Ensure profile exists
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, user.id);

    db.prepare('UPDATE user_profiles SET level = ?, xp = ? WHERE guild_id = ? AND user_id = ?')
      .run(level, totalXp, guildId, user.id);

    return interaction.editReply({
      embeds: [successEmbed(`Set **${user.username}**'s level to **${level}** (${totalXp.toLocaleString()} XP).`)],
    });
  },

  async handleXp(interaction) {
    await interaction.deferReply();

    const user = interaction.options.getUser('user');
    const xp = interaction.options.getInteger('xp');
    const guildId = interaction.guild.id;

    if (user.bot) {
      return interaction.editReply({ embeds: [errorEmbed('You cannot set XP for bots.')] });
    }

    // Recalculate level from XP
    let level = 0;
    while (xp >= xpForLevel(level)) {
      level++;
    }

    // Ensure profile exists
    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, user.id);

    db.prepare('UPDATE user_profiles SET xp = ?, level = ? WHERE guild_id = ? AND user_id = ?')
      .run(xp, level, guildId, user.id);

    return interaction.editReply({
      embeds: [successEmbed(`Set **${user.username}**'s XP to **${xp.toLocaleString()}** (Level ${level}).`)],
    });
  },

  async handleMultiplier(interaction) {
    await interaction.deferReply();

    const role = interaction.options.getRole('role');
    const multiplier = interaction.options.getNumber('multiplier');
    const guildId = interaction.guild.id;

    // If multiplier is 1.0, remove the entry (reset to normal)
    if (multiplier === 1.0) {
      db.prepare('DELETE FROM xp_multipliers WHERE guild_id = ? AND role_id = ?').run(guildId, role.id);
      return interaction.editReply({
        embeds: [successEmbed(`XP multiplier for **${role.name}** has been reset to default (1.0x).`)],
      });
    }

    db.prepare('INSERT OR REPLACE INTO xp_multipliers (guild_id, role_id, multiplier) VALUES (?, ?, ?)')
      .run(guildId, role.id, multiplier);

    return interaction.editReply({
      embeds: [successEmbed(`XP multiplier for **${role.name}** set to **${multiplier}x**.`)],
    });
  },
};
