const { checkCooldown } = require('../handlers/cooldownHandler');
const { errorEmbed } = require('../utils/embeds');
const { checkPermissions } = require('../utils/permissions');
const logger = require('../utils/logger');
const config = require('../../config');

module.exports = {
  name: 'interactionCreate',
  /** @param {import('discord.js').Interaction} interaction */
  async execute(interaction) {
    // Handle button interactions (pagination, games, tickets, etc.)
    if (interaction.isButton() || interaction.isStringSelectMenu()) {
      // These are handled by collectors in the originating command
      return;
    }

    if (interaction.isModalSubmit()) {
      // Modal submissions handled by collectors
      return;
    }

    if (interaction.isAutocomplete()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (command?.autocomplete) {
        try {
          await command.autocomplete(interaction);
        } catch (err) {
          logger.error(`Autocomplete error for /${interaction.commandName}:`, err);
        }
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
      logger.warn(`Unknown command: ${interaction.commandName}`);
      return;
    }

    // Owner-only check
    if (command.ownerOnly && !config.ownerIds.includes(interaction.user.id)) {
      return interaction.reply({
        embeds: [errorEmbed('This command is restricted to bot owners.')],
        ephemeral: true,
      });
    }

    // Permission check
    if (command.permissions) {
      const denied = checkPermissions(interaction.member, command.permissions);
      if (denied) {
        return interaction.reply({ embeds: [errorEmbed(denied)], ephemeral: true });
      }
    }

    // Cooldown check
    if (command.cooldown) {
      const { onCooldown, remaining } = checkCooldown(
        interaction.commandName,
        interaction.user.id,
        command.cooldown
      );
      if (onCooldown) {
        return interaction.reply({
          embeds: [errorEmbed(`Please wait **${remaining}s** before using this command again.`)],
          ephemeral: true,
        });
      }
    }

    try {
      await command.execute(interaction);
    } catch (err) {
      logger.error(`Error executing /${interaction.commandName}:`, err);
      const reply = {
        embeds: [errorEmbed('Something went wrong while executing this command.')],
        ephemeral: true,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(reply).catch(() => {});
      } else {
        await interaction.reply(reply).catch(() => {});
      }
    }
  },
};
