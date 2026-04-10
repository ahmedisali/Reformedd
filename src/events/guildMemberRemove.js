const { db } = require('../database/db');
const { createEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

module.exports = {
  name: 'guildMemberRemove',
  /** @param {import('discord.js').GuildMember} member */
  async execute(member) {
    const config = db
      .prepare('SELECT goodbye_channel, goodbye_message, member_log_channel FROM guild_config WHERE guild_id = ?')
      .get(member.guild.id);

    if (!config) return;

    // Goodbye message
    if (config.goodbye_channel) {
      const channel = member.guild.channels.cache.get(config.goodbye_channel);
      if (channel) {
        const text = (config.goodbye_message || 'Goodbye, {username}!')
          .replace(/{user}/g, `${member}`)
          .replace(/{username}/g, member.user.username)
          .replace(/{server}/g, member.guild.name)
          .replace(/{memberCount}/g, member.guild.memberCount);

        const embed = createEmbed('default', {
          title: 'Goodbye!',
          description: text,
          thumbnail: member.user.displayAvatarURL({ size: 256 }),
          footer: `${member.guild.memberCount} members remaining`,
        });

        await channel.send({ embeds: [embed] }).catch((err) => {
          logger.error(`Failed to send goodbye message in ${member.guild.name}:`, err.message);
        });
      }
    }

    // Member log
    if (config.member_log_channel) {
      const logChannel = member.guild.channels.cache.get(config.member_log_channel);
      if (logChannel) {
        const embed = createEmbed('warning', {
          title: 'Member Left',
          description: `${member.user.tag} (${member.id})`,
          fields: [
            { name: 'Joined', value: member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown', inline: true },
            { name: 'Member Count', value: `${member.guild.memberCount}`, inline: true },
          ],
          thumbnail: member.user.displayAvatarURL(),
        });
        await logChannel.send({ embeds: [embed] }).catch(() => {});
      }
    }
  },
};
