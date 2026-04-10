const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View or edit your profile.')
    .addSubcommand(sub =>
      sub
        .setName('view')
        .setDescription('View a user\'s profile.')
        .addUserOption(opt =>
          opt
            .setName('user')
            .setDescription('The user to view (defaults to you).')
            .setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Update your profile.')
        .addStringOption(opt =>
          opt
            .setName('field')
            .setDescription('The field to set.')
            .setRequired(true)
            .addChoices(
              { name: 'bio', value: 'bio' },
              { name: 'color', value: 'color' },
            ),
        )
        .addStringOption(opt =>
          opt
            .setName('value')
            .setDescription('The value to set.')
            .setRequired(true),
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'view') {
      await interaction.deferReply();

      const user = interaction.options.getUser('user') || interaction.user;
      const userId = user.id;

      // Ensure profile exists
      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

      const profile = db.prepare(
        'SELECT * FROM user_profiles WHERE guild_id = ? AND user_id = ?',
      ).get(guildId, userId);

      // Calculate server rank by XP
      const rank = db.prepare(
        'SELECT COUNT(*) as rank FROM user_profiles WHERE guild_id = ? AND xp > ?',
      ).get(guildId, profile.xp || 0);
      const serverRank = (rank?.rank || 0) + 1;

      // Check marriage
      const marriage = db.prepare(
        'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
      ).get(guildId, userId, userId);

      let marriedTo = null;
      if (marriage) {
        const partnerId = marriage.user1_id === userId ? marriage.user2_id : marriage.user1_id;
        marriedTo = partnerId;
      }

      const embedColor = profile.profile_color
        ? parseInt(profile.profile_color.replace('#', ''), 16)
        : undefined;

      const fields = [
        { name: 'Level', value: `${profile.level || 0}`, inline: true },
        { name: 'XP', value: `${(profile.xp || 0).toLocaleString()}`, inline: true },
        { name: 'Rank', value: `#${serverRank}`, inline: true },
        { name: 'Coins', value: `${(profile.coins || 0).toLocaleString()}`, inline: true },
        { name: 'Bank', value: `${(profile.bank || 0).toLocaleString()}`, inline: true },
        { name: 'Reputation', value: `${profile.rep || 0}`, inline: true },
        { name: 'Messages', value: `${(profile.messages || 0).toLocaleString()}`, inline: true },
      ];

      if (marriedTo) {
        fields.push({ name: 'Married To', value: `<@${marriedTo}>`, inline: true });
      }

      const embed = createEmbed('default', {
        author: {
          name: `${user.username}'s Profile`,
          iconURL: user.displayAvatarURL({ dynamic: true }),
        },
        description: profile.bio || '*No bio set.*',
        thumbnail: user.displayAvatarURL({ dynamic: true, size: 256 }),
        fields,
        color: embedColor,
        footer: `Server rank #${serverRank}`,
      });

      return interaction.editReply({ embeds: [embed] });
    }

    if (sub === 'set') {
      const field = interaction.options.getString('field');
      const value = interaction.options.getString('value');
      const userId = interaction.user.id;

      // Ensure profile exists
      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

      if (field === 'bio') {
        if (value.length > 200) {
          return interaction.reply({
            embeds: [errorEmbed('Bio must be 200 characters or less.')],
            ephemeral: true,
          });
        }

        db.prepare('UPDATE user_profiles SET bio = ? WHERE guild_id = ? AND user_id = ?').run(value, guildId, userId);

        return interaction.reply({
          embeds: [successEmbed(`Your bio has been updated!`)],
        });
      }

      if (field === 'color') {
        const hexRegex = /^#?([0-9A-Fa-f]{6})$/;
        const match = value.match(hexRegex);
        if (!match) {
          return interaction.reply({
            embeds: [errorEmbed('Invalid hex color. Use a format like `#ff0000`.')],
            ephemeral: true,
          });
        }

        const color = `#${match[1].toLowerCase()}`;
        db.prepare('UPDATE user_profiles SET profile_color = ? WHERE guild_id = ? AND user_id = ?').run(color, guildId, userId);

        return interaction.reply({
          embeds: [successEmbed(`Your profile color has been set to **${color}**.`)],
        });
      }
    }
  },
};
