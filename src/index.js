const { Client, Collection, GatewayIntentBits, Partials } = require('discord.js');
const config = require('../config');
const { initDatabase } = require('./database/db');
const { loadCommands } = require('./handlers/commandHandler');
const { loadEvents } = require('./handlers/eventHandler');
const { startScheduler } = require('./utils/scheduler');
const logger = require('./utils/logger');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.GuildMember],
});

// Collections
client.commands = new Collection();
client.musicQueues = new Collection();

// Initialize
initDatabase();
loadCommands(client);
loadEvents(client);

// Login then start ancillary services
client.login(config.token).then(() => {
  startScheduler(client);

  // Launch dashboard if credentials exist
  if (config.clientSecret) {
    require('./dashboard/server').start(client);
  }
});

// Graceful shutdown
function shutdown(signal) {
  logger.info(`Received ${signal} — shutting down gracefully`);
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled rejection:', err);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception:', err);
  process.exit(1);
});
