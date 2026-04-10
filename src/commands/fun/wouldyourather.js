const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

const questions = [
  ['Be able to fly', 'Be able to turn invisible'],
  ['Live without music', 'Live without movies'],
  ['Have unlimited money', 'Have unlimited knowledge'],
  ['Be able to read minds', 'Be able to see the future'],
  ['Always be too hot', 'Always be too cold'],
  ['Have no internet for a month', 'Have no phone for a month'],
  ['Speak every language fluently', 'Play every instrument perfectly'],
  ['Live in the past', 'Live in the future'],
  ['Have super strength', 'Have super speed'],
  ['Never eat your favorite food again', 'Only eat your favorite food forever'],
  ['Be famous but unhappy', 'Be unknown but happy'],
  ['Have free Wi-Fi everywhere', 'Have free food everywhere'],
  ['Be stuck in an elevator', 'Be stuck on a ski lift'],
  ['Give up social media forever', 'Give up watching TV and movies forever'],
  ['Always have to say what you think', 'Never be able to speak again'],
  ['Live without AC', 'Live without heating'],
  ['Be the funniest person in the room', 'Be the smartest person in the room'],
  ['Win the lottery', 'Live twice as long'],
  ['Have a pause button for your life', 'Have a rewind button for your life'],
  ['Be able to teleport', 'Be able to time travel'],
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wouldyourather')
    .setDescription('Vote on a random Would You Rather question!'),

  cooldown: 10,

  async execute(interaction) {
    const question = questions[Math.floor(Math.random() * questions.length)];
    const [optionA, optionB] = question;

    const votes = new Map();

    const embed = createEmbed('default', {
      title: 'Would You Rather?',
      description: `**A)** ${optionA}\n\n**B)** ${optionB}\n\nVote using the buttons below! Voting ends in 60 seconds.`,
      footer: `Started by ${interaction.user.tag} | 0 votes so far`,
    });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('wyr_a')
        .setLabel('A')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('wyr_b')
        .setLabel('B')
        .setStyle(ButtonStyle.Primary),
    );

    const reply = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      time: 60_000,
    });

    collector.on('collect', async (i) => {
      const choice = i.customId === 'wyr_a' ? 'A' : 'B';
      votes.set(i.user.id, choice);

      const countA = [...votes.values()].filter((v) => v === 'A').length;
      const countB = [...votes.values()].filter((v) => v === 'B').length;
      const total = countA + countB;

      const updatedEmbed = createEmbed('default', {
        title: 'Would You Rather?',
        description:
          `**A)** ${optionA}\n**B)** ${optionB}\n\n` +
          `**Current Votes:**\n` +
          `A: ${'🟦'.repeat(countA)} (${countA})\n` +
          `B: ${'🟦'.repeat(countB)} (${countB})`,
        footer: `Started by ${interaction.user.tag} | ${total} vote${total !== 1 ? 's' : ''} so far`,
      });

      await i.update({ embeds: [updatedEmbed], components: [row] });
    });

    collector.on('end', async () => {
      const countA = [...votes.values()].filter((v) => v === 'A').length;
      const countB = [...votes.values()].filter((v) => v === 'B').length;
      const total = countA + countB;

      let winner;
      if (countA > countB) winner = `**A)** ${optionA}`;
      else if (countB > countA) winner = `**B)** ${optionB}`;
      else winner = "It's a tie!";

      const finalEmbed = createEmbed('default', {
        title: 'Would You Rather? (Ended)',
        description:
          `**A)** ${optionA}\n**B)** ${optionB}\n\n` +
          `**Final Results:**\n` +
          `A: ${'🟦'.repeat(countA)} (${countA})\n` +
          `B: ${'🟦'.repeat(countB)} (${countB})\n\n` +
          `Winner: ${winner}`,
        footer: `Started by ${interaction.user.tag} | ${total} total vote${total !== 1 ? 's' : ''}`,
      });

      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('wyr_a')
          .setLabel(`A (${countA})`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId('wyr_b')
          .setLabel(`B (${countB})`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
      );

      await reply.edit({ embeds: [finalEmbed], components: [disabledRow] }).catch(() => {});
    });
  },
};
