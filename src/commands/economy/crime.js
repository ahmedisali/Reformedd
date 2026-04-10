const { SlashCommandBuilder } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');
const { db } = require('../../database/db');

const CRIME_COOLDOWN = 7200000; // 2 hours in ms
const SUCCESS_RATE = 0.6;
const SUCCESS_MIN = 200;
const SUCCESS_MAX = 800;
const FAIL_MIN = 100;
const FAIL_MAX = 400;

const SUCCESS_DESCRIPTIONS = [
  'You successfully robbed a convenience store',
  'You hacked into a corporate database and sold the data',
  'You ran a counterfeit operation and made bank',
  'You pulled off a heist at the local museum',
  'You smuggled goods across the border',
  'You pickpocketed tourists in the city square',
  'You scammed someone with a fake lottery ticket',
  'You sold knockoff designer goods online',
  'You ran an underground poker game',
  'You stole copper wiring from an abandoned building',
];

const FAIL_DESCRIPTIONS = [
  'You got caught shoplifting and had to pay a fine',
  'Your scam was exposed and you were fined',
  'The police caught you during a break-in',
  'You tripped the alarm and got caught red-handed',
  'Your getaway car broke down and you were arrested',
  'A security guard tackled you on the way out',
  'You accidentally robbed an undercover cop',
  'Your partner in crime snitched on you',
  'The dye pack in the money exploded',
  'You left your ID at the crime scene',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('crime')
    .setDescription('Attempt a crime for a chance at big coins (risky!).'),

  cooldown: 5,

  async execute(interaction) {
    await interaction.deferReply();

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    db.prepare('INSERT OR IGNORE INTO user_profiles (guild_id, user_id) VALUES (?, ?)').run(guildId, userId);

    const profile = db.prepare('SELECT coins, last_crime FROM user_profiles WHERE guild_id = ? AND user_id = ?').get(guildId, userId);

    const now = Date.now();
    const lastCrime = profile.last_crime ? new Date(profile.last_crime).getTime() : null;
    const elapsed = lastCrime ? now - lastCrime : null;

    if (elapsed !== null && elapsed < CRIME_COOLDOWN) {
      const remaining = CRIME_COOLDOWN - elapsed;
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      return interaction.editReply({
        embeds: [errorEmbed(`You need to lay low for a while! Try again in **${hours}h ${minutes}m**.`)],
      });
    }

    const success = Math.random() < SUCCESS_RATE;

    if (success) {
      const reward = Math.floor(Math.random() * (SUCCESS_MAX - SUCCESS_MIN + 1)) + SUCCESS_MIN;
      const description = SUCCESS_DESCRIPTIONS[Math.floor(Math.random() * SUCCESS_DESCRIPTIONS.length)];

      db.prepare(
        'UPDATE user_profiles SET coins = coins + ?, last_crime = ? WHERE guild_id = ? AND user_id = ?',
      ).run(reward, new Date(now).toISOString(), guildId, userId);

      const embed = createEmbed('economy', {
        title: 'Crime Successful!',
        description: `${description} and got away with **${reward.toLocaleString()} coins**!`,
        footer: 'You can commit another crime in 2 hours.',
      });

      return interaction.editReply({ embeds: [embed] });
    } else {
      const fine = Math.floor(Math.random() * (FAIL_MAX - FAIL_MIN + 1)) + FAIL_MIN;
      const actualFine = Math.min(fine, profile.coins || 0);
      const description = FAIL_DESCRIPTIONS[Math.floor(Math.random() * FAIL_DESCRIPTIONS.length)];

      db.prepare(
        'UPDATE user_profiles SET coins = MAX(0, coins - ?), last_crime = ? WHERE guild_id = ? AND user_id = ?',
      ).run(fine, new Date(now).toISOString(), guildId, userId);

      const embed = createEmbed('error', {
        title: 'Crime Failed!',
        description: `${description} and lost **${actualFine.toLocaleString()} coins**!`,
        footer: 'You can try again in 2 hours.',
      });

      return interaction.editReply({ embeds: [embed] });
    }
  },
};
