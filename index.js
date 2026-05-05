const { Telegraf } = require("telegraf");
const fs = require('fs');
const pino = require('pino');
const crypto = require('crypto');
const chalk = require('chalk');
const path = require("path");
const moment = require('moment-timezone');
const config = require("./config.js");
const tokens = config.tokens;
const bot = new Telegraf(tokens);
const axios = require("axios");
const OwnerId = config.owner;
const VPS = config.ipvps;
const PORT = config.port;
const express = require('express');
const app = express();
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const userPath = path.join(__dirname, "./database/user.json");
const { performance } = require("perf_hooks");

const {
   consoleDye
} = require("./database/consoleDye")

const {
   MessageLogger
} = require("./database/messageLog")

const {
   displaySystemInfo,
   showProgress,
   showSuccess,
   showError
} = require("./database/display")

const {
  getUsers,
  handleBuatKey,
  buatKeyState,
  handleUserMessage,
  handleRoleCallback,
  handleListKey,
  handleDelKey,
  handleAddDurasi,
  handleAddReseller,
  handleDelReseller,
  handleListReseller,
  isOwner,
  isReseller,
  handleStart,
  setupMenu
} = require("./storage/function");

const {
connectToWhatsApp,
   initializeWhatsAppConnections,
   saveActive,
   removeFromActive,
   sessionPath,
   sessions,
   handelreqpair,
   handleTakeSender,
   processTakeSenderMessage,
   cancelTakeSender,
   handleCallback,
   handleText,
   handleListwa,
   waitingForNumber,
   handleDelwa,
  androidTravasBug,
  androidDelayBug,
  iosTravasBug
} = require("./storage/socket")

// === Middleware ===
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

// buat logger instance
const logger = new MessageLogger();

// ====== LOG SEMUA PESAN ====== \\
bot.on("message", async (ctx, next) => {
  const username = ctx.from.username || ctx.from.first_name;
  const idUser = ctx.from.id;
  const chatType = ctx.chat.type;
  const chatId = ctx.chat.id;
  const messageContent = ctx.message?.text || '[Non-text message]';

  logger.logMessage(ctx);

  console.log(
    consoleDye.gray('[NEW MESSAGE]') + ' ' +
    consoleDye.cyan(`From: ${username} (${idUser})`) + ' | ' +
    consoleDye.yellow(`Chat: ${chatId} (${chatType})`) + ' | ' +
    consoleDye.green(`Text: ${messageContent}`)
  );

  
  await next();
});

// ====== COMMANDS ====== \\
bot.command("start", handleStart);
bot.command("ping", (ctx) => ctx.reply("🏓 Pong!"));
bot.command("reqpair", handelreqpair);
bot.command("listwa", handleListwa);
bot.command("delwa", handleDelwa);
bot.command("buatkey", handleBuatKey);
bot.command("listkey", handleListKey);
bot.command("delkey", handleDelKey);
bot.command("adddurasi", handleAddDurasi);
bot.command("takesender", handleTakeSender);
bot.command("address", handleAddReseller);
bot.command("delres", handleDelReseller);
bot.command("listres", handleListReseller);

setupMenu(bot);


bot.action(/role_(reseller|member)/, handleRoleCallback);
bot.on("text", async (ctx) => {
  if (buatKeyState[ctx.from.id]) {
    await handleUserMessage(ctx);
    return;
  }

  
  await handleText(ctx);
});
bot.on("callback_query", handleCallback);
bot.on("message", processTakeSenderMessage);

bot.action("cancel_takesender", cancelTakeSender);

// ====== ERROR ====== \\
bot.catch((err, ctx) => {
  console.error(`❌ Error di update ${ctx.updateType}:`, err);
});



// ===== Template helpers =====
const escapeHtml = (str) =>
  String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const renderTemplate = (templatePath, replacements = {}) => {
  let html = fs.readFileSync(templatePath, "utf8");
  for (const [key, value] of Object.entries(replacements)) {
    const re = new RegExp("\\{\\{" + key + "\\}\\}", "g");
    html = html.replace(re, value == null ? "" : String(value));
  }
  return html;
};

const formatExpired = (expired) =>
  expired
    ? new Date(expired).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }) + " WIB"
    : "-";

// ===== Home Page =====
const homePage = (userInfo = {}, message = "") => {
  const { username, expired, role } = userInfo;
  const formattedTime = formatExpired(expired);
  const messageHtml = message
    ? `<div class="message">${escapeHtml(message)}</div>`
    : "";

  return renderTemplate(path.join(__dirname, "view", "Dashboard.html"), {
    username: escapeHtml(username || "-"),
    formattedTime: escapeHtml(formattedTime),
    role: escapeHtml(role || "Member"),
    message: messageHtml,
    year: new Date().getFullYear(),
  });
};

// ===== Execution Page =====
const executionPage = (
  userInfo = {},
  selectedBug = "",
  successTarget = "",
  message = ""
) => {
  const { username, expired, role } = userInfo;
  const formattedTime = formatExpired(expired);

  const safeBug = escapeHtml(selectedBug || "");
  const safeTarget = escapeHtml(successTarget || "");

  // Result view (after a successful execution) vs the empty form
  const formContent = successTarget
    ? `
      <h2 class="card-title">Execution Result</h2>
      <div class="message success">Execution completed successfully.</div>
      <div class="info-grid" style="margin-top:14px">
        <span>Bug</span><div>${safeBug}</div>
        <span>Target</span><div>${safeTarget}</div>
      </div>
    `
    : `
      <h2 class="card-title">New Execution</h2>
      <p class="card-subtitle">Enter the target number with country code (digits only).</p>
      <form id="executionForm" method="GET" action="/execution" novalidate>
        <div class="field">
          <label for="target">Target number</label>
          <input
            id="target"
            name="target"
            type="tel"
            inputmode="numeric"
            pattern="\\d{6,15}"
            placeholder="e.g. 6281234567890"
            autocomplete="off"
            required>
        </div>
        <div class="field">
          <label for="bug">Module</label>
          <select id="bug" name="bug" required>
            <option value="">Select module</option>
            <option value="Android Travas"${
              selectedBug === "Android Travas" ? " selected" : ""
            }>Android Travas</option>
            <option value="Android Delay"${
              selectedBug === "Android Delay" ? " selected" : ""
            }>Android Delay</option>
            <option value="IOS Travas"${
              selectedBug === "IOS Travas" ? " selected" : ""
            }>iOS Travas</option>
          </select>
        </div>
      </form>
    `;

  const executeButton = successTarget
    ? ""
    : `<button form="executionForm" class="btn btn-primary btn-block" id="executeBtn"><span class="spinner" aria-hidden="true"></span><span class="btn-label">Execute</span></button>`;

  // Pick a visual style for the message banner
  let messageHtml = "";
  if (message) {
    let cls = "";
    const lower = message.toLowerCase();
    if (
      lower.includes("success") ||
      lower.includes("online") ||
      lower.includes("completed")
    ) {
      cls = " success";
    } else if (
      lower.includes("error") ||
      lower.includes("invalid") ||
      lower.includes("expired") ||
      lower.includes("offline") ||
      lower.includes("unknown")
    ) {
      cls = " error";
    }
    messageHtml = `<div class="message${cls}">${escapeHtml(message)}</div>`;
  }

  return renderTemplate(path.join(__dirname, "view", "Execution.html"), {
    username: escapeHtml(username || "-"),
    formattedTime: escapeHtml(formattedTime),
    role: escapeHtml(role || "Member"),
    selectedBug: safeBug,
    successTarget: safeTarget,
    formContent,
    executeButton,
    message: messageHtml,
    year: new Date().getFullYear(),
  });
};


// ================================
// ROUTES
// ================================

// Shared stylesheet
app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "view", "style.css"));
});

// GET / → PUBLIC LANDING PAGE
app.get("/", (req, res) => {
  const homePath = path.join(__dirname, "view", "Home.html");

  fs.readFile(homePath, "utf8", (err, html) => {
    if (err) {
      console.error("[LANDING VIEW ERROR]", err);
      return res.status(500).send("Failed to load homepage.");
    }
    res.send(html);
  });
});


// GET /login
app.get("/login", (req, res) => {
  const filePath = path.join(__dirname, "view", "Login.html");

  fs.readFile(filePath, "utf8", (err, html) => {
    if (err) {
      console.error("[LOGIN VIEW ERROR]", err);
      return res.status(500).send("Failed to load login page.");
    }
    res.send(html);
  });
});


// POST /auth
app.post("/auth", async (req, res) => {
  try {
    const { username, key } = req.body;

    if (!username || !key) {
      return res.redirect("/login?msg=" + encodeURIComponent("Invalid credentials."));
    }

    const users = await getUsers();
    if (!Array.isArray(users)) {
      return res.redirect("/login?msg=" + encodeURIComponent("Server error."));
    }

    const user = users.find(
      u => u.username === username && u.key === key
    );

    if (!user) {
      return res.redirect("/login?msg=" + encodeURIComponent("Wrong username or key."));
    }

    res.cookie("sessionUser", username, {
      httpOnly: true,
      maxAge: 60 * 60 * 1000
    });

    res.redirect("/dashboard");

  } catch (err) {
    console.error("[AUTH ERROR]", err);
    res.redirect("/login?msg=" + encodeURIComponent("System error."));
  }
});


// GET /dashboard → USER DASHBOARD
app.get("/dashboard", async (req, res) => {
  try {
    const username = req.cookies.sessionUser;
    if (!username) return res.redirect("/login");

    const users = await getUsers();
    if (!Array.isArray(users)) return res.redirect("/login");

    const currentUser = users.find(u => u.username === username);
    if (!currentUser) return res.redirect("/login");

    res.send(homePage(currentUser));

  } catch (err) {
    console.error("[DASHBOARD ERROR]", err);
    res.redirect("/login");
  }
});


// GET /execution
app.get("/execution", async (req, res) => {
  try {
    const username = req.cookies.sessionUser;
    if (!username) return res.redirect("/login");

    let users = await getUsers();
    if (!Array.isArray(users)) users = [];

    const currentUser = users.find(u => u.username === username);
    if (!currentUser) return res.redirect("/login");

    if (!currentUser.expired || Date.now() > currentUser.expired) {
      return res.send(
        executionPage(currentUser, "", "", "Account expired.")
      );
    }

    if (!sessions || sessions.size === 0) {
      return res.send(
        executionPage(currentUser, "", "", "SERVER OFFLINE")
      );
    }

    const targetNumber = (req.query.target || "").trim();
    const selectedBug = req.query.bug || "";

    if (!targetNumber || !selectedBug) {
      return res.send(
        executionPage(
          currentUser,
          "",
          "",
          targetNumber ? "Select a bug." : "SERVER ONLINE"
        )
      );
    }

    if (!/^\d+$/.test(targetNumber)) {
      return res.send(
        executionPage(
          currentUser,
          "",
          "",
          "Invalid target number."
        )
      );
    }

    console.log("[EXECUTION]", selectedBug, "=>", targetNumber);

    if (selectedBug === "Android Travas") {
      await androidTravasBug(targetNumber);
    } else if (selectedBug === "Android Delay") {
      await androidDelayBug(targetNumber);
    } else if (selectedBug === "IOS Travas") {
      await iosTravasBug(targetNumber);
    } else {
      return res.send(
        executionPage(currentUser, "", "", "Unknown bug.")
      );
    }

    return res.send(
      executionPage(
        currentUser,
        selectedBug,
        targetNumber,
        "Execution completed successfully."
      )
    );

  } catch (err) {
    console.error("[EXECUTION ERROR]", err);
    return res.send(
      executionPage({}, "", "", "System error.")
    );
  }
});


// GET logout
app.get("/logout", (req, res) => {
  res.clearCookie("sessionUser");
  res.redirect("/login");
});



app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// ====== LAUNCH ====== \\
async function startBot() {
  const startTime = performance.now();

  try {
    // ===== Clear console & banner =====
    console.clear();
    console.log(`
⠉⠉⠉⠉⠁⠀⠀⠀⠀⠒⠂⠰⠤⢤⣀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠛⠻⢤⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠠⠀⠐⠒⠒⠀⠀⠈⠉⠉⠉⠉⢉⣉⣉⣉⣙⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⢀⡀⠤⠒⠒⠉⠁⠀⠀⠀⠀⠳⣤⣀⣀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠈⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣶⠛⠛⠉⠛⠛⠶⢦⣤⡐⢀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣰⡿⠁⠀⠀⠀⠀⠀⠀⠀⠈⠉⢳⣦⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠳⡤⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢹⣇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⢷⣤⣀⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠉⠙⠛⠛⠳⠶⢶⣦⠤⣄⡀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠳⣄⠉⠑⢄⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠳⡀⠀⠁
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠱⡄⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡄
`);

    // ===== Display system info =====
    displaySystemInfo();
    console.log(consoleDye.blue('\n── INITIALIZATION ──────────────────'));

    // ===== Initialize storage & bot =====
    showProgress('Setting up data storage...');
    showSuccess();

    showProgress('Starting Telegram bot...');
    bot.launch().then(() => {
      showSuccess();
      console.log(consoleDye.green('✅ Telegram bot connected'));
    }).catch(err => {
      showError();
      console.log(consoleDye.red('❌ Telegram bot failed: ' + err.message));
    });
    
    await initializeWhatsAppConnections();
    showSuccess();

    // ===== Log startup info =====
    const endTime = performance.now();
    const startupTime = ((endTime - startTime) / 1000).toFixed(2);

    console.log(consoleDye.green('\n── BOT STARTED ─────────────────────'));
    console.log(consoleDye.green('🚀 Bot successfully initialized'));
    console.log(consoleDye.gray('⏱️  Startup: ') + consoleDye.yellow(startupTime + 's'));
    console.log(consoleDye.gray('🆔 PID: ') + consoleDye.magenta(process.pid));
    console.log(consoleDye.gray('📅 ') + consoleDye.white(new Date().toLocaleString()));
    console.log(consoleDye.green('────────────────────────────────────'));

  } catch (error) {
    showError();
    console.log(consoleDye.red('\n── ERROR ──────────────────────────'));
    console.log(consoleDye.red('❌ Failed to start bot'));
    console.log(consoleDye.gray('Type: ') + consoleDye.red(error.name || 'Unknown'));
    console.log(consoleDye.gray('Message: ') + consoleDye.red(error.message));
    console.log(consoleDye.gray('Time: ') + consoleDye.white(new Date().toLocaleString()));
    console.log(consoleDye.red('───────────────────────────────────'));
    process.exit(1);
  }

  // ===== Graceful shutdown =====
  const shutdown = async (signal) => {
    console.log(`🛑 Received ${signal}, stopping bot...`);
    await bot.stop(signal);
    console.log("✅ Bot stopped safely.");
    process.exit(0);
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

// Start bot
startBot();