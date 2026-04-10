const { db } = require('../database/db');
const { createEmbed } = require('../utils/embeds');

module.exports = {
  name: 'messageUpdate',
  /**
   * @param {import('discord.js').Message} oldMessage
   * @param {import('discord.js').Message} newMessage
   */
  async execute(oldMessage, newMessage) {
    if (!oldMessage.guild || oldMessage.author?.bot) return;
    if (oldMessage.partial || !oldMessage.content) return;
    if (oldMessage.content === newMessage.content) return;

    // Store in editsnipe cache
    db.prepare(
      'INSERT OR REPLACE INTO editsnipe_cache (channel_id, author_id, old_content, new_content, edited_at) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).run(
      oldMessage.channel.id,
      oldMessage.author.id,
      oldMessage.content.slice(0, 2000),
      newMessage.content.slice(0, 2000)
    );

    // Message log
    const config = db
      .prepare('SELECT message_log_channel FROM guild_config WHERE guild_id = ?')
      .get(oldMessage.guild.id);

    if (!config?.message_log_channel) return;
    const logChannel = oldMessage.guild.channels.cache.get(config.message_log_channel);
    if (!logChannel) return;

    const embed = createEmbed('warning', {
      title: 'Message Edited',
      fields: [
        { name: 'Before', value: oldMessage.content.slice(0, 1024) || '*empty*', inline: false },
        { name: 'After', value: newMessage.content.slice(0, 1024) || '*empty*', inline: false },
        { name: 'Author', value: `${oldMessage.author} (${oldMessage.author.tag})`, inline: true },
        { name: 'Channel', value: `${oldMessage.channel}`, inline: true },
      ],
      footer: `Message ID: ${oldMessage.id}`,
    });

    await logChannel.send({ embeds: [embed] }).catch(() => {});
  },
};
