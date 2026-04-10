const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
} = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Create a custom embed via a modal form.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  permissions: ['ManageMessages'],
  cooldown: 5,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const modal = new ModalBuilder()
      .setCustomId('embed_modal')
      .setTitle('Embed Builder');

    const titleInput = new TextInputBuilder()
      .setCustomId('embed_title')
      .setLabel('Title')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('Embed title (optional)')
      .setRequired(false)
      .setMaxLength(256);

    const descriptionInput = new TextInputBuilder()
      .setCustomId('embed_description')
      .setLabel('Description')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('Embed description (required)')
      .setRequired(true)
      .setMaxLength(4000);

    const colorInput = new TextInputBuilder()
      .setCustomId('embed_color')
      .setLabel('Color (hex, e.g. #ff0000)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('#5865f2')
      .setRequired(false)
      .setMaxLength(7);

    const footerInput = new TextInputBuilder()
      .setCustomId('embed_footer')
      .setLabel('Footer')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('Footer text (optional)')
      .setRequired(false)
      .setMaxLength(2048);

    const imageInput = new TextInputBuilder()
      .setCustomId('embed_image')
      .setLabel('Image URL')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('https://example.com/image.png')
      .setRequired(false);

    modal.addComponents(
      new ActionRowBuilder().addComponents(titleInput),
      new ActionRowBuilder().addComponents(descriptionInput),
      new ActionRowBuilder().addComponents(colorInput),
      new ActionRowBuilder().addComponents(footerInput),
      new ActionRowBuilder().addComponents(imageInput),
    );

    await interaction.showModal(modal);

    const submitted = await interaction
      .awaitModalSubmit({
        time: 300_000,
        filter: (i) => i.customId === 'embed_modal' && i.user.id === interaction.user.id,
      })
      .catch(() => null);

    if (!submitted) return;

    const title = submitted.fields.getTextInputValue('embed_title') || null;
    const description = submitted.fields.getTextInputValue('embed_description');
    const colorRaw = submitted.fields.getTextInputValue('embed_color') || null;
    const footer = submitted.fields.getTextInputValue('embed_footer') || null;
    const imageUrl = submitted.fields.getTextInputValue('embed_image') || null;

    // Validate color
    let color = 0x5865f2;
    if (colorRaw) {
      const hex = colorRaw.replace('#', '');
      if (/^[0-9a-fA-F]{6}$/.test(hex)) {
        color = parseInt(hex, 16);
      } else {
        return submitted.reply({
          embeds: [errorEmbed('Invalid hex color. Use format like `#ff0000`.')],
          ephemeral: true,
        });
      }
    }

    const embed = new EmbedBuilder().setDescription(description).setColor(color).setTimestamp();

    if (title) embed.setTitle(title);
    if (footer) embed.setFooter({ text: footer });
    if (imageUrl) embed.setImage(imageUrl);

    await submitted.reply({ content: 'Embed sent!', ephemeral: true });
    await interaction.channel.send({ embeds: [embed] });
  },
};
