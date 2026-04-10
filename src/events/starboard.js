const { EmbedBuilder } = require('discord.js');
const { db } = require('../database/db');

module.exports = {
  name: 'messageReactionAdd',

  /**
   * @param {import('discord.js').MessageReaction} reaction
   * @param {import('discord.js').User} user
   * @param {import('discord.js').Client} client
   */
  async execute(reaction, user, client) {
    // Only handle star reactions
    if (reaction.emoji.name !== '\u2B50') return;

    // Handle partial reactions/messages
    if (reaction.partial) {
      try {
        await reaction.fetch();
      } catch {
        return;
      }
    }

    if (reaction.message.partial) {
      try {
        await reaction.message.fetch();
      } catch {
        return;
      }
    }

    const message = reaction.message;
    if (!message.guild) return;

    const guildId = message.guild.id;

    // Get guild config
    const config = db.prepare(
      'SELECT starboard_channel, starboard_threshold FROM guild_config WHERE guild_id = ?',
    ).get(guildId);

    if (!config?.starboard_channel) return;

    const starboardChannelId = config.starboard_channel;
    const threshold = config.starboard_threshold || 3;

    // Don't starboard messages from the starboard channel itself
    if (message.channel.id === starboardChannelId) return;

    // Count total star reactions on the message
    const starReaction = message.reactions.cache.get('\u2B50');
    const starCount = starReaction ? starReaction.count : 0;

    if (starCount < threshold) return;

    // Get the starboard channel
    const starboardChannel = message.guild.channels.cache.get(starboardChannelId);
    if (!starboardChannel) return;

    // Check if this message already has a starboard entry
    const existing = db.prepare(
      'SELECT * FROM starboard_entries WHERE guild_id = ? AND original_message_id = ?',
    ).get(guildId, message.id);

    // Build the starboard embed
    const embed = new EmbedBuilder()
      .setColor(0xffd700)
      .setAuthor({
        name: message.author.username,
        iconURL: message.author.displayAvatarURL({ dynamic: true }),
      })
      .setTimestamp(message.createdAt)
      .setFooter({ text: `Message ID: ${message.id}` });

    if (message.content) {
      embed.setDescription(message.content);
    }

    // Add image if the message has an attachment
    const imageAttachment = message.attachments.find(att =>
      att.contentType?.startsWith('image/'),
    );
    if (imageAttachment) {
      embed.setImage(imageAttachment.url);
    }

    // Add a field linking to the original message
    embed.addFields({
      name: 'Source',
      value: `[Jump to message](${message.url})`,
    });

    const starContent = `\u2B50 **${starCount}** | ${message.channel}`;

    if (existing) {
      // Update existing starboard message
      try {
        const starboardMessage = await starboardChannel.messages.fetch(existing.starboard_message_id);
        await starboardMessage.edit({ content: starContent, embeds: [embed] });

        db.prepare(
          'UPDATE starboard_entries SET star_count = ? WHERE guild_id = ? AND original_message_id = ?',
        ).run(starCount, guildId, message.id);
      } catch {
        // Starboard message was deleted; remove stale entry and re-post
        db.prepare(
          'DELETE FROM starboard_entries WHERE guild_id = ? AND original_message_id = ?',
        ).run(guildId, message.id);

        const newMsg = await starboardChannel.send({ content: starContent, embeds: [embed] });
        db.prepare(
          'INSERT INTO starboard_entries (guild_id, original_message_id, starboard_message_id, star_count) VALUES (?, ?, ?, ?)',
        ).run(guildId, message.id, newMsg.id, starCount);
      }
    } else {
      // Create new starboard entry
      try {
        const starboardMessage = await starboardChannel.send({ content: starContent, embeds: [embed] });

        db.prepare(
          'INSERT INTO starboard_entries (guild_id, original_message_id, starboard_message_id, star_count) VALUES (?, ?, ?, ?)',
        ).run(guildId, message.id, starboardMessage.id, starCount);
      } catch {
        // Failed to send to starboard channel (permissions, etc.)
      }
    }
  },
};
