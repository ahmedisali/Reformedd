const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('buy')
    .setDescription('Buy an item from the shop.')
    .addStringOption(option =>
      option
        .setName('item')
        .setDescription('The name of the item to buy.')
        .setRequired(true),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const itemName = interaction.options.getString('item').trim();

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    // Find the item (case-insensitive)
    const item = db.prepare(
      'SELECT * FROM shop_items WHERE guild_id = ? AND LOWER(name) = LOWER(?)',
    ).get(guildId, itemName);

    if (!item) {
      return interaction.editReply({
        embeds: [errorEmbed(`Item **${itemName}** not found in the shop. Use \`/shop\` to see available items.`)],
      });
    }

    const profile = db.prepare('SELECT coins FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    if ((profile.coins || 0) < item.price) {
      return interaction.editReply({
        embeds: [errorEmbed(`You need **${item.price.toLocaleString()} coins** but only have **${(profile.coins || 0).toLocaleString()} coins** in your wallet.`)],
      });
    }

    // Deduct coins
    db.prepare('UPDATE user_profiles SET coins = coins - ? WHERE guild_id = ? AND user_id = ?')
      .run(item.price, guildId, userId);

    // Assign role if applicable
    if (item.type === 'role' && item.role_id) {
      try {
        const member = await interaction.guild.members.fetch(userId);
        const role = interaction.guild.roles.cache.get(item.role_id);
        if (role && !member.roles.cache.has(item.role_id)) {
          await member.roles.add(role);
        }
      } catch {
        // Role assignment failed silently — item still purchased
      }
    }

    // Add to inventory (or increment quantity)
    const existing = db.prepare(
      'SELECT id, quantity FROM user_inventory WHERE guild_id = ? AND user_id = ? AND item_name = ?',
    ).get(guildId, userId, item.name);

    if (existing) {
      db.prepare('UPDATE user_inventory SET quantity = quantity + 1 WHERE id = ?').run(existing.id);
    } else {
      db.prepare(
        'INSERT INTO user_inventory (guild_id, user_id, item_name, quantity) VALUES (?, ?, ?, 1)',
      ).run(guildId, userId, item.name);
    }

    const embed = createEmbed('economy', {
      title: 'Purchase Successful!',
      description: `You bought **${item.name}** for **${item.price.toLocaleString()} coins**!`,
      fields: [
        { name: 'Remaining Balance', value: `${((profile.coins || 0) - item.price).toLocaleString()} coins`, inline: true },
      ],
      footer: item.type === 'role' && item.role_id ? 'The role has been assigned to you.' : null,
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
