const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rpgstats')
    .setDescription('View RPG character stats')
    .addUserOption((opt) => opt.setName('user').setDescription('User to view')),

  cooldown: 5,

  async execute(interaction) {
    const user = interaction.options.getUser('user') || interaction.user;
    const guildId = interaction.guild.id;

    db.prepare('INSERT OR IGNORE INTO rpg_stats (guild_id, user_id) VALUES (?, ?)').run(guildId, user.id);
    const stats = db.prepare('SELECT * FROM rpg_stats WHERE guild_id = ? AND user_id = ?').get(guildId, user.id);

    const classEmoji = { warrior: '⚔️', mage: '🔮', rogue: '🗡️', archer: '🏹' };
    const hpBar = createBar(stats.hp, stats.max_hp, 10);

    const embed = createEmbed('level', {
      title: `${classEmoji[stats.class] || '⚔️'} ${user.username}'s Character`,
      fields: [
        { name: 'Class', value: stats.class.charAt(0).toUpperCase() + stats.class.slice(1), inline: true },
        { name: 'Level', value: `${stats.rpg_level}`, inline: true },
        { name: 'XP', value: `${stats.rpg_xp}`, inline: true },
        { name: 'HP', value: `${hpBar} ${stats.hp}/${stats.max_hp}`, inline: false },
        { name: 'Attack', value: `${stats.attack}`, inline: true },
        { name: 'Defense', value: `${stats.defense}`, inline: true },
        { name: 'Equipped', value: stats.equipped || 'Nothing', inline: true },
      ],
      thumbnail: user.displayAvatarURL(),
    });

    await interaction.reply({ embeds: [embed] });
  },
};

function createBar(current, max, length) {
  const filled = Math.round((current / max) * length);
  return '█'.repeat(filled) + '░'.repeat(length - filled);
}
