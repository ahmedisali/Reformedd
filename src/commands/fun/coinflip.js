const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Flip a coin \u2014 heads or tails!'),

  cooldown: 2,

  async execute(interaction) {
    const result = Math.random() < 0.5 ? 'Heads' : 'Tails';
    const emoji = result === 'Heads' ? ':coin:' : ':coin:';

    const embed = createEmbed('default', {
      title: `${emoji} Coin Flip`,
      description: `The coin landed on **${result}**!`,
      footer: `Flipped by ${interaction.user.tag}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
