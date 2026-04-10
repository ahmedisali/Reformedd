const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed, successEmbed } = require('../../utils/embeds');

const SENTENCES = [
  'The quick brown fox jumps over the lazy dog near the river.',
  'She sells seashells by the seashore every single morning.',
  'A journey of a thousand miles begins with a single step.',
  'The rain in Spain falls mainly on the plain at midnight.',
  'Every great dream begins with a dreamer who never gives up.',
  'Stars cannot shine without darkness filling up the night sky.',
  'Fortune favors the bold and the brave in times of trouble.',
  'Knowledge speaks but wisdom listens to the sound of silence.',
  'Time flies like an arrow but fruit flies like a banana.',
  'Actions speak louder than words when the silence is golden.',
  'Practice makes perfect but nobody is truly perfect anyway.',
  'The early bird catches the worm before the sun comes up.',
  'An apple a day keeps the doctor away from your front door.',
  'Life is what happens when you are busy making other plans.',
  'Not all those who wander are lost in this beautiful world.',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('typerace')
    .setDescription('Start a typing speed race!'),

  cooldown: 30,

  async execute(interaction) {
    const sentence = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
    const wordCount = sentence.split(/\s+/).length;

    const embed = createEmbed('default', {
      title: 'Typing Race!',
      description: [
        'Type the following sentence as fast as you can!',
        '',
        `\`\`\`${sentence}\`\`\``,
        '',
        'First person to type it **exactly** wins!',
        'You have **30 seconds**.',
      ].join('\n'),
      footer: `Started by ${interaction.user.tag} | ${wordCount} words`,
    });

    const reply = await interaction.reply({ embeds: [embed], fetchReply: true });

    const startTime = Date.now();
    const participants = new Map(); // userId -> timestamp of their correct message

    const collector = interaction.channel.createMessageCollector({
      time: 30_000,
      filter: (msg) => !msg.author.bot,
    });

    collector.on('collect', (msg) => {
      if (msg.content === sentence && !participants.has(msg.author.id)) {
        const elapsed = (Date.now() - startTime) / 1000;
        const wpm = Math.round((wordCount / elapsed) * 60);
        participants.set(msg.author.id, { user: msg.author, elapsed, wpm });

        // First person to finish wins — stop collecting
        collector.stop('winner');
      }
    });

    collector.on('end', async (_, reason) => {
      if (participants.size > 0) {
        const entries = [...participants.values()];
        entries.sort((a, b) => a.elapsed - b.elapsed);
        const winner = entries[0];

        const resultEmbed = createEmbed('success', {
          title: 'Typing Race - Finished!',
          description: [
            `**${winner.user}** wins the race!`,
            '',
            `Time: **${winner.elapsed.toFixed(2)}s**`,
            `Speed: **${winner.wpm} WPM**`,
            '',
            `\`\`\`${sentence}\`\`\``,
          ].join('\n'),
          footer: `Started by ${interaction.user.tag}`,
        });

        await reply.edit({ embeds: [resultEmbed] }).catch(() => {});
      } else {
        const timeoutEmbed = createEmbed('error', {
          title: 'Typing Race - No Winner!',
          description: [
            'Nobody typed the sentence in time!',
            '',
            `\`\`\`${sentence}\`\`\``,
          ].join('\n'),
          footer: `Started by ${interaction.user.tag}`,
        });

        await reply.edit({ embeds: [timeoutEmbed] }).catch(() => {});
      }
    });
  },
};
