const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

/**
 * Load all event files from src/events and register them on the client.
 * Each event file must export { name: string, once?: boolean, execute: Function }.
 * @param {import('discord.js').Client} client
 */
function loadEvents(client) {
  const eventsPath = path.join(__dirname, '..', 'events');
  const files = fs.readdirSync(eventsPath).filter((f) => f.endsWith('.js'));
  let loaded = 0;

  for (const file of files) {
    try {
      const event = require(path.join(eventsPath, file));
      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
      } else {
        client.on(event.name, (...args) => event.execute(...args, client));
      }
      loaded++;
    } catch (err) {
      logger.error(`Failed to load event ${file}:`, err.message);
    }
  }

  logger.info(`Loaded ${loaded} events`);
}

module.exports = { loadEvents };
