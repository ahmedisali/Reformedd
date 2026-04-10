const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed, errorEmbed } = require('../../utils/embeds');

const triviaQuestions = {
  general: [
    { question: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Pacific', 'Indian', 'Arctic'], correct: 1, difficulty: 'easy' },
    { question: 'How many continents are there?', options: ['5', '6', '7', '8'], correct: 2, difficulty: 'easy' },
    { question: 'What is the hardest natural substance on Earth?', options: ['Gold', 'Iron', 'Diamond', 'Platinum'], correct: 2, difficulty: 'easy' },
    { question: 'What is the smallest country in the world by area?', options: ['Monaco', 'Vatican City', 'San Marino', 'Liechtenstein'], correct: 1, difficulty: 'medium' },
    { question: 'What is the speed of light in km/s (approximately)?', options: ['150,000', '300,000', '450,000', '600,000'], correct: 1, difficulty: 'medium' },
    { question: 'How many bones are in the adult human body?', options: ['186', '196', '206', '216'], correct: 2, difficulty: 'medium' },
    { question: 'What is the rarest blood type?', options: ['O-', 'A-', 'B-', 'AB-'], correct: 3, difficulty: 'hard' },
    { question: 'What year was the first email sent?', options: ['1965', '1971', '1978', '1983'], correct: 1, difficulty: 'hard' },
  ],
  science: [
    { question: 'What gas do plants absorb from the atmosphere?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Hydrogen'], correct: 2, difficulty: 'easy' },
    { question: 'What planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 1, difficulty: 'easy' },
    { question: 'What is the chemical symbol for water?', options: ['HO', 'H2O', 'OH2', 'H2O2'], correct: 1, difficulty: 'easy' },
    { question: 'What is the powerhouse of the cell?', options: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi Apparatus'], correct: 2, difficulty: 'medium' },
    { question: 'What element has the atomic number 79?', options: ['Silver', 'Gold', 'Platinum', 'Copper'], correct: 1, difficulty: 'medium' },
    { question: 'What is the most abundant gas in Earth\'s atmosphere?', options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'], correct: 2, difficulty: 'medium' },
    { question: 'What is the half-life of Carbon-14 (approximately)?', options: ['2,730 years', '5,730 years', '8,730 years', '11,730 years'], correct: 1, difficulty: 'hard' },
    { question: 'What is the Chandrasekhar limit (solar masses)?', options: ['0.44', '1.44', '2.44', '3.44'], correct: 1, difficulty: 'hard' },
  ],
  history: [
    { question: 'Who was the first President of the United States?', options: ['Thomas Jefferson', 'John Adams', 'George Washington', 'Benjamin Franklin'], correct: 2, difficulty: 'easy' },
    { question: 'In what year did World War II end?', options: ['1943', '1944', '1945', '1946'], correct: 2, difficulty: 'easy' },
    { question: 'What ancient wonder was located in Alexandria?', options: ['Colossus', 'Lighthouse', 'Hanging Gardens', 'Temple of Artemis'], correct: 1, difficulty: 'easy' },
    { question: 'Who painted the ceiling of the Sistine Chapel?', options: ['Leonardo da Vinci', 'Raphael', 'Donatello', 'Michelangelo'], correct: 3, difficulty: 'medium' },
    { question: 'What year did the Berlin Wall fall?', options: ['1987', '1988', '1989', '1990'], correct: 2, difficulty: 'medium' },
    { question: 'Which empire was ruled by Genghis Khan?', options: ['Ottoman', 'Roman', 'Mongol', 'Persian'], correct: 2, difficulty: 'medium' },
    { question: 'What was the shortest war in history?', options: ['Six-Day War', 'Anglo-Zanzibar War', 'Football War', 'Falklands War'], correct: 1, difficulty: 'hard' },
    { question: 'In what year was the Magna Carta signed?', options: ['1066', '1215', '1314', '1492'], correct: 1, difficulty: 'hard' },
  ],
  geography: [
    { question: 'What is the capital of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'], correct: 2, difficulty: 'easy' },
    { question: 'What is the longest river in the world?', options: ['Amazon', 'Nile', 'Mississippi', 'Yangtze'], correct: 1, difficulty: 'easy' },
    { question: 'What country has the most time zones?', options: ['Russia', 'USA', 'France', 'China'], correct: 2, difficulty: 'easy' },
    { question: 'What is the driest continent?', options: ['Africa', 'Australia', 'Antarctica', 'Asia'], correct: 2, difficulty: 'medium' },
    { question: 'What is the deepest ocean trench?', options: ['Tonga Trench', 'Mariana Trench', 'Java Trench', 'Puerto Rico Trench'], correct: 1, difficulty: 'medium' },
    { question: 'Which country is known as the Land of the Rising Sun?', options: ['China', 'South Korea', 'Japan', 'Thailand'], correct: 2, difficulty: 'medium' },
    { question: 'What is the only country that spans four hemispheres?', options: ['Brazil', 'Indonesia', 'Kiribati', 'Russia'], correct: 2, difficulty: 'hard' },
    { question: 'What is the largest desert in the world?', options: ['Sahara', 'Antarctic', 'Arabian', 'Gobi'], correct: 1, difficulty: 'hard' },
  ],
  entertainment: [
    { question: 'What is the highest-grossing film of all time?', options: ['Avengers: Endgame', 'Avatar', 'Titanic', 'Star Wars: The Force Awakens'], correct: 1, difficulty: 'easy' },
    { question: 'What band was Freddie Mercury the lead singer of?', options: ['The Beatles', 'Queen', 'Led Zeppelin', 'The Rolling Stones'], correct: 1, difficulty: 'easy' },
    { question: 'How many Harry Potter books are there?', options: ['5', '6', '7', '8'], correct: 2, difficulty: 'easy' },
    { question: 'What year was the original Super Mario Bros. released?', options: ['1983', '1985', '1987', '1989'], correct: 1, difficulty: 'medium' },
    { question: 'Who directed the movie Inception?', options: ['Steven Spielberg', 'Christopher Nolan', 'James Cameron', 'Ridley Scott'], correct: 1, difficulty: 'medium' },
    { question: 'What is the name of the fictional continent in Game of Thrones?', options: ['Middle-earth', 'Westeros', 'Narnia', 'Tamriel'], correct: 1, difficulty: 'medium' },
    { question: 'What was the first feature-length animated film?', options: ['Snow White', 'Fantasia', 'El Apostol', 'Bambi'], correct: 2, difficulty: 'hard' },
    { question: 'What board game takes the longest on average to finish?', options: ['Risk', 'Monopoly', 'Diplomacy', 'Axis & Allies'], correct: 2, difficulty: 'hard' },
  ],
};

const labels = ['A', 'B', 'C', 'D'];
const styles = [ButtonStyle.Primary, ButtonStyle.Primary, ButtonStyle.Primary, ButtonStyle.Primary];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('trivia')
    .setDescription('Answer a trivia question!')
    .addStringOption((opt) =>
      opt
        .setName('category')
        .setDescription('Trivia category')
        .addChoices(
          { name: 'General', value: 'general' },
          { name: 'Science', value: 'science' },
          { name: 'History', value: 'history' },
          { name: 'Geography', value: 'geography' },
          { name: 'Entertainment', value: 'entertainment' },
        ),
    )
    .addStringOption((opt) =>
      opt
        .setName('difficulty')
        .setDescription('Question difficulty')
        .addChoices(
          { name: 'Easy', value: 'easy' },
          { name: 'Medium', value: 'medium' },
          { name: 'Hard', value: 'hard' },
        ),
    ),

  cooldown: 10,

  async execute(interaction) {
    const category = interaction.options.getString('category');
    const difficulty = interaction.options.getString('difficulty');

    let pool;

    if (category) {
      pool = triviaQuestions[category];
    } else {
      const allCategories = Object.keys(triviaQuestions);
      const randomCat = allCategories[Math.floor(Math.random() * allCategories.length)];
      pool = triviaQuestions[randomCat];
    }

    if (difficulty) {
      const filtered = pool.filter((q) => q.difficulty === difficulty);
      if (filtered.length > 0) pool = filtered;
    }

    const question = pool[Math.floor(Math.random() * pool.length)];

    const optionsText = question.options
      .map((opt, i) => `**${labels[i]})** ${opt}`)
      .join('\n');

    const embed = createEmbed('default', {
      title: 'Trivia Time!',
      description: `${question.question}\n\n${optionsText}\n\nYou have **15 seconds** to answer!`,
      footer: `Difficulty: ${question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)} | Requested by ${interaction.user.tag}`,
    });

    const row = new ActionRowBuilder().addComponents(
      ...labels.map((label, i) =>
        new ButtonBuilder()
          .setCustomId(`trivia_${i}`)
          .setLabel(label)
          .setStyle(styles[i]),
      ),
    );

    const reply = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });

    const collector = reply.createMessageComponentCollector({
      time: 15_000,
      filter: (i) => i.user.id === interaction.user.id,
    });

    let answered = false;

    collector.on('collect', async (i) => {
      answered = true;
      collector.stop();

      const selected = parseInt(i.customId.split('_')[1], 10);
      const isCorrect = selected === question.correct;

      const resultRow = new ActionRowBuilder().addComponents(
        ...labels.map((label, idx) => {
          let style;
          if (idx === question.correct) style = ButtonStyle.Success;
          else if (idx === selected && !isCorrect) style = ButtonStyle.Danger;
          else style = ButtonStyle.Secondary;

          return new ButtonBuilder()
            .setCustomId(`trivia_${idx}`)
            .setLabel(label)
            .setStyle(style)
            .setDisabled(true);
        }),
      );

      const resultEmbed = createEmbed(isCorrect ? 'success' : 'error', {
        title: isCorrect ? 'Correct!' : 'Wrong!',
        description: isCorrect
          ? `${question.question}\n\n${optionsText}\n\nYou picked **${labels[selected]}** and that is correct!`
          : `${question.question}\n\n${optionsText}\n\nYou picked **${labels[selected]}**, but the correct answer was **${labels[question.correct]}) ${question.options[question.correct]}**.`,
        footer: `Difficulty: ${question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)} | Answered by ${interaction.user.tag}`,
      });

      await i.update({ embeds: [resultEmbed], components: [resultRow] });
    });

    collector.on('end', async () => {
      if (answered) return;

      const timeoutRow = new ActionRowBuilder().addComponents(
        ...labels.map((label, idx) => {
          const style = idx === question.correct ? ButtonStyle.Success : ButtonStyle.Secondary;
          return new ButtonBuilder()
            .setCustomId(`trivia_${idx}`)
            .setLabel(label)
            .setStyle(style)
            .setDisabled(true);
        }),
      );

      const timeoutEmbed = createEmbed('warning', {
        title: 'Time\'s Up!',
        description: `${question.question}\n\n${optionsText}\n\nYou did not answer in time! The correct answer was **${labels[question.correct]}) ${question.options[question.correct]}**.`,
        footer: `Difficulty: ${question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)} | ${interaction.user.tag} ran out of time`,
      });

      await reply.edit({ embeds: [timeoutEmbed], components: [timeoutRow] }).catch(() => {});
    });
  },
};
