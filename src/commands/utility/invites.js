const { SlashCommandBuilder } = require('discord.js');
const { db } = require('../../database/db');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('invites')
    .setDescription('Invite tracking commands.')
    .addSubcommand(sub =>
      sub
        .setName('count')
        .setDescription('Check how many people a user has invited.')
        .addUserOption(opt =>
          opt.setName('user').setDescription('The user to check (defaults to yourself)').setRequired(false),
        ),
    )
    .addSubcommand(sub =>
      sub
        .setName('info')
        .setDescription('See who invited a user to this server.')
        .addUserOption(opt =>
          opt.setName('user').setDescription('The user to look up').setRequired(true),
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'count') {
      const user = interaction.options.getUser('user') || interaction.user;

      const row = db
        .prepare('SELECT COUNT(*) as count FROM invite_tracking WHERE guild_id = ? AND inviter_id = ?')
        .get(interaction.guild.id, user.id);

      const count = row?.count ?? 0;

      const embed = createEmbed('info', {
        title: 'Invite Count',
        description: `<@${user.id}> has invited **${count}** member${count === 1 ? '' : 's'} to this server.`,
        thumbnail: user.displayAvatarURL({ dynamic: true }),
      });

      return interaction.reply({ embeds: [embed] });

    } else if (sub === 'info') {
      const user = interaction.options.getUser('user');

      const row = db
        .prepare('SELECT * FROM invite_tracking WHERE guild_id = ? AND user_id = ?')
        .get(interaction.guild.id, user.id);

      if (!row) {
        return interaction.reply({ embeds: [errorEmbed('No invite data found for this user.')], ephemeral: true });
      }

      const fields = [
        { name: 'User', value: `<@${row.user_id}>`, inline: true },
        { name: 'Invited By', value: row.inviter_id ? `<@${row.inviter_id}>` : 'Unknown', inline: true },
        { name: 'Invite Code', value: row.invite_code || 'Unknown', inline: true },
        { name: 'Joined At', value: row.joined_at ? `<t:${Math.floor(new Date(row.joined_at).getTime() / 1000)}:F>` : 'Unknown', inline: false },
      ];

      const embed = createEmbed('info', {
        title: 'Invite Information',
        fields,
        thumbnail: user.displayAvatarURL({ dynamic: true }),
      });

      return interaction.reply({ embeds: [embed] });
    }
  },
};
