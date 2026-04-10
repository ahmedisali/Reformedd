module.exports = {
  name: 'messageCreate',
  async execute(message) {
    const { handleXp } = require('../handlers/xpHandler');
    await handleXp(message);
  },
};
