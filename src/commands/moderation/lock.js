const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed, createEmbed } = require('../../utils/embeds');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Lock or unlock a channel.')
    .addSubcommand(sub =>
      sub
        .setName('on')
        .setDescription('Lock a channel, preventing members from sending messages.')
        .addChannelOption(option =>
          option
            .setName('channel')
            .setDescription('The channel to lock (defaults to current channel).')
            .setRequired(false),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for locking the channel.')
            .setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('off')
        .setDescription('Unlock a channel, allowing members to send messages again.')
        .addChannelOption(option =>
          option
            .setName('channel')
            .setDescription('The channel to unlock (defaults to current channel).')
            .setRequired(false),
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for unlocking the channel.')
            .setRequired(false),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  permissions: [PermissionFlagsBits.ManageChannels],
  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'on') {
      await this.lockChannel(interaction);
    } else {
      await this.unlockChannel(interaction);
    }
  },

  async lockChannel(interaction) {
    await interaction.deferReply();

    const channel = interaction.options.getChannel('channel') ?? interaction.channel;
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    if (!channel.isTextBased()) {
      return interaction.editReply({
        embeds: [errorEmbed('You can only lock text-based channels.')],
      });
    }

    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      SendMessages: false,
    }, { reason: `${reason} | Locked by ${interaction.user.tag}` });

    await channel.send({
      embeds: [createEmbed({
        title: 'Channel Locked',
        description: `This channel has been locked by a moderator.\n**Reason:** ${reason}`,
        color: 0x95a5a6,
      })],
    });

    await sendModLog(interaction.guild, {
      action: 'LOCK',
      moderator: interaction.user,
      target: interaction.user,
      reason,
      extraFields: [
        { name: 'Channel', value: `${channel} (${channel.name})`, inline: true },
      ],
    });

    if (channel.id !== interaction.channel.id) {
      return interaction.editReply({
        embeds: [successEmbed(`${channel} has been locked.`)],
      });
    }

    return interaction.editReply({
      embeds: [successEmbed('This channel has been locked.')],
    });
  },

  async unlockChannel(interaction) {
    await interaction.deferReply();

    const channel = interaction.options.getChannel('channel') ?? interaction.channel;
    const reason = interaction.options.getString('reason') ?? 'No reason provided';

    if (!channel.isTextBased()) {
      return interaction.editReply({
        embeds: [errorEmbed('You can only unlock text-based channels.')],
      });
    }

    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      SendMessages: null,
    }, { reason: `${reason} | Unlocked by ${interaction.user.tag}` });

    await channel.send({
      embeds: [createEmbed({
        title: 'Channel Unlocked',
        description: `This channel has been unlocked by a moderator.\n**Reason:** ${reason}`,
        color: 0x2ecc71,
      })],
    });

    await sendModLog(interaction.guild, {
      action: 'UNLOCK',
      moderator: interaction.user,
      target: interaction.user,
      reason,
      extraFields: [
        { name: 'Channel', value: `${channel} (${channel.name})`, inline: true },
      ],
    });

    if (channel.id !== interaction.channel.id) {
      return interaction.editReply({
        embeds: [successEmbed(`${channel} has been unlocked.`)],
      });
    }

    return interaction.editReply({
      embeds: [successEmbed('This channel has been unlocked.')],
    });
  },
};
