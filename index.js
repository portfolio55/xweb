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



// ===== Home Page =====
const homePage = (userInfo = {}, message = "") => {
  const { username, expired, role } = userInfo;
  const formattedTime = expired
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

  return `
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HASCLAW Dashboard</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700;800&family=Inter:wght@400;600&display=swap" rel="stylesheet">

<style>
:root{
  --bg-gradient: linear-gradient(180deg,#0b0f14,#0e1320);
  --glass: rgba(255,255,255,.04);
  --border: rgba(255,255,255,.08);
  --text-main: #e5e7eb;
  --text-muted: #9ca3af;
  --accent: #7dd3fc;
  --accent-soft: rgba(125,211,252,.18);
  --shadow-soft: 0 10px 40px rgba(0,0,0,.45);
  --shadow-card: 0 4px 16px rgba(0,0,0,.35);
}

*{margin:0;padding:0;box-sizing:border-box;font-family:'Inter',sans-serif;}

body{
  min-height:100vh;
  background: var(--bg-gradient);
  color: var(--text-main);
  line-height:1.5;
}

/* ===== TOPBAR BRAND ===== */
.topbar{
  height:68px;
  display:flex;
  align-items:center;
  justify-content:center;
  position:sticky;
  top:0;
  background:rgba(11,15,20,.75);
  backdrop-filter:blur(18px);
  border-bottom:1px solid var(--border);
  z-index:10;
}

/* BRAND TEXT */
.brand-text{
  font-family:'Space Grotesk',sans-serif;
  font-size:26px;
  font-weight:800;
  letter-spacing:1.4px;

  /* bikin teks keliatan premium */
  color:var(--text-main);

  /* glow halus */
  text-shadow:
    0 0 8px rgba(125,211,252,.35),
    0 0 18px rgba(167,139,250,.25);
}

.brand-text::first-letter{
  color:transparent;
  background:linear-gradient(
    135deg,
    #7dd3fc,
    #a78bfa
  );
  background-clip:text;
  -webkit-background-clip:text;

  /* glow khusus ikon */
  text-shadow:
    0 0 10px rgba(125,211,252,.6),
    0 0 24px rgba(167,139,250,.4);
}

/* SIDEBAR */
.menu-btn{
  position:fixed;
  top:18px;
  left:18px;
  font-size:22px;
  cursor:pointer;
  color:var(--accent);
  z-index:11;
}

.side-menu{
  position:fixed;
  top:0;
  left:-260px;
  width:240px;
  height:100%;
  background:rgba(11,15,20,.85);
  backdrop-filter:blur(16px);
  border-right:1px solid var(--border);
  padding:24px;
  transition:.3s;
  z-index:10;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
}
.side-menu.active{left:0}

.side-title{
  font-weight:700;
  letter-spacing:.5px;
  color:var(--accent);
  text-align:center;
  margin-bottom:24px;
}

.menu a{
  display:block;
  padding:12px 14px;
  margin-bottom:8px;
  border-radius:10px;
  text-decoration:none;
  color:var(--text-main);
  font-size:14px;
  background:transparent;
  transition:.25s;
}
.menu a:hover{
  background:var(--accent-soft);
}

.sidebar-footer{
  font-size:11px;
  color:var(--text-muted);
  text-align:center;
  border-top:1px solid var(--border);
  padding-top:12px;
}

/* CONTAINER */
.container{
  max-width:440px;
  margin:48px auto 64px auto;
  padding:0 16px;
  display:flex;
  flex-direction:column;
  gap:20px;
}

/* CARD */
.card{
  background:var(--glass);
  backdrop-filter:blur(16px);
  border:1px solid var(--border);
  border-radius:18px;
  padding:24px;
  box-shadow:var(--shadow-card);
}

.card-title{
  font-size:18px;
  font-weight:700;
  margin-bottom:16px;
}

/* INFO GRID */
.info{
  display:grid;
  grid-template-columns:1fr 1.3fr;
  row-gap:10px;
  font-size:14px;
}
.info span{
  color:var(--text-muted);
}
.role{
  display:inline-block;
  padding:4px 10px;
  border-radius:999px;
  background:var(--accent-soft);
  color:var(--accent);
  font-size:12px;
  font-weight:600;
}

/* BRAND MESSAGE */
.brand-message{
  background:var(--glass);
  border:1px solid var(--border);
  border-radius:14px;
  padding:16px;
  box-shadow:var(--shadow-card);
  font-size:14px;
  color:var(--text-muted);
  text-align:center;
}

/* WORKFLOW STEPS */
.workflow{
  display:flex;
  overflow-x:auto;
  gap:12px;
  margin-bottom:0;
}
.workflow-step{
  flex:0 0 120px;
  text-align:center;
  background:var(--glass);
  padding:12px 8px;
  border-radius:14px;
  border:1px solid var(--border);
  box-shadow:var(--shadow-card);
  font-size:13px;
  font-weight:600;
  color:var(--text-main);
}

/* MODULE LIST */
.module-list{
  display:flex;
  flex-direction:column;
  gap:10px;
}
.module{
  padding:12px 14px;
  background:var(--glass);
  border:1px solid var(--border);
  border-radius:14px;
  box-shadow:var(--shadow-card);
  font-size:14px;
  font-weight:600;
  color:var(--text-main);
}

/* BUTTON */
.btn{
  margin-top:16px;
  width:100%;
  padding:14px;
  border-radius:12px;
  border:none;
  font-weight:600;
  cursor:pointer;
  background:linear-gradient(135deg,#7dd3fc,#a78bfa);
  color:#020617;
  transition:.25s;
}
.btn:hover{opacity:.9}

.message{
  margin-top:16px;
  text-align:center;
  color:var(--accent);
  font-size:14px;
}

.footer{
  margin-top:28px;
  text-align:center;
  font-size:11px;
  color:var(--text-muted);
}

/* RESPONSIVE */
@media(max-width:440px){
  .workflow-step{flex:0 0 100px;}
  .container{margin:32px auto 64px auto;}
}
</style>
</head>

<body>

<div class="menu-btn" id="menuBtn">☰</div>

<div class="side-menu" id="menu">
  <div>
    <div class="side-title">HASCLAW</div>
    <div class="menu">
      <a href="/">Dashboard</a>
      <a href="/execution">Execution</a>
      <a href="https://t.me/sigmamdx" target="_blank">Channel</a>
      <a href="https://t.me/+wkI_cW3OtHc5NTU0" target="_blank">Support</a>
      <a href="/logout">Logout</a>
    </div>
  </div>
  <div class="sidebar-footer">© 2025 HASCLAW API</div>
</div>

<div class="topbar">
  <div class="brand-text"><span class="logo">⚡</span> HASCLAW</div>
</div>

<div class="container">

  <!-- Video Player -->
  <div style="width:100%;max-width:360px;margin:0 auto 24px auto;">
    <video autoplay muted loop playsinline style="width:100%;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.45);">
      <source src="https://files.catbox.moe/s9dv8q.mp4" type="video/mp4">
    </video>
  </div>

  <div class="brand-message">
    <strong>HASCLAW</strong> is a private execution interface built for stable deployment and controlled system operations.
  </div>

  <div class="workflow">
    <div class="workflow-step">Authenticate User</div>
    <div class="workflow-step">Select Module</div>
    <div class="workflow-step">Validate Target</div>
    <div class="workflow-step">Execute Target</div>
    <div class="workflow-step">Monitor Session</div>
  </div>

  <div class="card">
    <div class="card-title">Account Overview</div>
    <div class="info">
      <span>Username</span><div>${username || "-"}</div>
      <span>Expired</span><div>${formattedTime}</div>
      <span>Role</span><div><span class="role">${role || "Member"}</span></div>
    </div>
    <button class="btn" onclick="location.href='/execution'">Go to Execution</button>
  </div>

  <div class="module-list">
    <div class="module">Android Travas</div>
    <div class="module">Android Delay</div>
    <div class="module">iOS Travas</div>
  </div>

  ${message ? `<div class="message">${message}</div>` : ""}

  <div class="footer">© ${new Date().getFullYear()} HASCLAW API</div>
</div>

<script>
document.getElementById('menuBtn').onclick=()=>{
  document.getElementById('menu').classList.toggle('active');
};
</script>

</body>
</html>
`;
};

const executionPage = (userInfo = {}, selectedBug = "", successTarget = "", message = "") => {
  const { username, expired, role } = userInfo;
  const formattedTime = expired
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

  return `
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HASCLAW Execution</title>

<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700;800&display=swap" rel="stylesheet">

<style>
:root{
  --bg-main:#0b0f14;
  --bg-gradient:linear-gradient(180deg,#0b0f14,#0e1320);
  --glass:rgba(255,255,255,.04);
  --border:rgba(255,255,255,.08);
  --text-main:#e5e7eb;
  --text-muted:#9ca3af;
  --accent:#7dd3fc;
  --accent-soft:rgba(125,211,252,.18);
  --shadow-soft:0 10px 40px rgba(0,0,0,.45);
}

*{margin:0;padding:0;box-sizing:border-box;font-family:'Inter',sans-serif}

body{
  min-height:100vh;
  background:var(--bg-gradient);
  color:var(--text-main);
}

/* ===== TOPBAR BRAND ===== */
.topbar{
  height:68px;
  display:flex;
  align-items:center;
  justify-content:center;
  position:sticky;
  top:0;
  background:rgba(11,15,20,.75);
  backdrop-filter:blur(18px);
  border-bottom:1px solid var(--border);
  z-index:10;
}

/* BRAND TEXT */
.brand-text{
  font-family:'Space Grotesk',sans-serif;
  font-size:26px;
  font-weight:800;
  letter-spacing:1.4px;

  /* bikin teks keliatan premium */
  color:var(--text-main);

  /* glow halus */
  text-shadow:
    0 0 8px rgba(125,211,252,.35),
    0 0 18px rgba(167,139,250,.25);
}

.brand-text::first-letter{
  color:transparent;
  background:linear-gradient(
    135deg,
    #7dd3fc,
    #a78bfa
  );
  background-clip:text;
  -webkit-background-clip:text;

  /* glow khusus ikon */
  text-shadow:
    0 0 10px rgba(125,211,252,.6),
    0 0 24px rgba(167,139,250,.4);
}
/* ===== SIDEBAR ===== */
.menu-btn{
  position:fixed;
  top:18px;
  left:18px;
  font-size:22px;
  cursor:pointer;
  color:var(--accent);
  z-index:11;
}

.side-menu{
  position:fixed;
  top:0;
  left:-260px;
  width:240px;
  height:100%;
  background:rgba(11,15,20,.8);
  backdrop-filter:blur(18px);
  border-right:1px solid var(--border);
  padding:22px;
  transition:.3s;
  z-index:10;
  display:flex;
  flex-direction:column;
  justify-content:space-between;
}
.side-menu.active{left:0}

.side-title{
  font-weight:700;
  letter-spacing:.5px;
  color:var(--accent);
  text-align:center;
  margin-bottom:24px;
}

.menu a{
  display:block;
  padding:12px 14px;
  margin-bottom:8px;
  border-radius:10px;
  text-decoration:none;
  color:var(--text-main);
  font-size:14px;
  transition:.25s;
}
.menu a:hover{
  background:var(--accent-soft);
}

.sidebar-footer{
  font-size:11px;
  color:var(--text-muted);
  text-align:center;
  border-top:1px solid var(--border);
  padding-top:12px;
}

/* ===== MAIN ===== */
.container{
  max-width:460px;
  margin:48px auto;
  padding:0 16px;
}

.page-title{
  font-size:22px;
  font-weight:800;
  margin-bottom:6px;
}
.page-desc{
  font-size:14px;
  color:var(--text-muted);
  margin-bottom:24px;
}

.card{
  background:var(--glass);
  backdrop-filter:blur(18px);
  border:1px solid var(--border);
  border-radius:18px;
  padding:22px;
  box-shadow:var(--shadow-soft);
  margin-bottom:20px;
}

.info{
  display:grid;
  grid-template-columns:1fr 1.3fr;
  gap:12px;
  font-size:14px;
}
.info span{color:var(--text-muted);}

/* ===== FORM ===== */
input, select{
  width:100%;
  padding:14px 16px;
  border-radius:12px;
  border:1px solid var(--border);
  background:rgba(11,15,20,.6);
  color:var(--text-main);
  font-size:14px;
  margin-bottom:14px;
}
input:focus, select:focus{
  outline:none;
  border-color:var(--accent);
}

/* ===== BUTTON ===== */
.btn{
  width:100%;
  padding:14px;
  border-radius:12px;
  border:none;
  font-weight:600;
  cursor:pointer;
  transition:.25s;
}

.btn-primary{
  background:linear-gradient(135deg,#7dd3fc,#a78bfa);
  color:#020617;
}
.btn-primary:hover{opacity:.9}

.btn-secondary{
  margin-top:10px;
  background:rgba(255,255,255,.05);
  color:var(--text-main);
}
.btn-secondary:hover{
  background:rgba(255,255,255,.08);
}

.message{
  margin-top:16px;
  text-align:center;
  color:var(--accent);
  font-size:14px;
}

.footer{
  margin-top:28px;
  text-align:center;
  font-size:11px;
  color:var(--text-muted);
}
</style>
</head>

<body>

<div class="menu-btn" id="menuBtn">☰</div>

<div class="side-menu" id="menu">
  <div>
    <div class="side-title">HASCLAW</div>
    <div class="menu">
      <a href="/">Dashboard</a>
      <a href="/execution">Execution</a>
      <a href="https://t.me/sigmamdx" target="_blank">Channel</a>
      <a href="https://t.me/+wkI_cW3OtHc5NTU0" target="_blank">Support</a>
      <a href="/logout">Logout</a>
    </div>
  </div>
  <div class="sidebar-footer">© 2025 HASCLAW API</div>
</div>

<div class="topbar">
  <div class="brand-text">⚡ HASCLAW</div>
</div>

<div class="container">

  <!-- Background Image -->
  <img src="https://files.catbox.moe/ai9rgp.jpg" alt="HASCLAW" style="width:100%;max-width:400px;border-radius:16px;margin:0 auto 24px auto;display:block;box-shadow:0 8px 32px rgba(0,0,0,.5);">

  <div class="page-title">Execution Panel</div>
  <div class="page-desc">
    Submit execution request using HASCLAW internal system.
  </div>

  <div class="card">
    <div class="info">
      <span>Username</span><div>${username || "-"}</div>
      <span>Expired</span><div>${formattedTime}</div>
      <span>Role</span><div>${role || "-"}</div>
    </div>
  </div>

  <div class="card">
    ${
      successTarget
        ? `
          <div class="info">
            <span>Bug</span><div>${selectedBug}</div>
            <span>Target</span><div>${successTarget}</div>
          </div>
        `
        : `
          <form id="executionForm" method="GET" action="/execution">
            <input type="text" name="target" placeholder="Target number with country code" required>
            <select name="bug" required>
              <option value="">Select Bug</option>
              <option value="Android Travas" ${selectedBug==="Android Travas"?"selected":""}>Android Travas</option>
              <option value="Android Delay" ${selectedBug==="Android Delay"?"selected":""}>Android Delay</option>
              <option value="IOS Travas" ${selectedBug==="IOS Travas"?"selected":""}>IOS Travas</option>
            </select>
          </form>
        `
    }
  </div>

  ${!successTarget ? `<button form="executionForm" class="btn btn-primary">Execute</button>` : ""}

  <button onclick="location.href='/'" class="btn btn-secondary">Back to Dashboard</button>

  ${message ? `<div class="message">${message}</div>` : ""}

  <div class="footer">© ${new Date().getFullYear()} HASCLAW API</div>
</div>

<script>
document.getElementById('menuBtn').onclick=()=>{
  document.getElementById('menu').classList.toggle('active');
};
</script>

</body>
</html>
`;
};


// ================================
// ROUTES
// ================================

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