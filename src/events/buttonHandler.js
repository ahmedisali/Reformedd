const { db } = require('../database/db');
const { successEmbed, errorEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

module.exports = {
  name: 'interactionCreate',

  /** @param {import('discord.js').Interaction} interaction */
  async execute(interaction) {
    if (!interaction.isButton()) return;

    // --- Reaction role buttons (persistent) ---
    if (interaction.customId.startsWith('rr_')) {
      const rowId = interaction.customId.replace('rr_', '');

      const row = db
        .prepare('SELECT * FROM reaction_roles WHERE id = ?')
        .get(rowId);

      if (!row) {
        return interaction.reply({
          embeds: [errorEmbed('This reaction role no longer exists.')],
          ephemeral: true,
        });
      }

      const member = interaction.member;
      const role = interaction.guild.roles.cache.get(row.role_id);

      if (!role) {
        return interaction.reply({
          embeds: [errorEmbed('The configured role no longer exists.')],
          ephemeral: true,
        });
      }

      try {
        if (member.roles.cache.has(role.id)) {
          await member.roles.remove(role);
          return interaction.reply({
            embeds: [successEmbed(`Removed the **${role.name}** role.`)],
            ephemeral: true,
          });
        } else {
          await member.roles.add(role);
          return interaction.reply({
            embeds: [successEmbed(`Added the **${role.name}** role.`)],
            ephemeral: true,
          });
        }
      } catch (err) {
        logger.error('Reaction role toggle failed:', err.message);
        return interaction.reply({
          embeds: [errorEmbed('Failed to toggle the role. Check my permissions and role hierarchy.')],
          ephemeral: true,
        });
      }
    }

    // --- Giveaway entry button (persistent) ---
    if (interaction.customId.startsWith('giveaway_enter_')) {
      const giveawayId = parseInt(interaction.customId.replace('giveaway_enter_', ''));
      const giveaway = db.prepare('SELECT * FROM giveaways WHERE id = ? AND ended = 0').get(giveawayId);

      if (!giveaway) {
        return interaction.reply({ embeds: [errorEmbed('This giveaway has ended.')], ephemeral: true });
      }

      const existing = db
        .prepare('SELECT * FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?')
        .get(giveawayId, interaction.user.id);

      if (existing) {
        db.prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?').run(giveawayId, interaction.user.id);
        return interaction.reply({ embeds: [successEmbed('You have left the giveaway.')], ephemeral: true });
      }

      db.prepare('INSERT INTO giveaway_entries (giveaway_id, user_id) VALUES (?, ?)').run(giveawayId, interaction.user.id);
      const count = db.prepare('SELECT COUNT(*) as c FROM giveaway_entries WHERE giveaway_id = ?').get(giveawayId).c;
      return interaction.reply({ embeds: [successEmbed(`You have entered the giveaway! (${count} entries)`)], ephemeral: true });
    }

    // --- Ticket close button (persistent) ---
    if (interaction.customId === 'ticket_close') {
      const guildId = interaction.guild.id;
      const ticket = db
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND channel_id = ? AND status = ?')
        .get(guildId, interaction.channel.id, 'open');

      if (!ticket) {
        return interaction.reply({
          embeds: [errorEmbed('This ticket is already closed or does not exist.')],
          ephemeral: true,
        });
      }

      db.prepare('UPDATE tickets SET status = ? WHERE id = ?').run('closed', ticket.id);

      await interaction.reply({
        embeds: [successEmbed('This ticket has been closed. The channel will be deleted in 5 seconds.')],
      });

      setTimeout(async () => {
        await interaction.channel.delete().catch(() => {});
      }, 5000);
    }
  },
};
