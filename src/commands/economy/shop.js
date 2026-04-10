const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const ITEMS_PER_PAGE = 5;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('View the server shop.')
    .addIntegerOption(option =>
      option
        .setName('page')
        .setDescription('The page number to view.')
        .setRequired(false)
        .setMinValue(1),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const page = (interaction.options.getInteger('page') || 1) - 1; // 0-indexed

    const allItems = db.prepare('SELECT name, description, price, type FROM shop_items WHERE guild_id = ? ORDER BY price ASC').all(guildId);

    if (allItems.length === 0) {
      return interaction.editReply({
        embeds: [errorEmbed('The shop is empty! An admin needs to add items first.')],
      });
    }

    const totalPages = Math.ceil(allItems.length / ITEMS_PER_PAGE);
    const currentPage = Math.min(page, totalPages - 1);
    const start = currentPage * ITEMS_PER_PAGE;
    const items = allItems.slice(start, start + ITEMS_PER_PAGE);

    const itemList = items.map((item, i) => {
      const index = start + i + 1;
      const desc = item.description ? ` - ${item.description}` : '';
      return `**${index}. ${item.name}** -- ${item.price.toLocaleString()} coins [${item.type}]${desc}`;
    }).join('\n\n');

    const embed = createEmbed('economy', {
      title: `${interaction.guild.name} Shop`,
      description: itemList,
      footer: `Page ${currentPage + 1} of ${totalPages} | Use /buy <item name> to purchase`,
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
