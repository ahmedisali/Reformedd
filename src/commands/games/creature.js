const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const CREATURES = [
  { name: 'Flameling', rarity: 'common', emoji: '🔥', hp: 50, attack: 8, defense: 5 },
  { name: 'Aquapup', rarity: 'common', emoji: '💧', hp: 55, attack: 7, defense: 6 },
  { name: 'Leaflet', rarity: 'common', emoji: '🍃', hp: 45, attack: 9, defense: 4 },
  { name: 'Rockbit', rarity: 'common', emoji: '🪨', hp: 60, attack: 6, defense: 7 },
  { name: 'Windling', rarity: 'common', emoji: '🌬️', hp: 40, attack: 10, defense: 3 },
  { name: 'Blazefox', rarity: 'uncommon', emoji: '🦊', hp: 75, attack: 14, defense: 9 },
  { name: 'Tidewolf', rarity: 'uncommon', emoji: '🐺', hp: 80, attack: 13, defense: 11 },
  { name: 'Thornbear', rarity: 'uncommon', emoji: '🐻', hp: 90, attack: 12, defense: 12 },
  { name: 'Boulderlion', rarity: 'uncommon', emoji: '🦁', hp: 85, attack: 16, defense: 8 },
  { name: 'Inferndrake', rarity: 'rare', emoji: '🐉', hp: 120, attack: 22, defense: 15 },
  { name: 'Tsunamishark', rarity: 'rare', emoji: '🦈', hp: 110, attack: 24, defense: 14 },
  { name: 'Forestguard', rarity: 'rare', emoji: '🌳', hp: 130, attack: 18, defense: 18 },
  { name: 'Phoenix', rarity: 'legendary', emoji: '🔥', hp: 180, attack: 32, defense: 22 },
  { name: 'Leviathan', rarity: 'legendary', emoji: '🌊', hp: 200, attack: 28, defense: 25 },
  { name: 'Worldtree', rarity: 'legendary', emoji: '🌍', hp: 150, attack: 35, defense: 20 },
];

const RARITY_WEIGHTS = { common: 50, uncommon: 30, rare: 15, legendary: 5 };
const RARITY_CATCH_RATE = { common: 0.50, uncommon: 0.40, rare: 0.30, legendary: 0.20 };
const RARITY_COLORS = { common: 0x95a5a6, uncommon: 0x2ecc71, rare: 0x3498db, legendary: 0xf1c40f };

function rollRarity() {
  const roll = Math.random() * 100;
  let cumulative = 0;
  for (const [rarity, weight] of Object.entries(RARITY_WEIGHTS)) {
    cumulative += weight;
    if (roll < cumulative) return rarity;
  }
  return 'common';
}

function rollCreature() {
  const rarity = rollRarity();
  const pool = CREATURES.filter(c => c.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('creature')
    .setDescription('Creature catching and collection commands.')
    .addSubcommand(sub =>
      sub.setName('catch').setDescription('Encounter and try to catch a wild creature!'),
    )
    .addSubcommand(sub =>
      sub
        .setName('dex')
        .setDescription('View your creature collection.')
        .addUserOption(opt => opt.setName('user').setDescription('User to view').setRequired(false)),
    ),

  cooldown: 10,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'catch') {
      await interaction.deferReply();

      const userId = interaction.user.id;
      const creature = rollCreature();
      const catchRate = RARITY_CATCH_RATE[creature.rarity];

      const encounterEmbed = createEmbed('default', {
        title: `${creature.emoji} A wild ${creature.name} appeared!`,
        description: [
          `**Rarity:** ${creature.rarity.charAt(0).toUpperCase() + creature.rarity.slice(1)}`,
          `**HP:** ${creature.hp} | **ATK:** ${creature.attack} | **DEF:** ${creature.defense}`,
          '',
          `Catch rate: **${Math.round(catchRate * 100)}%**`,
        ].join('\n'),
        color: RARITY_COLORS[creature.rarity],
        footer: 'Click the button to throw a ball!',
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('catch_throw')
          .setLabel('Throw Ball')
          .setStyle(ButtonStyle.Primary)
          .setEmoji('🎯'),
        new ButtonBuilder()
          .setCustomId('catch_run')
          .setLabel('Run Away')
          .setStyle(ButtonStyle.Secondary),
      );

      const reply = await interaction.editReply({ embeds: [encounterEmbed], components: [row] });

      const collector = reply.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 30_000,
        filter: (i) => i.user.id === userId,
      });

      let resolved = false;

      collector.on('collect', async (i) => {
        if (resolved) return;
        resolved = true;
        collector.stop('resolved');

        const disabledRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('catch_throw')
            .setLabel('Throw Ball')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🎯')
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId('catch_run')
            .setLabel('Run Away')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        );

        if (i.customId === 'catch_run') {
          const runEmbed = createEmbed('warning', {
            title: `${creature.emoji} You ran away!`,
            description: `The wild **${creature.name}** disappeared into the shadows...`,
          });
          return i.update({ embeds: [runEmbed], components: [disabledRow] });
        }

        const caught = Math.random() < catchRate;

        if (caught) {
          db.prepare(
            'INSERT INTO creatures (guild_id, user_id, name, rarity, level, hp, attack, defense) VALUES (?, ?, ?, ?, 1, ?, ?, ?)',
          ).run(guildId, userId, creature.name, creature.rarity, creature.hp, creature.attack, creature.defense);

          const catchEmbed = createEmbed('success', {
            title: `${creature.emoji} Caught ${creature.name}!`,
            description: [
              `You successfully caught the **${creature.name}**!`,
              '',
              `**Rarity:** ${creature.rarity.charAt(0).toUpperCase() + creature.rarity.slice(1)}`,
              `**HP:** ${creature.hp} | **ATK:** ${creature.attack} | **DEF:** ${creature.defense}`,
            ].join('\n'),
            color: RARITY_COLORS[creature.rarity],
            footer: 'Use /creature dex to see your collection!',
          });
          return i.update({ embeds: [catchEmbed], components: [disabledRow] });
        } else {
          const failEmbed = createEmbed('error', {
            title: `${creature.emoji} ${creature.name} broke free!`,
            description: `The wild **${creature.name}** escaped! Better luck next time.`,
          });
          return i.update({ embeds: [failEmbed], components: [disabledRow] });
        }
      });

      collector.on('end', async (_, reason) => {
        if (reason === 'resolved') return;

        const disabledRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('catch_throw')
            .setLabel('Throw Ball')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🎯')
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId('catch_run')
            .setLabel('Run Away')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        );

        const timeoutEmbed = createEmbed('error', {
          title: `${creature.emoji} The ${creature.name} fled!`,
          description: 'You took too long and the creature ran away!',
        });
        await reply.edit({ embeds: [timeoutEmbed], components: [disabledRow] }).catch(() => {});
      });

    } else if (sub === 'dex') {
      await interaction.deferReply();

      const user = interaction.options.getUser('user') || interaction.user;

      const creatures = db
        .prepare('SELECT name, rarity, COUNT(*) as count FROM creatures WHERE guild_id = ? AND user_id = ? GROUP BY name, rarity ORDER BY CASE rarity WHEN \'legendary\' THEN 0 WHEN \'rare\' THEN 1 WHEN \'uncommon\' THEN 2 ELSE 3 END, name')
        .all(guildId, user.id);

      if (!creatures.length) {
        return interaction.editReply({ embeds: [errorEmbed(`${user.username} hasn't caught any creatures yet. Use \`/creature catch\` to start!`)] });
      }

      const grouped = {};
      for (const c of creatures) {
        if (!grouped[c.rarity]) grouped[c.rarity] = [];
        grouped[c.rarity].push(`${c.name} x${c.count}`);
      }

      const total = creatures.reduce((sum, c) => sum + c.count, 0);
      const unique = creatures.length;
      const rarityEmoji = { legendary: '🌟', rare: '💜', uncommon: '🔵', common: '⚪' };

      const fields = [];
      for (const rarity of ['legendary', 'rare', 'uncommon', 'common']) {
        if (grouped[rarity]) {
          fields.push({
            name: `${rarityEmoji[rarity] || ''} ${rarity.charAt(0).toUpperCase() + rarity.slice(1)}`,
            value: grouped[rarity].join(', '),
            inline: false,
          });
        }
      }

      const embed = createEmbed('info', {
        title: `${user.username}'s Collection`,
        description: `**${unique}** unique species | **${total}** total caught`,
        fields,
        thumbnail: user.displayAvatarURL(),
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
