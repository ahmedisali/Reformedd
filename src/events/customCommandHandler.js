const { db } = require('../database/db');

const config = require('../../config');
const prefix = config.prefix || '!';

module.exports = {
  name: 'messageCreate',

  /** @param {import('discord.js').Message} message */
  async execute(message) {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmdName = args.shift().toLowerCase();

    // --- Check aliases first and resolve to a custom command name ---
    const alias = db.prepare(
      'SELECT command FROM command_aliases WHERE guild_id = ? AND alias = ?',
    ).get(message.guild.id, cmdName);

    const resolvedName = alias ? alias.command : cmdName;

    // --- Look up the custom command ---
    const customCmd = db.prepare(
      'SELECT * FROM custom_commands WHERE guild_id = ? AND name = ?',
    ).get(message.guild.id, resolvedName);

    if (!customCmd) return;

    let response = customCmd.content
      .replace(/{user}/g, `${message.author}`)
      .replace(/{username}/g, message.author.username)
      .replace(/{server}/g, message.guild.name)
      .replace(/{membercount}/g, `${message.guild.memberCount}`)
      .replace(/{channel}/g, `${message.channel}`)
      .replace(/{random:([^}]+)}/g, (_, opts) => {
        const choices = opts.split('|');
        return choices[Math.floor(Math.random() * choices.length)];
      });

    await message.channel.send(response);
  },
};
