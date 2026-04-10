const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription("Display a user's avatar or banner.")
    .addSubcommand(sub =>
      sub
        .setName('show')
        .setDescription("Display a user's avatar.")
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The user whose avatar to show (defaults to you).'),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('banner')
        .setDescription("Display a user's banner.")
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The user whose banner to show (defaults to you).'),
        ),
    ),

  cooldown: 3,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'show') {
      await this.showAvatar(interaction);
    } else {
      await this.showBanner(interaction);
    }
  },

  async showAvatar(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;

    const isAnimated = user.avatar?.startsWith('a_');

    const embed = createEmbed('info', {
      title: `${user.tag}'s Avatar`,
      image: user.displayAvatarURL({ dynamic: true, size: 1024 }),
      footer: `ID: ${user.id}`,
    });

    const row = new ActionRowBuilder();

    row.addComponents(
      new ButtonBuilder()
        .setLabel('PNG')
        .setStyle(ButtonStyle.Link)
        .setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })),
      new ButtonBuilder()
        .setLabel('JPG')
        .setStyle(ButtonStyle.Link)
        .setURL(user.displayAvatarURL({ extension: 'jpg', size: 1024 })),
      new ButtonBuilder()
        .setLabel('WebP')
        .setStyle(ButtonStyle.Link)
        .setURL(user.displayAvatarURL({ extension: 'webp', size: 1024 })),
    );

    if (isAnimated) {
      row.addComponents(
        new ButtonBuilder()
          .setLabel('GIF')
          .setStyle(ButtonStyle.Link)
          .setURL(user.displayAvatarURL({ extension: 'gif', size: 1024 })),
      );
    }

    await interaction.reply({ embeds: [embed], components: [row] });
  },

  async showBanner(interaction) {
    const targetUser = interaction.options.getUser('user') ?? interaction.user;

    // Force-fetch to get the banner data
    const user = await interaction.client.users.fetch(targetUser.id, { force: true });

    if (!user.banner) {
      return interaction.reply({ embeds: [errorEmbed('This user has no banner.')], ephemeral: true });
    }

    const bannerURL = user.bannerURL({ dynamic: true, size: 1024 });

    const embed = createEmbed('info', {
      title: `${user.tag}'s Banner`,
      image: bannerURL,
      footer: `ID: ${user.id}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
