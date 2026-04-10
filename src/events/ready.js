const { ActivityType } = require('discord.js');
const logger = require('../utils/logger');

const ROTATION_INTERVAL_MS = 60_000; // 1 minute

/**
 * Builds the list of activities dynamically at call time
 * so guild/member counts are always current.
 * @param {import('discord.js').Client} client
 */
function buildActivities(client) {
  const guilds      = client.guilds.cache.size;
  const members     = client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0);
  const uptimeMs    = client.uptime ?? 0;
  const uptimeHours = Math.floor(uptimeMs / 3_600_000);
  const uptimeMins  = Math.floor((uptimeMs % 3_600_000) / 60_000);
  const uptimeStr   = uptimeHours > 0
    ? `${uptimeHours}h ${uptimeMins}m`
    : `${uptimeMins}m`;

  return [
    // General info
    { name: '/help',                              type: ActivityType.Listening  },
    { name: `${guilds} server${guilds !== 1 ? 's' : ''}`, type: ActivityType.Watching },
    { name: `${members.toLocaleString()} members`, type: ActivityType.Watching },

    // Feature highlights
    { name: 'music 🎵',                           type: ActivityType.Playing   },
    { name: 'Reformed.ai',                     type: ActivityType.Watching  },
    { name: 'your moderation 🛡️',                type: ActivityType.Competing },
    { name: 'creature battles ⚔️',               type: ActivityType.Competing },
    { name: 'trivia games 🧠',                    type: ActivityType.Playing   },
    { name: 'the fishing pond 🎣',               type: ActivityType.Playing   },
    { name: 'the casino 🎰',                      type: ActivityType.Playing   },

    // Status / uptime
    { name: `uptime: ${uptimeStr}`,              type: ActivityType.Playing   },
    { name: 'for /fish cast',                    type: ActivityType.Listening },
    { name: '100 slash commands',                type: ActivityType.Playing   },
    { name: 'your levels 📊',                    type: ActivityType.Watching  },
    { name: 'AI-powered features 🤖',            type: ActivityType.Playing   },
  ];
}

let rotationIndex   = 0;
let rotationTimer   = null;

/**
 * Sets the next presence in the rotation.
 * @param {import('discord.js').Client} client
 */
function rotatePresence(client) {
  const activities = buildActivities(client);
  const activity   = activities[rotationIndex % activities.length];
  rotationIndex    = (rotationIndex + 1) % activities.length;

  client.user.setPresence({
    status: 'online',
    activities: [activity],
  });
}

module.exports = {
  name: 'ready',
  once: true,

  /** @param {import('discord.js').Client} client */
  execute(client) {
    logger.info(`Logged in as ${client.user.tag} — serving ${client.guilds.cache.size} guilds`);

    // Set the first status immediately
    rotatePresence(client);

    // Clear any previous timer (in case of reconnects triggering this)
    if (rotationTimer) clearInterval(rotationTimer);

    // Start the 1-minute rotation
    rotationTimer = setInterval(() => rotatePresence(client), ROTATION_INTERVAL_MS);

    logger.info(`Rich presence rotation started — ${buildActivities(client).length} statuses, rotating every 60s`);
  },
};
