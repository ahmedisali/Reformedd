const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('Manage giveaways')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('Create a giveaway')
        .addStringOption((opt) => opt.setName('prize').setDescription('What to give away').setRequired(true))
        .addStringOption((opt) => opt.setName('duration').setDescription('Duration (e.g. 1h, 1d, 7d)').setRequired(true))
        .addIntegerOption((opt) => opt.setName('winners').setDescription('Number of winners').setMinValue(1).setMaxValue(20))
        .addChannelOption((opt) => opt.setName('channel').setDescription('Channel for the giveaway'))
    )
    .addSubcommand((sub) =>
      sub
        .setName('end')
        .setDescription('End a giveaway early')
        .addIntegerOption((opt) => opt.setName('id').setDescription('Giveaway ID').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('reroll')
        .setDescription('Reroll winners for an ended giveaway')
        .addIntegerOption((opt) => opt.setName('id').setDescription('Giveaway ID').setRequired(true))
    ),

  permissions: ['ManageGuild'],
  cooldown: 10,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'create') {
      await interaction.deferReply({ ephemeral: true });

      const prize = interaction.options.getString('prize');
      const durationStr = interaction.options.getString('duration');
      const winners = interaction.options.getInteger('winners') || 1;
      const channel = interaction.options.getChannel('channel') || interaction.channel;

      const ms = parseDuration(durationStr);
      if (!ms) {
        return interaction.editReply({ embeds: [errorEmbed('Invalid duration. Use: 10m, 1h, 1d, 7d')] });
      }

      const endsAt = new Date(Date.now() + ms).toISOString();
      const endTimestamp = Math.floor((Date.now() + ms) / 1000);

      const result = db
        .prepare('INSERT INTO giveaways (guild_id, channel_id, prize, winners, host_id, ends_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(interaction.guild.id, channel.id, prize, winners, interaction.user.id, endsAt);

      const giveawayId = result.lastInsertRowid;

      const embed = createEmbed('economy', {
        title: '🎉 GIVEAWAY',
        description: `**${prize}**\n\nReact below to enter!\nEnds: <t:${endTimestamp}:R>\nHosted by: ${interaction.user}\nWinners: **${winners}**`,
        footer: `Giveaway ID: ${giveawayId}`,
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`giveaway_enter_${giveawayId}`)
          .setLabel('Enter Giveaway')
          .setEmoji('🎉')
          .setStyle(ButtonStyle.Success)
      );

      const msg = await channel.send({ embeds: [embed], components: [row] });
      db.prepare('UPDATE giveaways SET message_id = ? WHERE id = ?').run(msg.id, giveawayId);

      await interaction.editReply({ embeds: [successEmbed(`Giveaway created in ${channel}! ID: ${giveawayId}`)] });
    }

    if (sub === 'end') {
      await interaction.deferReply({ ephemeral: true });
      const id = interaction.options.getInteger('id');

      const giveaway = db.prepare('SELECT * FROM giveaways WHERE id = ? AND guild_id = ?').get(id, interaction.guild.id);
      if (!giveaway) return interaction.editReply({ embeds: [errorEmbed('Giveaway not found.')] });
      if (giveaway.ended) return interaction.editReply({ embeds: [errorEmbed('This giveaway has already ended.')] });

      const winners = await pickWinners(giveaway);
      db.prepare('UPDATE giveaways SET ended = 1 WHERE id = ?').run(id);

      const channel = await interaction.guild.channels.fetch(giveaway.channel_id).catch(() => null);
      if (channel) {
        const winnerText = winners.length ? winners.map((id) => `<@${id}>`).join(', ') : 'No entries';
        await channel.send(`🎉 **Giveaway ended!** Prize: **${giveaway.prize}**\nWinners: ${winnerText}`);
      }

      await interaction.editReply({ embeds: [successEmbed('Giveaway ended!')] });
    }

    if (sub === 'reroll') {
      await interaction.deferReply({ ephemeral: true });
      const id = interaction.options.getInteger('id');

      const giveaway = db.prepare('SELECT * FROM giveaways WHERE id = ? AND guild_id = ?').get(id, interaction.guild.id);
      if (!giveaway) return interaction.editReply({ embeds: [errorEmbed('Giveaway not found.')] });
      if (!giveaway.ended) return interaction.editReply({ embeds: [errorEmbed('This giveaway hasn\'t ended yet.')] });

      const winners = await pickWinners(giveaway);
      const channel = await interaction.guild.channels.fetch(giveaway.channel_id).catch(() => null);
      if (channel) {
        const winnerText = winners.length ? winners.map((id) => `<@${id}>`).join(', ') : 'No entries';
        await channel.send(`🎉 **Giveaway rerolled!** Prize: **${giveaway.prize}**\nNew winners: ${winnerText}`);
      }

      await interaction.editReply({ embeds: [successEmbed('Giveaway rerolled!')] });
    }
  },
};

function parseDuration(str) {
  const match = str.match(/^(\d+)\s*(m|h|d|w)$/i);
  if (!match) return null;
  const num = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { m: 60000, h: 3600000, d: 86400000, w: 604800000 };
  return num * multipliers[unit];
}

function pickWinners(giveaway) {
  const entries = db
    .prepare('SELECT user_id FROM giveaway_entries WHERE giveaway_id = ?')
    .all(giveaway.id)
    .map((r) => r.user_id);

  const count = Math.min(giveaway.winners, entries.length);
  const winners = [];
  const pool = [...entries];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }
  return winners;
}
