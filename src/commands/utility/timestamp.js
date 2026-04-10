const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

const FORMAT_MAP = {
  'short-time': 't',
  'long-time': 'T',
  'short-date': 'd',
  'long-date': 'D',
  'short-datetime': 'f',
  'long-datetime': 'F',
  'relative': 'R',
};

const FORMAT_LABELS = {
  't': 'Short Time',
  'T': 'Long Time',
  'd': 'Short Date',
  'D': 'Long Date',
  'f': 'Short Date/Time',
  'F': 'Long Date/Time',
  'R': 'Relative',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timestamp')
    .setDescription('Generate Discord timestamp syntax from a date string.')
    .addStringOption(option =>
      option
        .setName('date')
        .setDescription('The date/time to convert (e.g. "2024-12-25", "Jan 1 2025 3:00 PM").')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('format')
        .setDescription('Specific format to display (default: show all).')
        .addChoices(
          { name: 'Short Time (t)', value: 'short-time' },
          { name: 'Long Time (T)', value: 'long-time' },
          { name: 'Short Date (d)', value: 'short-date' },
          { name: 'Long Date (D)', value: 'long-date' },
          { name: 'Short Date/Time (f)', value: 'short-datetime' },
          { name: 'Long Date/Time (F)', value: 'long-datetime' },
          { name: 'Relative (R)', value: 'relative' },
        ),
    ),

  cooldown: 3,

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const dateStr = interaction.options.getString('date');
    const formatChoice = interaction.options.getString('format');

    const parsed = new Date(dateStr);

    if (isNaN(parsed.getTime())) {
      return interaction.editReply({
        embeds: [errorEmbed('Could not parse that date. Try formats like:\n`2024-12-25`\n`Jan 1 2025 3:00 PM`\n`2024-12-25T15:00:00`')],
      });
    }

    const unix = Math.floor(parsed.getTime() / 1000);

    if (formatChoice) {
      const code = FORMAT_MAP[formatChoice];
      const label = FORMAT_LABELS[code];
      const syntax = `<t:${unix}:${code}>`;

      const embed = createEmbed('info', {
        title: 'Discord Timestamp',
        description: `**${label}**\n\`${syntax}\` \u2192 ${syntax}`,
        footer: `Unix: ${unix}`,
      });

      return interaction.editReply({ embeds: [embed] });
    }

    // Show all formats
    const lines = Object.entries(FORMAT_LABELS).map(([code, label]) => {
      const syntax = `<t:${unix}:${code}>`;
      return `**${label}**\n\`${syntax}\` \u2192 ${syntax}`;
    });

    const embed = createEmbed('info', {
      title: 'Discord Timestamps',
      description: lines.join('\n\n'),
      footer: `Unix: ${unix} | Parsed: ${parsed.toUTCString()}`,
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
