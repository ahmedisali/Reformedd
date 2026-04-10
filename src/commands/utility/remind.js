const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ComponentType } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const TIME_REGEX = /^(\d+)\s*(m|h|d|w)$/i;

const UNIT_MS = {
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
};

const UNIT_LABELS = {
  m: 'minute',
  h: 'hour',
  d: 'day',
  w: 'week',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remind')
    .setDescription('Reminder commands.')
    .addSubcommand(sub =>
      sub
        .setName('set')
        .setDescription('Set a reminder.')
        .addStringOption(option =>
          option.setName('time').setDescription('When to remind you (e.g. 10m, 1h, 2d, 1w).').setRequired(true),
        )
        .addStringOption(option =>
          option.setName('message').setDescription('What to remind you about.').setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub.setName('list').setDescription('List all your active reminders.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'set') {
      await interaction.deferReply({ ephemeral: true });

      const timeStr = interaction.options.getString('time');
      const message = interaction.options.getString('message');

      const match = timeStr.match(TIME_REGEX);
      if (!match) {
        return interaction.editReply({
          embeds: [errorEmbed('Invalid time format. Use a number followed by `m` (minutes), `h` (hours), `d` (days), or `w` (weeks). Example: `10m`, `1h`, `2d`.')],
        });
      }

      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();

      if (amount <= 0) {
        return interaction.editReply({
          embeds: [errorEmbed('Time must be a positive number.')],
        });
      }

      const totalMs = amount * UNIT_MS[unit];
      const maxMs = 30 * 24 * 60 * 60 * 1000;
      if (totalMs > maxMs) {
        return interaction.editReply({
          embeds: [errorEmbed('Reminders cannot be set for more than 30 days in the future.')],
        });
      }

      const remindAt = new Date(Date.now() + totalMs);
      const remindAtISO = remindAt.toISOString();
      const unixTimestamp = Math.floor(remindAt.getTime() / 1000);

      db.prepare(
        'INSERT INTO reminders (user_id, channel_id, guild_id, message, remind_at) VALUES (?, ?, ?, ?, ?)',
      ).run(interaction.user.id, interaction.channelId, interaction.guildId, message, remindAtISO);

      const unitLabel = UNIT_LABELS[unit] + (amount !== 1 ? 's' : '');

      return interaction.editReply({
        embeds: [successEmbed(`Reminder set for **${amount} ${unitLabel}** from now (<t:${unixTimestamp}:R>).\n\n**Message:** ${message}`)],
      });

    } else if (sub === 'list') {
      await interaction.deferReply({ ephemeral: true });

      const reminders = db.prepare(
        'SELECT * FROM reminders WHERE user_id = ? ORDER BY remind_at ASC',
      ).all(interaction.user.id);

      if (reminders.length === 0) {
        return interaction.editReply({
          embeds: [createEmbed('info', { description: '\u2139\uFE0F You have no active reminders.' })],
        });
      }

      const displayed = reminders.slice(0, 10);

      const description = displayed.map((r) => {
        const unixTimestamp = Math.floor(new Date(r.remind_at).getTime() / 1000);
        const truncatedMsg = r.message.length > 50 ? r.message.slice(0, 47) + '...' : r.message;
        return `**ID: ${r.id}** | ${truncatedMsg}\nFires <t:${unixTimestamp}:R>`;
      }).join('\n\n');

      const embed = createEmbed('info', {
        title: `Your Reminders (${reminders.length})`,
        description,
        footer: reminders.length > 10 ? 'Showing first 10 reminders.' : undefined,
      });

      const components = [];

      if (displayed.length === 1) {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`reminder_delete_${displayed[0].id}`)
            .setLabel(`Delete #${displayed[0].id}`)
            .setStyle(ButtonStyle.Danger),
        );
        components.push(row);
      } else {
        const selectRow = new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId('reminder_delete_select')
            .setPlaceholder('Select a reminder to delete...')
            .addOptions(
              displayed.map((r) => {
                const truncatedMsg = r.message.length > 50 ? r.message.slice(0, 47) + '...' : r.message;
                return {
                  label: `#${r.id}: ${truncatedMsg}`,
                  value: String(r.id),
                  description: `Fires at ${new Date(r.remind_at).toUTCString()}`.slice(0, 100),
                };
              }),
            ),
        );
        components.push(selectRow);
      }

      const reply = await interaction.editReply({ embeds: [embed], components });

      const collector = reply.createMessageComponentCollector({
        filter: (i) => i.user.id === interaction.user.id,
        time: 60 * 1000,
        max: 1,
      });

      collector.on('collect', async (i) => {
        let reminderId;
        if (i.isButton()) {
          reminderId = i.customId.replace('reminder_delete_', '');
        } else if (i.isStringSelectMenu()) {
          reminderId = i.values[0];
        }

        const result = db.prepare(
          'DELETE FROM reminders WHERE id = ? AND user_id = ?',
        ).run(reminderId, interaction.user.id);

        if (result.changes > 0) {
          await i.update({
            embeds: [successEmbed(`Reminder **#${reminderId}** has been deleted.`)],
            components: [],
          });
        } else {
          await i.update({
            embeds: [errorEmbed('That reminder was not found or already expired.')],
            components: [],
          });
        }
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.editReply({ components: [] }).catch(() => {});
        }
      });
    }
  },
};
