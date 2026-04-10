const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const truths = [
  'What is the most embarrassing thing you have ever done?',
  'What is your biggest fear?',
  'What is the last lie you told?',
  'What is a secret you have never told anyone?',
  'Who was your first crush?',
  'What is the most childish thing you still do?',
  'Have you ever cheated on a test?',
  'What is the worst gift you have ever received?',
  'What is the strangest dream you have ever had?',
  'If you could be invisible for a day, what would you do?',
  'What is the most embarrassing song on your playlist?',
  'Have you ever pretended to like a gift you hated?',
  'What is the longest you have gone without showering?',
  'What is the most trouble you have ever been in?',
  'Have you ever accidentally sent a text to the wrong person?',
  'What is the worst thing you have ever said about someone behind their back?',
  'What is the weirdest food combination you secretly enjoy?',
  'Have you ever blamed something on someone else?',
  'What is a habit you are embarrassed about?',
  'If you had to delete all but three apps on your phone, which would you keep?',
  'What is the most awkward date you have been on?',
  'Have you ever re-gifted a present?',
];

const dares = [
  'Send a funny selfie to the group chat.',
  'Let someone post something on your social media.',
  'Talk in an accent for the next 10 minutes.',
  'Do your best impression of another person in this server.',
  'Change your Discord nickname to something embarrassing for 1 hour.',
  'Send the last photo in your camera roll.',
  'Type with your eyes closed for the next 3 messages.',
  'Use only emojis for the next 5 minutes.',
  'Sing the chorus of the last song you listened to (voice chat).',
  'Let someone else choose your profile picture for 24 hours.',
  'Post an embarrassing childhood photo.',
  'Write a short poem about the person above you in the chat.',
  'Send a voice message of you doing your best animal impression.',
  'Compliment every person who messages in the next 5 minutes.',
  'Tell us your screen time for today.',
  'Share the last YouTube video you watched.',
  'Do 10 pushups and send proof.',
  'Send a message to your last DM saying "I just lost the game."',
  'Use caps lock only for the next 5 messages.',
  'Set your status to something embarrassing for 1 hour.',
  'Describe your crush without saying their name.',
  'Let the group choose a new display name for you.',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('truthordare')
    .setDescription('Truth or Dare game.')
    .addSubcommand(sub =>
      sub
        .setName('truth')
        .setDescription('Get a random truth question.')
        .addUserOption(opt => opt.setName('user').setDescription('The user to direct the truth question to').setRequired(false)),
    )
    .addSubcommand(sub =>
      sub
        .setName('dare')
        .setDescription('Get a random dare.')
        .addUserOption(opt => opt.setName('user').setDescription('The user to dare').setRequired(false)),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const targetUser = interaction.options.getUser('user');

    if (sub === 'truth') {
      const truth = truths[Math.floor(Math.random() * truths.length)];
      const mention = targetUser ? `${targetUser}, answer this truth:` : 'Answer this truth:';

      const embed = createEmbed('default', {
        title: 'Truth',
        description: `${mention}\n\n**${truth}**`,
        footer: `Requested by ${interaction.user.tag}`,
      });

      return interaction.reply({ embeds: [embed] });

    } else if (sub === 'dare') {
      const dare = dares[Math.floor(Math.random() * dares.length)];
      const mention = targetUser ? `${targetUser}, here is your dare:` : 'Here is your dare:';

      const embed = createEmbed('default', {
        title: 'Dare',
        description: `${mention}\n\n**${dare}**`,
        footer: `Requested by ${interaction.user.tag}`,
      });

      return interaction.reply({ embeds: [embed] });
    }
  },
};
