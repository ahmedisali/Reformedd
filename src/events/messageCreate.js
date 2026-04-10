const { db } = require('../database/db');
const { sendModLog } = require('../utils/modlog');
const { warnEmbed, infoEmbed } = require('../utils/embeds');

/** Spam tracker: guildId:userId -> { count, firstMsg } */
const spamTracker = new Map();
/** Duplicate tracker: guildId:userId -> lastContent */
const dupeTracker = new Map();

const SPAM_THRESHOLD = 5;
const SPAM_INTERVAL = 5000;
const CAPS_THRESHOLD = 0.7;
const CAPS_MIN_LENGTH = 10;
const MENTION_THRESHOLD = 5;
const EMOJI_THRESHOLD = 10;
const INVITE_REGEX = /(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\//i;
const URL_REGEX = /https?:\/\/\S+/gi;

module.exports = {
  name: 'messageCreate',
  /** @param {import('discord.js').Message} message */
  async execute(message) {
    if (message.author.bot || !message.guild) return;

    // --- AFK system ---
    // Remove AFK status if the user sends a message
    const selfAfk = db.prepare('SELECT * FROM afk_status WHERE guild_id = ? AND user_id = ?').get(message.guild.id, message.author.id);
    if (selfAfk) {
      db.prepare('DELETE FROM afk_status WHERE guild_id = ? AND user_id = ?').run(message.guild.id, message.author.id);
      await message.reply({ embeds: [infoEmbed('Welcome back! Your AFK status has been removed.')], allowedMentions: { repliedUser: false } })
        .then((m) => setTimeout(() => m.delete().catch(() => {}), 5000))
        .catch(() => {});
    }

    // Notify if someone mentions an AFK user
    if (message.mentions.users.size) {
      for (const [, mentioned] of message.mentions.users) {
        const afk = db.prepare('SELECT * FROM afk_status WHERE guild_id = ? AND user_id = ?').get(message.guild.id, mentioned.id);
        if (afk) {
          const setAt = Math.floor(new Date(afk.set_at).getTime() / 1000);
          await message.reply({
            embeds: [infoEmbed(`**${mentioned.username}** is AFK: ${afk.reason} — <t:${setAt}:R>`)],
            allowedMentions: { repliedUser: false },
          }).catch(() => {});
        }
      }
    }

    const guildConfig = db
      .prepare('SELECT * FROM guild_config WHERE guild_id = ?')
      .get(message.guild.id);

    if (!guildConfig?.automod_enabled) return;
    if (message.member?.permissions.has('ManageMessages')) return;

    const content = message.content;
    const key = `${message.guild.id}:${message.author.id}`;

    // --- Bad word filter ---
    const badWords = db
      .prepare('SELECT word FROM bad_words WHERE guild_id = ?')
      .all(message.guild.id)
      .map((r) => r.word.toLowerCase());

    if (badWords.length) {
      const lower = content.toLowerCase();
      const found = badWords.find((w) => lower.includes(w));
      if (found) {
        await deleteAndWarn(message, 'Your message was removed for containing a blocked word.');
        await automodLog(message, `Bad word detected: ||${found}||`);
        return;
      }
    }

    // --- Invite link filter ---
    if (INVITE_REGEX.test(content)) {
      await deleteAndWarn(message, 'Invite links are not allowed.');
      await automodLog(message, 'Posted a Discord invite link');
      return;
    }

    // --- Caps lock filter ---
    if (content.length >= CAPS_MIN_LENGTH) {
      const letters = content.replace(/[^a-zA-Z]/g, '');
      if (letters.length >= CAPS_MIN_LENGTH) {
        const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
        if (upperRatio >= CAPS_THRESHOLD) {
          await deleteAndWarn(message, 'Please avoid excessive caps lock.');
          await automodLog(message, `Excessive caps (${Math.round(upperRatio * 100)}%)`);
          return;
        }
      }
    }

    // --- Mass mention filter ---
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount >= MENTION_THRESHOLD) {
      await deleteAndWarn(message, 'Too many mentions in one message.');
      await automodLog(message, `Mass mentions: ${mentionCount} mentions`);
      // Timeout for mass mentions
      await message.member?.timeout(300_000, 'Auto-mod: mass mentions').catch(() => {});
      return;
    }

    // --- Emoji spam filter ---
    const emojiMatches = content.match(/<a?:\w+:\d+>|[\u{1F000}-\u{1FFFF}]/gu);
    if (emojiMatches && emojiMatches.length >= EMOJI_THRESHOLD) {
      await deleteAndWarn(message, 'Too many emojis in one message.');
      await automodLog(message, `Emoji spam: ${emojiMatches.length} emojis`);
      return;
    }

    // --- Spam detection (rate + duplicate) ---
    const now = Date.now();

    // Duplicate content check
    const lastContent = dupeTracker.get(key);
    if (lastContent && lastContent === content && content.length > 5) {
      const spamData = getSpamData(key, now);
      spamData.count += 2; // penalize duplicates more
    }
    dupeTracker.set(key, content);

    // Rate check
    const spamData = getSpamData(key, now);
    if (now - spamData.firstMsg < SPAM_INTERVAL) {
      spamData.count++;
      if (spamData.count >= SPAM_THRESHOLD) {
        await message.member?.timeout(60_000, 'Auto-mod: spam detection').catch(() => {});
        await deleteAndWarn(message, 'You have been timed out for 1 minute for spamming.');
        await automodLog(message, 'Spam detection — too many messages too quickly', '1 minute');
        spamTracker.delete(key);
        return;
      }
    } else {
      spamData.count = 1;
      spamData.firstMsg = now;
    }

    // Cleanup stale entries
    if (spamTracker.size > 1000) {
      for (const [k, data] of spamTracker) {
        if (now - data.firstMsg > SPAM_INTERVAL * 2) spamTracker.delete(k);
      }
    }
  },
};

function getSpamData(key, now) {
  if (!spamTracker.has(key)) {
    spamTracker.set(key, { count: 1, firstMsg: now });
  }
  return spamTracker.get(key);
}

async function deleteAndWarn(message, warning) {
  await message.delete().catch(() => {});
  await message.channel
    .send({ embeds: [warnEmbed(`${message.author}, ${warning}`)] })
    .then((m) => setTimeout(() => m.delete().catch(() => {}), 5000))
    .catch(() => {});
}

async function automodLog(message, reason, duration) {
  await sendModLog(message.guild, {
    action: 'AUTOMOD',
    moderator: message.client.user,
    target: message.author,
    reason,
    duration,
    extraFields: [{ name: 'Channel', value: `${message.channel}`, inline: true }],
  });
}
