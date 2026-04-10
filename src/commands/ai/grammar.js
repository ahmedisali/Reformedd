const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');
const config = require('../../../config');

const OpenAI = require('openai');
let openai;
function getOpenAI() {
  if (!openai && config.openaiKey) openai = new OpenAI({ apiKey: config.openaiKey });
  return openai;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('grammar')
    .setDescription('Correct grammar and improve the style of your text using AI.')
    .addStringOption((opt) =>
      opt.setName('text').setDescription('The text to correct.').setRequired(true),
    ),

  cooldown: 5,

  async execute(interaction) {
    const guildConfig = db
      .prepare('SELECT ai_enabled, ai_model, ai_max_tokens FROM guild_config WHERE guild_id = ?')
      .get(interaction.guild.id);

    if (!guildConfig?.ai_enabled) {
      return interaction.reply({
        embeds: [errorEmbed('AI features are not enabled for this server.')],
        ephemeral: true,
      });
    }

    const client = getOpenAI();
    if (!client) {
      return interaction.reply({
        embeds: [errorEmbed('AI features are not configured.')],
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    const text = interaction.options.getString('text');
    const model = guildConfig.ai_model || 'gpt-4';
    const maxTokens = guildConfig.ai_max_tokens || 500;

    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'user',
            content: `Correct the grammar and improve the style of the following text. Show the corrected version only:\n\n${text}`,
          },
        ],
        max_tokens: maxTokens,
      });

      const corrected = completion.choices[0]?.message?.content || 'Unable to process the text.';

      const embed = createEmbed('default', {
        title: 'Grammar Correction',
        fields: [
          { name: 'Original', value: text.substring(0, 1024) },
          { name: 'Corrected', value: corrected.substring(0, 1024) },
        ],
        footer: `Requested by ${interaction.user.tag}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Grammar Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
