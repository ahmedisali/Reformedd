const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

/**
 * Recursively load all command files from src/commands and register them on the client.
 * Each command file must export { data: SlashCommandBuilder, execute: Function }.
 * @param {import('discord.js').Client} client
 */
function loadCommands(client) {
  const commandsPath = path.join(__dirname, '..', 'commands');
  let loaded = 0;

  function readDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        readDir(fullPath);
      } else if (entry.name.endsWith('.js')) {
        try {
          const command = require(fullPath);
          if (!command.data || !command.execute) {
            logger.warn(`Skipping ${fullPath} — missing data or execute export`);
            continue;
          }
          client.commands.set(command.data.name, command);
          loaded++;
        } catch (err) {
          logger.error(`Failed to load command ${fullPath}:`, err.message);
        }
      }
    }
  }

  readDir(commandsPath);
  logger.info(`Loaded ${loaded} commands`);
}

module.exports = { loadCommands };
