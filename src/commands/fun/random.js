const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const facts = [
  'Honey never spoils. Archaeologists have found 3,000-year-old honey in Egyptian tombs that was still edible.',
  'Octopuses have three hearts and blue blood.',
  'A group of flamingos is called a "flamboyance."',
  'The shortest war in history lasted 38 to 45 minutes between Britain and Zanzibar in 1896.',
  'Bananas are berries, but strawberries are not.',
  'A day on Venus is longer than a year on Venus.',
  'There are more possible iterations of a game of chess than there are atoms in the observable universe.',
  'The human nose can detect over 1 trillion different scents.',
  'Cows have best friends and get stressed when they are separated.',
  'The inventor of the Pringles can is buried in one.',
  'An astronaut\'s footprint on the Moon could last for millions of years.',
  'Sharks are older than trees. Sharks have existed for around 400 million years, while trees have been around for about 350 million.',
  'Water can boil and freeze at the same time under certain conditions, known as the triple point.',
  'The total weight of all ants on Earth roughly equals the total weight of all humans.',
  'A bolt of lightning is five times hotter than the surface of the Sun.',
  'Scotland\'s national animal is the unicorn.',
  'There are more stars in the universe than grains of sand on all of Earth\'s beaches.',
  'Wombat droppings are cube-shaped to prevent them from rolling away.',
  'The Eiffel Tower can grow by up to 6 inches in summer due to thermal expansion.',
  'A jiffy is an actual unit of time: 1/100th of a second.',
  'Cleopatra lived closer in time to the Moon landing than to the construction of the Great Pyramid.',
];

const quotes = [
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: 'Innovation distinguishes between a leader and a follower.', author: 'Steve Jobs' },
  { text: 'In the middle of difficulty lies opportunity.', author: 'Albert Einstein' },
  { text: 'Life is what happens when you\'re busy making other plans.', author: 'John Lennon' },
  { text: 'The future belongs to those who believe in the beauty of their dreams.', author: 'Eleanor Roosevelt' },
  { text: 'It is during our darkest moments that we must focus to see the light.', author: 'Aristotle' },
  { text: 'The only impossible journey is the one you never begin.', author: 'Tony Robbins' },
  { text: 'Success is not final, failure is not fatal: it is the courage to continue that counts.', author: 'Winston Churchill' },
  { text: 'Believe you can and you\'re halfway there.', author: 'Theodore Roosevelt' },
  { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' },
  { text: 'Your time is limited, don\'t waste it living someone else\'s life.', author: 'Steve Jobs' },
  { text: 'Not everything that is faced can be changed, but nothing can be changed until it is faced.', author: 'James Baldwin' },
  { text: 'What you get by achieving your goals is not as important as what you become by achieving your goals.', author: 'Zig Ziglar' },
  { text: 'You miss 100% of the shots you don\'t take.', author: 'Wayne Gretzky' },
  { text: 'Whether you think you can or you think you can\'t, you\'re right.', author: 'Henry Ford' },
  { text: 'Act as if what you do makes a difference. It does.', author: 'William James' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('random')
    .setDescription('Random fun content.')
    .addSubcommand(sub =>
      sub.setName('fact').setDescription('Get a random interesting fact.'),
    )
    .addSubcommand(sub =>
      sub.setName('quote').setDescription('Get a random inspirational quote.'),
    ),

  cooldown: 5,

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'fact') {
      const fact = facts[Math.floor(Math.random() * facts.length)];

      const embed = createEmbed('default', {
        title: ':brain: Random Fact',
        description: fact,
        footer: `Requested by ${interaction.user.tag}`,
      });

      return interaction.reply({ embeds: [embed] });

    } else if (sub === 'quote') {
      const quote = quotes[Math.floor(Math.random() * quotes.length)];

      const embed = createEmbed('default', {
        title: ':speech_balloon: Inspirational Quote',
        description: `*"${quote.text}"*\n\n\u2014 **${quote.author}**`,
        footer: `Requested by ${interaction.user.tag}`,
      });

      return interaction.reply({ embeds: [embed] });
    }
  },
};
