const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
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
    .setName('summarize')
    .setDescription('Summarize recent messages in this channel using AI.')
    .addIntegerOption((opt) =>
      opt
        .setName('count')
        .setDescription('Number of messages to summarize (10-100).')
        .setMinValue(10)
        .setMaxValue(100),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  permissions: [PermissionFlagsBits.ManageMessages],
  cooldown: 30,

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

    const count = interaction.options.getInteger('count') || 50;

    try {
      const fetched = await interaction.channel.messages.fetch({ limit: count });

      // Filter out bot messages and join content
      const messages = fetched
        .filter((msg) => !msg.author.bot && msg.content)
        .reverse()
        .map((msg) => `${msg.author.displayName}: ${msg.content}`)
        .join('\n');

      if (!messages.length) {
        return interaction.editReply({
          embeds: [errorEmbed('No user messages found to summarize.')],
        });
      }

      const model = guildConfig.ai_model || 'gpt-4';
      const maxTokens = guildConfig.ai_max_tokens || 500;

      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'system',
            content: 'Summarize the following Discord conversation concisely:',
          },
          { role: 'user', content: messages.substring(0, 12000) },
        ],
        max_tokens: maxTokens,
      });

      const summary = completion.choices[0]?.message?.content || 'Unable to generate a summary.';

      const embed = createEmbed('default', {
        title: 'Channel Summary',
        description: summary.substring(0, 4096),
        footer: `Summarized ${count} messages | Requested by ${interaction.user.tag}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Summarize Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
