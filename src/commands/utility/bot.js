const { SlashCommandBuilder, OAuth2Scopes, PermissionFlagsBits, version: djsVersion } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bot')
    .setDescription('View bot information, latency, uptime, and invite link.')
    .addSubcommand(sub =>
      sub
        .setName('ping')
        .setDescription('Show bot latency and Discord API ping.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('uptime')
        .setDescription('Show how long the bot has been online.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('info')
        .setDescription('Display bot statistics and system information.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('invite')
        .setDescription('Get the bot invite link and support server.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case 'ping':
        return this.handlePing(interaction);
      case 'uptime':
        return this.handleUptime(interaction);
      case 'info':
        return this.handleInfo(interaction);
      case 'invite':
        return this.handleInvite(interaction);
    }
  },

  async handlePing(interaction) {
    const sent = await interaction.reply({ content: 'Pinging...', fetchReply: true });
    const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
    const wsping = interaction.client.ws.ping;

    const embed = createEmbed('info', {
      title: 'Pong!',
      fields: [
        { name: 'Roundtrip', value: `${roundtrip}ms`, inline: true },
        { name: 'WebSocket', value: `${wsping}ms`, inline: true },
      ],
    });

    await interaction.editReply({ content: null, embeds: [embed] });
  },

  async handleUptime(interaction) {
    const totalMs = interaction.client.uptime;

    const days = Math.floor(totalMs / 86_400_000);
    const hours = Math.floor((totalMs % 86_400_000) / 3_600_000);
    const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
    const seconds = Math.floor((totalMs % 60_000) / 1_000);

    const formatted = `${days}d ${hours}h ${minutes}m ${seconds}s`;

    const embed = createEmbed('info', {
      title: 'Uptime',
      description: formatted,
    });

    await interaction.reply({ embeds: [embed] });
  },

  async handleInfo(interaction) {
    const { client } = interaction;

    const totalMs = client.uptime;
    const days = Math.floor(totalMs / 86_400_000);
    const hours = Math.floor((totalMs % 86_400_000) / 3_600_000);
    const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
    const seconds = Math.floor((totalMs % 60_000) / 1_000);
    const uptime = `${days}d ${hours}h ${minutes}m ${seconds}s`;

    const memoryMB = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);

    const embed = createEmbed('info', {
      title: `${client.user.username} Stats`,
      thumbnail: client.user.displayAvatarURL({ dynamic: true, size: 256 }),
      fields: [
        { name: 'Guilds', value: `${client.guilds.cache.size}`, inline: true },
        { name: 'Users', value: `${client.users.cache.size}`, inline: true },
        { name: 'Channels', value: `${client.channels.cache.size}`, inline: true },
        { name: 'Commands', value: `${client.commands.size}`, inline: true },
        { name: 'Memory', value: `${memoryMB} MB`, inline: true },
        { name: 'Uptime', value: uptime, inline: true },
        { name: 'Node.js', value: process.version, inline: true },
        { name: 'discord.js', value: `v${djsVersion}`, inline: true },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },

  async handleInvite(interaction) {
    const inviteURL = interaction.client.generateInvite({
      scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
      permissions: [PermissionFlagsBits.Administrator],
    });

    const embed = createEmbed('info', {
      title: 'Invite Links',
      description: [
        `**[Invite ${interaction.client.user.username}](${inviteURL})**`,
        '',
        '**[Support Server](https://discord.gg/your-support-server)**',
      ].join('\n'),
    });

    await interaction.reply({ embeds: [embed] });
  },
};
