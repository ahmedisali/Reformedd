const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

function hashIds(id1, id2) {
  const sorted = [id1, id2].sort();
  const combined = sorted[0] + sorted[1];
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return Math.abs(hash) % 101;
}

function buildProgressBar(score) {
  const filled = Math.round(score / 10);
  const empty = 10 - filled;

  let heart;
  if (score <= 20) heart = ':broken_heart:';
  else if (score <= 50) heart = ':heart:';
  else if (score <= 80) heart = ':two_hearts:';
  else heart = ':cupid:';

  return `${''.padStart(filled, '\u2588')}${''.padStart(empty, '\u2591')} ${score}% ${heart}`;
}

function getMessage(score) {
  if (score <= 20) return 'Not a match... maybe in another universe.';
  if (score <= 40) return 'There might be a spark, but it needs work.';
  if (score <= 60) return 'There\'s definitely some chemistry here!';
  if (score <= 80) return 'A strong connection! Things are looking great.';
  if (score <= 95) return 'Almost a perfect match! You two are meant for each other!';
  return 'A match made in heaven! Absolutely perfect!';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ship')
    .setDescription('Check the compatibility between two users.')
    .addUserOption((opt) =>
      opt.setName('user1').setDescription('First user').setRequired(true),
    )
    .addUserOption((opt) =>
      opt.setName('user2').setDescription('Second user').setRequired(true),
    ),

  cooldown: 5,

  async execute(interaction) {
    const user1 = interaction.options.getUser('user1');
    const user2 = interaction.options.getUser('user2');

    const score = hashIds(user1.id, user2.id);
    const bar = buildProgressBar(score);
    const message = getMessage(score);

    const embed = createEmbed('default', {
      title: ':revolving_hearts: Love Ship',
      description: [
        `**${user1.username}** x **${user2.username}**`,
        '',
        bar,
        '',
        message,
      ].join('\n'),
      footer: `Shipped by ${interaction.user.tag}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
