const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'bot.db');

// Ensure data directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/** Initialize all database tables. */
function initDatabase() {
  db.exec(`
    -- Per-guild configuration (all /config values)
    CREATE TABLE IF NOT EXISTS guild_config (
      guild_id TEXT PRIMARY KEY,
      log_channel TEXT,
      message_log_channel TEXT,
      member_log_channel TEXT,
      voice_log_channel TEXT,
      role_log_channel TEXT,
      server_log_channel TEXT,
      welcome_channel TEXT,
      welcome_message TEXT DEFAULT 'Welcome to the server, {user}!',
      goodbye_channel TEXT,
      goodbye_message TEXT DEFAULT 'Goodbye, {username}!',
      levelup_channel TEXT,
      starboard_channel TEXT,
      starboard_threshold INTEGER DEFAULT 3,
      automod_enabled INTEGER DEFAULT 0,
      autorole_id TEXT,
      boost_channel TEXT,
      boost_message TEXT,
      timezone TEXT DEFAULT 'UTC',
      join_gate_days INTEGER DEFAULT 0,
      raid_threshold INTEGER DEFAULT 10,
      raid_interval INTEGER DEFAULT 10,
      economy_starting_balance INTEGER DEFAULT 0,
      ai_enabled INTEGER DEFAULT 0,
      ai_model TEXT DEFAULT 'gpt-4',
      ai_max_tokens INTEGER DEFAULT 500
    );

    -- Warnings / mod cases
    CREATE TABLE IF NOT EXISTS warnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mod_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      case_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT,
      duration TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, case_id)
    );

    -- Bad words filter
    CREATE TABLE IF NOT EXISTS bad_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      word TEXT NOT NULL,
      UNIQUE(guild_id, word)
    );

    -- Reminders
    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      guild_id TEXT,
      message TEXT NOT NULL,
      remind_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Leveling + Economy
    CREATE TABLE IF NOT EXISTS user_profiles (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 0,
      messages INTEGER DEFAULT 0,
      coins INTEGER DEFAULT 0,
      bank INTEGER DEFAULT 0,
      last_xp_at TEXT,
      last_daily TEXT,
      last_weekly TEXT,
      last_work TEXT,
      last_crime TEXT,
      last_rob TEXT,
      daily_streak INTEGER DEFAULT 0,
      rep INTEGER DEFAULT 0,
      last_rep TEXT,
      bio TEXT,
      profile_color TEXT,
      profile_bg TEXT,
      PRIMARY KEY (guild_id, user_id)
    );

    -- Level roles (auto-assign at milestone)
    CREATE TABLE IF NOT EXISTS level_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      level INTEGER NOT NULL,
      role_id TEXT NOT NULL,
      UNIQUE(guild_id, level)
    );

    -- XP multipliers per role
    CREATE TABLE IF NOT EXISTS xp_multipliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      role_id TEXT NOT NULL,
      multiplier REAL DEFAULT 1.0,
      UNIQUE(guild_id, role_id)
    );

    -- Giveaways
    CREATE TABLE IF NOT EXISTS giveaways (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT,
      prize TEXT NOT NULL,
      winners INTEGER DEFAULT 1,
      host_id TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      ended INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS giveaway_entries (
      giveaway_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY (giveaway_id, user_id),
      FOREIGN KEY (giveaway_id) REFERENCES giveaways(id)
    );

    -- Tickets
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT DEFAULT 'open',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Reaction roles
    CREATE TABLE IF NOT EXISTS reaction_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      role_id TEXT NOT NULL,
      emoji TEXT,
      button_label TEXT,
      button_style TEXT DEFAULT 'Primary'
    );

    -- Shop items
    CREATE TABLE IF NOT EXISTS shop_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price INTEGER NOT NULL,
      role_id TEXT,
      type TEXT DEFAULT 'role',
      UNIQUE(guild_id, name)
    );

    -- User inventory
    CREATE TABLE IF NOT EXISTS user_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      quantity INTEGER DEFAULT 1
    );

    -- Custom commands
    CREATE TABLE IF NOT EXISTS custom_commands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, name)
    );

    -- Tags
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_by TEXT NOT NULL,
      uses INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, name)
    );

    -- Command aliases
    CREATE TABLE IF NOT EXISTS command_aliases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      alias TEXT NOT NULL,
      command TEXT NOT NULL,
      UNIQUE(guild_id, alias)
    );

    -- Birthdays
    CREATE TABLE IF NOT EXISTS birthdays (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      month INTEGER NOT NULL,
      day INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );

    -- Marriages
    CREATE TABLE IF NOT EXISTS marriages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user1_id TEXT NOT NULL,
      user2_id TEXT NOT NULL,
      married_at TEXT DEFAULT (datetime('now'))
    );

    -- Starboard
    CREATE TABLE IF NOT EXISTS starboard_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      original_message_id TEXT NOT NULL,
      starboard_message_id TEXT NOT NULL,
      star_count INTEGER DEFAULT 0,
      UNIQUE(guild_id, original_message_id)
    );

    -- RSS feeds
    CREATE TABLE IF NOT EXISTS rss_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      url TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      last_item TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, url)
    );

    -- Scheduled messages
    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      cron_expression TEXT NOT NULL,
      message TEXT NOT NULL,
      created_by TEXT NOT NULL,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Saved playlists
    CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      tracks TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, user_id, name)
    );

    -- RPG stats
    CREATE TABLE IF NOT EXISTS rpg_stats (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      class TEXT DEFAULT 'warrior',
      hp INTEGER DEFAULT 100,
      max_hp INTEGER DEFAULT 100,
      attack INTEGER DEFAULT 10,
      defense INTEGER DEFAULT 5,
      rpg_level INTEGER DEFAULT 1,
      rpg_xp INTEGER DEFAULT 0,
      equipped TEXT,
      PRIMARY KEY (guild_id, user_id)
    );

    -- Fish log
    CREATE TABLE IF NOT EXISTS fish_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      fish_name TEXT NOT NULL,
      rarity TEXT NOT NULL,
      caught_at TEXT DEFAULT (datetime('now'))
    );

    -- Creature collection
    CREATE TABLE IF NOT EXISTS creatures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      rarity TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      hp INTEGER DEFAULT 50,
      attack INTEGER DEFAULT 10,
      defense INTEGER DEFAULT 5,
      caught_at TEXT DEFAULT (datetime('now'))
    );

    -- Invite tracking
    CREATE TABLE IF NOT EXISTS invite_tracking (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      inviter_id TEXT,
      invite_code TEXT,
      joined_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (guild_id, user_id)
    );

    -- AFK status
    CREATE TABLE IF NOT EXISTS afk_status (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reason TEXT DEFAULT 'AFK',
      set_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (guild_id, user_id)
    );

    -- Snipe cache (last deleted/edited msg per channel)
    CREATE TABLE IF NOT EXISTS snipe_cache (
      channel_id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL,
      content TEXT NOT NULL,
      attachment_url TEXT,
      deleted_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS editsnipe_cache (
      channel_id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL,
      old_content TEXT NOT NULL,
      new_content TEXT NOT NULL,
      edited_at TEXT DEFAULT (datetime('now'))
    );

    -- AI conversation memory
    CREATE TABLE IF NOT EXISTS ai_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Temp actions (auto-expire bans, mutes, roles)
    CREATE TABLE IF NOT EXISTS temp_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      role_id TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Bump tracking
    CREATE TABLE IF NOT EXISTS bump_tracking (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER DEFAULT 0,
      last_bump TEXT,
      bump_channel TEXT,
      bump_role TEXT
    );

    -- Twitch notifications
    CREATE TABLE IF NOT EXISTS twitch_streams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      streamer TEXT NOT NULL,
      last_notified TEXT,
      UNIQUE(guild_id, streamer)
    );

    -- YouTube notifications
    CREATE TABLE IF NOT EXISTS youtube_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      yt_channel_id TEXT NOT NULL,
      last_video_id TEXT,
      UNIQUE(guild_id, yt_channel_id)
    );
  `);
}

/**
 * Get the next auto-incrementing mod case ID for a guild.
 * @param {string} guildId
 * @returns {number}
 */
function getNextCaseId(guildId) {
  const row = db.prepare('SELECT MAX(case_id) as max_id FROM mod_cases WHERE guild_id = ?').get(guildId);
  return (row?.max_id || 0) + 1;
}

module.exports = { db, initDatabase, getNextCaseId };
