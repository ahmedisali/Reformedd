const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
} = require('discord.js');
const { successEmbed, errorEmbed, createEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Manage support tickets.')
    .addSubcommand((sub) =>
      sub.setName('create').setDescription('Create a new support ticket.'),
    )
    .addSubcommand((sub) =>
      sub.setName('close').setDescription('Close the current ticket.'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Add a user to this ticket.')
        .addUserOption((opt) =>
          opt.setName('user').setDescription('The user to add.').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Remove a user from this ticket.')
        .addUserOption((opt) =>
          opt.setName('user').setDescription('The user to remove.').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub.setName('transcript').setDescription('Generate a transcript of this ticket.'),
    ),

  cooldown: 10,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'create') {
      await interaction.deferReply({ ephemeral: true });

      // Find or create the "Tickets" category
      let category = interaction.guild.channels.cache.find(
        (c) => c.name === 'Tickets' && c.type === ChannelType.GuildCategory,
      );

      if (!category) {
        category = await interaction.guild.channels.create({
          name: 'Tickets',
          type: ChannelType.GuildCategory,
        });
      }

      const ticketNum = String(Math.floor(Math.random() * 9000) + 1000);
      const channelName = `ticket-${interaction.user.username}-${ticketNum}`;

      const channel = await interaction.guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel],
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
            ],
          },
          {
            id: interaction.client.user.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ManageChannels,
            ],
          },
        ],
      });

      // Store in DB
      db.prepare(
        'INSERT INTO tickets (guild_id, channel_id, user_id, status) VALUES (?, ?, ?, ?)',
      ).run(guildId, channel.id, interaction.user.id, 'open');

      // Send welcome message with close button
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('ticket_close')
          .setLabel('Close Ticket')
          .setStyle(ButtonStyle.Danger),
      );

      const welcomeEmbed = createEmbed('info', {
        title: 'Ticket Created',
        description: `Welcome ${interaction.user}! A staff member will be with you shortly.\n\nClick the button below or use \`/ticket close\` to close this ticket.`,
        footer: `Ticket #${ticketNum}`,
      });

      await channel.send({ embeds: [welcomeEmbed], components: [row] });

      return interaction.editReply({
        embeds: [successEmbed(`Your ticket has been created: ${channel}`)],
      });
    }

    if (sub === 'close') {
      await interaction.deferReply();

      const ticket = db
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND channel_id = ? AND status = ?')
        .get(guildId, interaction.channel.id, 'open');

      if (!ticket) {
        return interaction.editReply({
          embeds: [errorEmbed('This channel is not an open ticket.')],
        });
      }

      db.prepare('UPDATE tickets SET status = ? WHERE id = ?').run('closed', ticket.id);

      await interaction.editReply({
        embeds: [successEmbed('This ticket has been closed. The channel will be deleted in 5 seconds.')],
      });

      setTimeout(async () => {
        await interaction.channel.delete().catch(() => {});
      }, 5000);
    }

    if (sub === 'add') {
      const ticket = db
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND channel_id = ? AND status = ?')
        .get(guildId, interaction.channel.id, 'open');

      if (!ticket) {
        return interaction.reply({
          embeds: [errorEmbed('This channel is not an open ticket.')],
          ephemeral: true,
        });
      }

      const user = interaction.options.getUser('user');

      await interaction.channel.permissionOverwrites.edit(user.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });

      return interaction.reply({
        embeds: [successEmbed(`${user} has been added to this ticket.`)],
      });
    }

    if (sub === 'remove') {
      const ticket = db
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND channel_id = ? AND status = ?')
        .get(guildId, interaction.channel.id, 'open');

      if (!ticket) {
        return interaction.reply({
          embeds: [errorEmbed('This channel is not an open ticket.')],
          ephemeral: true,
        });
      }

      const user = interaction.options.getUser('user');

      await interaction.channel.permissionOverwrites.edit(user.id, {
        ViewChannel: false,
        SendMessages: false,
      });

      return interaction.reply({
        embeds: [successEmbed(`${user} has been removed from this ticket.`)],
      });
    }

    if (sub === 'transcript') {
      await interaction.deferReply({ ephemeral: true });

      const ticket = db
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND channel_id = ?')
        .get(guildId, interaction.channel.id);

      if (!ticket) {
        return interaction.editReply({
          embeds: [errorEmbed('This channel is not a ticket.')],
        });
      }

      const messages = await interaction.channel.messages.fetch({ limit: 100 });
      const sorted = [...messages.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);

      const transcript = sorted
        .map((m) => {
          const time = m.createdAt.toISOString();
          const content = m.content || '[embed or attachment]';
          return `[${time}] ${m.author.tag}: ${content}`;
        })
        .join('\n');

      const buffer = Buffer.from(transcript, 'utf-8');
      const attachment = new AttachmentBuilder(buffer, {
        name: `transcript-${interaction.channel.name}.txt`,
      });

      return interaction.editReply({
        content: 'Here is the ticket transcript:',
        files: [attachment],
      });
    }
  },
};
