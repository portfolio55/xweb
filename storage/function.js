const fs = require("fs");
const config = require("../config.js");
const { Markup } = require("telegraf");

// === Helper GitHub (pakai axios) ===
const axios = require("axios");

// === Konfigurasi GitHub ===
const GITHUB_TOKEN = process.env.GITHUB_TOKEN; // Set token in environment variable
const owner = "Renn-777";
const repo = "RenDb";
const resellerPath = "resellers.json";
const userPath = "users.json";

// === Helper umum buat get file dari GitHub ===
async function getFile(path) {
  try {
    const { data } = await axios.get(
      `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
      {
        headers: {
          Authorization: `token ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );

    const content = Buffer.from(data.content, "base64").toString("utf8");
    return { json: JSON.parse(content), sha: data.sha };
  } catch (e) {
    return { json: [], sha: null }; // kalau file belum ada
  }
}

// === Helper Parse Durasi ===
function parseDuration(str) {
  const match = /^(\d+)([dhm])$/.exec(str);
  if (!match) return null;
  const value = parseInt(match[1]);
  const unit = match[2];
  if (unit === "d") return value * 24 * 60 * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  if (unit === "m") return value * 60 * 1000;
  return null;
}

// === Generate Key ===
function generateKey(length = 4) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// === State sementara buat interaksi ===
// Simpan state sementara
const buatKeyState = {};

// === Helper umum buat save file ke GitHub ===
async function saveFile(path, data, message, sha = null) {
  await axios.put(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
    {
      message,
      content: Buffer.from(JSON.stringify(data, null, 2)).toString("base64"),
      sha,
    },
    {
      headers: {
        Authorization: `token ${GITHUB_TOKEN}`,
        Accept: "application/vnd.github.v3+json",
      },
    }
  );
}

// === Helper Users ===
async function getUsers() {
  const { json } = await getFile(userPath);
  return json;
}

async function saveUsers(data, message = "update users.json") {
  const { sha } = await getFile(userPath);
  await saveFile(userPath, data, message, sha);
}

// === Helper Resellers ===
async function getResellers() {
  const { json } = await getFile(resellerPath);
  return json;
}

async function saveResellers(data, message = "update resellers") {
  const { sha } = await getFile(resellerPath);
  await saveFile(resellerPath, data, message, sha);
}

async function isReseller(userId) {
  const resellers = await getResellers();
  return resellers.includes(userId.toString());
}


// === Helper Owner ===
function isOwner(id) {
  const owner = config.owner; 
  return owner.includes(id.toString());
}
// ====== COMMAND /address ======
async function handleAddReseller(ctx) {
  const messageParts = ctx.message.text.split(" ");
  if (messageParts.length < 2) return ctx.reply("⚠️ Wrong format! Use: /address <UserID>");

  const newId = messageParts[1];
  const resellers = await getResellers();

  if (resellers.includes(newId)) return ctx.reply("⚠️ This user is already a reseller.");

  resellers.push(newId);
  await saveResellers(resellers, `Add reseller ${newId}`);

  ctx.reply(`✅ UserID ${newId} successfully added as reseller.`);
}

// === Handler Delete Reseller ===
async function handleDelReseller(ctx) {
  const messageParts = ctx.message.text.split(" ");
  if (messageParts.length < 2) return ctx.reply("⚠️ Wrong format! Use: /delres <UserID>");

  const delId = messageParts[1];
  const resellers = await getResellers();

  if (!resellers.includes(delId)) return ctx.reply("⚠️ This user is not in the reseller list.");

  const updated = resellers.filter(id => id !== delId);
  await saveResellers(updated, `Delete reseller ${delId}`);

  ctx.reply(`✅ UserID ${delId} successfully removed from reseller list.`);
}

// === Handler List Reseller ===
async function handleListReseller(ctx) {
  const resellers = await getResellers();
  if (resellers.length === 0) return ctx.reply("⚠️ No active resellers.");

  let text = "📋 List of Active Resellers:\n";
  resellers.forEach((id, index) => {
    text += `${index + 1}. ${id}\n`;
  });

  ctx.reply(text);
}

// === Handler Buat Key ===
async function handleBuatKey(ctx) {
  if (!(isOwner(ctx.from.id) || await isReseller(ctx.from.id))) {
    return ctx.reply("❌ Only owner or reseller can access!");
  }

  buatKeyState[ctx.from.id] = { step: 1 };
  await ctx.reply("📝 Enter username for new key:");
}

// === Handler User Message (step-step input key) ===
async function handleUserMessage(ctx) {
  const state = buatKeyState[ctx.from.id];
  if (!state) return;

  if (state.step === 1) {
    state.username = ctx.message.text.trim();
    state.step = 2;
    return ctx.reply("⏳ Enter duration (example: 7d / 12h / 30m):");
  }

  if (state.step === 2) {
    const durationMs = parseDuration(ctx.message.text.trim());
    if (!durationMs) return ctx.reply("❌ Wrong format! Use 7d / 12h / 30m");
    state.duration = durationMs;
    state.step = 3;

    return ctx.reply("👤 Please select role:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "Reseller", callback_data: "role_reseller" },
            { text: "Member", callback_data: "role_member" }
          ]
        ]
      }
    });
  }

  if (state.step === 3) {
    return ctx.reply("👆 Please click the Reseller or Member button above to select the role.");
  }
}

// === Handler Role Callback ===
async function handleRoleCallback(ctx) {
  const state = buatKeyState[ctx.from.id];
  if (!state || state.step !== 3) return ctx.answerCbQuery();

  const role = ctx.callbackQuery.data.replace("role_", "");
  state.role = role;

  try {
    const key = generateKey(4);
    const expired = Date.now() + state.duration;
    const users = await getUsers();

    const userIndex = users.findIndex(u => u.username === state.username);
    if (userIndex !== -1) {
      users[userIndex].key = key;
      users[userIndex].expired = expired;
      users[userIndex].role = state.role;
    } else {
      users.push({
        username: state.username,
        key,
        expired,
        role: state.role,
      });
    }
    await saveUsers(users);

    const expiredStr = new Date(expired).toLocaleString("id-ID", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta"
    });

    await ctx.editMessageText(
      `✅ *Key successfully created:*\n\n` +
      `*Username:* \`${state.username}\`\n` +
      `*Key:* \`${key}\`\n` +
      `*Expired:* _${expiredStr}_ WIB\n` +
      `*Role:* ${state.role}`,
      { parse_mode: "Markdown" }
    );

    delete buatKeyState[ctx.from.id];
    await ctx.answerCbQuery();
  } catch (err) {
    console.error("❌ Error creating key:", err);
    delete buatKeyState[ctx.from.id];
    await ctx.answerCbQuery("❌ Error creating key!");
    await ctx.reply(`❌ Failed to create key: ${err.message}`);
  }
}

// === Handler List Key ===
async function handleListKey(ctx) {
  if (!(isOwner(ctx.from.id) || await isReseller(ctx.from.id)))
    return ctx.reply("❌ Only owner or reseller can access!");

  const users = await getUsers();
  if (users.length === 0) return ctx.reply("📭 No keys created yet.");

  let teks = `📜 *List of Active Keys:*\n\n`;
  users.forEach((u, i) => {
    const exp = new Date(u.expired).toLocaleString("id-ID", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta"
    });
    teks += `*${i + 1}. ${u.username}*\n🔑 Key: \`${u.key}\`\n📅 Expired: _${exp}_ WIB\n👤 Role: ${u.role}\n\n`;
  });

  ctx.replyWithMarkdown(teks);
}

// === Handler Delete Key ===
async function handleDelKey(ctx) {
  if (!(isOwner(ctx.from.id) || await isReseller(ctx.from.id)))
    return ctx.reply("❌ Only owner or reseller can access!");

  const username = ctx.message.text.split(" ")[1];
  if (!username) return ctx.reply("❗ Enter username!\nExample: /delkey renx");

  const users = await getUsers();
  const index = users.findIndex(u => u.username === username);
  if (index === -1) {
    return ctx.reply(`❌ Username \`${username}\` not found.`, { parse_mode: "Markdown" });
  }

  users.splice(index, 1);
  await saveUsers(users);

  ctx.reply(`🗑️ Key belonging to *${username}* successfully deleted.`, { parse_mode: "Markdown" });
}

// === Handler Add Durasi ===
async function handleAddDurasi(ctx) {
  if (!(isOwner(ctx.from.id) || await isReseller(ctx.from.id)))
    return ctx.reply("❌ Only owner or reseller can access!");

  const args = ctx.message.text.split(" ")[1];
  if (!args || !args.includes(",")) {
    return ctx.reply("❗ Wrong format.\nExample: /adddurasi renx,7d");
  }

  const [username, durasiStr] = args.split(",");
  const durationMs = parseDuration(durasiStr.trim());
  if (!durationMs) {
    return ctx.reply("❌ Wrong duration format! Use example: 7d / 1d / 12h");
  }

  const users = await getUsers();
  const userIndex = users.findIndex(u => u.username === username);
  if (userIndex === -1) {
    return ctx.reply(`❌ Username \`${username}\` not found.`, { parse_mode: "Markdown" });
  }

  users[userIndex].expired += durationMs;
  await saveUsers(users);

  const newExp = new Date(users[userIndex].expired).toLocaleString("id-ID", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta"
  });

  ctx.replyWithMarkdown(
  `✅ *Duration Successfully Added!*\n\n` +
  `👤 *Username:* ${username}\n` +
  `🔑 *Key:* \`${users[userIndex].key}\`\n` +
  `📅 *New Expiry:* _${newExp}_ WIB\n` +
  `🎭 *Role:* ${users[userIndex].role}`
);
}


// === Fungsi START ===
async function handleStart(ctx) {
  const userId = ctx.from.id;
  const username = ctx.from.username || ctx.from.first_name;

  const text = `┏━( 𝐇𝐀𝐒𝐂𝐋𝐀𝐖 𝐄𝐗𝐄𝐂𝐔𝐓𝐈𝐎𝐍 )
┃• Creator : @RenXiter
┃• Version : 2.0 Premium
┃• Status  : Online
┗━━━━━━━━━━━━━━━

┏━( 𝐌𝐄𝐒𝐒𝐀𝐆𝐄 )
┃• Welcome, ${username} 👋
┃• Please select the menu you want to explore
┃• by pressing the button below.
┗━━━━━━━━━━━━━━━`;

  const thumbnailUrl = "https://files.catbox.moe/8sbyof.jpg";

  let keyboard = [];

  if (isOwner(userId)) {
    keyboard = [
      [
        Markup.button.callback("ᴏwɴᴇʀ ᴍᴇɴᴜ", "menu_owner"),
        Markup.button.callback("ʀᴇsᴇʟʟᴇʀ ᴍᴇɴᴜ", "menu_reseller")
      ],
      [Markup.button.callback("wᴀ ᴍᴇɴᴜ", "menu_user")]
    ];
  } else if (await isReseller(userId)) {
    keyboard = [
      [
        Markup.button.callback("Reseller Menu", "menu_reseller"),
        Markup.button.callback("WA Menu", "menu_user")
      ]
    ];
  } else {
    keyboard = [[Markup.button.callback("📱 WA Menu", "menu_user")]];
  }

  await ctx.replyWithPhoto(thumbnailUrl, {
    caption: text,
    parse_mode: "Markdown",
    ...Markup.inlineKeyboard(keyboard)
  });
}

// === Setup MENU ===
function setupMenu(bot) {
  bot.action("menu_owner", async (ctx) => {
    await ctx.deleteMessage();
    await ctx.reply(
      `👑 *Owner Menu*\n\n🔑 /buatkey - Create new key\n📜 /listkey - View key list\n🗑️ /delkey <username> - Delete key\n⏳ /adddurasi <username,duration> - Add duration\n\n🛒 *Reseller Menu*\n➕ /address - Add reseller\n🗑️ /delres - Delete reseller\n📋 /listres - View reseller list`,
      { parse_mode: "Markdown",
        ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Back", "back_start")]]) }
    );
  });


  bot.action("menu_reseller", async (ctx) => {
    await ctx.deleteMessage();
    await ctx.reply(
      `👥 *Reseller Menu*\n\n🔑 /buatkey - Create key\n📜 /listkey - View key list\n🗑️ /delkey <username> - Delete key\n⏳ /adddurasi <username,duration> - Add duration`,
      { parse_mode: "Markdown", ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Back", "back_start")]]) }
    );
  });

  bot.action("menu_user", async (ctx) => {
    await ctx.deleteMessage();
    await ctx.reply(
      `📱 *WA Menu*\n\n🔌 /reqpair - Pair WhatsApp\n📋 /listwa - WhatsApp list\n❌ /delwa <number> - Delete WhatsApp,\n🤏 /takesender - Take sender`,
      { parse_mode: "Markdown", ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Back", "back_start")]]) }
    );
  });

  bot.action("back_start", async (ctx) => {
    await ctx.deleteMessage();
    await handleStart(ctx);
  });
}


module.exports = {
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
};