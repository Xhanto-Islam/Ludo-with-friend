// Firebase Console থেকে নিজের config বসাও। সেটআপের ধাপ README.md-এ আছে।
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, get, set, update, onValue, push, runTransaction, serverTimestamp, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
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
const COLORS = ["red","green","yellow","blue"];
const LABELS = {red:"লাল",green:"সবুজ",yellow:"হলুদ",blue:"নীল"};
const STARTS = {red:0,green:13,yellow:26,blue:39};
const TRACK = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[7,1]];
const LANES = {
 red:[[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
 green:[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
 yellow:[[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
 blue:[[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
};
const YARDS = {red:[[1,1],[1,4],[4,1],[4,4]],green:[[1,10],[1,13],[4,10],[4,13]],yellow:[[10,10],[10,13],[13,10],[13,13]],blue:[[10,1],[10,4],[13,1],[13,4]]};
let app, auth, db, uid, myName="", roomCode="", gameData=null, unsubRoom=null, unsubChat=null, pendingRoll=null;
const roomRef = () => ref(db,`rooms/${roomCode}`);
const say = (id,msg) => $(id).textContent=msg;
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function setStatus(msg){say("lobbyStatus",msg)}
function showGame(){ $("lobby").classList.add("hidden"); $("game").classList.remove("hidden"); }
function showLobby(){ $("game").classList.add("hidden"); $("lobby").classList.remove("hidden"); }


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

    $("createRoom").disabled = true;
    $("showJoin").disabled = true;
  }
}

$("showJoin").onclick=()=>{$("joinArea").classList.toggle("hidden");};
$("createRoom").onclick=async()=>{
  if(!uid)return setStatus("");
  myName=$("playerName").value.trim().slice(0,18); if(!myName)return setStatus("আগে  নাম লেখ ");
  const code=Math.random().toString(36).slice(2,8).toUpperCase();
  const room={createdAt:Date.now(),status:"waiting",host:uid,players:{[uid]:{name:myName,color:"red",joinedAt:Date.now(),online:true}},turn:0,turnOrder:[uid],dice:null,game:null};
  try{await set(ref(db,`rooms/${code}`),room);await enterRoom(code);}catch(e){setStatus("আবার শুরু কর: "+e.message);}
};

$("joinRoom").onclick = async () => {
  if (!uid) {
    setStatus("Firebase Login হয়নি। পেজ Reload করো।");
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

    // প্রথমে Room আছে কি না পরীক্ষা
    const check = await get(r);

    if (!check.exists()) {
      throw new Error("ROOM_NOT_FOUND: এই কোডের Room নেই।");
    }

    const roomData = check.val();

    if (roomData.status !== "waiting") {
      throw new Error("GAME_ALREADY_STARTED");
    }

    // Room-এ প্রবেশ
    const result = await runTransaction(r, room => {
      if (room === null) {
  console.log("ROOM DATA NULL");
  return;
      }

      room.players = room.players || {};

      if (room.players[uid]) {
        room.players[uid].online = true;
        return room;
      }

      const ids = Object.keys(room.players);

      if (ids.length >= 4) return;
      if (room.status !== "waiting") return;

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

      room.turnOrder = [...(room.turnOrder || []), uid];

      return room;
    }, { applyLocally: false });

    if (!result.committed) {
      const latest = await get(r);
      const data = latest.val();

      if (!data) throw new Error("ROOM_NOT_FOUND");

      if (Object.keys(data.players || {}).length >= 4) {
        throw new Error("ROOM_FULL");
      }

      if (data.status !== "waiting") {
        throw new Error("GAME_ALREADY_STARTED");
      }

      throw new Error("JOIN_TRANSACTION_FAILED");
    }

    await enterRoom(code);
    setStatus("Room-এ প্রবেশ সফল!");

  } catch (e) {
  console.error("JOIN ERROR:", e);
  setStatus("ERROR: " + e.code + " | " + e.message);
  }

    setStatus("Join Error: " + (e.code || "") + " " + e.message);
  }
};


async function enterRoom(code){
  roomCode=code;showGame();say("roomLabel",code);$("chatMessages").innerHTML="";
  const presence=ref(db,`rooms/${code}/players/${uid}/online`);
  await set(presence,true);onDisconnect(presence).set(false);
  if(unsubRoom)unsubRoom();if(unsubChat)unsubChat();
  unsubRoom=onValue(roomRef(),snap=>{gameData=snap.val();if(!gameData){toast(" বঙ্গবল্টু মরে নাই");return leaveRoom();}renderGame();});
  unsubChat=onValue(ref(db,`rooms/${code}/messages`),snap=>renderChat(snap.val()||{}));
}
function renderPlayers(){
  const box=$("players");box.innerHTML="";
  const players=gameData.players||{};
  COLORS.forEach(color=>{
    const p=Object.values(players).find(x=>x.color===color);const el=document.createElement("div");el.className="player-chip";
    el.innerHTML=`<span class="p-name"><i class="color-dot" style="background:${colorHex(color)}"></i>${p?escapeHtml(p.name):"নাই"}</span><span class="p-state">${p?(p.online?"●":"○"):""}</span>`;
    box.append(el);
  });
}
function colorHex(c){return {red:"#e83e4c",green:"#109c68",yellow:"#d99a0b",blue:"#2878db"}[c]}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderGame(){
  renderPlayers();drawBoard();
  const order=gameData.turnOrder||[],current=order[gameData.turn||0],p=gameData.players?.[current];
  const mine=current===uid&&gameData.status==="playing";
  $("turnText").textContent=gameData.status==="playing"?(p?`${p.name} (${LABELS[p.color]})- দে টোকা`:""):"দম ধর শুরু হোক";
  $("turnDot").style.background=p?colorHex(p.color):"#42d99a";
  $("rollDice").disabled=!mine||gameData.dice!==null;
  $("diceFace").textContent=gameData.dice||"🎲";
  $("startGame").classList.toggle("hidden",!(gameData.host===uid&&gameData.status==="waiting"&&order.length>=2));
  $("gameMessage").textContent=gameData.status==="finished"?(gameData.winnerName+" জিতেছে! 🎉"):gameData.status==="playing"?(gameData.dice!==null?"ডাইসের সংখ্যার সঙ্গে মেলে এমন ঘুঁটি বেছে নাও।":"তোমার পালা হলে ডাইস রোল করো।"):"কমপক্ষে ২ জন খেলোয়াড় হলে হোস্ট খেলা শুরু করতে পারবে।";
}
function drawBoard(){
  const board=$("board");board.innerHTML="";
  const cells={};for(let y=0;y<15;y++)for(let x=0;x<15;x++){const d=document.createElement("div");d.className="cell";d.style.gridRow=y+1;d.style.gridColumn=x+1;board.append(d);cells[`${y},${x}`]=d;}
  TRACK.forEach(([y,x],i)=>{const c=cells[`${y},${x}`];c.classList.add("track");if([0,13,26,39].includes(i))c.classList.add(COLORS[[0,13,26,39].indexOf(i)]);if([0,8,13,21,26,34,39,47].includes(i))c.classList.add("safe");});
  Object.entries(LANES).forEach(([color,coords])=>coords.forEach(([y,x])=>cells[`${y},${x}`].classList.add(color)));
  Object.entries(YARDS).forEach(([color,coords])=>{const yard=document.createElement("div");yard.className=`yard ${color}`;coords.forEach(()=>{const slot=document.createElement("div");slot.className="yard-slot";yard.append(slot)});board.append(yard);});
  const center=document.createElement("div");center.className="home-center";board.append(center);
  const players=gameData.players||{},tokens=gameData.game?.tokens||{};
  Object.entries(players).forEach(([playerId,player])=>{
    const positions=tokens[playerId]||[-1,-1,-1,-1];
    positions.forEach((step,index)=>{
      let target;
      if(step<0)target=YARDS[player.color][index];
      else if(step<=50)target=TRACK[(STARTS[player.color]+step)%52];
      else if(step<=56)target=LANES[player.color][step-51];
      else return;
      const cell=cells[`${target[0]},${target[1]}`];if(!cell)return;
      const b=document.createElement("button");b.className=`token ${player.color}`;b.textContent=index+1;b.title=`${player.name} - ঘুঁটি ${index+1}`;
      const canMove=playerId===uid&&gameData.turnOrder?.[gameData.turn]===uid&&gameData.dice!==null&&validMove(step,gameData.dice);
      if(canMove){b.classList.add("selectable");b.onclick=()=>moveToken(index);}
      else b.disabled=true;
      cell.append(b);
    });
  });
}
function validMove(step,dice){return step<57&&(step===-1?dice===6:step+dice<=57);}
$("startGame").onclick=async()=>{
  const order=gameData.turnOrder||[];if(order.length<2)return;
  const tokens={};order.forEach(id=>tokens[id]=[-1,-1,-1,-1]);
  await update(roomRef(),{status:"playing",turn:0,dice:null,game:{tokens},winnerName:null});
};
$("rollDice").onclick=async()=>{
  if(!gameData||gameData.turnOrder?.[gameData.turn]!==uid||gameData.dice!==null)return;
  const n=Math.floor(Math.random()*6)+1;
  const result=await runTransaction(roomRef(),room=>{
    if(!room||room.status!=="playing"||room.turnOrder[room.turn]!==uid||room.dice!==null)return;
    room.dice=n;return room;
  });
  if(result.committed){if(n===6)toast("৬ পড়েছে! আবার ডাইস পাবে ঘুঁটি চালানোর পর।");}
};
async function moveToken(index){
  const order=gameData.turnOrder,current=order[gameData.turn],dice=gameData.dice;
  if(current!==uid||dice===null)return;
  let captured=false,won=false;
  const result=await runTransaction(roomRef(),room=>{
    if(!room||room.turnOrder[room.turn]!==uid||room.dice!==dice)return;
    const tokens=room.game.tokens,positions=tokens[uid].slice(),old=positions[index];
    if(!validMove(old,dice))return;
    const next=old===-1?0:old+dice;positions[index]=next;tokens[uid]=positions;
    if(next<=50){
      const global=(STARTS[room.players[uid].color]+next)%52;
      if(![0,8,13,21,26,34,39,47].includes(global)){
        room.turnOrder.forEach(pid=>{if(pid===uid)return;const otherColor=room.players[pid].color;tokens[pid].forEach((pos,i)=>{if(pos>=0&&pos<=50&&(STARTS[otherColor]+pos)%52===global){tokens[pid][i]=-1;captured=true;}});});
      }
    }
    won=positions.every(x=>x===57);
    room.dice=null;
    if(won){room.status="finished";room.winnerName=room.players[uid].name;}
    else if(dice!==6&&!captured)room.turn=(room.turn+1)%room.turnOrder.length;
    return room;
  });
  if(!result.committed)toast("বালের গেম বানাইছে");
  else if(won)toast("অভিনন্দন তুমি গু পেয়েছো🎉");
  else if(captured)toast("মারা খাও");
}
$("chatForm").onsubmit=async e=>{
  e.preventDefault();const message=$("chatInput").value.trim();if(!message||!roomCode)return;
  $("chatInput").value="";
  await push(ref(db,`rooms/${roomCode}/messages`),{uid,name:myName,text:message,at:serverTimestamp()});
};
document.querySelectorAll(".quick-emojis button").forEach(b=>b.onclick=()=>{$("chatInput").value+=$( "chatInput").value?` ${b.textContent}`:b.textContent;$("chatInput").focus();});
function renderChat(messages){
  const box=$("chatMessages");const entries=Object.entries(messages).sort((a,b)=>(a[1].at||0)-(b[1].at||0)).slice(-100);
  box.innerHTML=entries.map(([id,m])=>`<div class="msg ${m.uid===uid?"mine":""}"><b>${escapeHtml(m.name||"লেওরা")}</b><p>${escapeHtml(m.text||"")}</p><time>${m.at?new Date(m.at).toLocaleTimeString("bn-BD",{hour:"2-digit",minute:"2-digit"}):""}</time></div>`).join("");
  box.scrollTop=box.scrollHeight;
}
$("copyRoom").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);toast("Room Code");}catch{toast("রুম কোড: "+roomCode)}};
$("leaveRoom").onclick=leaveRoom;
async function leaveRoom(){
  if(roomCode&&uid){try{await update(ref(db,`rooms/${roomCode}/players/${uid}`),{online:false});}catch{}}
  if(unsubRoom)unsubRoom();if(unsubChat)unsubChat();roomCode="";gameData=null;showLobby();
}
boot();
