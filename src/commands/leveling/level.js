const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, paginatedEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');
const { xpForLevel } = require('../../handlers/xpHandler');

const PER_PAGE = 10;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('level')
    .setDescription('View rank cards and the XP leaderboard.')
    .addSubcommand(sub =>
      sub
        .setName('rank')
        .setDescription("View your or another member's rank card.")
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The member to view the rank of.')
            .setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('board')
        .setDescription('View the server XP leaderboard.')
        .addIntegerOption(option =>
          option
            .setName('page')
            .setDescription('Page number to view.')
            .setRequired(false)
            .setMinValue(1),
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'rank') {
      const user = interaction.options.getUser('user') || interaction.user;

      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, user.id);

      const profile = db.prepare('SELECT * FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, user.id);

      if (!profile || (profile.xp === 0 && profile.level === 0 && profile.messages === 0)) {
        return interaction.editReply({
          embeds: [errorEmbed(`${user.id === interaction.user.id ? 'You have' : `**${user.username}** has`} no XP yet. Start chatting to earn XP!`)],
        });
      }

      const position = db.prepare(
        'SELECT COUNT(*) + 1 as position FROM user_profiles WHERE guild_id = ? AND xp > (SELECT xp FROM user_profiles WHERE guild_id = ? AND user_id = ?)',
      ).get(guildId, guildId, user.id);

      const currentLevelXp = profile.level > 0 ? xpForLevel(profile.level - 1) : 0;
      const nextLevelXp = xpForLevel(profile.level);
      const progressXp = profile.xp - currentLevelXp;
      const neededXp = nextLevelXp - currentLevelXp;
      const percentage = Math.floor((progressXp / neededXp) * 100);

      const barLength = 20;
      const filledLength = Math.round((percentage / 100) * barLength);
      const progressBar = '\u2593'.repeat(filledLength) + '\u2591'.repeat(barLength - filledLength);

      const embed = createEmbed('level', {
        author: {
          name: `${user.username}'s Rank`,
          iconURL: user.displayAvatarURL({ dynamic: true }),
        },
        thumbnail: user.displayAvatarURL({ dynamic: true, size: 256 }),
        fields: [
          { name: 'Rank', value: `#${position.position}`, inline: true },
          { name: 'Level', value: `${profile.level}`, inline: true },
          { name: 'Total XP', value: `${profile.xp.toLocaleString()}`, inline: true },
          { name: 'Progress', value: `${progressBar}\n${progressXp.toLocaleString()} / ${neededXp.toLocaleString()} XP (${percentage}%)`, inline: false },
          { name: 'Messages', value: `${profile.messages.toLocaleString()}`, inline: true },
        ],
        footer: `Next level: ${(neededXp - progressXp).toLocaleString()} XP remaining`,
      });

      return interaction.editReply({ embeds: [embed] });

    } else if (sub === 'board') {
      const allUsers = db.prepare(
        'SELECT user_id, xp, level, messages FROM user_profiles WHERE guild_id = ? AND xp > 0 ORDER BY xp DESC',
      ).all(guildId);

      if (allUsers.length === 0) {
        return interaction.editReply({
          embeds: [errorEmbed('No one has earned any XP yet!')],
        });
      }

      const totalPages = Math.ceil(allUsers.length / PER_PAGE);
      const pages = [];

      for (let i = 0; i < allUsers.length; i += PER_PAGE) {
        const slice = allUsers.slice(i, i + PER_PAGE);
        const pageNum = Math.floor(i / PER_PAGE) + 1;

        const lines = slice.map((row, idx) => {
          const rank = i + idx + 1;
          let medal = '';
          if (rank === 1) medal = '\uD83E\uDD47 ';
          else if (rank === 2) medal = '\uD83E\uDD48 ';
          else if (rank === 3) medal = '\uD83E\uDD49 ';
          else medal = `**#${rank}** `;

          return `${medal}<@${row.user_id}>\nLevel **${row.level}** \u2022 ${row.xp.toLocaleString()} XP`;
        });

        pages.push(
          createEmbed('level', {
            title: `${interaction.guild.name} \u2014 XP Leaderboard`,
            description: lines.join('\n\n'),
            footer: `Page ${pageNum} of ${totalPages} \u2022 ${allUsers.length} ranked members`,
            thumbnail: interaction.guild.iconURL({ dynamic: true }),
          }),
        );
      }

      const requestedPage = interaction.options.getInteger('page');
      if (requestedPage && requestedPage <= totalPages) {
        if (pages.length === 1 || requestedPage === 1) {
          return paginatedEmbed(interaction, pages);
        }
        const reordered = [...pages.slice(requestedPage - 1), ...pages.slice(0, requestedPage - 1)];
        return paginatedEmbed(interaction, reordered);
      }

      return paginatedEmbed(interaction, pages);
    }
  },
};
