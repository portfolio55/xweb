const { consoleDye } = require("./consoleDye")

class MessageLogger {
   constructor() {
      this.messageCount = 0;
      this.startTime = Date.now();
      this.userSessions = new Map();
      this.commandStats = new Map();
   }

   logMessage(ctx) {
      this.messageCount++;
      const user = ctx.from;
      const message = ctx.message;
      const timestamp = new Date().toLocaleTimeString('id-ID', { 
         hour12: false,
         timeZone: 'Asia/Jakarta'
      });

      const userId = user.id;
      if (!this.userSessions.has(userId)) {
         this.userSessions.set(userId, {
            username: user.username || user.first_name,
            firstName: user.first_name,
            lastName: user.last_name,
            messageCount: 0,
            firstSeen: timestamp,
            lastSeen: timestamp
         });
      }
      
      const userSession = this.userSessions.get(userId);
      userSession.messageCount++;
      userSession.lastSeen = timestamp;

      if (message?.text?.startsWith('/')) {
         const command = message.text.split(' ')[0];
         this.commandStats.set(command, (this.commandStats.get(command) || 0) + 1);
      }

      this.displayMessage(ctx, timestamp, userSession);
   }

   displayMessage(ctx, timestamp, userSession) {
      const user = ctx.from;
      const message = ctx.message;
      
      console.log(consoleDye.gray('┌─────────────────────────────────────────────────────'));
      
      const username = user.username ? `@${user.username}` : user.first_name;
      const displayName = user.first_name + (user.last_name ? ` ${user.last_name}` : '');
      
      console.log(
         consoleDye.cyan('│ 💬 ') + 
         consoleDye.white(`${displayName}`) + 
         consoleDye.gray(` (${username})`) +
         consoleDye.gray(' • ') +
         consoleDye.yellow(`#${this.messageCount}`)
      );
      
      console.log(
         consoleDye.gray('│ 🆔 ') + 
         consoleDye.magenta(`${user.id}`) +
         consoleDye.gray(' • ') +
         consoleDye.green(`🕒 ${timestamp}`) +
         consoleDye.gray(' • ') +
         consoleDye.blue(`📊 ${userSession.messageCount} msgs`)
      );

      if (message?.text) {
         const isCommand = message.text.startsWith('/');
         const icon = isCommand ? '⚡' : '💭';
         const color = isCommand ? consoleDye.yellow : consoleDye.white;
         
         console.log(consoleDye.gray('│ ') + consoleDye.cyan(icon) + consoleDye.gray(' Text: ') + color(message.text));
         
         if (isCommand) {
            const command = message.text.split(' ')[0];
            const usage = this.commandStats.get(command) || 1;
            console.log(consoleDye.gray('│ 📈 Command usage: ') + consoleDye.magenta(`${usage}x`));
         }
      }

      if (message?.photo) {
         console.log(consoleDye.gray('│ 📸 ') + consoleDye.green('Photo message'));
      }
      if (message?.document) {
         console.log(consoleDye.gray('│ 📄 ') + consoleDye.green(`Document: ${message.document.file_name || 'unnamed'}`));
      }
      if (message?.voice) {
         console.log(consoleDye.gray('│ 🎤 ') + consoleDye.green('Voice message'));
      }
      if (message?.video) {
         console.log(consoleDye.gray('│ 📹 ') + consoleDye.green('Video message'));
      }
      if (message?.sticker) {
         console.log(consoleDye.gray('│ 😀 ') + consoleDye.green(`Sticker: ${message.sticker.emoji || '❓'}`));
      }

      const chatType = ctx.chat.type === 'private' ? '👤 Private' : '👥 Group';
      console.log(consoleDye.gray('│ 🏠 Chat: ') + consoleDye.cyan(chatType));
      
      if (ctx.chat.type !== 'private') {
         console.log(consoleDye.gray('│ 📱 Group: ') + consoleDye.white(ctx.chat.title || 'Unknown'));
      }

      const uptime = Math.floor((Date.now() - this.startTime) / 1000);
      const messagesPerMinute = uptime > 0 ? ((this.messageCount / uptime) * 60).toFixed(1) : '0';
      
      console.log(
         consoleDye.gray('│ 📊 Stats: ') + 
         consoleDye.green(`${this.userSessions.size} users`) +
         consoleDye.gray(' • ') +
         consoleDye.yellow(`${messagesPerMinute}/min`) +
         consoleDye.gray(' • ') +
         consoleDye.blue(`${uptime}s uptime`)
      );

      console.log(consoleDye.gray('└─────────────────────────────────────────────────────'));
      console.log('');
   }

   getStats() {
      return {
         totalMessages: this.messageCount,
         uniqueUsers: this.userSessions.size,
         topCommands: Array.from(this.commandStats.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5),
         uptime: Math.floor((Date.now() - this.startTime) / 1000)
      };
   }

   displayLiveStats() {
      const stats = this.getStats();
      console.log(consoleDye.blue('\n── LIVE STATISTICS ─────────────────'));
      console.log(consoleDye.green('📈 Total Messages: ') + consoleDye.white(stats.totalMessages));
      console.log(consoleDye.green('👥 Active Users: ') + consoleDye.white(stats.uniqueUsers));
      console.log(consoleDye.green('⏱️  Session Uptime: ') + consoleDye.white(stats.uptime + 's'));
      
      if (stats.topCommands.length > 0) {
         console.log(consoleDye.green('🔥 Top Commands:'));
         stats.topCommands.forEach(([cmd, count], index) => {
            console.log(consoleDye.gray(`   ${index + 1}. `) + consoleDye.cyan(cmd) + consoleDye.gray(' • ') + consoleDye.yellow(count + 'x'));
         });
      }
      console.log(consoleDye.blue('────────────────────────────────────'));
   }
}

module.exports = { MessageLogger }