const { db } = require('../database/db');
const { createEmbed } = require('../utils/embeds');

module.exports = {
  name: 'messageDelete',
  /** @param {import('discord.js').Message} message */
  async execute(message) {
    if (!message.guild || message.author?.bot) return;
    if (message.partial || !message.content) return;

    // Store in snipe cache
    db.prepare(
      'INSERT OR REPLACE INTO snipe_cache (channel_id, author_id, content, attachment_url, deleted_at) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).run(
      message.channel.id,
      message.author.id,
      message.content.slice(0, 2000),
      message.attachments.first()?.url || null
    );

    // Message log
    const config = db
      .prepare('SELECT message_log_channel FROM guild_config WHERE guild_id = ?')
      .get(message.guild.id);

    if (!config?.message_log_channel) return;
    const logChannel = message.guild.channels.cache.get(config.message_log_channel);
    if (!logChannel) return;

    const embed = createEmbed('error', {
      title: 'Message Deleted',
      description: message.content.slice(0, 4000) || '*No text content*',
      fields: [
        { name: 'Author', value: `${message.author} (${message.author.tag})`, inline: true },
        { name: 'Channel', value: `${message.channel}`, inline: true },
      ],
      footer: `Message ID: ${message.id}`,
    });

    if (message.attachments.size) {
      embed.addFields({ name: 'Attachments', value: message.attachments.map((a) => a.url).join('\n').slice(0, 1024) });
    }

    await logChannel.send({ embeds: [embed] }).catch(() => {});
  },
};
