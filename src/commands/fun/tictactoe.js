const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed, successEmbed } = require('../../utils/embeds');

const EMPTY = 0;
const X_PIECE = 1;
const O_PIECE = 2;

const CELL_LABELS = {
  [EMPTY]: '\u2B1C',   // white square
  [X_PIECE]: '\u274C',  // X
  [O_PIECE]: '\uD83D\uDD35', // blue circle
};

const CELL_STYLES = {
  [EMPTY]: ButtonStyle.Secondary,
  [X_PIECE]: ButtonStyle.Danger,
  [O_PIECE]: ButtonStyle.Primary,
};

function checkWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6],             // diags
  ];
  for (const [a, b, c] of lines) {
    if (board[a] !== EMPTY && board[a] === board[b] && board[b] === board[c]) {
      return board[a];
    }
  }
  return null;
}

function isDraw(board) {
  return board.every((cell) => cell !== EMPTY);
}

function buildBoardRows(board, disabled) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`ttt_${idx}`)
          .setLabel(CELL_LABELS[board[idx]])
          .setStyle(CELL_STYLES[board[idx]])
          .setDisabled(disabled || board[idx] !== EMPTY),
      );
    }
    rows.push(row);
  }
  return rows;
}

function buildGameEmbed(interaction, opponent, currentTurn, board, status) {
  const playerX = interaction.user;
  const playerO = opponent;

  let title, type, description;

  if (status === 'playing') {
    const turnUser = currentTurn === X_PIECE ? playerX : playerO;
    title = 'Tic Tac Toe';
    type = 'default';
    description = `${playerX} (\u274C) vs ${playerO} (\uD83D\uDD35)\n\nIt's ${turnUser}'s turn! (\u274C = X, \uD83D\uDD35 = O)`;
  } else if (status === 'x_wins') {
    title = 'Tic Tac Toe - Game Over!';
    type = 'success';
    description = `${playerX} (\u274C) vs ${playerO} (\uD83D\uDD35)\n\n${playerX} wins!`;
  } else if (status === 'o_wins') {
    title = 'Tic Tac Toe - Game Over!';
    type = 'success';
    description = `${playerX} (\u274C) vs ${playerO} (\uD83D\uDD35)\n\n${playerO} wins!`;
  } else if (status === 'draw') {
    title = 'Tic Tac Toe - Draw!';
    type = 'warning';
    description = `${playerX} (\u274C) vs ${playerO} (\uD83D\uDD35)\n\nIt's a draw!`;
  } else {
    title = 'Tic Tac Toe - Timed Out';
    type = 'error';
    description = `${playerX} (\u274C) vs ${playerO} (\uD83D\uDD35)\n\nGame timed out due to inactivity.`;
  }

  return createEmbed(type, {
    title,
    description,
    footer: `${playerX.tag} vs ${playerO.tag}`,
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Play tic tac toe against another user!')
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

    const board = Array(9).fill(EMPTY);
    let currentTurn = X_PIECE;

    const players = {
      [X_PIECE]: interaction.user.id,
      [O_PIECE]: opponent.id,
    };

    const embed = buildGameEmbed(interaction, opponent, currentTurn, board, 'playing');
    const rows = buildBoardRows(board, false);

    const reply = await interaction.reply({ embeds: [embed], components: rows, fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 60_000,
      filter: (i) => i.user.id === players[X_PIECE] || i.user.id === players[O_PIECE],
    });

    collector.on('collect', async (i) => {
      if (i.user.id !== players[currentTurn]) {
        return i.reply({ embeds: [errorEmbed("It's not your turn!")], ephemeral: true });
      }

      const idx = parseInt(i.customId.replace('ttt_', ''), 10);
      if (board[idx] !== EMPTY) {
        return i.reply({ embeds: [errorEmbed('That cell is already taken!')], ephemeral: true });
      }

      board[idx] = currentTurn;

      const winner = checkWinner(board);
      const draw = !winner && isDraw(board);

      let status = 'playing';
      if (winner === X_PIECE) status = 'x_wins';
      else if (winner === O_PIECE) status = 'o_wins';
      else if (draw) status = 'draw';

      const gameOver = status !== 'playing';

      if (gameOver) {
        collector.stop(status);
      } else {
        currentTurn = currentTurn === X_PIECE ? O_PIECE : X_PIECE;
        // Reset the timer for each move
        collector.resetTimer({ time: 60_000 });
      }

      const updatedEmbed = buildGameEmbed(interaction, opponent, currentTurn, board, status);
      const updatedRows = buildBoardRows(board, gameOver);

      await i.update({ embeds: [updatedEmbed], components: updatedRows });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'x_wins' || reason === 'o_wins' || reason === 'draw') return;

      const timedOutEmbed = buildGameEmbed(interaction, opponent, currentTurn, board, 'timeout');
      const disabledRows = buildBoardRows(board, true);
      await reply.edit({ embeds: [timedOutEmbed], components: disabledRows }).catch(() => {});
    });
  },
};
