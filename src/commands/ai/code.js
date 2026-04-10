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
    .setName('code')
    .setDescription('Generate code using AI.')
    .addStringOption((opt) =>
      opt.setName('prompt').setDescription('Describe what code you need.').setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('language')
        .setDescription('Programming language.')
        .addChoices(
          { name: 'JavaScript', value: 'javascript' },
          { name: 'Python', value: 'python' },
          { name: 'Java', value: 'java' },
          { name: 'C++', value: 'cpp' },
          { name: 'Rust', value: 'rust' },
          { name: 'Go', value: 'go' },
          { name: 'TypeScript', value: 'typescript' },
          { name: 'HTML', value: 'html' },
          { name: 'CSS', value: 'css' },
          { name: 'SQL', value: 'sql' },
        ),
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
    const language = interaction.options.getString('language') || 'javascript';
    const model = guildConfig.ai_model || 'gpt-4';
    const maxTokens = guildConfig.ai_max_tokens || 500;

    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'user',
            content: `Write ${language} code for: ${prompt}. Only output the code with minimal comments.`,
          },
        ],
        max_tokens: maxTokens,
      });

      let code = completion.choices[0]?.message?.content || 'Unable to generate code.';

      // Strip markdown code fences if the model wrapped the output
      code = code
        .replace(/^```[\w]*\n?/, '')
        .replace(/\n?```$/, '')
        .trim();

      // Wrap in a code block with syntax highlighting
      const formatted = `\`\`\`${language}\n${code}\n\`\`\``;

      // Discord message limit is 4096 for embed descriptions
      if (formatted.length > 4096) {
        const truncated = `\`\`\`${language}\n${code.substring(0, 3900)}\n// ... truncated\n\`\`\``;
        const embed = createEmbed('default', {
          title: `Generated ${language.charAt(0).toUpperCase() + language.slice(1)} Code`,
          description: truncated,
          footer: `Requested by ${interaction.user.tag} | Output was truncated`,
        });
        return interaction.editReply({ embeds: [embed] });
      }

      const embed = createEmbed('default', {
        title: `Generated ${language.charAt(0).toUpperCase() + language.slice(1)} Code`,
        description: formatted,
        footer: `Requested by ${interaction.user.tag}`,
      });

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI Code Error]', err);
      await interaction.editReply({
        embeds: [errorEmbed('AI service is currently unavailable. Please try again later.')],
      });
    }
  },
};
