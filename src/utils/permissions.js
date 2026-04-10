const config = require('../../config');

/**
 * Check if a member has all required permissions.
 * @param {import('discord.js').GuildMember} member
 * @param {string[]} perms - e.g. ['ManageMessages', 'BanMembers']
 * @returns {string|null} error message if denied, null if allowed
 */
function checkPermissions(member, perms) {
  if (!member) return 'Could not resolve member.';
  const missing = perms.filter((p) => !member.permissions.has(p));
  if (missing.length) {
    return `You need the following permissions: **${missing.join(', ')}**`;
  }
  return null;
}

/**
 * Check if a user ID is a bot owner.
 * @param {string} userId
 * @returns {boolean}
 */
function isOwner(userId) {
  return config.ownerIds.includes(userId);
}

/**
 * Check role hierarchy — can the actor act on the target?
 * @param {import('discord.js').GuildMember} actor
 * @param {import('discord.js').GuildMember} target
 * @returns {string|null} error message if cannot, null if can
 */
function checkHierarchy(actor, target) {
  if (!target) return null;
  if (target.id === actor.guild.ownerId) {
    return 'You cannot target the server owner.';
  }
  if (target.roles.highest.position >= actor.roles.highest.position) {
    return 'You cannot target a member with an equal or higher role.';
  }
  return null;
}

module.exports = { checkPermissions, isOwner, checkHierarchy };
