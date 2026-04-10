const {
  createAudioPlayer,
  createAudioResource,
  joinVoiceChannel,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  NoSubscriberBehavior,
} = require('@discordjs/voice');
const play = require('play-dl');
const logger = require('./logger');

const INACTIVITY_MS = 3 * 60 * 1000; // 3 minutes

class MusicQueue {
  /**
   * @param {import('discord.js').Guild} guild
   * @param {import('discord.js').TextBasedChannel} textChannel
   * @param {import('discord.js').VoiceBasedChannel} voiceChannel
   */
  constructor(guild, textChannel, voiceChannel) {
    this.guild = guild;
    this.textChannel = textChannel;
    this.voiceChannel = voiceChannel;
    this.tracks = [];       // { title, url, duration, requester }
    this.current = null;
    this.player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Play },
    });
    this.connection = null;
    this.volume = 80;
    this.loop = 'off';      // 'off' | 'track' | 'queue'
    this.paused = false;
    this.inactivityTimeout = null;

    this.player.on(AudioPlayerStatus.Idle, () => this._onTrackEnd());
    this.player.on('error', (err) => {
      logger.error(`Audio player error in guild ${guild.id}:`, err.message);
      this._onTrackEnd();
    });
  }

  /** Join the voice channel and subscribe the audio player. */
  async connect() {
    this.connection = joinVoiceChannel({
      channelId: this.voiceChannel.id,
      guildId: this.guild.id,
      adapterCreator: this.guild.voiceAdapterCreator,
    });

    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        // Connection was intentionally destroyed or timed out
        this.destroy();
      }
    });

    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 20_000);
    } catch {
      this.destroy();
      throw new Error('Failed to connect to voice channel within 20 seconds.');
    }

    this.connection.subscribe(this.player);
    this._clearInactivityTimer();
  }

  /**
   * Add a track to the queue. Starts playback if nothing is playing.
   * @param {{ title: string, url: string, duration: string, requester: string }} track
   */
  async addTrack(track) {
    this.tracks.push(track);

    if (!this.current) {
      await this.playNext();
    }
  }

  /** Shift the next track from the queue and start playing it. */
  async playNext() {
    this._clearInactivityTimer();

    // Handle loop modes
    if (this.current && this.loop === 'track') {
      // Replay the same track
    } else if (this.current && this.loop === 'queue') {
      this.tracks.push(this.current);
      this.current = this.tracks.shift() ?? null;
    } else {
      this.current = this.tracks.shift() ?? null;
    }

    if (!this.current) {
      this._startInactivityTimer();
      return;
    }

    try {
      const stream = await play.stream(this.current.url);
      const resource = createAudioResource(stream.stream, {
        inputType: stream.type,
        inlineVolume: true,
      });
      resource.volume.setVolume(this.volume / 100);
      this.player.play(resource);
    } catch (err) {
      logger.error(`Failed to stream track "${this.current.title}":`, err.message);
      this.textChannel
        .send(`Failed to play **${this.current.title}**, skipping.`)
        .catch(() => {});
      this.current = null;
      return this.playNext();
    }
  }

  /**
   * Skip one or more tracks.
   * @param {number} amount
   */
  skip(amount = 1) {
    // Remove additional tracks beyond the first skip
    if (amount > 1) {
      this.tracks.splice(0, amount - 1);
    }

    // Disable track loop for this skip so _onTrackEnd advances
    const previousLoop = this.loop;
    if (this.loop === 'track') {
      this.loop = 'off';
    }
    this.player.stop();
    // Restore loop after skip if it was queue mode
    if (previousLoop === 'queue') {
      this.loop = previousLoop;
    }
  }

  /** Clear queue, stop playback, disconnect, and clean up. */
  stop() {
    this.tracks = [];
    this.current = null;
    this.loop = 'off';
    this.player.stop(true);
    this._clearInactivityTimer();

    if (this.connection) {
      this.connection.destroy();
      this.connection = null;
    }

    this.guild.client.musicQueues.delete(this.guild.id);
  }

  /** Pause playback. */
  pause() {
    if (this.player.state.status === AudioPlayerStatus.Playing) {
      this.player.pause();
      this.paused = true;
    }
  }

  /** Resume playback. */
  resume() {
    if (this.player.state.status === AudioPlayerStatus.Paused) {
      this.player.unpause();
      this.paused = false;
    }
  }

  /** Fisher-Yates shuffle on the upcoming tracks. */
  shuffle() {
    for (let i = this.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }
  }

  /**
   * Set volume (0-100).
   * @param {number} vol
   */
  setVolume(vol) {
    this.volume = Math.max(0, Math.min(100, vol));
    const resource = this.player.state?.resource;
    if (resource?.volume) {
      resource.volume.setVolume(this.volume / 100);
    }
  }

  /**
   * Return current track info or null.
   * @returns {{ title: string, url: string, duration: string, requester: string } | null}
   */
  nowPlaying() {
    return this.current ?? null;
  }

  /** Called when a track finishes. Handles loop logic and auto-disconnect. */
  _onTrackEnd() {
    this.playNext().catch((err) => {
      logger.error(`Error advancing queue in guild ${this.guild.id}:`, err.message);
    });
  }

  /** Start a timer that disconnects after inactivity. */
  _startInactivityTimer() {
    this._clearInactivityTimer();
    this.inactivityTimeout = setTimeout(() => {
      this.textChannel
        .send('Disconnected due to inactivity.')
        .catch(() => {});
      this.stop();
    }, INACTIVITY_MS);
  }

  /** Clear the inactivity timer. */
  _clearInactivityTimer() {
    if (this.inactivityTimeout) {
      clearTimeout(this.inactivityTimeout);
      this.inactivityTimeout = null;
    }
  }

  /** Full cleanup. */
  destroy() {
    this._clearInactivityTimer();
    this.tracks = [];
    this.current = null;
    this.player.stop(true);

    if (this.connection) {
      try {
        this.connection.destroy();
      } catch {
        // Already destroyed
      }
      this.connection = null;
    }

    this.guild.client.musicQueues.delete(this.guild.id);
  }
}

module.exports = { MusicQueue };
