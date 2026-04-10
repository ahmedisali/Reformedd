const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed, successEmbed } = require('../../utils/embeds');

const WORDS = [
  'abstract', 'balance', 'capture', 'diamond', 'eclipse', 'fortune', 'gravity',
  'harbor', 'ignite', 'jungle', 'knight', 'lantern', 'marble', 'nectar', 'oracle',
  'phantom', 'quartz', 'rocket', 'shadow', 'temple', 'unique', 'velvet', 'whisper',
  'bronze', 'castle', 'dragon', 'falcon', 'goblet', 'hammer', 'island', 'jacket',
  'kernel', 'lemon', 'magnet', 'needle', 'orange', 'planet', 'ribbon', 'silver',
  'throne', 'umbra', 'voyage', 'walnut', 'yellow', 'breeze', 'candle', 'dagger',
  'empire', 'forest', 'garden', 'bridge', 'spirit', 'winter',
];

const HANGMAN_STAGES = [
  // 0 wrong
  '```\n  +---+\n      |\n      |\n      |\n      |\n=========\n```',
  // 1 wrong - head
  '```\n  +---+\n  O   |\n      |\n      |\n      |\n=========\n```',
  // 2 wrong - body
  '```\n  +---+\n  O   |\n  |   |\n      |\n      |\n=========\n```',
  // 3 wrong - left arm
  '```\n  +---+\n  O   |\n /|   |\n      |\n      |\n=========\n```',
  // 4 wrong - right arm
  '```\n  +---+\n  O   |\n /|\\  |\n      |\n      |\n=========\n```',
  // 5 wrong - left leg
  '```\n  +---+\n  O   |\n /|\\  |\n /    |\n      |\n=========\n```',
  // 6 wrong - dead
  '```\n  +---+\n  O   |\n /|\\  |\n / \\  |\n      |\n=========\n```',
];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function buildWordDisplay(word, guessed) {
  return word
    .split('')
    .map((ch) => (guessed.has(ch) ? ch.toUpperCase() : '_'))
    .join(' ');
}

function buildGameEmbed(interaction, word, guessed, wrongCount, status) {
  const display = buildWordDisplay(word, guessed);
  const wrongLetters = [...guessed].filter((l) => !word.includes(l)).map((l) => l.toUpperCase()).join(', ');

  let title, type;
  if (status === 'won') {
    title = 'Hangman - You Won!';
    type = 'success';
  } else if (status === 'lost') {
    title = 'Hangman - Game Over!';
    type = 'error';
  } else {
    title = 'Hangman';
    type = 'default';
  }

  const fields = [
    { name: 'Word', value: `\`${display}\``, inline: false },
  ];

  if (wrongLetters) {
    fields.push({ name: 'Wrong Guesses', value: wrongLetters, inline: true });
  }
  fields.push({ name: 'Remaining', value: `${6 - wrongCount} lives`, inline: true });

  if (status === 'lost') {
    fields.push({ name: 'The Word Was', value: `**${word.toUpperCase()}**`, inline: false });
  }

  return createEmbed(type, {
    title,
    description: HANGMAN_STAGES[wrongCount],
    fields,
    footer: `Player: ${interaction.user.tag}`,
  });
}

function buildLetterRows(guessed, word, disabled) {
  // 5 rows: ABCDE, FGHIJ, KLMNO, PQRST, UVWXYZ
  const rowDefs = [
    ALPHABET.slice(0, 5),
    ALPHABET.slice(5, 10),
    ALPHABET.slice(10, 15),
    ALPHABET.slice(15, 20),
    ALPHABET.slice(20, 26),
  ];

  return rowDefs.map((letters) => {
    const row = new ActionRowBuilder();
    for (const letter of letters) {
      const lower = letter.toLowerCase();
      const wasGuessed = guessed.has(lower);
      let style;
      if (!wasGuessed) {
        style = ButtonStyle.Secondary;
      } else if (word.includes(lower)) {
        style = ButtonStyle.Success;
      } else {
        style = ButtonStyle.Danger;
      }
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`hangman_${letter}`)
          .setLabel(letter)
          .setStyle(style)
          .setDisabled(disabled || wasGuessed),
      );
    }
    return row;
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('hangman')
    .setDescription('Start an interactive hangman game!'),

  cooldown: 15,

  async execute(interaction) {
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    const guessed = new Set();
    let wrongCount = 0;

    const embed = buildGameEmbed(interaction, word, guessed, wrongCount, 'playing');
    const rows = buildLetterRows(guessed, word, false);

    const reply = await interaction.reply({ embeds: [embed], components: rows, fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 120_000,
      filter: (i) => i.user.id === interaction.user.id,
    });

    collector.on('collect', async (i) => {
      const letter = i.customId.replace('hangman_', '').toLowerCase();
      guessed.add(letter);

      if (!word.includes(letter)) {
        wrongCount++;
      }

      const allRevealed = word.split('').every((ch) => guessed.has(ch));
      let status = 'playing';

      if (allRevealed) {
        status = 'won';
        collector.stop('won');
      } else if (wrongCount >= 6) {
        status = 'lost';
        collector.stop('lost');
      }

      const gameOver = status !== 'playing';
      const updatedEmbed = buildGameEmbed(interaction, word, guessed, wrongCount, status);
      const updatedRows = buildLetterRows(guessed, word, gameOver);

      await i.update({ embeds: [updatedEmbed], components: updatedRows });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'won' || reason === 'lost') return;

      // Timed out
      const timedOutEmbed = buildGameEmbed(interaction, word, guessed, wrongCount, 'lost');
      const disabledRows = buildLetterRows(guessed, word, true);
      await reply.edit({ embeds: [timedOutEmbed], components: disabledRows }).catch(() => {});
    });
  },
};
