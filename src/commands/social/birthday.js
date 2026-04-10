const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('birthday')
    .setDescription('Manage your birthday.')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set your birthday.')
        .addIntegerOption(opt =>
          opt
            .setName('month')
            .setDescription('Birth month (1-12).')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(12),
        )
        .addIntegerOption(opt =>
          opt
            .setName('day')
            .setDescription('Birth day (1-31).')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(31),
        ),
    )
    .addSubcommand(sub =>
      sub.setName('remove').setDescription('Remove your birthday.'),
    )
    .addSubcommand(sub =>
      sub.setName('list').setDescription('Show upcoming birthdays in the next 30 days.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    if (sub === 'set') {
      const month = interaction.options.getInteger('month');
      const day = interaction.options.getInteger('day');

      // Basic date validation
      const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (day > daysInMonth[month - 1]) {
        return interaction.reply({
          embeds: [errorEmbed(`Invalid date: month ${month} does not have ${day} days.`)],
          ephemeral: true,
        });
      }

      db.prepare(
        'INSERT OR REPLACE INTO birthdays (guild_id, user_id, month, day) VALUES (?, ?, ?, ?)',
      ).run(guildId, userId, month, day);

      return interaction.reply({
        embeds: [successEmbed(`Your birthday has been set to **${monthName(month)} ${day}**!`)],
      });
    }

    if (sub === 'remove') {
      const existing = db.prepare('SELECT * FROM birthdays WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
      if (!existing) {
        return interaction.reply({
          embeds: [errorEmbed('You don\'t have a birthday set.')],
          ephemeral: true,
        });
      }

      db.prepare('DELETE FROM birthdays WHERE guild_id = ? AND user_id = ?').run(guildId, userId);

      return interaction.reply({
        embeds: [successEmbed('Your birthday has been removed.')],
      });
    }

    if (sub === 'list') {
      await interaction.deferReply();

      const allBirthdays = db.prepare('SELECT * FROM birthdays WHERE guild_id = ?').all(guildId);

      if (allBirthdays.length === 0) {
        return interaction.editReply({
          embeds: [errorEmbed('No birthdays have been set in this server.')],
        });
      }

      const now = new Date();
      const todayMonth = now.getMonth() + 1;
      const todayDay = now.getDate();

      // Calculate days until each birthday and filter to next 30 days
      const upcoming = allBirthdays
        .map(b => {
          let daysUntil = getDaysUntil(todayMonth, todayDay, b.month, b.day);
          return { ...b, daysUntil };
        })
        .filter(b => b.daysUntil <= 30)
        .sort((a, b) => a.daysUntil - b.daysUntil);

      if (upcoming.length === 0) {
        return interaction.editReply({
          embeds: [errorEmbed('No birthdays in the next 30 days.')],
        });
      }

      const lines = upcoming.map(b => {
        const label = b.daysUntil === 0 ? '**TODAY!**' : `in ${b.daysUntil} day${b.daysUntil !== 1 ? 's' : ''}`;
        return `<@${b.user_id}> - **${monthName(b.month)} ${b.day}** (${label})`;
      });

      const embed = createEmbed('default', {
        title: 'Upcoming Birthdays',
        description: lines.join('\n'),
        footer: `${upcoming.length} birthday${upcoming.length !== 1 ? 's' : ''} in the next 30 days`,
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};

/**
 * Calculate the number of days from (fromMonth, fromDay) until (toMonth, toDay).
 * If the target date has already passed this year, wrap to next year.
 */
function getDaysUntil(fromMonth, fromDay, toMonth, toDay) {
  const now = new Date();
  const year = now.getFullYear();

  let target = new Date(year, toMonth - 1, toDay);
  const today = new Date(year, fromMonth - 1, fromDay);

  if (target < today) {
    target = new Date(year + 1, toMonth - 1, toDay);
  }

  const diff = target - today;
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

function monthName(month) {
  const names = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return names[month - 1];
}
