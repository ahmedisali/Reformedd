const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { createEmbed, errorEmbed, successEmbed } = require('../../utils/embeds');

const WORDS = [
  'about', 'above', 'abuse', 'actor', 'acute', 'admit', 'adopt', 'adult', 'after', 'again',
  'agent', 'agree', 'ahead', 'alarm', 'album', 'alert', 'alien', 'align', 'alive', 'allow',
  'alone', 'alter', 'angel', 'anger', 'angle', 'angry', 'apart', 'apple', 'arena', 'argue',
  'arise', 'armor', 'aside', 'avoid', 'award', 'aware', 'badge', 'basic', 'beach', 'begin',
  'being', 'below', 'bench', 'birth', 'black', 'blade', 'blame', 'blank', 'blast', 'blaze',
  'bleed', 'blend', 'bless', 'blind', 'block', 'blood', 'bloom', 'blown', 'board', 'bonus',
  'boost', 'bound', 'brain', 'brand', 'brave', 'bread', 'break', 'breed', 'brick', 'brief',
  'bring', 'broad', 'brown', 'brush', 'build', 'bunch', 'burst', 'buyer', 'cabin', 'cable',
  'chain', 'chair', 'chaos', 'charm', 'chart', 'chase', 'cheap', 'check', 'chess', 'chief',
  'child', 'china', 'chunk', 'civil', 'claim', 'clash', 'class', 'clean', 'clear', 'climb',
  'cling', 'clock', 'close', 'cloud', 'coach', 'coast', 'could', 'count', 'court', 'cover',
  'craft', 'crash', 'crazy', 'cream', 'crime', 'cross', 'crowd', 'crown', 'cruel', 'crush',
  'curve', 'cycle', 'daily', 'dance', 'death', 'debut', 'delay', 'delta', 'demon', 'dense',
  'depth', 'derby', 'devil', 'draft', 'drain', 'drama', 'drank', 'dream', 'dress', 'dried',
  'drift', 'drink', 'drive', 'drone', 'drove', 'dying', 'eager', 'early', 'earth', 'eight',
  'elect', 'elite', 'ember', 'empty', 'enemy', 'enjoy', 'enter', 'entry', 'equal', 'error',
  'event', 'every', 'exact', 'exist', 'extra', 'fable', 'faith', 'false', 'fancy', 'fatal',
  'fault', 'feast', 'fence', 'fewer', 'fiber', 'field', 'fifth', 'fifty', 'fight', 'final',
  'flame', 'flash', 'fleet', 'flesh', 'float', 'flood', 'floor', 'flour', 'fluid', 'flush',
  'focal', 'focus', 'force', 'forge', 'forth', 'forum', 'found', 'frame', 'frank', 'fraud',
  'fresh', 'front', 'frost', 'fruit', 'funny', 'ghost', 'giant', 'given', 'glass', 'globe',
  'gloom', 'glory', 'grace', 'grade', 'grain', 'grand', 'grant', 'graph', 'grasp', 'grass',
  'grave', 'great', 'green', 'greet', 'grief', 'grill', 'grind', 'gross', 'group', 'grove',
  'grown', 'guard', 'guess', 'guest', 'guide', 'guild', 'guilt', 'guise', 'habit', 'happy',
  'harsh', 'heart', 'heavy', 'hence', 'horse', 'hotel', 'house', 'human', 'humor', 'ideal',
  'image', 'imply', 'index', 'inner', 'input', 'issue', 'ivory', 'jewel', 'joint', 'judge',
  'juice', 'karma', 'knock', 'known', 'label', 'large', 'laser', 'later', 'laugh', 'layer',
  'learn', 'lease', 'legal', 'level', 'light', 'limit', 'linen', 'liver', 'local', 'lodge',
  'logic', 'loose', 'lover', 'lower', 'loyal', 'lucky', 'lunar', 'lunch', 'magic', 'major',
  'maker', 'manor', 'maple', 'march', 'match', 'mayor', 'media', 'mercy', 'merit', 'metal',
  'might', 'minor', 'minus', 'mixed', 'model', 'money', 'month', 'moral', 'motor', 'mount',
  'mouse', 'mouth', 'movie', 'music', 'naive', 'nerve', 'never', 'night', 'noble', 'noise',
  'north', 'noted', 'novel', 'nurse', 'ocean', 'offer', 'often', 'olive', 'onset', 'opera',
  'orbit', 'order', 'other', 'outer', 'owner', 'oxide', 'ozone', 'panel', 'panic', 'patch',
  'pause', 'peace', 'pearl', 'penny', 'phase', 'phone', 'photo', 'piano', 'piece', 'pilot',
  'pitch', 'pixel', 'place', 'plain', 'plane', 'plant', 'plate', 'plaza', 'plead', 'plumb',
  'plume', 'point', 'poker', 'polar', 'pound', 'power', 'press', 'price', 'pride', 'prime',
  'print', 'prior', 'prize', 'probe', 'prone', 'proof', 'proud', 'prove', 'proxy', 'pulse',
  'punch', 'purse', 'queen', 'query', 'quest', 'queue', 'quick', 'quiet', 'quota', 'quote',
  'radar', 'radio', 'raise', 'ranch', 'range', 'rapid', 'ratio', 'reach', 'ready', 'realm',
  'rebel', 'refer', 'reign', 'relax', 'reply', 'rider', 'ridge', 'rifle', 'right', 'rigid',
  'risky', 'rival', 'river', 'robin', 'robot', 'rocky', 'roger', 'rogue', 'roman', 'roost',
  'rough', 'round', 'route', 'royal', 'rugby', 'ruler', 'rural', 'saint', 'salad', 'sauce',
  'scale', 'scene', 'scope', 'score', 'serve', 'seven', 'shade', 'shake', 'shall', 'shame',
  'shape', 'share', 'shark', 'sharp', 'sheep', 'sheer', 'sheet', 'shelf', 'shell', 'shift',
  'shine', 'shirt', 'shock', 'shore', 'short', 'shout', 'sight', 'since', 'sixth', 'sixty',
  'sized', 'skill', 'skull', 'slate', 'sleep', 'slice', 'slide', 'slope', 'smart', 'smell',
  'smile', 'smoke', 'snack', 'snake', 'solar', 'solid', 'solve', 'sorry', 'sound', 'south',
  'space', 'spare', 'spark', 'speak', 'spend', 'spent', 'spice', 'spine', 'spoke', 'sport',
  'spray', 'squad', 'stack', 'staff', 'stage', 'stain', 'stake', 'stale', 'stall', 'stamp',
  'stand', 'stare', 'start', 'state', 'stark', 'stash', 'steam', 'steel', 'steep', 'steer',
  'stern', 'stick', 'still', 'stock', 'stone', 'stood', 'store', 'storm', 'story', 'stove',
  'straw', 'strip', 'stuck', 'study', 'stuff', 'style', 'sugar', 'suite', 'super', 'surge',
  'swamp', 'swear', 'sweep', 'sweet', 'swift', 'swing', 'sword', 'syrup', 'table', 'taste',
  'teach', 'teeth', 'thank', 'theme', 'thick', 'thing', 'think', 'third', 'those', 'three',
  'throw', 'thumb', 'tiger', 'tight', 'timer', 'tired', 'title', 'today', 'token', 'torch',
  'total', 'tough', 'touch', 'tower', 'toxic', 'trace', 'track', 'trade', 'trail', 'train',
  'trait', 'treat', 'trend', 'trial', 'tribe', 'trick', 'tried', 'troop', 'truck', 'truly',
  'trump', 'trunk', 'trust', 'truth', 'tumor', 'twice', 'twist', 'ultra', 'uncle', 'under',
  'union', 'unite', 'unity', 'until', 'upper', 'upset', 'urban', 'usage', 'usual', 'utter',
  'valid', 'value', 'valve', 'vapor', 'vault', 'verse', 'video', 'vigor', 'viral', 'virus',
  'visit', 'vista', 'vital', 'vivid', 'vocal', 'voice', 'voter', 'wagon', 'waste', 'watch',
  'water', 'weave', 'weigh', 'weird', 'whale', 'wheat', 'wheel', 'where', 'which', 'while',
  'white', 'whole', 'whose', 'width', 'witch', 'woman', 'world', 'worry', 'worse', 'worst',
  'worth', 'would', 'wound', 'wrath', 'write', 'wrong', 'wrote', 'yacht', 'yield', 'young',
  'youth', 'zebra',
];

// In-memory daily tracking: userId -> { date: 'YYYY-MM-DD', guesses: [...], solved: bool }
const dailyGames = new Map();

function getTodaysWord() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return WORDS[dayOfYear % WORDS.length];
}

function getTodaysDateStr() {
  return new Date().toISOString().split('T')[0];
}

function scoreGuess(guess, answer) {
  const result = Array(5).fill('absent');  // black
  const answerChars = answer.split('');
  const guessChars = guess.split('');
  const used = Array(5).fill(false);

  // First pass: correct positions
  for (let i = 0; i < 5; i++) {
    if (guessChars[i] === answerChars[i]) {
      result[i] = 'correct';
      used[i] = true;
      guessChars[i] = null;
    }
  }

  // Second pass: present but wrong position
  for (let i = 0; i < 5; i++) {
    if (guessChars[i] === null) continue;
    for (let j = 0; j < 5; j++) {
      if (!used[j] && guessChars[i] === answerChars[j]) {
        result[i] = 'present';
        used[j] = true;
        break;
      }
    }
  }

  return result;
}

function resultToEmoji(result) {
  return result.map((r) => {
    if (r === 'correct') return '\uD83D\uDFE9';  // green
    if (r === 'present') return '\uD83D\uDFE8';  // yellow
    return '\u2B1B';  // black
  }).join(' ');
}

function buildKeyboard(guesses, answer) {
  const letterStates = {};
  for (const { guess, result } of guesses) {
    for (let i = 0; i < 5; i++) {
      const letter = guess[i].toUpperCase();
      const state = result[i];
      const priority = { correct: 3, present: 2, absent: 1 };
      if (!letterStates[letter] || priority[state] > priority[letterStates[letter]]) {
        letterStates[letter] = state;
      }
    }
  }

  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  return rows.map((row) => {
    return row.split('').map((letter) => {
      const state = letterStates[letter];
      if (state === 'correct') return `\uD83D\uDFE9${letter}`;
      if (state === 'present') return `\uD83D\uDFE8${letter}`;
      if (state === 'absent') return `\u2B1B${letter}`;
      return `\u2B1C${letter}`;
    }).join(' ');
  }).join('\n');
}

function buildGameEmbed(interaction, guesses, answer, status) {
  const guessLines = guesses.map(({ guess, result }, i) => {
    const emoji = resultToEmoji(result);
    const letters = guess.toUpperCase().split('').join(' ');
    return `${emoji}\n${letters}`;
  }).join('\n\n');

  const emptySlots = 6 - guesses.length;
  const emptyLines = emptySlots > 0 && status === 'playing'
    ? '\n' + Array(emptySlots).fill('\u2B1C \u2B1C \u2B1C \u2B1C \u2B1C').join('\n')
    : '';

  const keyboard = buildKeyboard(guesses, answer);

  let title, type, footer;

  if (status === 'won') {
    title = `Wordle - Solved in ${guesses.length}/6!`;
    type = 'success';
    footer = `${interaction.user.tag} | ${getTodaysDateStr()}`;
  } else if (status === 'lost') {
    title = 'Wordle - Game Over!';
    type = 'error';
    footer = `The word was: ${answer.toUpperCase()} | ${interaction.user.tag} | ${getTodaysDateStr()}`;
  } else {
    title = `Wordle - Guess ${guesses.length}/6`;
    type = 'default';
    footer = `${interaction.user.tag} | ${getTodaysDateStr()}`;
  }

  const description = [
    guessLines || 'Make your first guess!',
    emptyLines,
    '',
    '**Keyboard:**',
    keyboard,
  ].join('\n');

  return createEmbed(type, {
    title,
    description,
    footer,
  });
}

function buildGuessButton(disabled) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('wordle_guess')
      .setLabel('Make a Guess')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
  );
  return [row];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wordle')
    .setDescription('Play the daily Wordle game!'),

  cooldown: 30,

  async execute(interaction) {
    const userId = interaction.user.id;
    const todayStr = getTodaysDateStr();
    const answer = getTodaysWord();

    // Check if user already played today
    const existing = dailyGames.get(userId);
    if (existing && existing.date === todayStr && existing.solved) {
      return interaction.reply({
        embeds: [errorEmbed(`You already solved today's Wordle in ${existing.guesses.length}/6! Come back tomorrow.`)],
        ephemeral: true,
      });
    }
    if (existing && existing.date === todayStr && existing.guesses.length >= 6) {
      return interaction.reply({
        embeds: [errorEmbed(`You already used all 6 guesses today! The word was **${answer.toUpperCase()}**. Come back tomorrow.`)],
        ephemeral: true,
      });
    }

    // Restore or initialize game state
    let gameState;
    if (existing && existing.date === todayStr) {
      gameState = existing;
    } else {
      gameState = { date: todayStr, guesses: [], solved: false };
      dailyGames.set(userId, gameState);
    }

    const embed = buildGameEmbed(interaction, gameState.guesses, answer, 'playing');
    const buttons = buildGuessButton(false);

    const reply = await interaction.reply({ embeds: [embed], components: buttons, fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 300_000,
      filter: (i) => i.user.id === userId,
    });

    collector.on('collect', async (i) => {
      const modal = new ModalBuilder()
        .setCustomId(`wordle_modal_${Date.now()}`)
        .setTitle('Wordle - Enter Your Guess');

      const guessInput = new TextInputBuilder()
        .setCustomId('wordle_input')
        .setLabel('Enter a 5-letter word')
        .setStyle(TextInputStyle.Short)
        .setMinLength(5)
        .setMaxLength(5)
        .setPlaceholder('Type your guess here...')
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(guessInput));

      await i.showModal(modal);

      let modalInteraction;
      try {
        modalInteraction = await i.awaitModalSubmit({
          time: 300_000,
          filter: (mi) => mi.customId === modal.data.custom_id && mi.user.id === userId,
        });
      } catch {
        return; // Modal timed out or was dismissed
      }

      const guess = modalInteraction.fields.getTextInputValue('wordle_input').toLowerCase().trim();

      if (guess.length !== 5 || !/^[a-z]{5}$/.test(guess)) {
        return modalInteraction.reply({ embeds: [errorEmbed('Please enter a valid 5-letter word (letters only).')], ephemeral: true });
      }

      const result = scoreGuess(guess, answer);
      gameState.guesses.push({ guess, result });

      const won = guess === answer;
      const lost = !won && gameState.guesses.length >= 6;

      let status = 'playing';
      if (won) {
        status = 'won';
        gameState.solved = true;
        collector.stop('won');
      } else if (lost) {
        status = 'lost';
        collector.stop('lost');
      }

      const gameOver = status !== 'playing';
      const updatedEmbed = buildGameEmbed(interaction, gameState.guesses, answer, status);
      const updatedButtons = buildGuessButton(gameOver);

      await modalInteraction.update({ embeds: [updatedEmbed], components: updatedButtons });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'won' || reason === 'lost') return;

      const timedOutEmbed = buildGameEmbed(interaction, gameState.guesses, answer, 'lost');
      const disabledButtons = buildGuessButton(true);
      await reply.edit({ embeds: [timedOutEmbed], components: disabledButtons }).catch(() => {});
    });
  },
};
