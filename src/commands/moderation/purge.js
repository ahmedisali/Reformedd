const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk delete messages from the channel.')
    .addIntegerOption(option =>
      option
        .setName('amount')
        .setDescription('Number of messages to delete (1-100).')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100),
    )
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('Only delete messages from this user.')
        .setRequired(false),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  permissions: [PermissionFlagsBits.ManageMessages],
  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const amount = interaction.options.getInteger('amount');
    const user = interaction.options.getUser('user');
    const channel = interaction.channel;

    let messages;

    if (user) {
      const fetched = await channel.messages.fetch({ limit: 100 });
      const filtered = fetched.filter(msg => msg.author.id === user.id);
      messages = [...filtered.values()].slice(0, amount);
    } else {
      const fetched = await channel.messages.fetch({ limit: amount });
      messages = fetched;
    }

    const deleted = await channel.bulkDelete(messages, true);

    if (deleted.size === 0) {
      return interaction.editReply({
        embeds: [errorEmbed('No messages were deleted. Messages older than 14 days cannot be bulk deleted.')],
      });
    }

    await sendModLog(interaction.guild, {
      action: 'PURGE',
      moderator: interaction.user,
      target: interaction.user,
      reason: user
        ? `Purged ${deleted.size} message(s) from ${user.tag}`
        : `Purged ${deleted.size} message(s)`,
      extraFields: [
        { name: 'Channel', value: `${channel} (${channel.name})`, inline: true },
        { name: 'Messages Deleted', value: `${deleted.size}`, inline: true },
      ],
    });

    const reply = await interaction.editReply({
      embeds: [successEmbed(`Deleted **${deleted.size}** message(s).`)],
    });

    setTimeout(() => interaction.deleteReply().catch(() => null), 5000);
  },
};
