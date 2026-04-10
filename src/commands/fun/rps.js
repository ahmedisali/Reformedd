const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const choices = ['rock', 'paper', 'scissors'];
const emojis = { rock: ':rock:', paper: ':page_facing_up:', scissors: ':scissors:' };

function getResult(player, bot) {
  if (player === bot) return 'tie';
  if (
    (player === 'rock' && bot === 'scissors') ||
    (player === 'paper' && bot === 'rock') ||
    (player === 'scissors' && bot === 'paper')
  ) {
    return 'win';
  }
  return 'lose';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Play rock, paper, scissors against the bot.')
    .addStringOption((opt) =>
      opt
        .setName('choice')
        .setDescription('Your choice')
        .setRequired(true)
        .addChoices(
          { name: 'Rock', value: 'rock' },
          { name: 'Paper', value: 'paper' },
          { name: 'Scissors', value: 'scissors' },
        ),
    ),

  cooldown: 3,

  async execute(interaction) {
    const playerChoice = interaction.options.getString('choice');
    const botChoice = choices[Math.floor(Math.random() * choices.length)];
    const result = getResult(playerChoice, botChoice);

    const resultText = {
      win: 'You win! :tada:',
      lose: 'You lose! :pensive:',
      tie: "It's a tie! :handshake:",
    };

    const embed = createEmbed('default', {
      title: `${emojis[playerChoice]} vs ${emojis[botChoice]}`,
      description: resultText[result],
      fields: [
        { name: 'You chose', value: `${emojis[playerChoice]} ${playerChoice}`, inline: true },
        { name: 'Bot chose', value: `${emojis[botChoice]} ${botChoice}`, inline: true },
      ],
      footer: `Played by ${interaction.user.tag}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
