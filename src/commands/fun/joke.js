const { SlashCommandBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');

const jokes = {
  general: [
    { setup: 'Why don\'t scientists trust atoms?', punchline: 'Because they make up everything!' },
    { setup: 'What do you call a fake noodle?', punchline: 'An impasta!' },
    { setup: 'Why did the scarecrow win an award?', punchline: 'He was outstanding in his field!' },
    { setup: 'What do you call a bear with no teeth?', punchline: 'A gummy bear!' },
    { setup: 'Why don\'t eggs tell jokes?', punchline: 'They\'d crack each other up!' },
    { setup: 'What do you call a dog that does magic tricks?', punchline: 'A Labracadabrador!' },
  ],
  programming: [
    { setup: 'Why do programmers prefer dark mode?', punchline: 'Because light attracts bugs!' },
    { setup: 'What\'s a programmer\'s favorite hangout place?', punchline: 'Foo Bar!' },
    { setup: 'Why do Java developers wear glasses?', punchline: 'Because they can\'t C#!' },
    { setup: 'How many programmers does it take to change a light bulb?', punchline: 'None. That\'s a hardware problem.' },
    { setup: 'What\'s the object-oriented way to become wealthy?', punchline: 'Inheritance!' },
    { setup: 'Why was the JavaScript developer sad?', punchline: 'Because he didn\'t Node how to Express himself!' },
  ],
  dark: [
    { setup: 'I told my wife she was drawing her eyebrows too high.', punchline: 'She looked surprised.' },
    { setup: 'Why don\'t skeletons fight each other?', punchline: 'They don\'t have the guts.' },
    { setup: 'I have a joke about trickle-down economics.', punchline: 'But 99% of you won\'t get it.' },
    { setup: 'What\'s the difference between a well-dressed man on a bicycle and a poorly-dressed man on a unicycle?', punchline: 'Attire.' },
    { setup: 'I used to hate facial hair.', punchline: 'But then it grew on me.' },
  ],
  pun: [
    { setup: 'I\'m reading a book about anti-gravity.', punchline: 'It\'s impossible to put down!' },
    { setup: 'Did you hear about the claustrophobic astronaut?', punchline: 'He just needed a little space.' },
    { setup: 'I used to be a banker,', punchline: 'but I lost interest.' },
    { setup: 'What do you call a fish without eyes?', punchline: 'A fsh!' },
    { setup: 'I\'m on a seafood diet.', punchline: 'I see food and I eat it.' },
    { setup: 'Why did the bicycle fall over?', punchline: 'Because it was two-tired!' },
  ],
};

const categories = Object.keys(jokes);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('joke')
    .setDescription('Get a random joke.')
    .addStringOption((opt) =>
      opt
        .setName('category')
        .setDescription('Joke category')
        .addChoices(
          { name: 'General', value: 'general' },
          { name: 'Programming', value: 'programming' },
          { name: 'Dark', value: 'dark' },
          { name: 'Pun', value: 'pun' },
        ),
    ),

  cooldown: 5,

  async execute(interaction) {
    const category = interaction.options.getString('category');
    let pool;

    if (category) {
      pool = jokes[category];
    } else {
      const randomCat = categories[Math.floor(Math.random() * categories.length)];
      pool = jokes[randomCat];
    }

    const joke = pool[Math.floor(Math.random() * pool.length)];

    const embed = createEmbed('default', {
      title: ':laughing: Joke' + (category ? ` (${category})` : ''),
      description: `${joke.setup}\n\n||${joke.punchline}||`,
      footer: `Requested by ${interaction.user.tag}`,
    });

    await interaction.reply({ embeds: [embed] });
  },
};
