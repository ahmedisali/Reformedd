const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const STYLE_MAP = {
  Primary: ButtonStyle.Primary,
  Secondary: ButtonStyle.Secondary,
  Success: ButtonStyle.Success,
  Danger: ButtonStyle.Danger,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reactionroles')
    .setDescription('Create a button that toggles a role when clicked.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('The channel to send the button in.')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true),
    )
    .addRoleOption((opt) =>
      opt.setName('role').setDescription('The role to toggle.').setRequired(true),
    )
    .addStringOption((opt) =>
      opt.setName('label').setDescription('The button label.').setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('style')
        .setDescription('The button style.')
        .setRequired(false)
        .addChoices(
          { name: 'Primary (Blurple)', value: 'Primary' },
          { name: 'Secondary (Grey)', value: 'Secondary' },
          { name: 'Success (Green)', value: 'Success' },
          { name: 'Danger (Red)', value: 'Danger' },
        ),
    ),

  permissions: ['ManageRoles'],
  cooldown: 10,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const channel = interaction.options.getChannel('channel');
    const role = interaction.options.getRole('role');
    const label = interaction.options.getString('label');
    const style = interaction.options.getString('style') || 'Primary';

    // Validate the role
    if (role.managed) {
      return interaction.editReply({
        embeds: [errorEmbed('That role is managed by an integration and cannot be assigned.')],
      });
    }

    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.editReply({
        embeds: [errorEmbed('I cannot assign a role that is equal to or higher than my highest role.')],
      });
    }

    // Insert into DB first to get the row id for the custom ID
    const result = db.prepare(
      'INSERT INTO reaction_roles (guild_id, channel_id, message_id, role_id, button_label, button_style) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(interaction.guild.id, channel.id, '', role.id, label, style);

    const rowId = result.lastInsertRowid;

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rr_${rowId}`)
        .setLabel(label)
        .setStyle(STYLE_MAP[style] || ButtonStyle.Primary),
    );

    const msg = await channel.send({ components: [row] });

    // Update DB row with the actual message ID
    db.prepare('UPDATE reaction_roles SET message_id = ? WHERE id = ?').run(msg.id, rowId);

    return interaction.editReply({
      embeds: [successEmbed(`Reaction role button created in ${channel}.\nRole: ${role}\nLabel: ${label}`)],
    });
  },
};
