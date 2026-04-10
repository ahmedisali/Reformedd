const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const ONE_DAY = 24 * 60 * 60 * 1000;
const MEDALS = ['🥇', '🥈', '🥉'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rep')
    .setDescription('Reputation system commands.')
    .addSubcommand(sub =>
      sub
        .setName('give')
        .setDescription('Give a reputation point to another user.')
        .addUserOption(opt => opt.setName('user').setDescription('The user to give rep to.').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for giving rep.').setRequired(false)),
    )
    .addSubcommand(sub =>
      sub
        .setName('board')
        .setDescription('View the top 10 users by reputation.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'give') {
      const target = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');
      const userId = interaction.user.id;

      if (target.id === userId) {
        return interaction.reply({
          embeds: [errorEmbed('You cannot give reputation to yourself.')],
          ephemeral: true,
        });
      }

      if (target.bot) {
        return interaction.reply({
          embeds: [errorEmbed('You cannot give reputation to a bot.')],
          ephemeral: true,
        });
      }

      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

      const giverProfile = db.prepare('SELECT last_rep FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

      if (giverProfile?.last_rep) {
        const lastRep = new Date(giverProfile.last_rep).getTime();
        const elapsed = Date.now() - lastRep;

        if (elapsed < ONE_DAY) {
          const remaining = ONE_DAY - elapsed;
          const hours = Math.floor(remaining / 3600000);
          const minutes = Math.floor((remaining % 3600000) / 60000);
          return interaction.reply({
            embeds: [errorEmbed(`You can give rep again in **${hours}h ${minutes}m**.`)],
            ephemeral: true,
          });
        }
      }

      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, target.id);

      db.prepare('UPDATE user_profiles SET rep = rep + 1 WHERE guild_id = ? AND user_id = ?').run(guildId, target.id);

      db.prepare("UPDATE user_profiles SET last_rep = datetime('now') WHERE guild_id = ? AND user_id = ?").run(guildId, userId);

      const updated = db.prepare('SELECT rep FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, target.id);

      const description = reason
        ? `You gave **+1 rep** to ${target} for: ${reason}`
        : `You gave **+1 rep** to ${target}!`;

      const embed = createEmbed('success', {
        title: '+1 Rep!',
        description: `${description}\n${target.username} now has **${updated.rep}** rep.`,
        thumbnail: target.displayAvatarURL({ dynamic: true }),
      });

      return interaction.reply({ embeds: [embed] });

    } else if (sub === 'board') {
      await interaction.deferReply();

      const rows = db.prepare(
        'SELECT user_id, rep FROM user_profiles WHERE guild_id = ? AND rep > 0 ORDER BY rep DESC LIMIT 10',
      ).all(guildId);

      if (rows.length === 0) {
        return interaction.editReply({
          embeds: [errorEmbed('No one has any reputation yet.')],
        });
      }

      const lines = rows.map((row, i) => {
        const prefix = i < 3 ? MEDALS[i] : `**#${i + 1}**`;
        return `${prefix} <@${row.user_id}> - **${row.rep}** rep`;
      });

      const embed = createEmbed('default', {
        title: 'Reputation Leaderboard',
        description: lines.join('\n'),
        footer: `Top ${rows.length} users by reputation`,
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
