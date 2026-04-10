require('dotenv').config();

module.exports = {
  // Discord
  token: process.env.TOKEN,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  guildId: process.env.GUILD_ID,
  ownerIds: (process.env.OWNER_IDS || '').split(',').filter(Boolean),
  botColor: parseInt((process.env.BOT_COLOR || '#5865F2').replace('#', ''), 16),

  // AI
  openaiKey: process.env.OPENAI_API_KEY,
  anthropicKey: process.env.ANTHROPIC_API_KEY,

  // External APIs
  geniusKey: process.env.GENIUS_API_KEY,
  omdbKey: process.env.OMDB_API_KEY,
  newsKey: process.env.NEWS_API_KEY,
  weatherKey: process.env.WEATHER_API_KEY,

  // Dashboard
  dashboardPort: parseInt(process.env.DASHBOARD_PORT || '3000', 10),
  dashboardUrl: process.env.DASHBOARD_URL || 'http://localhost:3000',
  sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production',
};
