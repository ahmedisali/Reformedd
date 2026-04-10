const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const NUMBER_EMOJIS = ['1\u20E3', '2\u20E3', '3\u20E3', '4\u20E3', '5\u20E3'];
const BAR_LENGTH = 20;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Create a poll with up to 5 options.')
    .addStringOption(option =>
      option
        .setName('question')
        .setDescription('The poll question.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('option1')
        .setDescription('First option.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('option2')
        .setDescription('Second option.')
        .setRequired(true),
    )
    .addStringOption(option =>
      option
        .setName('option3')
        .setDescription('Third option (optional).'),
    )
    .addStringOption(option =>
      option
        .setName('option4')
        .setDescription('Fourth option (optional).'),
    )
    .addStringOption(option =>
      option
        .setName('option5')
        .setDescription('Fifth option (optional).'),
    ),

  cooldown: 10,

  async execute(interaction) {
    const question = interaction.options.getString('question');
    const options = [];

    for (let i = 1; i <= 5; i++) {
      const value = interaction.options.getString(`option${i}`);
      if (value) options.push(value);
    }

    // votes maps option index -> Set of user IDs
    const votes = new Map();
    // userVotes maps user ID -> option index they voted for
    const userVotes = new Map();

    for (let i = 0; i < options.length; i++) {
      votes.set(i, new Set());
    }

    const buildDescription = () => {
      return options.map((opt, i) => `${NUMBER_EMOJIS[i]} ${opt}`).join('\n');
    };

    const embed = createEmbed('info', {
      title: `Poll: ${question}`,
      description: buildDescription(),
      footer: 'Vote by clicking a button below! Poll ends in 5 minutes.',
    });

    const row = new ActionRowBuilder();
    for (let i = 0; i < options.length; i++) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`poll_vote_${i}`)
          .setEmoji(NUMBER_EMOJIS[i])
          .setStyle(ButtonStyle.Primary),
      );
    }

    const reply = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 5 * 60 * 1000,
    });

    collector.on('collect', async (btnInteraction) => {
      const optionIndex = parseInt(btnInteraction.customId.replace('poll_vote_', ''), 10);
      const userId = btnInteraction.user.id;

      // If user already voted, remove their old vote
      if (userVotes.has(userId)) {
        const oldIndex = userVotes.get(userId);
        votes.get(oldIndex).delete(userId);
      }

      // Record new vote
      votes.get(optionIndex).add(userId);
      userVotes.set(userId, optionIndex);

      const totalVotes = [...votes.values()].reduce((sum, s) => sum + s.size, 0);

      const liveDescription = options.map((opt, i) => {
        const count = votes.get(i).size;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        return `${NUMBER_EMOJIS[i]} ${opt} — **${count}** vote${count !== 1 ? 's' : ''} (${pct}%)`;
      }).join('\n');

      const updatedEmbed = createEmbed('info', {
        title: `Poll: ${question}`,
        description: liveDescription,
        footer: `${totalVotes} total vote${totalVotes !== 1 ? 's' : ''} | Poll ends in 5 minutes`,
      });

      await btnInteraction.update({ embeds: [updatedEmbed], components: [row] });
    });

    collector.on('end', async () => {
      const totalVotes = [...votes.values()].reduce((sum, s) => sum + s.size, 0);

      const resultsDescription = options.map((opt, i) => {
        const count = votes.get(i).size;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const filled = totalVotes > 0 ? Math.round((count / totalVotes) * BAR_LENGTH) : 0;
        const bar = '\u2593'.repeat(filled) + '\u2591'.repeat(BAR_LENGTH - filled);
        return `${NUMBER_EMOJIS[i]} ${opt}\n${bar} **${count}** vote${count !== 1 ? 's' : ''} (${pct}%)`;
      }).join('\n\n');

      const finalEmbed = createEmbed('default', {
        title: `Poll Results: ${question}`,
        description: resultsDescription,
        footer: `Final results | ${totalVotes} total vote${totalVotes !== 1 ? 's' : ''}`,
      });

      const disabledRow = new ActionRowBuilder();
      for (let i = 0; i < options.length; i++) {
        disabledRow.addComponents(
          new ButtonBuilder()
            .setCustomId(`poll_vote_${i}`)
            .setEmoji(NUMBER_EMOJIS[i])
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        );
      }

      await reply.edit({ embeds: [finalEmbed], components: [disabledRow] }).catch(() => {});
    });
  },
};
