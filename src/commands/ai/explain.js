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
    .setName('explain')
    .setDescription('Get a beginner-friendly explanation of any topic using AI.')
    .addStringOption((opt) =>
      opt.setName('topic').setDescription('The topic to explain.').setRequired(true),
    ),

  cooldown: 10,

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

    const topic = interaction.options.getString('topic');
    const model = guildConfig.ai_model || 'gpt-4';
    const maxTokens = guildConfig.ai_max_tokens || 500;

    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'user',
            content: `Explain ${topic} in simple terms, as if explaining to a beginner. Keep it under 1500 characters.`,
          },
        ],
        max_tokens: maxTokens,
      });

      const explanation =
        completion.choices[0]?.message?.content || 'Unable to generate an explanation.';

      const embed = createEmbed('default', {
        title: `Explaining: ${topic.substring(0, 200)}`,
        description: explanation.substring(0, 4096),
        footer: `Requested by ${interaction.user.tag}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Explain Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
