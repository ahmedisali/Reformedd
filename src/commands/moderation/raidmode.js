const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const { lockdownGuild, unlockGuild } = require('../../utils/antiRaid');
const { sendModLog } = require('../../utils/modlog');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('raidmode')
    .setDescription('Toggle raid lockdown mode')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((opt) =>
      opt
        .setName('toggle')
        .setDescription('Enable or disable raid mode')
        .setRequired(true)
        .addChoices({ name: 'on', value: 'on' }, { name: 'off', value: 'off' })
    )
    .addStringOption((opt) =>
      opt.setName('reason').setDescription('Reason for toggling raid mode')
    ),

  permissions: ['Administrator'],
  cooldown: 10,

  /** @param {import('discord.js').ChatInputCommandInteraction} interaction */
  async execute(interaction) {
    await interaction.deferReply();

    const toggle = interaction.options.getString('toggle');
    const reason = interaction.options.getString('reason') || 'Manual raid mode toggle';

    if (toggle === 'on') {
      await lockdownGuild(interaction.guild, reason);
      await interaction.editReply({ embeds: [successEmbed('Raid mode **enabled**. All channels locked.')] });
    } else {
      await unlockGuild(interaction.guild);
      await interaction.editReply({ embeds: [successEmbed('Raid mode **disabled**. All channels unlocked.')] });
    }

    await sendModLog(interaction.guild, {
      action: 'RAIDMODE',
      moderator: interaction.user,
      target: interaction.user,
      reason: `Raid mode ${toggle}: ${reason}`,
    });
  },
};
