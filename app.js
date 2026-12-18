
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  set,
  update,
  onValue,
  push,
  runTransaction,
  serverTimestamp,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAXdwwYL4ImOAAwAGo5b4UKSb4mkgSJ6Tc",
  authDomain: "ludo-267eb.firebaseapp.com",
  databaseURL: "https://ludo-267eb-default-rtdb.firebaseio.com",
  projectId: "ludo-267eb",
  storageBucket: "ludo-267eb.firebasestorage.app",
  messagingSenderId: "505605287490",
  appId: "1:505605287490:web:9e89634ae10229ceb807db",
  measurementId: "G-YCZN0RGX4E"
};

const $ = id => document.getElementById(id);

const COLORS = ["red", "green", "yellow", "blue"];

const LABELS = {
  red: "লাল",
  green: "সবুজ",
  yellow: "হলুদ",
  blue: "নীল"
};

const STARTS = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39
};

const TRACK = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],
  [0,6],[0,7],[0,8],[1,8],[2,8],
  [3,8],[4,8],[5,8],[6,9],[6,10],
  [6,11],[6,12],[6,13],[6,14],
  [7,14],[8,14],[8,13],[8,12],
  [8,11],[8,10],[8,9],[9,8],
  [10,8],[11,8],[12,8],[13,8],
  [14,8],[14,7],[14,6],[13,6],
  [12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],
  [8,1],[8,0],[7,0],[7,1]
];

const LANES = {
  red: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
  green: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
  yellow: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
  blue: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
};

const YARDS = {
  red: [[1,1],[1,4],[4,1],[4,4]],
  green: [[1,10],[1,13],[4,10],[4,13]],
  yellow: [[10,10],[10,13],[13,10],[13,13]],
  blue: [[10,1],[10,4],[13,1],[13,4]]
};

const SAFE = [0,8,13,21,26,34,39,47];

let app, auth, db, uid;
let myName = "";
let roomCode = "";
let gameData = null;
let unsubRoom = null;
let unsubChat = null;

const roomRef = () => ref(db, `rooms/${roomCode}`);

function say(id, msg) {
  const el = $(id);
  if (el) el.textContent = msg;
}

function setStatus(msg) {
  say("lobbyStatus", msg);
}

function toast(msg) {
  const t = $("toast");
  if (!t) return;

  t.textContent = msg;
  t.classList.add("show");

  setTimeout(() => t.classList.remove("show"), 2300);
}

function showGame() {
  $("lobby").classList.add("hidden");
  $("game").classList.remove("hidden");
}

function showLobby() {
  $("game").classList.add("hidden");
  $("lobby").classList.remove("hidden");
}

function colorHex(c) {
  return {
    red: "#e83e4c",
    green: "#109c68",
    yellow: "#d99a0b",
    blue: "#2878db"
  }[c] || "#777";
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// Firebase Login
async function boot() {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getDatabase(app);

    setStatus("Firebase Login হচ্ছে...");

    const cred = await signInAnonymously(auth);
    uid = cred.user.uid;

    setStatus("Firebase Connected!");

    $("createRoom").disabled = false;
    $("showJoin").disabled = false;

  } catch (e) {
    console.error("Firebase Error:", e);
    setStatus("Firebase Error: " + e.code + " | " + e.message);
  }
}

// Join Area
$("showJoin").onclick = () => {
  $("joinArea").classList.toggle("hidden");
};

// Create Room
$("createRoom").onclick = async () => {
  if (!uid) {
    setStatus("Firebase Login হয়নি।");
    return;
  }

  myName = $("playerName").value.trim().slice(0, 18);

  if (!myName) {
    setStatus("আগে তোমার নাম লেখো।");
    return;
  }

  const code = Math.random().toString(36).slice(2, 8).toUpperCase();

  const room = {
    createdAt: Date.now(),
    status: "waiting",
    host: uid,
    players: {
      [uid]: {
        name: myName,
        color: "red",
        joinedAt: Date.now(),
        online: true
      }
    },
    turn: 0,
    turnOrder: [uid],
    dice: null,
    game: null
  };

  try {
    setStatus("Room তৈরি হচ্ছে...");

    await set(ref(db, `rooms/${code}`), room);
    await enterRoom(code);

  } catch (e) {
    console.error(e);
    setStatus("Create Error: " + e.message);
  }
};

// Join Room
$("joinRoom").onclick = async () => {
  if (!uid) {
    setStatus("Firebase Login হয়নি। Reload করো।");
    return;
  }

  myName = $("playerName").value.trim().slice(0, 18);

  const code = $("roomCode").value.trim().toUpperCase();

  if (!myName) {
    setStatus("আগে তোমার নাম লেখো।");
    return;
  }

  if (!/^[A-Z0-9]{6}$/.test(code)) {
    setStatus("সঠিক ৬ অক্ষরের Room Code লেখো।");
    return;
  }

  setStatus("Room খোঁজা হচ্ছে...");

  try {
    const r = ref(db, `rooms/${code}`);
    const check = await get(r);

    if (!check.exists()) {
      throw new Error("ROOM_NOT_FOUND");
    }

    const result = await runTransaction(r, room => {
      if (!room) return;

      room.players = room.players || {};

      if (room.players[uid]) {
        room.players[uid].online = true;
        return room;
      }

      if (room.status !== "waiting") return;

      const ids = Object.keys(room.players);

      if (ids.length >= 4) return;

      const usedColors = Object.values(room.players)
        .map(p => p.color);

      const color = COLORS.find(c => !usedColors.includes(c));

      if (!color) return;

      room.players[uid] = {
        name: myName,
        color,
        joinedAt: Date.now(),
        online: true
      };

      room.turnOrder = [
        ...(room.turnOrder || []),
        uid
      ];

      return room;
    }, { applyLocally: false });

    if (!result.committed) {
      const latest = await get(r);
      const room = latest.val();

      if (!room) throw new Error("ROOM_NOT_FOUND");

      if (Object.keys(room.players || {}).length >= 4) {
        throw new Error("ROOM_FULL");
      }

      if (room.status !== "waiting") {
        throw new Error("GAME_ALREADY_STARTED");
      }

      throw new Error("JOIN_FAILED");
    }

    await enterRoom(code);
    setStatus("Join সফল হয়েছে!");

  } catch (e) {
    console.error("JOIN ERROR:", e);

    setStatus("Join Error: " + (e.code || "") + " | " + e.message);
  }
};

// Enter Room
async function enterRoom(code) {
  roomCode = code;

  showGame();
  say("roomLabel", code);

  $("chatMessages").innerHTML = "";

  if (unsubRoom) unsubRoom();
  if (unsubChat) unsubChat();

  const presence = ref(
    db,
    `rooms/${code}/players/${uid}/online`
  );

  await set(presence, true);
  await onDisconnect(presence).set(false);

  unsubRoom = onValue(roomRef(), snap => {
    gameData = snap.val();

    if (!gameData) {
      toast("Room পাওয়া যাচ্ছে না।");
      leaveRoom();
      return;
    }

    renderGame();
  });

  unsubChat = onValue(
    ref(db, `rooms/${code}/messages`),
    snap => renderChat(snap.val() || {})
  );
}

// Players
function renderPlayers() {
  const box = $("players");
  box.innerHTML = "";

  const players = gameData.players || {};

  COLORS.forEach(color => {
    const p = Object.values(players).find(x => x.color === color);

    const el = document.createElement("div");
    el.className = "player-chip";

    el.innerHTML = `
      <span class="p-name">
        <i class="color-dot" style="background:${colorHex(color)}"></i>
        ${p ? escapeHtml(p.name) : "অপেক্ষায়"}
      </span>
      <span class="p-state">${p ? (p.online ? "●" : "○") : ""}</span>
    `;

    box.append(el);
  });
}

// Game UI
function renderGame() {
  renderPlayers();
  drawBoard();

  const order = gameData.turnOrder || [];
  const current = order[gameData.turn || 0];
  const p = gameData.players?.[current];

  const mine = current === uid && gameData.status === "playing";

  $("turnText").textContent =
    gameData.status === "playing"
      ? (p ? `${p.name} (${LABELS[p.color]})-এর পালা` : "")
      : "খেলা শুরুর অপেক্ষায়";

  $("turnDot").style.background = p
    ? colorHex(p.color)
    : "#42d99a";

  $("rollDice").disabled = !mine || gameData.dice !== null;

  $("diceFace").textContent = gameData.dice || "🎲";

  $("startGame").classList.toggle(
    "hidden",
    !(gameData.host === uid &&
      gameData.status === "waiting" &&
      order.length >= 2)
  );

  $("gameMessage").textContent =
    gameData.status === "finished"
      ? `${gameData.winnerName} জিতেছে! 🎉`
      : gameData.status === "playing"
        ? (gameData.dice !== null
            ? "ঘুঁটি বেছে নাও।"
            : "তোমার পালা হলে ডাইস রোল করো।")
        : "কমপক্ষে ২ জন হলে Host খেলা শুরু করতে পারবে।";
}

// Board
function drawBoard() {
  const board = $("board");
  board.innerHTML = "";

  const cells = {};

  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < 15; x++) {
      const d = document.createElement("div");

      d.className = "cell";
      d.style.gridRow = y + 1;
      d.style.gridColumn = x + 1;

      board.append(d);
      cells[`${y},${x}`] = d;
    }
  }

  TRACK.forEach(([y, x], i) => {
    const c = cells[`${y},${x}`];

    c.classList.add("track");

    if ([0, 13, 26, 39].includes(i)) {
      c.classList.add(COLORS[[0,13,26,39].indexOf(i)]);
    }

    if (SAFE.includes(i)) c.classList.add("safe");
  });

  Object.entries(LANES).forEach(([color, coords]) => {
    coords.forEach(([y, x]) => {
      cells[`${y},${x}`].classList.add(color);
    });
  });

  Object.entries(YARDS).forEach(([color, coords]) => {
    const yard = document.createElement("div");
    yard.className = `yard ${color}`;

    coords.forEach(() => {
      const slot = document.createElement("div");
      slot.className = "yard-slot";
      yard.append(slot);
    });

    board.append(yard);
  });

  const center = document.createElement("div");
  center.className = "home-center";
  board.append(center);

  const players = gameData.players || {};
  const tokens = gameData.game?.tokens || {};

  Object.entries(players).forEach(([playerId, player]) => {
    const positions = tokens[playerId] || [-1, -1, -1, -1];

    positions.forEach((step, index) => {
      let target;

      if (step < 0) {
        target = YARDS[player.color][index];
      } else if (step <= 50) {
        target = TRACK[(STARTS[player.color] + step) % 52];
      } else if (step <= 56) {
        target = LANES[player.color][step - 51];
      } else {
        return;
      }

      const cell = cells[`${target[0]},${target[1]}`];
      if (!cell) return;

      const b = document.createElement("button");

      b.className = `token ${player.color}`;
      b.textContent = index + 1;

      const canMove =
        playerId === uid &&
        gameData.turnOrder?.[gameData.turn] === uid &&
        gameData.dice !== null &&
        validMove(step, gameData.dice);

      b.disabled = !canMove;

      if (canMove) {
        b.classList.add("selectable");
        b.onclick = () => moveToken(index);
      }

      cell.append(b);
    });
  });
}

function validMove(step, dice) {
  return step < 57 &&
    (step === -1 ? dice === 6 : step + dice <= 57);
}

// Start Game
$("startGame").onclick = async () => {
  if (!gameData || gameData.host !== uid) return;

  const order = gameData.turnOrder || [];

  if (order.length < 2) return;

  const tokens = {};

  order.forEach(id => {
    tokens[id] = [-1, -1, -1, -1];
  });

  try {
    await update(roomRef(), {
      status: "playing",
      turn: 0,
      dice: null,
      game: { tokens },
      winnerName: null
    });
  } catch (e) {
    toast("Game Start Error: " + e.message);
  }
};

// Roll Dice
$("rollDice").onclick = async () => {
  if (
    !gameData ||
    gameData.turnOrder?.[gameData.turn] !== uid ||
    gameData.dice !== null
  ) return;

  const n = Math.floor(Math.random() * 6) + 1;

  try {
    const result = await runTransaction(roomRef(), room => {
      if (
        !room ||
        room.status !== "playing" ||
        room.turnOrder[room.turn] !== uid ||
        room.dice !== null
      ) return;

      room.dice = n;
      return room;
    });

    if (result.committed && n === 6) {
      toast("৬ পড়েছে!");
    }
  } catch (e) {
    toast("Dice Error: " + e.message);
  }
};

// Move Token
async function moveToken(index) {
  const dice = gameData.dice;

  if (
    !gameData ||
    gameData.turnOrder[gameData.turn] !== uid ||
    dice === null
  ) return;

  try {
    const result = await runTransaction(roomRef(), room => {
      if (
        !room ||
        room.status !== "playing" ||
        room.turnOrder[room.turn] !== uid ||
        room.dice !== dice
      ) return;

      const tokens = room.game.tokens;
      const positions = tokens[uid].slice();
      const old = positions[index];

      if (!validMove(old, dice)) return;

      const next = old === -1 ? 0 : old + dice;

      positions[index] = next;
      tokens[uid] = positions;

      let captured = false;

      if (next <= 50) {
        const global = (STARTS[room.players[uid].color] + next) % 52;

        if (!SAFE.includes(global)) {
          room.turnOrder.forEach(pid => {
            if (pid === uid) return;

            const otherColor = room.players[pid].color;

            tokens[pid].forEach((pos, i) => {
              if (
                pos >= 0 &&
                pos <= 50 &&
                (STARTS[otherColor] + pos) % 52 === global
              ) {
                tokens[pid][i] = -1;
                captured = true;
              }
            });
          });
        }
      }

      const won = positions.every(x => x === 57);

      room.dice = null;

      if (won) {
        room.status = "finished";
        room.winnerName = room.players[uid].name;
      } else if (dice !== 6 && !captured) {
        room.turn = (room.turn + 1) % room.turnOrder.length;
      }

      return room;
    });

    if (!result.committed) {
      toast("চালটি সম্পন্ন হয়নি।");
    }
  } catch (e) {
    toast("Move Error: " + e.message);
  }
}

// Chat
$("chatForm").onsubmit = async e => {
  e.preventDefault();

  const message = $("chatInput").value.trim();

  if (!message || !roomCode) return;

  $("chatInput").value = "";

  try {
    await push(
      ref(db, `rooms/${roomCode}/messages`),
      {
        uid,
        name: myName,
        text: message,
        at: serverTimestamp()
      }
    );
  } catch (e) {
    toast("Chat Error: " + e.message);
  }
};

// Emoji Buttons
document.querySelectorAll(".quick-emojis button").forEach(b => {
  b.onclick = () => {
    const input = $("chatInput");

    input.value += (input.value ? " " : "") + b.textContent;
    input.focus();
  };
});

// Render Chat
function renderChat(messages) {
  const box = $("chatMessages");

  const entries = Object.entries(messages)
    .sort((a, b) => (a[1].at || 0) - (b[1].at || 0))
    .slice(-100);

  box.innerHTML = entries.map(([id, m]) => `
    <div class="msg ${m.uid === uid ? "mine" : ""}">
      <b>${escapeHtml(m.name || "Player")}</b>
      <p>${escapeHtml(m.text || "")}</p>
      <time>
        ${m.at
          ? new Date(m.at).toLocaleTimeString("bn-BD", {
              hour: "2-digit",
              minute: "2-digit"
            })
          : ""}
      </time>
    </div>
  `).join("");

  box.scrollTop = box.scrollHeight;
}

// Copy Room Code
$("copyRoom").onclick = async () => {
  try {
    await navigator.clipboard.writeText(roomCode);
    toast("Room Code কপি হয়েছে!");
  } catch {
    toast("Room Code: " + roomCode);
  }
};

// Leave Room
$("leaveRoom").onclick = leaveRoom;

async function leaveRoom() {
  const oldCode = roomCode;

  if (oldCode && uid) {
    try {
      await update(
        ref(db, `rooms/${oldCode}/players/${uid}`),
        { online: false }
      );
    } catch (e) {
      console.error(e);
    }
  }

  if (unsubRoom) unsubRoom();
  if (unsubChat) unsubChat();

  unsubRoom = null;
  unsubChat = null;

  roomCode = "";
  gameData = null;

  showLobby();
}

// Start
boot();
