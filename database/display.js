const { consoleDye } = require("./consoleDye")
const os = require('os');
const { performance } = require('perf_hooks');

const displaySystemInfo = () => {
   const totalMemGB = (os.totalmem() / (1024 ** 3)).toFixed(1);
   const freeMemGB = (os.freemem() / (1024 ** 3)).toFixed(1);
   const usedMemGB = (totalMemGB - freeMemGB).toFixed(1);
   
   console.log(consoleDye.cyan('┌─ SYSTEM INFO ─────────────────────────┐'));
   console.log(consoleDye.cyan('│') + consoleDye.yellow(' OS: ') + consoleDye.white(os.platform()) + consoleDye.gray(' | ') + consoleDye.yellow('Arch: ') + consoleDye.white(os.arch().padEnd(15)) + consoleDye.cyan('│'));
   console.log(consoleDye.cyan('│') + consoleDye.yellow(' CPU: ') + consoleDye.white(os.cpus().length + ' cores').padEnd(28) + consoleDye.cyan('│'));
   console.log(consoleDye.cyan('│') + consoleDye.yellow(' RAM: ') + consoleDye.green(usedMemGB + 'GB') + consoleDye.gray('/') + consoleDye.white(totalMemGB + 'GB').padEnd(20) + consoleDye.cyan('│'));
   console.log(consoleDye.cyan('└───────────────────────────────────────┘'));
}

const showProgress = (message) => {
   process.stdout.write(consoleDye.cyan('▶ ') + consoleDye.white(message));
}

const showSuccess = (message) => {
   console.log(consoleDye.green(' ✓'));
}

const showError = () => {
   console.log(consoleDye.red(' ✗'));
}

module.exports = {
    displaySystemInfo,
    showProgress,
    showSuccess,
    showError
}