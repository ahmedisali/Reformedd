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
    .setName('ask')
    .setDescription('Ask the AI assistant a question.')
    .addStringOption((opt) =>
      opt.setName('prompt').setDescription('Your question or prompt.').setRequired(true),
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

    const prompt = interaction.options.getString('prompt');
    const model = guildConfig.ai_model || 'gpt-4';
    const maxTokens = guildConfig.ai_max_tokens || 500;

    try {
      // Load last 10 conversation messages for context
      const history = db
        .prepare(
          'SELECT role, content FROM ai_conversations WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 10',
        )
        .all(interaction.guild.id, interaction.user.id)
        .reverse();

      const messages = [
        {
          role: 'system',
          content:
            'You are a helpful Discord bot assistant. Keep responses concise and under 2000 characters.',
        },
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: prompt },
      ];

      const completion = await client.chat.completions.create({
        model,
        messages,
        max_tokens: maxTokens,
      });

      const reply = completion.choices[0]?.message?.content || 'No response generated.';

      // Store both user message and assistant response
      const insert = db.prepare(
        'INSERT INTO ai_conversations (guild_id, user_id, role, content) VALUES (?, ?, ?, ?)',
      );
      insert.run(interaction.guild.id, interaction.user.id, 'user', prompt);
      insert.run(interaction.guild.id, interaction.user.id, 'assistant', reply);

      // Clean up old conversations: keep only last 10 per user per guild
      db.prepare(
        `DELETE FROM ai_conversations WHERE guild_id = ? AND user_id = ? AND id NOT IN (
          SELECT id FROM ai_conversations WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 10
        )`,
      ).run(interaction.guild.id, interaction.user.id, interaction.guild.id, interaction.user.id);

      const embed = createEmbed('default', {
        title: 'AI Response',
        description: reply.substring(0, 4096),
        footer: `Requested by ${interaction.user.tag} | Model: ${model}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Ask Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
