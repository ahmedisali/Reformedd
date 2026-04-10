const { db } = require('../database/db');
const { createEmbed } = require('../utils/embeds');

module.exports = {
  name: 'voiceStateUpdate',
  /**
   * @param {import('discord.js').VoiceState} oldState
   * @param {import('discord.js').VoiceState} newState
   */
  async execute(oldState, newState) {
    const guild = newState.guild;
    const config = db
      .prepare('SELECT voice_log_channel FROM guild_config WHERE guild_id = ?')
      .get(guild.id);

    if (!config?.voice_log_channel) return;
    const logChannel = guild.channels.cache.get(config.voice_log_channel);
    if (!logChannel) return;

    const member = newState.member || oldState.member;
    if (!member || member.user.bot) return;

    let embed;

    if (!oldState.channel && newState.channel) {
      // Joined voice
      embed = createEmbed('success', {
        title: 'Voice Join',
        description: `${member} joined **${newState.channel.name}**`,
      });
    } else if (oldState.channel && !newState.channel) {
      // Left voice
      embed = createEmbed('error', {
        title: 'Voice Leave',
        description: `${member} left **${oldState.channel.name}**`,
      });
    } else if (oldState.channel && newState.channel && oldState.channelId !== newState.channelId) {
      // Moved channels
      embed = createEmbed('info', {
        title: 'Voice Move',
        description: `${member} moved from **${oldState.channel.name}** to **${newState.channel.name}**`,
      });
    } else if (!oldState.serverMute && newState.serverMute) {
      embed = createEmbed('warning', {
        title: 'Server Muted',
        description: `${member} was server muted`,
      });
    } else if (oldState.serverMute && !newState.serverMute) {
      embed = createEmbed('success', {
        title: 'Server Unmuted',
        description: `${member} was server unmuted`,
      });
    } else if (!oldState.serverDeaf && newState.serverDeaf) {
      embed = createEmbed('warning', {
        title: 'Server Deafened',
        description: `${member} was server deafened`,
      });
    } else if (oldState.serverDeaf && !newState.serverDeaf) {
      embed = createEmbed('success', {
        title: 'Server Undeafened',
        description: `${member} was server undeafened`,
      });
    }

    if (embed) {
      await logChannel.send({ embeds: [embed] }).catch(() => {});
    }
  },
};
