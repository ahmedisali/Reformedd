const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

// --- Slots ---
const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '💎', '7️⃣'];

function spin() {
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

function calculatePayout(reels, bet) {
  const [a, b, c] = reels;
  if (a === b && b === c) {
    if (a === '7️⃣') return bet * 20;
    if (a === '💎') return bet * 10;
    return bet * 5;
  }
  if (a === b || b === c || a === c) {
    return bet * 2;
  }
  return 0;
}

// --- Blackjack ---
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(card) {
  if (['J', 'Q', 'K'].includes(card.rank)) return 10;
  if (card.rank === 'A') return 11;
  return parseInt(card.rank, 10);
}

function handValue(hand) {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    total += cardValue(card);
    if (card.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

function formatCard(card) {
  return `${card.rank}${card.suit}`;
}

function formatHand(hand) {
  return hand.map(formatCard).join(' ');
}

function buildGameEmbed(playerHand, dealerHand, bet, status, interaction, hideDealer) {
  const playerVal = handValue(playerHand);
  let dealerDisplay, dealerVal;

  if (hideDealer) {
    dealerDisplay = `${formatCard(dealerHand[0])} ??`;
    dealerVal = '?';
  } else {
    dealerDisplay = formatHand(dealerHand);
    dealerVal = handValue(dealerHand);
  }

  let title, type, description = '';

  switch (status) {
    case 'playing':
      title = 'Blackjack'; type = 'economy'; description = 'Hit, Stand, or Double Down!'; break;
    case 'player_bust':
      title = 'Blackjack - Bust!'; type = 'error'; description = `You busted! Lost **${bet.toLocaleString()}** coins.`; break;
    case 'dealer_bust':
      title = 'Blackjack - Dealer Busts!'; type = 'success'; description = `Dealer busted! You win **${(bet * 2).toLocaleString()}** coins!`; break;
    case 'player_win':
      title = 'Blackjack - You Win!'; type = 'success'; description = `You win **${(bet * 2).toLocaleString()}** coins!`; break;
    case 'dealer_win':
      title = 'Blackjack - Dealer Wins!'; type = 'error'; description = `Dealer wins! You lost **${bet.toLocaleString()}** coins.`; break;
    case 'push':
      title = 'Blackjack - Push!'; type = 'warning'; description = `It's a tie! Your **${bet.toLocaleString()}** coins have been returned.`; break;
    case 'blackjack':
      title = 'Blackjack - Blackjack!'; type = 'success'; description = `Blackjack! You win **${Math.floor(bet * 2.5).toLocaleString()}** coins!`; break;
    case 'timeout':
      title = 'Blackjack - Timed Out'; type = 'error'; description = `Game timed out. You lost **${bet.toLocaleString()}** coins.`; break;
    default:
      title = 'Blackjack'; type = 'default';
  }

  return createEmbed(type, {
    title,
    description,
    fields: [
      { name: `Your Hand (${playerVal})`, value: formatHand(playerHand), inline: true },
      { name: `Dealer (${dealerVal})`, value: dealerDisplay, inline: true },
      { name: 'Bet', value: `${bet.toLocaleString()} coins`, inline: true },
    ],
    footer: interaction.user.tag,
  });
}

function buildButtons(canDoubleDown, disabled) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('bj_hit').setLabel('Hit').setStyle(ButtonStyle.Primary).setDisabled(disabled),
    new ButtonBuilder().setCustomId('bj_stand').setLabel('Stand').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    new ButtonBuilder().setCustomId('bj_double').setLabel('Double Down').setStyle(ButtonStyle.Danger).setDisabled(disabled || !canDoubleDown),
  );
}

function dealerPlay(deck, dealerHand) {
  while (handValue(dealerHand) < 17) {
    dealerHand.push(deck.pop());
  }
}

function resolveBlackjack(playerHand, dealerHand, deck) {
  dealerPlay(deck, dealerHand);
  const dealerVal = handValue(dealerHand);
  const playerVal = handValue(playerHand);
  if (dealerVal > 21) return 'dealer_bust';
  if (playerVal > dealerVal) return 'player_win';
  if (dealerVal > playerVal) return 'dealer_win';
  return 'push';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('casino')
    .setDescription('Casino gambling games.')
    .addSubcommand(sub =>
      sub
        .setName('slots')
        .setDescription('Spin the slot machine and try your luck!')
        .addIntegerOption(option =>
          option.setName('bet').setDescription('Amount of coins to bet (10-10000)').setRequired(true).setMinValue(10).setMaxValue(10000),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('blackjack')
        .setDescription('Play a game of blackjack against the dealer!')
        .addIntegerOption(option =>
          option.setName('bet').setDescription('Amount of coins to bet (10-10000)').setRequired(true).setMinValue(10).setMaxValue(10000),
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    let bet = interaction.options.getInteger('bet');

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
    const wallet = profile.coins || 0;

    if (wallet < bet) {
      return interaction.editReply({
        embeds: [errorEmbed(`You don't have enough coins! You have **${wallet.toLocaleString()}** coins.`)],
      });
    }

    db.prepare('UPDATE user_profiles SET coins = coins - ? WHERE guild_id = ? AND user_id = ?').run(bet, guildId, userId);

    if (sub === 'slots') {
      const reels = [spin(), spin(), spin()];
      const payout = calculatePayout(reels, bet);

      if (payout > 0) {
        db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(payout, guildId, userId);
      }

      const net = payout - bet;
      const reelDisplay = `> ${reels[0]} | ${reels[1]} | ${reels[2]}`;

      let resultText, embedType;
      if (payout === 0) {
        resultText = `You lost **${bet.toLocaleString()}** coins.`;
        embedType = 'error';
      } else {
        resultText = `You won **${payout.toLocaleString()}** coins! (Profit: **${net.toLocaleString()}**)`;
        embedType = 'success';
      }

      const embed = createEmbed(embedType, {
        title: '🎰 Slot Machine',
        description: `${reelDisplay}\n\n${resultText}`,
        fields: [
          { name: 'Bet', value: `${bet.toLocaleString()} coins`, inline: true },
          { name: 'Payout', value: `${payout.toLocaleString()} coins`, inline: true },
        ],
        footer: `${interaction.user.tag} | Balance: ${(wallet + net).toLocaleString()} coins`,
      });

      return interaction.editReply({ embeds: [embed] });

    } else if (sub === 'blackjack') {
      const deck = createDeck();
      const playerHand = [deck.pop(), deck.pop()];
      const dealerHand = [deck.pop(), deck.pop()];
      let canDoubleDown = wallet >= bet * 2;

      if (handValue(playerHand) === 21) {
        const payout = Math.floor(bet * 2.5);
        db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(payout, guildId, userId);
        const embed = buildGameEmbed(playerHand, dealerHand, bet, 'blackjack', interaction, false);
        return interaction.editReply({ embeds: [embed] });
      }

      const embed = buildGameEmbed(playerHand, dealerHand, bet, 'playing', interaction, true);
      const row = buildButtons(canDoubleDown, false);
      const reply = await interaction.editReply({ embeds: [embed], components: [row] });

      const collector = reply.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 60_000,
        filter: (i) => i.user.id === userId,
      });

      collector.on('collect', async (i) => {
        if (i.customId === 'bj_hit') {
          playerHand.push(deck.pop());
          canDoubleDown = false;

          if (handValue(playerHand) > 21) {
            collector.stop('player_bust');
            const bustEmbed = buildGameEmbed(playerHand, dealerHand, bet, 'player_bust', interaction, false);
            return i.update({ embeds: [bustEmbed], components: [buildButtons(false, true)] });
          }

          if (handValue(playerHand) === 21) {
            const status = resolveBlackjack(playerHand, dealerHand, deck);
            let payout = 0;
            if (status === 'dealer_bust' || status === 'player_win') payout = bet * 2;
            else if (status === 'push') payout = bet;
            if (payout > 0) db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(payout, guildId, userId);
            collector.stop(status);
            const endEmbed = buildGameEmbed(playerHand, dealerHand, bet, status, interaction, false);
            return i.update({ embeds: [endEmbed], components: [buildButtons(false, true)] });
          }

          const hitEmbed = buildGameEmbed(playerHand, dealerHand, bet, 'playing', interaction, true);
          collector.resetTimer({ time: 60_000 });
          return i.update({ embeds: [hitEmbed], components: [buildButtons(canDoubleDown, false)] });

        } else if (i.customId === 'bj_stand') {
          const status = resolveBlackjack(playerHand, dealerHand, deck);
          let payout = 0;
          if (status === 'dealer_bust' || status === 'player_win') payout = bet * 2;
          else if (status === 'push') payout = bet;
          if (payout > 0) db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(payout, guildId, userId);
          collector.stop(status);
          const standEmbed = buildGameEmbed(playerHand, dealerHand, bet, status, interaction, false);
          return i.update({ embeds: [standEmbed], components: [buildButtons(false, true)] });

        } else if (i.customId === 'bj_double') {
          db.prepare('UPDATE user_profiles SET coins = coins - ? WHERE guild_id = ? AND user_id = ?').run(bet, guildId, userId);
          bet *= 2;
          playerHand.push(deck.pop());

          if (handValue(playerHand) > 21) {
            collector.stop('player_bust');
            const bustEmbed = buildGameEmbed(playerHand, dealerHand, bet, 'player_bust', interaction, false);
            return i.update({ embeds: [bustEmbed], components: [buildButtons(false, true)] });
          }

          const status = resolveBlackjack(playerHand, dealerHand, deck);
          let payout = 0;
          if (status === 'dealer_bust' || status === 'player_win') payout = bet * 2;
          else if (status === 'push') payout = bet;
          if (payout > 0) db.prepare('UPDATE user_profiles SET coins = coins + ? WHERE guild_id = ? AND user_id = ?').run(payout, guildId, userId);
          collector.stop(status);
          const doubleEmbed = buildGameEmbed(playerHand, dealerHand, bet, status, interaction, false);
          return i.update({ embeds: [doubleEmbed], components: [buildButtons(false, true)] });
        }
      });

      collector.on('end', async (_, reason) => {
        if (['player_bust', 'dealer_bust', 'player_win', 'dealer_win', 'push', 'blackjack'].includes(reason)) return;
        const timeoutEmbed = buildGameEmbed(playerHand, dealerHand, bet, 'timeout', interaction, false);
        await reply.edit({ embeds: [timeoutEmbed], components: [buildButtons(false, true)] }).catch(() => {});
      });
    }
  },
};
