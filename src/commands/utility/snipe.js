const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('snipe')
    .setDescription('Show the last deleted or edited message in this channel.')
    .addSubcommand(sub =>
      sub
        .setName('deleted')
        .setDescription('Show the last deleted message in this channel.'),
    )
    .addSubcommand(sub =>
      sub
        .setName('edited')
        .setDescription('Show the last edited message in this channel.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'deleted') {
      await this.snipeDeleted(interaction);
    } else {
      await this.snipeEdited(interaction);
    }
  },

  async snipeDeleted(interaction) {
    const row = db.prepare('SELECT * FROM snipe_cache WHERE channel_id = ?').get(interaction.channel.id);

    if (!row) {
      return interaction.reply({ embeds: [errorEmbed('Nothing to snipe.')], ephemeral: true });
    }

    const embed = createEmbed('info', {
      author: { name: 'Sniped Message' },
      description: row.content || '*No text content*',
      fields: [
        { name: 'Author', value: `<@${row.author_id}>`, inline: true },
        { name: 'Deleted At', value: `<t:${Math.floor(new Date(row.deleted_at).getTime() / 1000)}:R>`, inline: true },
      ],
    });

    if (row.attachment_url) {
      embed.setImage(row.attachment_url);
    }

    await interaction.reply({ embeds: [embed] });
  },

  async snipeEdited(interaction) {
    const row = db.prepare('SELECT * FROM editsnipe_cache WHERE channel_id = ?').get(interaction.channel.id);

    if (!row) {
      return interaction.reply({ embeds: [errorEmbed('Nothing to snipe.')], ephemeral: true });
    }

    const embed = createEmbed('info', {
      author: { name: 'Edit Sniped Message' },
      fields: [
        { name: 'Author', value: `<@${row.author_id}>`, inline: true },
        { name: 'Edited At', value: `<t:${Math.floor(new Date(row.edited_at).getTime() / 1000)}:R>`, inline: true },
        { name: 'Old Content', value: row.old_content || '*No content*' },
        { name: 'New Content', value: row.new_content || '*No content*' },
      ],
    });

    await interaction.reply({ embeds: [embed] });
  },
};
