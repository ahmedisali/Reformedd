const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed, successEmbed } = require('../../utils/embeds');

const ROWS = 6;
const COLS = 7;
const EMPTY = 0;
const P1 = 1;
const P2 = 2;

const CELL_EMOJI = {
  [EMPTY]: '\u26AB', // black circle
  [P1]: '\uD83D\uDD34',    // red circle
  [P2]: '\uD83D\uDFE1',    // yellow circle
};

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function dropPiece(board, col, piece) {
  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[row][col] === EMPTY) {
      board[row][col] = piece;
      return row;
    }
  }
  return -1; // column full
}

function isColumnFull(board, col) {
  return board[0][col] !== EMPTY;
}

function checkWin(board, piece) {
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      if (board[r][c] === piece && board[r][c + 1] === piece &&
          board[r][c + 2] === piece && board[r][c + 3] === piece) {
        return true;
      }
    }
  }
  // Vertical
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] === piece && board[r + 1][c] === piece &&
          board[r + 2][c] === piece && board[r + 3][c] === piece) {
        return true;
      }
    }
  }
  // Diagonal down-right
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      if (board[r][c] === piece && board[r + 1][c + 1] === piece &&
          board[r + 2][c + 2] === piece && board[r + 3][c + 3] === piece) {
        return true;
      }
    }
  }
  // Diagonal down-left
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 3; c < COLS; c++) {
      if (board[r][c] === piece && board[r + 1][c - 1] === piece &&
          board[r + 2][c - 2] === piece && board[r + 3][c - 3] === piece) {
        return true;
      }
    }
  }
  return false;
}

function isBoardFull(board) {
  return board[0].every((cell) => cell !== EMPTY);
}

function renderBoard(board) {
  const header = '\uD83D\uDD35 1\uFE0F\u20E3 2\uFE0F\u20E3 3\uFE0F\u20E3 4\uFE0F\u20E3 5\uFE0F\u20E3 6\uFE0F\u20E3 7\uFE0F\u20E3';
  const rows = board.map((row) => '\uD83D\uDD35 ' + row.map((cell) => CELL_EMOJI[cell]).join(' ')).join('\n');
  return `${header}\n${rows}`;
}

function buildColumnButtons(board, disabled) {
  const row = new ActionRowBuilder();
  for (let c = 0; c < COLS; c++) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`c4_${c}`)
        .setLabel(`${c + 1}`)
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled || isColumnFull(board, c)),
    );
  }
  return [row];
}

function buildGameEmbed(interaction, opponent, currentTurn, board, status) {
  const p1 = interaction.user;
  const p2 = opponent;
  const boardDisplay = renderBoard(board);

  let title, type, description;

  if (status === 'playing') {
    const turnUser = currentTurn === P1 ? p1 : p2;
    const turnEmoji = currentTurn === P1 ? '\uD83D\uDD34' : '\uD83D\uDFE1';
    title = 'Connect 4';
    type = 'default';
    description = `${p1} (\uD83D\uDD34) vs ${p2} (\uD83D\uDFE1)\n\n${boardDisplay}\n\n${turnEmoji} ${turnUser}'s turn!`;
  } else if (status === 'p1_wins') {
    title = 'Connect 4 - Game Over!';
    type = 'success';
    description = `${p1} (\uD83D\uDD34) vs ${p2} (\uD83D\uDFE1)\n\n${boardDisplay}\n\n\uD83C\uDF89 ${p1} wins!`;
  } else if (status === 'p2_wins') {
    title = 'Connect 4 - Game Over!';
    type = 'success';
    description = `${p1} (\uD83D\uDD34) vs ${p2} (\uD83D\uDFE1)\n\n${boardDisplay}\n\n\uD83C\uDF89 ${p2} wins!`;
  } else if (status === 'draw') {
    title = 'Connect 4 - Draw!';
    type = 'warning';
    description = `${p1} (\uD83D\uDD34) vs ${p2} (\uD83D\uDFE1)\n\n${boardDisplay}\n\nThe board is full! It's a draw!`;
  } else {
    title = 'Connect 4 - Timed Out';
    type = 'error';
    description = `${p1} (\uD83D\uDD34) vs ${p2} (\uD83D\uDFE1)\n\n${boardDisplay}\n\nGame timed out due to inactivity.`;
  }

  return createEmbed(type, {
    title,
    description,
    footer: `${p1.tag} vs ${p2.tag}`,
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('connect4')
    .setDescription('Play Connect 4 against another user!')
    .addUserOption((opt) =>
      opt
        .setName('opponent')
        .setDescription('The user to play against')
        .setRequired(true),
    ),

  cooldown: 15,

  async execute(interaction) {
    const opponent = interaction.options.getUser('opponent');

    if (opponent.id === interaction.user.id) {
      return interaction.reply({ embeds: [errorEmbed('You cannot play against yourself!')], ephemeral: true });
    }
    if (opponent.bot) {
      return interaction.reply({ embeds: [errorEmbed('You cannot play against a bot!')], ephemeral: true });
    }

    const board = createBoard();
    let currentTurn = P1;

    const players = {
      [P1]: interaction.user.id,
      [P2]: opponent.id,
    };

    const embed = buildGameEmbed(interaction, opponent, currentTurn, board, 'playing');
    const rows = buildColumnButtons(board, false);

    const reply = await interaction.reply({ embeds: [embed], components: rows, fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 60_000,
      filter: (i) => i.user.id === players[P1] || i.user.id === players[P2],
    });

    collector.on('collect', async (i) => {
      if (i.user.id !== players[currentTurn]) {
        return i.reply({ embeds: [errorEmbed("It's not your turn!")], ephemeral: true });
      }

      const col = parseInt(i.customId.replace('c4_', ''), 10);

      if (isColumnFull(board, col)) {
        return i.reply({ embeds: [errorEmbed('That column is full!')], ephemeral: true });
      }

      dropPiece(board, col, currentTurn);

      const won = checkWin(board, currentTurn);
      const draw = !won && isBoardFull(board);

      let status = 'playing';
      if (won && currentTurn === P1) status = 'p1_wins';
      else if (won && currentTurn === P2) status = 'p2_wins';
      else if (draw) status = 'draw';

      const gameOver = status !== 'playing';

      if (gameOver) {
        collector.stop(status);
      } else {
        currentTurn = currentTurn === P1 ? P2 : P1;
        collector.resetTimer({ time: 60_000 });
      }

      const updatedEmbed = buildGameEmbed(interaction, opponent, currentTurn, board, status);
      const updatedRows = buildColumnButtons(board, gameOver);

      await i.update({ embeds: [updatedEmbed], components: updatedRows });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'p1_wins' || reason === 'p2_wins' || reason === 'draw') return;

      const timedOutEmbed = buildGameEmbed(interaction, opponent, currentTurn, board, 'timeout');
      const disabledRows = buildColumnButtons(board, true);
      await reply.edit({ embeds: [timedOutEmbed], components: disabledRows }).catch(() => {});
    });
  },
};
