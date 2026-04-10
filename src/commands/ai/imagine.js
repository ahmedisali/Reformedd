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
    .setName('imagine')
    .setDescription('Generate an image from a text prompt using AI.')
    .addStringOption((opt) =>
      opt.setName('prompt').setDescription('Describe the image you want to generate.').setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('style')
        .setDescription('Image style.')
        .addChoices(
          { name: 'Natural', value: 'natural' },
          { name: 'Vivid', value: 'vivid' },
        ),
    ),

  cooldown: 30,

  async execute(interaction) {
    const guildConfig = db
      .prepare('SELECT ai_enabled FROM guild_config WHERE guild_id = ?')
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

    const prompt = interaction.options.getString('prompt');
    const style = interaction.options.getString('style') || 'vivid';

    try {
      const response = await client.images.generate({
        model: 'dall-e-3',
        prompt,
        style,
        n: 1,
        size: '1024x1024',
      });

      const imageUrl = response.data[0]?.url;

      if (!imageUrl) {
        return interaction.editReply({
          embeds: [errorEmbed('Failed to generate the image. Please try a different prompt.')],
        });
      }

      const embed = createEmbed('default', {
        title: 'AI Generated Image',
        description: `**Prompt:** ${prompt.substring(0, 1024)}`,
        image: imageUrl,
        footer: `Requested by ${interaction.user.tag} | Style: ${style}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Imagine Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
