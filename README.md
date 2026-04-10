# Ultimate Discord Bot

A fully featured, production-ready Discord bot with **129 commands** across 11 categories, built with Discord.js v14.

## Features

- **Moderation** (22 commands) — ban, kick, mute, warn, purge, lock, softban, massban, auto-mod, mod cases, raid mode
- **Utility** (24 commands) — polls, reminders, giveaways, tickets, reaction roles, embed builder, server/user/role info, snipe, AFK, timestamps
- **Fun & Entertainment** (18 commands) — 8ball, trivia, hangman, tic-tac-toe, connect4, wordle, type race, memes, jokes, WYR, truth/dare
- **Music** (13 commands) — YouTube playback, queue, loop, shuffle, volume, now playing, seek, lyrics
- **Leveling** (5 commands) — XP system, rank cards, leaderboard, level roles, XP multipliers
- **Economy** (11 commands) — daily/weekly, work, crime, rob, bank, shop, inventory
- **AI** (7 commands) — ChatGPT/Claude chat, DALL-E image generation, summarize, translate, grammar, code generation
- **Social** (7 commands) — birthdays, reputation, profiles, marriage, starboard
- **Games** (7 commands) — slots, blackjack, fishing, creature catching, RPG stats
- **Integrations** (7 commands) — weather, GitHub, npm, Urban Dictionary, Wikipedia, movies, crypto
- **Configuration** (8 commands) — granular log channels, welcome/goodbye, auto-mod, AI, economy, raid protection, schedules

Plus: **Web Dashboard** with Discord OAuth2, **12 event handlers**, auto-mod engine, anti-raid system, XP handler, starboard, invite tracking.

## Setup

### Prerequisites

- Node.js 18+
- A Discord bot token from the [Discord Developer Portal](https://discord.com/developers/applications)

### Installation

```bash
git clone <repo-url>
cd discord-bot
npm install
```

### Configuration

```bash
cp .env.example .env
```

Fill in your `.env`:

| Variable | Required | Description |
|---|---|---|
| `TOKEN` | Yes | Discord bot token |
| `CLIENT_ID` | Yes | Application client ID |
| `CLIENT_SECRET` | No | For web dashboard OAuth2 |
| `GUILD_ID` | No | Dev guild for instant command updates |
| `OWNER_IDS` | No | Comma-separated bot owner user IDs |
| `BOT_COLOR` | No | Default embed color (default: `#5865F2`) |
| `OPENAI_API_KEY` | No | For AI commands (ask, imagine, translate, etc.) |
| `ANTHROPIC_API_KEY` | No | Optional Claude fallback |
| `GENIUS_API_KEY` | No | For lyrics command |
| `OMDB_API_KEY` | No | For movie lookups |
| `NEWS_API_KEY` | No | For news command |
| `WEATHER_API_KEY` | No | OpenWeatherMap key for weather command |
| `DASHBOARD_PORT` | No | Dashboard port (default: 3000) |
| `DASHBOARD_URL` | No | Dashboard URL (default: http://localhost:3000) |
| `SESSION_SECRET` | No | Session secret for dashboard |

### Register Slash Commands

```bash
# To dev guild only (instant)
npm run deploy:guild

# Globally (up to 1 hour propagation)
npm run deploy:global
```

### Run

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

### Docker

```bash
docker compose up -d --build
```

## Bot Permissions

The bot requires these Discord permissions:
- Administrator (recommended) or individually:
- Manage Channels, Manage Roles, Manage Messages, Manage Nicknames
- Ban Members, Kick Members, Moderate Members
- Send Messages, Embed Links, Attach Files, Read Message History
- Connect, Speak (for music)
- View Audit Log

**Required Intents** (enable in Developer Portal):
- Server Members Intent
- Message Content Intent
- Presence Intent (optional)

## Project Structure

```
src/
├── commands/
│   ├── moderation/   22 commands
│   ├── utility/      24 commands
│   ├── fun/          18 commands
│   ├── music/        13 commands
│   ├── leveling/      5 commands
│   ├── economy/      11 commands
│   ├── ai/            7 commands
│   ├── social/        7 commands
│   ├── games/         7 commands
│   ├── integrations/  7 commands
│   └── config/        8 commands
├── events/           12 event handlers
├── handlers/         command loader, event loader, cooldown, XP
├── utils/            embeds, logger, modlog, permissions, scheduler, antiRaid, musicPlayer
├── database/         SQLite schema (38 tables)
├── dashboard/        Express + EJS web dashboard
└── index.js
```

## Command Reference

### Moderation
| Command | Description |
|---|---|
| `/ban` | Ban a user |
| `/unban` | Unban a user by ID |
| `/kick` | Kick a user |
| `/softban` | Ban + unban to clear messages |
| `/mute` | Timeout a user (supports: 10m, 1h, 1d) |
| `/unmute` | Remove timeout |
| `/warn` | Warn a user |
| `/warnings` | View warning history (paginated) |
| `/delwarn` | Delete a specific warning |
| `/clearwarns` | Clear all warnings for a user |
| `/purge` | Bulk delete messages (with user filter) |
| `/slowmode` | Set channel slowmode |
| `/lock` / `/unlock` | Lock/unlock a channel |
| `/nick` | Change a user's nickname |
| `/deafen` / `/undeafen` | Server deafen/undeafen |
| `/move` | Move user to voice channel |
| `/massban` | Ban multiple users by ID |
| `/raidmode` | Toggle server lockdown |
| `/modlog` | View mod history for a user |
| `/case` | Look up a specific mod case |

### Utility
| Command | Description |
|---|---|
| `/poll` | Interactive button poll (up to 5 options) |
| `/remind` | Set a personal reminder |
| `/reminders` | List active reminders |
| `/giveaway` | Create/end/reroll giveaways |
| `/embed` | Modal-based embed builder |
| `/ticket` | Support ticket system |
| `/autorole` | Auto-assign role on join |
| `/reactionroles` | Button-based role assignment |
| `/serverinfo` | Server stats |
| `/userinfo` | User details |
| `/roleinfo` | Role details |
| `/channelinfo` | Channel details |
| `/avatar` | User avatar (with format buttons) |
| `/banner` | User banner |
| `/ping` | Bot latency |
| `/uptime` | Bot uptime |
| `/botinfo` | Bot stats |
| `/invite` | Bot invite link |
| `/snipe` | Last deleted message |
| `/editsnipe` | Last edited message |
| `/afk` | Set AFK status |
| `/timestamp` | Generate Discord timestamps |
| `/inviteinfo` | Who invited a user |
| `/invites` | Invite count |

### Fun & Games
| Command | Description |
|---|---|
| `/8ball` | Magic 8-ball |
| `/coinflip` | Heads or tails |
| `/dice` | Roll dice |
| `/rps` | Rock paper scissors |
| `/joke` | Random joke |
| `/fact` | Random fact |
| `/quote` | Inspirational quote |
| `/ship` | Love compatibility |
| `/meme` | Random meme from Reddit |
| `/wouldyourather` | WYR with voting |
| `/truth` / `/dare` | Truth or dare prompts |
| `/trivia` | Multiple choice trivia |
| `/hangman` | Interactive hangman |
| `/tictactoe` | 2-player tic-tac-toe |
| `/connect4` | 2-player Connect 4 |
| `/wordle` | Daily wordle |
| `/typerace` | Typing speed race |

### Music
| Command | Description |
|---|---|
| `/play` | Play from YouTube |
| `/pause` / `/resume` | Pause/resume playback |
| `/skip` | Skip tracks |
| `/stop` | Stop and disconnect |
| `/queue` | View queue (paginated) |
| `/nowplaying` | Current track with progress bar |
| `/volume` | Set volume (0-100) |
| `/loop` | Loop off/track/queue |
| `/shuffle` | Shuffle queue |
| `/seek` | Seek to timestamp |
| `/remove` | Remove track from queue |
| `/lyrics` | Fetch song lyrics |

### Leveling & Economy
| Command | Description |
|---|---|
| `/rank` | View rank card |
| `/leaderboard` | XP leaderboard |
| `/setlevel` / `/setxp` | Admin level/XP override |
| `/xpmultiplier` | Set XP boost per role |
| `/balance` | View wallet + bank |
| `/daily` / `/weekly` | Claim rewards |
| `/work` / `/crime` | Earn coins |
| `/rob` | Steal from another user |
| `/pay` | Transfer coins |
| `/deposit` / `/withdraw` | Bank management |
| `/shop` / `/buy` | Item shop |

### AI
| Command | Description |
|---|---|
| `/ask` | Chat with GPT-4/Claude |
| `/imagine` | Generate images (DALL-E 3) |
| `/summarize` | Summarize channel messages |
| `/translate` | Translate text |
| `/grammar` | Grammar correction |
| `/explain` | Explain any topic |
| `/code` | Generate code |

### Social
| Command | Description |
|---|---|
| `/birthday` | Set/list birthdays |
| `/rep` | Give reputation |
| `/repboard` | Rep leaderboard |
| `/profile` | View/customize profile |
| `/marry` / `/divorce` | Marriage system |
| `/couples` | List married couples |

### Mini-Games
| Command | Description |
|---|---|
| `/slots` | Slot machine |
| `/blackjack` | Card game |
| `/fish` | Fishing mini-game |
| `/fishboard` | Fishing leaderboard |
| `/catch` | Catch creatures |
| `/pokedex` | View collection |
| `/rpgstats` | RPG character stats |

### Integrations
| Command | Description |
|---|---|
| `/weather` | Weather forecast |
| `/github` | GitHub repo/user info |
| `/npm` | npm package info |
| `/urban` | Urban Dictionary |
| `/wiki` | Wikipedia summary |
| `/movie` | Movie/show info |
| `/crypto` | Cryptocurrency prices |

### Configuration
| Command | Description |
|---|---|
| `/config` | Core settings (logs, welcome, levelup, automod, badwords) |
| `/configlogs` | Granular log channels (mod, message, member, voice, role, server) |
| `/configextra` | Extended settings (goodbye, starboard, AI, economy, raid, timezone) |
| `/settings` | View all current configuration |
| `/customcmd` | Create custom text commands |
| `/tag` | Create/view text snippets |
| `/alias` | Create command aliases |
| `/schedule` | Scheduled messages (cron) |

## Web Dashboard

If `CLIENT_SECRET` is set, the bot launches a web dashboard at the configured port.

1. Set up OAuth2 in the [Discord Developer Portal](https://discord.com/developers/applications):
   - Go to OAuth2 > Redirects
   - Add: `http://localhost:3000/auth/callback` (or your domain)
2. Set `CLIENT_SECRET`, `DASHBOARD_URL`, `SESSION_SECRET` in `.env`
3. Access at `http://localhost:3000`

Features:
- Discord OAuth2 login
- Server selector (only guilds you can manage)
- General config panel
- Auto-mod settings
- Warning management
- Public leaderboard
- REST API endpoints

## Auto-Moderation

Enable with `/config automod enable`. Detects and acts on:
- Spam (message rate + duplicate content)
- Discord invite links
- Bad words (configurable list)
- Excessive caps lock
- Mass mentions (auto-timeout)
- Emoji spam

## Anti-Raid

- Mass join detection (configurable threshold)
- Auto server lockdown
- Account age gate (`/configextra joingate`)
- Manual raid mode (`/raidmode on/off`)

## API Keys

| Service | Get Key | Used By |
|---|---|---|
| OpenAI | https://platform.openai.com/api-keys | AI commands |
| OpenWeatherMap | https://openweathermap.org/api | `/weather` |
| OMDB | https://www.omdbapi.com/apikey.aspx | `/movie` |

Other integrations (GitHub, npm, Wikipedia, Urban Dictionary, CoinGecko, Reddit) work without API keys.

## License

MIT