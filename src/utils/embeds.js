const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');

const COLORS = {
  default: 0x5865f2,
  success: 0x57f287,
  error: 0xed4245,
  warning: 0xfee75c,
  info: 0x5865f2,
  music: 0xe91e63,
  mod: 0xe67e22,
  level: 0x9b59b6,
  economy: 0xf1c40f,
};

/**
 * Create a styled embed.
 * @param {keyof COLORS} type
 * @param {object} [opts]
 * @param {string} [opts.title]
 * @param {string} [opts.description]
 * @param {Array<{name:string,value:string,inline?:boolean}>} [opts.fields]
 * @param {string} [opts.footer]
 * @param {string} [opts.thumbnail]
 * @param {string} [opts.image]
 * @param {{name:string,iconURL?:string}} [opts.author]
 * @returns {EmbedBuilder}
 */
function createEmbed(type, opts = {}) {
  // Backward compat: if type is an object, treat it as opts with 'default' type
  if (typeof type === 'object') {
    opts = type;
    type = 'default';
  }

  const embed = new EmbedBuilder()
    .setColor(opts.color ?? COLORS[type] ?? COLORS.default)
    .setTimestamp();

  if (opts.title) embed.setTitle(opts.title);
  if (opts.description) embed.setDescription(opts.description);
  if (opts.fields) embed.addFields(opts.fields);
  if (opts.footer) embed.setFooter({ text: opts.footer });
  if (opts.thumbnail) embed.setThumbnail(opts.thumbnail);
  if (opts.image) embed.setImage(opts.image);
  if (opts.author) embed.setAuthor(opts.author);

  return embed;
}

/** @param {string} description */
function successEmbed(description) {
  return createEmbed('success', { description: `✅ ${description}` });
}

/** @param {string} description */
function errorEmbed(description) {
  return createEmbed('error', { description: `❌ ${description}` });
}

/** @param {string} description */
function warnEmbed(description) {
  return createEmbed('warning', { description: `⚠️ ${description}` });
}

/** @param {string} description */
function infoEmbed(description) {
  return createEmbed('info', { description: `ℹ️ ${description}` });
}

/**
 * Send paginated embeds with prev/next buttons.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {EmbedBuilder[]} pages
 * @param {number} [timeout=60000]
 */
async function paginatedEmbed(interaction, pages, timeout = 60000) {
  if (pages.length === 0) return;
  if (pages.length === 1) {
    return interaction.editReply({ embeds: [pages[0]] });
  }

  let page = 0;

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('page_first').setEmoji('⏪').setStyle(ButtonStyle.Secondary).setDisabled(true),
    new ButtonBuilder().setCustomId('page_prev').setEmoji('◀️').setStyle(ButtonStyle.Primary).setDisabled(true),
    new ButtonBuilder().setCustomId('page_count').setLabel(`1 / ${pages.length}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
    new ButtonBuilder().setCustomId('page_next').setEmoji('▶️').setStyle(ButtonStyle.Primary).setDisabled(pages.length <= 1),
    new ButtonBuilder().setCustomId('page_last').setEmoji('⏩').setStyle(ButtonStyle.Secondary).setDisabled(pages.length <= 1)
  );

  const msg = await interaction.editReply({ embeds: [pages[0]], components: [row] });

  const collector = msg.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: timeout,
    filter: (i) => i.user.id === interaction.user.id,
  });

  collector.on('collect', async (i) => {
    if (i.customId === 'page_first') page = 0;
    else if (i.customId === 'page_prev') page = Math.max(0, page - 1);
    else if (i.customId === 'page_next') page = Math.min(pages.length - 1, page + 1);
    else if (i.customId === 'page_last') page = pages.length - 1;

    row.components[0].setDisabled(page === 0);
    row.components[1].setDisabled(page === 0);
    row.components[2].setLabel(`${page + 1} / ${pages.length}`);
    row.components[3].setDisabled(page === pages.length - 1);
    row.components[4].setDisabled(page === pages.length - 1);

    await i.update({ embeds: [pages[page]], components: [row] });
  });

  collector.on('end', () => {
    row.components.forEach((b) => b.setDisabled(true));
    msg.edit({ components: [row] }).catch(() => {});
  });
}

module.exports = { createEmbed, successEmbed, errorEmbed, warnEmbed, infoEmbed, paginatedEmbed, COLORS };
