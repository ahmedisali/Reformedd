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
    .setName('translate')
    .setDescription('Translate text to another language using AI.')
    .addStringOption((opt) =>
      opt.setName('text').setDescription('The text to translate.').setRequired(true),
    )
    .addStringOption((opt) =>
      opt.setName('language').setDescription('Target language (e.g. Spanish, French, Japanese).').setRequired(true),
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
    const language = interaction.options.getString('language');
    const model = guildConfig.ai_model || 'gpt-4';
    const maxTokens = guildConfig.ai_max_tokens || 500;

    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'user',
            content: `Translate the following text to ${language}. Only respond with the translation:\n\n${text}`,
          },
        ],
        max_tokens: maxTokens,
      });

      const translation = completion.choices[0]?.message?.content || 'Translation failed.';

      const embed = createEmbed('default', {
        title: `Translation to ${language}`,
        fields: [
          { name: 'Original', value: text.substring(0, 1024) },
          { name: `Translation (${language})`, value: translation.substring(0, 1024) },
        ],
        footer: `Requested by ${interaction.user.tag}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Translate Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
