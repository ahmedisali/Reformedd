const { SlashCommandBuilder, Collection } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const FISH_COOLDOWN = 30_000;
const fishCooldowns = new Collection();

const FISH_TABLE = [
  { name: 'Sardine', rarity: 'common', emoji: '🐟' },
  { name: 'Trout', rarity: 'common', emoji: '🐟' },
  { name: 'Bass', rarity: 'common', emoji: '🐟' },
  { name: 'Cod', rarity: 'common', emoji: '🐟' },
  { name: 'Herring', rarity: 'common', emoji: '🐟' },
  { name: 'Salmon', rarity: 'uncommon', emoji: '🐠' },
  { name: 'Tuna', rarity: 'uncommon', emoji: '🐠' },
  { name: 'Swordfish', rarity: 'uncommon', emoji: '🐠' },
  { name: 'Pufferfish', rarity: 'rare', emoji: '🐡' },
  { name: 'Clownfish', rarity: 'rare', emoji: '🐡' },
  { name: 'Seahorse', rarity: 'rare', emoji: '🐡' },
  { name: 'Marlin', rarity: 'epic', emoji: '🦈' },
  { name: 'Manta Ray', rarity: 'epic', emoji: '🦈' },
  { name: 'Golden Fish', rarity: 'legendary', emoji: '🌟' },
  { name: 'Kraken Tentacle', rarity: 'legendary', emoji: '🌟' },
];

const RARITY_WEIGHTS = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 };
const RARITY_COINS = { common: [10, 20], uncommon: [30, 50], rare: [80, 150], epic: [200, 400], legendary: [1000, 2000] };
const RARITY_COLORS = { common: 0x95a5a6, uncommon: 0x2ecc71, rare: 0x3498db, epic: 0x9b59b6, legendary: 0xf1c40f };

function rollRarity() {
  const roll = Math.random() * 100;
  let cumulative = 0;
  for (const [rarity, weight] of Object.entries(RARITY_WEIGHTS)) {
    cumulative += weight;
    if (roll < cumulative) return rarity;
  }
  return 'common';
}

function rollFish() {
  const rarity = rollRarity();
  const pool = FISH_TABLE.filter(f => f.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

function rollCoins(rarity) {
  const [min, max] = RARITY_COINS[rarity];
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fish')
    .setDescription('Fishing game commands.')
    .addSubcommand(sub =>
      sub.setName('cast').setDescription('Cast your line and try to catch a fish!'),
    )
    .addSubcommand(sub =>
      sub.setName('board').setDescription('View the top 10 fishers in the server!'),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'cast') {
      const userId = interaction.user.id;

      const now = Date.now();
      const cooldownKey = `${guildId}:${userId}`;
      const expiresAt = fishCooldowns.get(cooldownKey);

      if (expiresAt && now < expiresAt) {
        const remaining = Math.ceil((expiresAt - now) / 1000);
        return interaction.editReply({
          embeds: [errorEmbed(`You need to wait **${remaining}s** before fishing again!`)],
        });
      }

      fishCooldowns.set(cooldownKey, now + FISH_COOLDOWN);
      setTimeout(() => fishCooldowns.delete(cooldownKey), FISH_COOLDOWN);

      db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

      const fish = rollFish();
      const coins = rollCoins(fish.rarity);

      db.prepare('INSERT INTO fish_log (guild_id, user_id, fish_name, rarity) VALUES (?, ?, ?, ?)')
        .run(guildId, userId, fish.name, fish.rarity);

      db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?')
        .run(coins, guildId, userId);

      const embed = createEmbed('default', {
        title: `${fish.emoji} You caught a ${fish.name}!`,
        description: [
          `**Rarity:** ${fish.rarity.charAt(0).toUpperCase() + fish.rarity.slice(1)}`,
          `**Reward:** ${coins.toLocaleString()} coins`,
        ].join('\n'),
        color: RARITY_COLORS[fish.rarity],
        footer: `${interaction.user.tag} | Keep fishing to fill your log!`,
      });

      return interaction.editReply({ embeds: [embed] });

    } else if (sub === 'board') {
      const rows = db.prepare(`
        SELECT
          user_id,
          COUNT(*) as total,
          SUM(CASE WHEN rarity = 'legendary' THEN 1 ELSE 0 END) as legendaries
        FROM fish_log
        WHERE guild_id = ?
        GROUP BY user_id
        ORDER BY total DESC
        LIMIT 10
      `).all(guildId);

      if (!rows.length) {
        const embed = createEmbed('info', {
          title: '🎣 Fishing Leaderboard',
          description: 'No one has caught any fish yet! Use `/fish cast` to get started.',
        });
        return interaction.editReply({ embeds: [embed] });
      }

      const lines = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let medal;
        if (i === 0) medal = '🥇';
        else if (i === 1) medal = '🥈';
        else if (i === 2) medal = '🥉';
        else medal = `**${i + 1}.**`;

        const legendaryText = row.legendaries > 0 ? ` (${row.legendaries} legendary)` : '';
        lines.push(`${medal} <@${row.user_id}> - **${row.total}** catches${legendaryText}`);
      }

      const embed = createEmbed('economy', {
        title: '🎣 Fishing Leaderboard',
        description: lines.join('\n'),
        footer: `${interaction.guild.name} | Top Fishers`,
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
