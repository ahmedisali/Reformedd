const { SlashCommandBuilder, ChannelType, PermissionsBitField } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const KEY_PERMISSIONS = [
  'Administrator',
  'ManageGuild',
  'ManageRoles',
  'ManageChannels',
  'ManageMessages',
  'ManageWebhooks',
  'ManageNicknames',
  'ManageEmojisAndStickers',
  'KickMembers',
  'BanMembers',
  'MentionEveryone',
  'ModerateMembers',
];

const CHANNEL_TYPE_NAMES = {
  [ChannelType.GuildText]: 'Text',
  [ChannelType.GuildVoice]: 'Voice',
  [ChannelType.GuildCategory]: 'Category',
  [ChannelType.GuildAnnouncement]: 'Announcement',
  [ChannelType.GuildStageVoice]: 'Stage',
  [ChannelType.GuildForum]: 'Forum',
  [ChannelType.GuildMedia]: 'Media',
  [ChannelType.PublicThread]: 'Public Thread',
  [ChannelType.PrivateThread]: 'Private Thread',
  [ChannelType.AnnouncementThread]: 'Announcement Thread',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('info')
    .setDescription('Display information about the server, a user, role, or channel.')
    .addSubcommand(sub =>
      sub
        .setName('server')
        .setDescription('Display detailed information about this server.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('user')
        .setDescription('Display detailed information about a user.')
        .addUserOption(option =>
          option
            .setName('user')
            .setDescription('The user to look up (defaults to you).'),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('role')
        .setDescription('Display detailed information about a role.')
        .addRoleOption(option =>
          option
            .setName('role')
            .setDescription('The role to look up.')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('channel')
        .setDescription('Display detailed information about a channel.')
        .addChannelOption(option =>
          option
            .setName('channel')
            .setDescription('The channel to look up (defaults to current channel).'),
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case 'server':
        return this.handleServer(interaction);
      case 'user':
        return this.handleUser(interaction);
      case 'role':
        return this.handleRole(interaction);
      case 'channel':
        return this.handleChannel(interaction);
    }
  },

  async handleServer(interaction) {
    const { guild } = interaction;
    await guild.members.fetch();

    const owner = await guild.fetchOwner();
    const channels = guild.channels.cache;
    const textChannels = channels.filter(c => c.type === ChannelType.GuildText).size;
    const voiceChannels = channels.filter(c => c.type === ChannelType.GuildVoice).size;
    const categories = channels.filter(c => c.type === ChannelType.GuildCategory).size;

    const members = guild.members.cache;
    const humans = members.filter(m => !m.user.bot).size;
    const bots = members.filter(m => m.user.bot).size;

    const verificationLevels = {
      0: 'None',
      1: 'Low',
      2: 'Medium',
      3: 'High',
      4: 'Very High',
    };

    const fields = [
      { name: 'Owner', value: `${owner.user.tag}`, inline: true },
      { name: 'Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
      { name: 'Server ID', value: guild.id, inline: true },
      {
        name: `Members [${guild.memberCount}]`,
        value: `Humans: ${humans}\nBots: ${bots}`,
        inline: true,
      },
      {
        name: `Channels [${textChannels + voiceChannels}]`,
        value: `Text: ${textChannels}\nVoice: ${voiceChannels}\nCategories: ${categories}`,
        inline: true,
      },
      { name: 'Roles', value: `${guild.roles.cache.size}`, inline: true },
      {
        name: 'Boost Status',
        value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} boosts)`,
        inline: true,
      },
      {
        name: 'Verification Level',
        value: verificationLevels[guild.verificationLevel] ?? 'Unknown',
        inline: true,
      },
      { name: 'Emojis', value: `${guild.emojis.cache.size}`, inline: true },
    ];

    if (guild.vanityURLCode) {
      fields.push({ name: 'Vanity URL', value: `discord.gg/${guild.vanityURLCode}`, inline: true });
    }

    const embed = createEmbed('info', {
      title: guild.name,
      thumbnail: guild.iconURL({ dynamic: true, size: 1024 }),
      fields,
      footer: `ID: ${guild.id}`,
    });

    await interaction.reply({ embeds: [embed] });
  },

  async handleUser(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    const fields = [
      { name: 'Username', value: user.tag, inline: true },
      { name: 'Display Name', value: user.displayName ?? user.username, inline: true },
      { name: 'ID', value: user.id, inline: true },
      {
        name: 'Account Created',
        value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
        inline: true,
      },
    ];

    if (member) {
      fields.push({
        name: 'Joined Server',
        value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`,
        inline: true,
      });

      // Roles (excluding @everyone)
      const roles = member.roles.cache
        .filter(r => r.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position);

      const roleCount = roles.size;
      const displayedRoles = roles.first(20).map(r => `${r}`).join(', ');
      const rolesValue = roleCount > 20
        ? `${displayedRoles} +${roleCount - 20} more`
        : displayedRoles || 'None';

      fields.push({ name: `Roles [${roleCount}]`, value: rolesValue, inline: false });
      fields.push({ name: 'Highest Role', value: `${member.roles.highest}`, inline: true });

      // Boost status
      if (member.premiumSinceTimestamp) {
        fields.push({
          name: 'Boosting Since',
          value: `<t:${Math.floor(member.premiumSinceTimestamp / 1000)}:R>`,
          inline: true,
        });
      }

      // Key permissions
      const perms = member.permissions;
      const activePerms = KEY_PERMISSIONS.filter(p => perms.has(PermissionsBitField.Flags[p]));
      if (activePerms.length > 0) {
        fields.push({
          name: 'Key Permissions',
          value: activePerms.join(', '),
          inline: false,
        });
      }
    }

    if (user.bot) {
      fields.push({ name: 'Bot', value: 'Yes', inline: true });
    }

    const embed = createEmbed('info', {
      title: `User Info — ${user.tag}`,
      thumbnail: user.displayAvatarURL({ dynamic: true, size: 1024 }),
      fields,
      footer: `ID: ${user.id}`,
    });

    await interaction.reply({ embeds: [embed] });
  },

  async handleRole(interaction) {
    const role = interaction.options.getRole('role');

    const perms = role.permissions;
    const activePerms = KEY_PERMISSIONS.filter(p => perms.has(PermissionsBitField.Flags[p]));

    const fields = [
      { name: 'Name', value: role.name, inline: true },
      { name: 'ID', value: role.id, inline: true },
      { name: 'Color', value: role.hexColor.toUpperCase(), inline: true },
      { name: 'Position', value: `${role.position}`, inline: true },
      { name: 'Mentionable', value: role.mentionable ? 'Yes' : 'No', inline: true },
      { name: 'Hoisted', value: role.hoist ? 'Yes' : 'No', inline: true },
      {
        name: 'Created',
        value: `<t:${Math.floor(role.createdTimestamp / 1000)}:R>`,
        inline: true,
      },
      { name: 'Members', value: `${role.members.size}`, inline: true },
      {
        name: 'Key Permissions',
        value: activePerms.length > 0 ? activePerms.join(', ') : 'None',
        inline: false,
      },
    ];

    const embed = createEmbed('info', {
      title: `Role Info — ${role.name}`,
      color: role.color || undefined,
      fields,
      footer: `ID: ${role.id}`,
    });

    await interaction.reply({ embeds: [embed] });
  },

  async handleChannel(interaction) {
    const channel = interaction.options.getChannel('channel') ?? interaction.channel;

    const typeName = CHANNEL_TYPE_NAMES[channel.type] ?? 'Unknown';

    const fields = [
      { name: 'Name', value: channel.name, inline: true },
      { name: 'ID', value: channel.id, inline: true },
      { name: 'Type', value: typeName, inline: true },
      {
        name: 'Created',
        value: `<t:${Math.floor(channel.createdTimestamp / 1000)}:R>`,
        inline: true,
      },
      {
        name: 'Category',
        value: channel.parent?.name ?? 'None',
        inline: true,
      },
      {
        name: 'Position',
        value: `${channel.position ?? 'N/A'}`,
        inline: true,
      },
    ];

    if (channel.topic) {
      fields.push({ name: 'Topic', value: channel.topic, inline: false });
    }

    if (channel.rateLimitPerUser !== undefined && channel.rateLimitPerUser !== null) {
      fields.push({
        name: 'Slowmode',
        value: channel.rateLimitPerUser > 0 ? `${channel.rateLimitPerUser}s` : 'Off',
        inline: true,
      });
    }

    if (channel.nsfw !== undefined) {
      fields.push({ name: 'NSFW', value: channel.nsfw ? 'Yes' : 'No', inline: true });
    }

    const embed = createEmbed('info', {
      title: `Channel Info — #${channel.name}`,
      fields,
      footer: `ID: ${channel.id}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
