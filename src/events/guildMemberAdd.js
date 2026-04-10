const { db } = require('../database/db');
const { createEmbed, warnEmbed } = require('../utils/embeds');
const { sendModLog } = require('../utils/modlog');
const { trackJoin, lockdownGuild } = require('../utils/antiRaid');
const logger = require('../utils/logger');

module.exports = {
  name: 'guildMemberAdd',
  /** @param {import('discord.js').GuildMember} member */
  async execute(member) {
    const config = db
      .prepare('SELECT * FROM guild_config WHERE guild_id = ?')
      .get(member.guild.id);

    // --- Anti-raid detection ---
    const { isRaid, joinCount } = trackJoin(member);
    if (isRaid) {
      await lockdownGuild(member.guild, `Raid detected: ${joinCount} joins in rapid succession`);

      // Alert in log channel
      if (config?.log_channel) {
        const logChannel = member.guild.channels.cache.get(config.log_channel);
        if (logChannel) {
          await logChannel.send({
            embeds: [warnEmbed(`**RAID DETECTED** — ${joinCount} rapid joins. Server has been locked down. Use \`/unlock\` or \`/raidmode off\` to restore.`)],
          }).catch(() => {});
        }
      }
    }

    // --- Account age gate ---
    if (config?.join_gate_days > 0) {
      const accountAge = Date.now() - member.user.createdTimestamp;
      const requiredAge = config.join_gate_days * 86400000;

      if (accountAge < requiredAge) {
        const days = Math.floor(accountAge / 86400000);
        try {
          await member.send({
            embeds: [warnEmbed(`Your account is too new (${days} days old). This server requires accounts to be at least ${config.join_gate_days} days old.`)],
          });
        } catch {}
        await member.kick(`Account too new: ${days} days (minimum: ${config.join_gate_days})`).catch(() => {});
        await sendModLog(member.guild, {
          action: 'AUTOMOD',
          moderator: member.client.user,
          target: member.user,
          reason: `Account age gate: ${days} days old (minimum: ${config.join_gate_days})`,
        });
        return;
      }
    }

    // --- Invite tracking ---
    try {
      const cachedInvites = member.guild._inviteCache;
      if (cachedInvites) {
        const newInvites = await member.guild.invites.fetch();
        const used = newInvites.find((inv) => {
          const old = cachedInvites.get(inv.code);
          return old && inv.uses > old.uses;
        });
        if (used) {
          db.prepare(
            'INSERT OR REPLACE INTO invite_tracking (guild_id, user_id, inviter_id, invite_code) VALUES (?, ?, ?, ?)'
          ).run(member.guild.id, member.id, used.inviter?.id || null, used.code);
        }
        // Update cache
        member.guild._inviteCache = newInvites;
      }
    } catch {}

    if (!config) return;

    // --- Auto-role ---
    if (config.autorole_id) {
      await member.roles.add(config.autorole_id).catch((err) => {
        logger.error(`Failed to assign autorole in ${member.guild.name}:`, err.message);
      });
    }

    // --- Welcome message ---
    if (config.welcome_channel) {
      const channel = member.guild.channels.cache.get(config.welcome_channel);
      if (!channel) return;

      const text = (config.welcome_message || 'Welcome to the server, {user}!')
        .replace(/{user}/g, `${member}`)
        .replace(/{username}/g, member.user.username)
        .replace(/{server}/g, member.guild.name)
        .replace(/{memberCount}/g, member.guild.memberCount);

      const embed = createEmbed('default', {
        title: 'Welcome!',
        description: text,
        thumbnail: member.user.displayAvatarURL({ size: 256 }),
        footer: `Member #${member.guild.memberCount}`,
      });

      await channel.send({ embeds: [embed] }).catch((err) => {
        logger.error(`Failed to send welcome message in ${member.guild.name}:`, err.message);
      });
    }

    // --- Log to member log ---
    if (config.member_log_channel) {
      const logChannel = member.guild.channels.cache.get(config.member_log_channel);
      if (logChannel) {
        const embed = createEmbed('info', {
          title: 'Member Joined',
          description: `${member} (${member.user.tag})`,
          fields: [
            { name: 'Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
            { name: 'Member Count', value: `${member.guild.memberCount}`, inline: true },
          ],
          thumbnail: member.user.displayAvatarURL(),
        });
        await logChannel.send({ embeds: [embed] }).catch(() => {});
      }
    }
  },
};
