const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config');

const commands = [];

function readDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      readDir(fullPath);
    } else if (entry.name.endsWith('.js')) {
      const command = require(fullPath);
      if (command.data) commands.push(command.data.toJSON());
    }
  }
}

readDir(path.join(__dirname, 'commands'));

const rest = new REST({ version: '10' }).setToken(config.token);
const args = process.argv.slice(2);
const guildOnly = args.includes('--guild');
const globalOnly = args.includes('--global');

(async () => {
  try {
    console.log(`Registering ${commands.length} slash commands...`);

    if (guildOnly || (!globalOnly && config.guildId)) {
      if (!config.guildId) {
        console.error('GUILD_ID not set in .env');
        process.exit(1);
      }
      await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body: commands });
      console.log(`Registered to guild ${config.guildId}`);
    }

    if (globalOnly || !guildOnly) {
      await rest.put(Routes.applicationCommands(config.clientId), { body: commands });
      console.log('Registered globally (may take up to 1 hour)');
    }
  } catch (err) {
    console.error('Failed to register commands:', err);
    process.exit(1);
  }
})();
