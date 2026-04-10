const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dice')
    .setDescription('Roll one or more dice.')
    .addIntegerOption((opt) =>
      opt
        .setName('sides')
        .setDescription('Number of sides per die (default: 6)')
        .setMinValue(2)
        .setMaxValue(100),
    )
    .addIntegerOption((opt) =>
      opt
        .setName('count')
        .setDescription('Number of dice to roll (default: 1)')
        .setMinValue(1)
        .setMaxValue(10),
    ),

  cooldown: 2,

  async execute(interaction) {
    const sides = interaction.options.getInteger('sides') ?? 6;
    const count = interaction.options.getInteger('count') ?? 1;

    const rolls = [];
    for (let i = 0; i < count; i++) {
      rolls.push(Math.floor(Math.random() * sides) + 1);
    }

    const total = rolls.reduce((sum, r) => sum + r, 0);

    const fields = [
      { name: 'Dice', value: `${count}d${sides}`, inline: true },
      { name: 'Rolls', value: rolls.join(', '), inline: true },
    ];

    if (count > 1) {
      fields.push({ name: 'Total', value: `${total}`, inline: true });
    }

    const embed = createEmbed('default', {
      title: ':game_die: Dice Roll',
      fields,
      footer: `Rolled by ${interaction.user.tag}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
