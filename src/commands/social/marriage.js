const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('marriage')
    .setDescription('Manage marriages in the server.')
    .addSubcommand(sub =>
      sub
        .setName('propose')
        .setDescription('Propose to another user!')
        .addUserOption(opt =>
          opt
            .setName('user')
            .setDescription('The user you want to marry.')
            .setRequired(true),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('divorce')
        .setDescription('Divorce your partner.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('list')
        .setDescription('List all married couples in the server.'),
    ),

  cooldown: 30,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case 'propose':
        return this.handlePropose(interaction);
      case 'divorce':
        return this.handleDivorce(interaction);
      case 'list':
        return this.handleList(interaction);
    }
  },

  async handlePropose(interaction) {
    const target = interaction.options.getUser('user');
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    // Can't marry yourself
    if (target.id === userId) {
      return interaction.reply({
        embeds: [errorEmbed('You cannot marry yourself.')],
        ephemeral: true,
      });
    }

    // Can't marry bots
    if (target.bot) {
      return interaction.reply({
        embeds: [errorEmbed('You cannot marry a bot.')],
        ephemeral: true,
      });
    }

    // Check if proposer is already married
    const proposerMarriage = db.prepare(
      'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
    ).get(guildId, userId, userId);

    if (proposerMarriage) {
      return interaction.reply({
        embeds: [errorEmbed('You are already married! Use `/marriage divorce` first.')],
        ephemeral: true,
      });
    }

    // Check if target is already married
    const targetMarriage = db.prepare(
      'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
    ).get(guildId, target.id, target.id);

    if (targetMarriage) {
      return interaction.reply({
        embeds: [errorEmbed(`${target.username} is already married.`)],
        ephemeral: true,
      });
    }

    // Send proposal
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('marry_accept')
        .setLabel('Accept')
        .setStyle(ButtonStyle.Success)
        .setEmoji('\u{1F48D}'),
      new ButtonBuilder()
        .setCustomId('marry_decline')
        .setLabel('Decline')
        .setStyle(ButtonStyle.Danger),
    );

    const proposalEmbed = createEmbed('default', {
      title: '\u{1F48D} Marriage Proposal!',
      description: `${interaction.user} has proposed to ${target}!\n\n${target}, do you accept?`,
      thumbnail: interaction.user.displayAvatarURL({ dynamic: true }),
      footer: 'You have 60 seconds to respond.',
    });

    const reply = await interaction.reply({
      content: `${target}`,
      embeds: [proposalEmbed],
      components: [row],
      fetchReply: true,
    });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 60_000,
      filter: (i) => i.user.id === target.id,
    });

    collector.on('collect', async (i) => {
      if (i.customId === 'marry_accept') {
        // Double-check neither got married during the wait
        const check1 = db.prepare(
          'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
        ).get(guildId, userId, userId);
        const check2 = db.prepare(
          'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
        ).get(guildId, target.id, target.id);

        if (check1 || check2) {
          await i.update({
            embeds: [errorEmbed('One of you got married while waiting! Proposal cancelled.')],
            components: [],
          });
          collector.stop();
          return;
        }

        db.prepare(
          "INSERT INTO marriages (guild_id, user1_id, user2_id, married_at) VALUES (?, ?, ?, datetime('now'))",
        ).run(guildId, userId, target.id);

        const acceptEmbed = createEmbed('success', {
          title: '\u{1F492} Just Married!',
          description: `${interaction.user} and ${target} are now married! Congratulations!`,
          thumbnail: target.displayAvatarURL({ dynamic: true }),
        });

        await i.update({ embeds: [acceptEmbed], components: [], content: null });
      } else {
        const declineEmbed = createEmbed('error', {
          title: 'Proposal Declined',
          description: `${target} has declined ${interaction.user}'s proposal.`,
        });

        await i.update({ embeds: [declineEmbed], components: [], content: null });
      }

      collector.stop();
    });

    collector.on('end', async (collected) => {
      if (collected.size === 0) {
        const timeoutEmbed = createEmbed('error', {
          title: 'Proposal Expired',
          description: `${target} did not respond in time. The proposal has expired.`,
        });

        await reply.edit({ embeds: [timeoutEmbed], components: [], content: null }).catch(() => {});
      }
    });
  },

  async handleDivorce(interaction) {
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    const marriage = db.prepare(
      'SELECT * FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
    ).get(guildId, userId, userId);

    if (!marriage) {
      return interaction.reply({
        embeds: [errorEmbed('You are not married.')],
        ephemeral: true,
      });
    }

    const partnerId = marriage.user1_id === userId ? marriage.user2_id : marriage.user1_id;

    db.prepare(
      'DELETE FROM marriages WHERE guild_id = ? AND (user1_id = ? OR user2_id = ?)',
    ).run(guildId, userId, userId);

    const embed = createEmbed('error', {
      title: 'Divorced',
      description: `${interaction.user} and <@${partnerId}> are no longer married.`,
    });

    return interaction.reply({ embeds: [embed] });
  },

  async handleList(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;

    const marriages = db.prepare('SELECT * FROM marriages WHERE guild_id = ?').all(guildId);

    if (marriages.length === 0) {
      return interaction.editReply({
        embeds: [errorEmbed('There are no married couples in this server.')],
      });
    }

    const lines = marriages.map(m => {
      const timestamp = m.married_at
        ? `<t:${Math.floor(new Date(m.married_at).getTime() / 1000)}:D>`
        : 'Unknown';
      return `<@${m.user1_id}> \u{1F495} <@${m.user2_id}> \u2014 married since ${timestamp}`;
    });

    const embed = createEmbed('default', {
      title: '\u{1F491} Server Couples',
      description: lines.join('\n'),
      footer: `${marriages.length} couple${marriages.length !== 1 ? 's' : ''}`,
    });

    return interaction.editReply({ embeds: [embed] });
  },
};
