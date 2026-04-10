const { Collection } = require('discord.js');

/** In-memory cooldown store: commandName -> userId -> expiresAt */
const cooldowns = new Collection();

/**
 * Check if a user is on cooldown for a command.
 * @param {string} commandName
 * @param {string} userId
 * @param {number} cooldownSeconds - cooldown duration in seconds
 * @returns {{ onCooldown: boolean, remaining: number }}
 */
function checkCooldown(commandName, userId, cooldownSeconds) {
  if (!cooldownSeconds) return { onCooldown: false, remaining: 0 };

  if (!cooldowns.has(commandName)) {
    cooldowns.set(commandName, new Collection());
  }

  const timestamps = cooldowns.get(commandName);
  const now = Date.now();
  const cooldownMs = cooldownSeconds * 1000;

  if (timestamps.has(userId)) {
    const expiresAt = timestamps.get(userId);
    if (now < expiresAt) {
      const remaining = Math.ceil((expiresAt - now) / 1000);
      return { onCooldown: true, remaining };
    }
  }

  timestamps.set(userId, now + cooldownMs);
  setTimeout(() => timestamps.delete(userId), cooldownMs);

  return { onCooldown: false, remaining: 0 };
}

module.exports = { checkCooldown };
