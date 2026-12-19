(async()=>{

/* SALAH SAMBUNG v0.4 — manual story engine; no database, server, AI/API or network.
   Session learning lives only in memory and disappears when this page is reloaded. */
const $=s=>document.querySelector(s);

/* Two intentionally different sound spaces:
   - outside chat: incoming notification chime
   - inside chat: soft, short incoming bubble sound
   Audio is synthesized locally; no audio files or network requests. */
let audioCtx=null,audioReady=false,notifPlayed=false,chatSoundPending=false;
function unlockAudio(){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return false;
    if(!audioCtx)audioCtx=new Ctx();
    if(audioCtx.state==="suspended"){
      audioCtx.resume().then(()=>{
        audioReady=audioCtx.state==="running";
        if(audioReady && notificationPending && !notificationPlayed){
          notificationPending=false;notificationPlayed=true;playNotification();
        }
      }).catch(()=>{});
    }
    audioReady=audioCtx.state==="running";
    return audioReady;
  }catch(e){return false;}
}
function tone(freq,start,duration,gain,shape="sine"){
  if(!audioCtx||!audioReady)return;
  const osc=audioCtx.createOscillator(),vol=audioCtx.createGain();
  osc.type=shape;osc.frequency.setValueAtTime(freq,audioCtx.currentTime+start);
  vol.gain.setValueAtTime(0.0001,audioCtx.currentTime+start);
  vol.gain.exponentialRampToValueAtTime(gain,audioCtx.currentTime+start+.012);
  vol.gain.exponentialRampToValueAtTime(0.0001,audioCtx.currentTime+start+duration);
  osc.connect(vol);vol.connect(audioCtx.destination);
  osc.start(audioCtx.currentTime+start);osc.stop(audioCtx.currentTime+start+duration+.02);
}
function playNotification(){
  if(!audioReady)return;
  // A clear two-note phone notification, heard before entering the chat.
  tone(740,0,.16,.75,"sine");tone(988,.19,.22,.75,"sine");
}
function playIncomingBubble(){
  if(!audioReady){chatSoundPending=true;return;}
  chatSoundPending=false;
  // A quieter, rounded glass-like tick for each incoming chat bubble.
  tone(620,0,.075,.75,"triangle");tone(830,.045,.09,.75,"sine");
}
function playOutgoingBubble(){
  if(!audioReady)return;
  // Slightly lower and shorter acknowledgement for the player's own message.
  tone(440,0,.055,.018,"triangle");
}

let notificationPending=false,notificationPlayed=false;
function armAudioUnlock(){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return;
    if(!audioCtx)audioCtx=new Ctx();
    const resume=audioCtx.state==="suspended"?audioCtx.resume():Promise.resolve();
    Promise.resolve(resume).then(()=>{
      audioReady=audioCtx.state==="running";
      if(audioReady && notificationPending && !notificationPlayed){
        notificationPending=false;
        notificationPlayed=true;
        playNotification();
      }
      if(audioReady && chatSoundPending)playIncomingBubble();
    }).catch(()=>{});
  }catch(e){}
}
["pointerdown","touchstart","keydown"].forEach(evt=>{
  window.addEventListener(evt,armAudioUnlock,{capture:true,passive:true});
});

const CHARACTER_AVATAR="assets/photos/00_profile.jpg";
const CHARACTER_AVATAR_FULL="assets/photos/00_profile_full.jpg";
const SAVE_KEY="salahSambungGameSave_v1";
const state={turn:0,words:new Map(),links:new Map(),topics:new Map(),recent:[],lastTopic:"",mood:"neutral",chemistry:0,trust:0,comfort:0,relationshipScore:0,relationshipStartedAt:0,relationshipActiveMs:0,lastPlayerActivityAt:0,relationshipLastSyncAt:0,stage:0,playerName:"",playerProfile:{hobby:"",music:"",food:"",film:"",routine:""},profileAsked:new Set(),lastProfileQuestion:"",revealed:new Set()};
const bankData=await (await fetch("bank.json?v=0.8.18-chat-abbreviations")).json();
const CHARACTER_PHOTOS=(bankData.photoFiles||[]).map(name=>"assets/photos/"+name); const SPECIAL_PHOTO_INDEX=CHARACTER_PHOTOS.length-1;
const photoStamps=[];
const PHOTO_CAPTIONS=bankData.photoCaptions||[];
const story=bankData.story;
const smallTalkBanks=bankData.smallTalkBanks;
const acquaintanceBank=bankData.acquaintanceBank;
const flirtBank=bankData.flirtBank;
const slangLexicon=bankData.slangLexicon;
const timeContextPolicy=bankData.timeContextPolicy;
const timeAwareConversationBank=bankData.timeAwareConversationBank; const intentBank=bankData.intentBank; const levelProgressionBank=bankData.levelProgressionBank;

const rules=[
  [/^(boleh|iya boleh|boleh aja|silakan|tanya aja|tanya saja|apa|memangnya apa)[.! ]*$/,"consent",["Aku mau tanya sesuatu yang agak random. Kamu percaya nggak kalau pertemuan yang nggak disengaja kadang bisa berarti?","Kamu pernah nggak ingin menghubungi seseorang, tapi akhirnya mengurungkan niat karena takut mengganggu?","Menurutmu, kenapa ada orang yang justru lebih mudah bicara saat malam?"]],
  [/\b(siapa kamu|kamu siapa|nama kamu|namamu|ini siapa)\b/,"identity",["Untuk sekarang, anggap saja aku orang yang salah menekan nomor. Nama bisa belakangan, ya?","Aku belum tahu harus memperkenalkan diri sebagai siapa ke orang yang baru kukenal lewat salah sambung.","Kalau aku kasih nama sekarang, rasanya malah seperti mengarang identitas. Haha."]],
  [/\b(kamu cari siapa|cari siapa|siapa yang kamu cari|orang yang kamu cari)\b/,"searched",["Seseorang yang dulu cukup dekat denganku. Aku belum yakin siap cerita lebih jauh.","Orang dari masa lalu. Ada hal yang belum selesai, tapi aku belum tahu harus mulai dari mana."]],
  [/\b(kenapa|mengapa).{0,35}(chat|hubungi|telepon|nomor|pesan)|\b(kenapa salah nomor|kok bisa salah nomor)\b/,"why",["Aku tadinya mau menghubungi seseorang. Nomor ini yang kupikir benar.","Awalnya memang salah nomor. Tapi sekarang aku jadi penasaran sama orang di seberang sana."]],
  [/\b(kamu tinggal|kamu dari|lokasi kamu|di mana kamu|dimana kamu|alamat)\b/,"location",["Aku di tempat yang cukup biasa saja. Nggak ada yang menarik untuk diceritakan dari sini. Kamu sendiri?","Masih di kota yang sama dengan banyak orang yang belum tidur. Kamu di mana?"]],
  [/\b(kamu (cowok|cewek|laki|perempuan)|jenis kelamin)\b/,"gender",["Hahaha, penasaran juga kamu. Menurutmu dari cara aku mengetik, aku terdengar seperti apa?","Aku bisa jawab, tapi rasanya lucu kalau kita mulai saling menebak dulu."]],
  [/\b(terima kasih|makasih|thanks|thank you)\b/,"thanks",["Sama-sama. Ternyata salah sambung malam ini nggak sepenuhnya buruk.","Nggak perlu sungkan. Aku juga berterima kasih kamu masih membalas."]],
  [/\b(wkwk|haha|hahaha|lol|lucu|bercanda|ngakak)\b/,"joke",["Hahaha. Setidaknya salah sambung kali ini ada gunanya.","Oke, aku ikut ketawa. Ternyata obrolan ini nggak seserius yang kukira."]],
  [/\b(aku tidur|mau tidur|selamat malam|dadah|bye|sampai nanti|sampai besok)\b/,"bye",["Oh, iya. Istirahat yang cukup, ya. Terima kasih sudah menemani sebentar.","Selamat malam. Semoga besok ada hal kecil yang bikin harimu lebih ringan."]],
  [/\b(bohong|penipu|scam|aneh|ngaco|nggak masuk akal)\b/,"skeptic",["Wajar kalau kamu curiga. Kita memang belum saling kenal.","Kalau aku di posisimu, mungkin aku juga akan berpikir begitu. Aku nggak bisa memaksamu percaya."]]
];
const stop=new Set("aku kamu dia mereka kita kami ini itu dan atau yang di ke dari untuk dengan kalau ketika karena tapi jadi aja ya sih deh dong kan kok apa siapa bagaimana kenapa dimana kapan pernah sedang lagi sudah belum masih bukan tidak iya nggak enggak ga nya tuh lah pun".split(" "));
function norm(s){return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}\s'-]/gu," ").replace(/\s+/g," ").trim();}
// Pahami singkatan dari bank.json tanpa mengubah teks asli yang tampil di chat.
// Makna ditambahkan sebagai konteks analisis; kata asli tetap dipertahankan.
const chatAbbreviationEntries=Object.entries(slangLexicon?.chatAbbreviations||{})
  .filter(([term,meaning])=>term && meaning && term !== "p" && !/^kosakata percakapan level\s+/i.test(String(meaning)))
  .sort((a,b)=>b[0].length-a[0].length);
function understandText(s){
  const original=norm(String(s||""));
  if(!original || !chatAbbreviationEntries.length)return original;
  const meanings=[];
  for(const [term,meaning] of chatAbbreviationEntries){
    const key=norm(term);
    if(!key)continue;
    // Cocokkan sebagai frasa utuh agar singkatan tidak memicu bagian dari kata lain.
    const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\s+/g,"\\s+");
    const re=new RegExp("(^|\\s)"+escaped+"(?=$|\\s)","i");
    if(re.test(original))meanings.push(String(meaning));
  }
  return meanings.length?norm(original+" "+meanings.join(" ")):original;
}
function tokens(s){return norm(s).split(" ").filter(w=>w.length>2&&!stop.has(w));}
function pick(arr,key){let fresh=arr.filter(x=>!state.recent.includes(key+"|"+x));let v=(fresh.length?fresh:arr)[Math.floor(Math.random()*(fresh.length?fresh:arr).length)];state.recent.push(key+"|"+v);if(state.recent.length>30)state.recent.shift();return v;}
function topicsFor(ws){return Object.entries(story.topics).filter(([k,t])=>ws.some(w=>t.w.includes(w))).map(([k])=>k);}
function learn(text){
  const ws=tokens(understandText(text)),topics=topicsFor(ws);state.turn++;
  ws.forEach(w=>state.words.set(w,(state.words.get(w)||0)+1));
  ws.forEach((a,i)=>{if(!state.links.has(a))state.links.set(a,new Map());for(let j=Math.max(0,i-3);j<=Math.min(ws.length-1,i+3);j++){if(i!==j){let m=state.links.get(a),b=ws[j];m.set(b,(m.get(b)||0)+1);}}});
  topics.forEach(t=>state.topics.set(t,(state.topics.get(t)||0)+1));
  // Nama pemain hanya ditetapkan oleh detektor nama tervalidasi di respondCore().
  // Generic word learning tidak boleh mengubah identitas pemain.
  if(text.length>12)state.relationshipScore++;
  if(/\?/.test(text))state.relationshipScore++;
  if(text.length>35)state.comfort++;
  if(/\b(aku|saya|gue|gua)\b/.test(understandText(text))&&text.length>35){state.trust++;state.relationshipScore++;}
  if(topics.length){state.chemistry++;state.relationshipScore++;}
  if(/\b(sedih|kecewa|takut|cemas|capek|lelah|kesepian|sendiri|rindu|kangen|curhat|jujur)\b/.test(understandText(text)))state.relationshipScore+=2;
  if(/\b(sedih|kecewa|takut|cemas|capek|lelah|kesepian|sendiri|rindu|kangen)\b/.test(understandText(text)))state.mood="vulnerable";
  else if(/\b(haha|wkwk|lucu|seru|tertawa)\b/.test(understandText(text)))state.mood="playful";
  updateContactIdentity();
  return {ws,topics};
}

const playerDiscoveryQuestions = [
  {key:"hobby", bankKey:"hobbies", question:"Kalau lagi punya waktu luang, biasanya kamu paling suka ngapain?", follow:"Oh, menarik. Aku suka dengar cerita tentang hal yang bikin seseorang semangat."},
  {key:"music", bankKey:"music", question:"Kalau soal musik, kamu biasanya suka genre atau penyanyi siapa?", follow:"Aku jadi punya gambaran sedikit tentang selera musikmu."},
  {key:"food", bankKey:"food_drink", question:"Kalau makanan, ada yang jadi favorit atau selalu kamu cari?", follow:"Hehe, sepertinya aku mulai tahu cara menyenangkan kamu."},
  {key:"film", bankKey:"movies_series", question:"Kamu lebih suka film atau series? Genre apa yang paling kamu nikmati?", follow:"Menarik juga. Selera tontonan kadang bisa cerita banyak tentang seseorang."},
  {key:"routine", bankKey:"daily_routine", question:"Hari-harimu biasanya lebih sering sibuk kerja, kuliah, atau ada kegiatan lain?", follow:"Makasih sudah cerita. Aku jadi lebih kenal sedikit sama keseharianmu."}
];
function askNextPlayerDiscovery(){
  const next=playerDiscoveryQuestions.find(q=>!state.profileAsked.has(q.key));
  if(!next)return "Sekarang gantian kamu yang boleh tanya apa saja tentang aku. Jangan sungkan, ya. 😊";
  state.profileAsked.add(next.key);
  state.lastProfileQuestion=next.key;
  const name=state.playerName?state.playerName+", ":"";
  const bankQuestions=acquaintanceBank.questions[next.bankKey]||[];
  const question=bankQuestions.length?pick(bankQuestions,"discovery-"+next.key):next.question;
  return name+question;
}
function recordPlayerDiscovery(text){
  const key=state.lastProfileQuestion;
  if(!key)return "";
  const clean=String(text||"").trim();
  if(clean.length<2)return "";
  state.playerProfile[key]=clean;
  state.lastProfileQuestion="";
  const transition=playerDiscoveryQuestions.find(q=>q.key===key)?.follow||"";
  return transition || "Makasih sudah cerita. Aku senang jadi tahu sedikit tentang kamu. 😊";
}
function playerNameCall(){
  return state.playerName ? state.playerName : "kamu";
}

function revealBeat(){
  const b=story.beats.find(x=>state.turn>=x.at&&!state.revealed.has(x.key));
  if(!b)return "";
  state.revealed.add(b.key);return b.text+" "+b.ask;
}

let papCount=0,characterNamed=false,rainaKnown=false,blocked=false,rudeCount=0;
const sentPhotoIndices=[];
// Monetization access is intentionally session-only and never added to the story save.
const paymentSessionUnlocks=new Set();
// Cloudflare Worker endpoint. Set this to the deployed Worker URL.
const PAYMENT_WORKER_URL="https://salah-sambung-payment.babyhueysend.workers.dev";
const PAYMENT_SESSION_ID=(()=>{try{return crypto.randomUUID();}catch(e){return "ss-"+Date.now()+"-"+Math.random().toString(36).slice(2);}})();
let pendingPaymentItem=null;
let currentViewerPhotoIndex=null;
// PAP cooldown: one photo per local calendar day, and the next one requires a higher heart level.
let papPending=false;
// Status PAP dan leveling disimpan terpisah. PAP memakai kalender WIB;
// leveling hanya mengakumulasi waktu selama 5 menit setelah aktivitas pemain.
let lastPapDate="",lastPapHeartLevel=-1,lastPapAt=0,firstPapAt=0;
let papQuotaDate="",papUsedToday=0,brownBonusUsed=false,revealedSpecialPhoto=false,forcedHeartLevel=0;
let pendingPapKind="",pendingPapSlot="";
const HEART_LEVEL_KEYS=["white","yellow","orange","brown","blue","purple","red"];
const HEART_LEVEL_SCORE=[0,5,9,13,16,19,22];
const LOVE_LEVEL_DURATION_MS=15*60*1000;
const LOVE_ACTIVE_WINDOW_MS=5*60*1000;

// Akumulasi maksimal 5 menit sejak pesan pemain terakhir.
// relationshipLastSyncAt mencatat bagian waktu yang sudah dikreditkan,
// sehingga autosave/interval tidak memperpanjang jendela aktivitas.
function syncLoveActivity(now=Date.now()){
  const lastActivity=Number(state.lastPlayerActivityAt)||0;
  if(lastActivity>0){
    const activeUntil=lastActivity+LOVE_ACTIVE_WINDOW_MS;
    const lastSync=Math.max(lastActivity,Number(state.relationshipLastSyncAt)||lastActivity);
    const creditUntil=Math.min(now,activeUntil);
    if(creditUntil>lastSync){
      state.relationshipActiveMs=Math.max(0,Number(state.relationshipActiveMs)||0)+(creditUntil-lastSync);
      state.relationshipLastSyncAt=creditUntil;
    }
    if(now>=activeUntil)state.lastPlayerActivityAt=0;
  }
  return Math.max(0,Number(state.relationshipActiveMs)||0);
}
function registerPlayerLoveActivity(now=Date.now()){
  syncLoveActivity(now);
  if(!state.relationshipStartedAt)state.relationshipStartedAt=now;
  state.lastPlayerActivityAt=now;
  state.relationshipLastSyncAt=now;
}
function currentHeartLevel(){
  if(forcedHeartLevel>=6)return 6;
  const elapsed=syncLoveActivity();
  return Math.min(6,Math.floor(elapsed/LOVE_LEVEL_DURATION_MS));
}
function currentHeartScore(){return HEART_LEVEL_SCORE[currentHeartLevel()];}
function levelDialogueBank(){
  return levelProgressionBank?.[HEART_LEVEL_KEYS[currentHeartLevel()]]||{};
}
function wibDateParts(date=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(date);
  return Object.fromEntries(parts.filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
}
function localDayKey(timestamp=Date.now()){
  const p=wibDateParts(new Date(timestamp));
  return p.year+"-"+p.month+"-"+p.day;
}
function wibHour(timestamp=Date.now()){return Number(wibDateParts(new Date(timestamp)).hour);}
function currentPapSlot(timestamp=Date.now()){
  const hour=wibHour(timestamp);
  if(hour>=17&&hour<19)return "maghrib";
  if(hour>=19&&hour<24)return "night";
  return "";
}
function ensurePapQuotaDay(today=localDayKey()){
  if(papQuotaDate!==today){papQuotaDate=today;papUsedToday=0;}
  // Batasi histori slot agar penyimpanan tidak terus membesar.
  Object.keys(papSlotUse).forEach(key=>{if(!key.startsWith(today+":"))delete papSlotUse[key];});
}
function papCooldownMessage(){
  const level=currentHeartLevel(),today=localDayKey(),slot=currentPapSlot();
  if(papPending)return "Hehe, sebentar ya… aku lagi siapin sesuatu. 🙈";
  if(papCount===0)return "";
  const bank=levelDialogueBank();
  const softReplies={
    early:"Hehe, kamu lagi penasaran sama aku, ya? Aku jadi salting. Cerita dulu dong, hari kamu gimana? 😊",
    orange:"Kamu tuh bikin aku geer. Tapi aku lagi pingin dengar cerita kamu dulu. Hari ini ada hal seru nggak?",
    brown:"Aku senang kamu masih penasaran. Eh, aku jadi kepikiran sesuatu… akhir-akhir ini apa yang paling bikin kamu bahagia?",
    blue:"Hehe, nanti aku kasih kejutan kecil. Sekarang temenin aku ngobrol sebentar, yuk. 🌙",
    purple:"Ih, kamu ini. Aku lebih suka kalau kamu kangen ngobrol sama aku, bukan cuma kangen lihat fotoku. 😉"
  };
  if(level===5)return softReplies.purple;
  if(level<2)return softReplies.early;
  ensurePapQuotaDay(today);
  if(level===2){
    if(firstPapAt&&today===localDayKey(firstPapAt))return softReplies.orange;
    if(papUsedToday>=1)return softReplies.orange;
    pendingPapKind="daily";pendingPapSlot="";return "";
  }
  if(level===3){
    if(!brownBonusUsed){pendingPapKind="brownBonus";pendingPapSlot="";return "";}
    if(papUsedToday>=1)return softReplies.brown;
    pendingPapKind="daily";pendingPapSlot="";return "";
  }
  if(level===4){
    if(!slot)return softReplies.blue;
    const slotKey=today+":"+slot;
    if(papUsedToday>=2||papSlotUse[slotKey])return pick(bank.responses?.length?bank.responses:[softReplies.blue],"blue-photo-soft-limit");
    pendingPapKind="blueSlot";pendingPapSlot=slot;return "";
  }
  if(level===6){pendingPapKind="red";pendingPapSlot="";return "";}
  return softReplies.early;
}
function updateContactIdentity(){
  const introNote=$(".intro");
  if(introNote)introNote.hidden=!!(characterNamed&&rainaKnown);
  if(blocked){
    $("#contactName").textContent="Unknown Number";
    const homeName=$("#whatsAppHome .wa-chat-name");
    if(homeName)homeName.textContent="Nomor tidak dikenal";
    return;
  }
  if(!characterNamed||!rainaKnown)return;
  const level=currentHeartLevel();
  const hearts=["🤍","💛","🧡","🤎","💙","💜","❤️"];
  const stages=["kenalan","mulai nyaman","semakin dekat","percaya","nyaman","terikat","jatuh cinta"];
  let heart=hearts[level],stage=stages[level];
  if(rudeCount===1){heart="🖤";stage="tersinggung";}
  if(rudeCount===2){heart="💔";stage="terluka";}
  const nameHTML=(papCount>0||rudeCount>0)
    ? 'Raina <span class="relationship-heart" aria-label="Kedekatan: '+stage+'">'+heart+'</span>'
    : 'Raina';
  $("#contactName").innerHTML=nameHTML;
  const homeName=$("#whatsAppHome .wa-chat-name");
  if(homeName)homeName.innerHTML=nameHTML;
}
function revealCharacterProfile(){
  characterNamed=true;
  const av=$(".avatar");av.textContent="";av.style.backgroundImage=`url("${CHARACTER_AVATAR}")`;av.style.backgroundSize="cover";av.style.backgroundPosition="center";av.style.border="1.5px solid rgba(160,218,255,.9)";av.style.boxShadow="0 0 18px rgba(90,174,255,.38)";av.setAttribute("aria-label","Foto profil Raina");
  $("#profileAvatar").src=CHARACTER_AVATAR;
  const homeAvatar=$("#whatsAppHome .wa-avatar");
  if(homeAvatar){
    homeAvatar.textContent="";
    homeAvatar.style.backgroundImage=`url("${CHARACTER_AVATAR}")`;
    homeAvatar.style.backgroundSize="cover";
    homeAvatar.style.backgroundPosition="center";
    homeAvatar.style.border="1px solid rgba(160,218,255,.9)";
    homeAvatar.setAttribute("aria-label","Foto profil Raina");
  }
  $("#profileBio").textContent="27 tahun · anak malam, penikmat kopi, musik random, dan obrolan yang awalnya nggak direncanakan. ♡";
  $("#presence").textContent="Raina · kontak tersimpan";
  updateContactIdentity();
}
function openProfile(){
  if(!blocked)return;
  $("#profileScreen").classList.add("active");
  $("#profileLastSeen").textContent="Terakhir aktif beberapa saat lalu";
  renderGallery();
}
function closeProfile(){
  $("#profileScreen").classList.remove("active");
  // After leaving the revealed profile, restore the unsaved-number appearance.
  const av=$(".avatar");
  av.textContent="?";av.style.backgroundImage="";av.style.backgroundSize="";
  av.style.backgroundPosition="";av.style.border="";av.style.boxShadow="";
  av.setAttribute("aria-label","Nomor tidak dikenal");
  const homeAvatar=$("#whatsAppHome .wa-avatar");
  if(homeAvatar){homeAvatar.textContent="?";homeAvatar.style.backgroundImage="";homeAvatar.style.backgroundSize="";homeAvatar.style.backgroundPosition="";homeAvatar.style.border="";}
  $("#profileAvatar").removeAttribute("src");
  $("#contactName").textContent="Unknown Number";
  const homeName=$("#whatsAppHome .wa-chat-name");
  if(homeName)homeName.textContent="Nomor tidak dikenal";
  $("#presence").textContent="Anda telah diblokir";
}
// Harga tiap foto reguler dibuat unik sebagai pembeda nominal transaksi.
// Urutan mengikuti CHARACTER_PHOTOS: 01_sore sampai 09_pagi.
// Foto yang tampil lebih revealing mendapat nominal lebih tinggi.
// Total seluruh 9 foto reguler tetap Rp15.000.
const REGULAR_PHOTO_PRICES=[1234,1987,1876,1456,1567,1765,1988,1999,1128];
function paymentFormatRupiah(value){return "Rp"+Number(value).toLocaleString("id-ID");}
function getOwnedPhotoIndices(){const owned=new Set([...sentPhotoIndices,...paymentSessionUnlocks]);if(!paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX))owned.delete(SPECIAL_PHOTO_INDEX);return owned;}
function getMissingRegularPhotoIndices(){const owned=getOwnedPhotoIndices();return CHARACTER_PHOTOS.map((_,i)=>i).filter(i=>i!==SPECIAL_PHOTO_INDEX&&!owned.has(i));}
function openPaymentOverlay(item){
  const layer=$("#paymentLayer");if(!layer)return;
  pendingPaymentItem=item;
  $("#paymentTitle").textContent=item.kind==="special"?"UNLOCK SPECIAL MOMENT":"UNLOCK FOTO RAINA";
  $("#paymentDescription").textContent=item.kind==="special"?"Buka momen spesial Raina.":"Buka foto Raina yang kamu pilih.";
  $("#paymentAmount").textContent=paymentFormatRupiah(item.price);
  $("#paymentProofInput").value="";$("#paymentUploadLabel").textContent="Pilih screenshot bukti pembayaran";
  $("#paymentStatus").textContent="Bukti pembayaran akan diperiksa sebelum foto dibuka.";
  $("#paymentCheckButton").disabled=true;layer.classList.add("active");
}
function closePaymentOverlay(){
  // Tutup pembayaran selalu kembali ke tampilan yang berada di belakangnya.
  // Jika pemain membatalkan Special Moment dari galeri, tetap tampilkan galeri;
  // jangan membuka Photo Viewer untuk foto yang belum dibeli.
  const layer=$("#paymentLayer");if(layer)layer.classList.remove("active");pendingPaymentItem=null;
}
function requestRegularPhotoPurchase(photoIndex){if(!Number.isInteger(photoIndex))return;const missing=getMissingRegularPhotoIndices();if(!missing.includes(photoIndex))return;openPaymentOverlay({kind:"regular",photoIndex,photoId:CHARACTER_PHOTOS[photoIndex].split("/").pop().replace(/\.[^.]+$/, ""),price:REGULAR_PHOTO_PRICES[photoIndex]||1666});}
function requestSpecialPhotoPurchase(){if(paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX)){showPhoto(SPECIAL_PHOTO_INDEX);return;}openPaymentOverlay({kind:"special",photoIndex:SPECIAL_PHOTO_INDEX,photoId:"99_special-moment",price:15000});}
window.openRainaPayment=(kind="regular",photoIndex)=>kind==="special"?requestSpecialPhotoPurchase():requestRegularPhotoPurchase(photoIndex);

function renderGallery(){
  const grid=$("#galleryGrid");grid.innerHTML="";
  CHARACTER_PHOTOS.forEach((src,photoIndex)=>{
    const isSpecial=photoIndex===SPECIAL_PHOTO_INDEX;
    const owned=isSpecial?paymentSessionUnlocks.has(photoIndex):getOwnedPhotoIndices().has(photoIndex);
    const card=document.createElement("button");card.type="button";card.className="gallery-photo"+(owned?" is-owned":" is-locked");
    card.setAttribute("aria-label",owned?"Buka foto Raina "+(photoIndex+1):"Unlock foto Raina "+(photoIndex+1));
    const image=document.createElement("img");image.src=src;image.alt=owned?"Foto Raina "+(photoIndex+1):"Foto Raina terkunci";
    if(!owned){image.classList.add("gallery-spoiler");image.loading="lazy";}
    card.append(image);
    if(!owned){const lock=document.createElement("span");lock.className="gallery-lock";lock.setAttribute("aria-hidden","true");lock.innerHTML='<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';card.append(lock);}
    card.addEventListener("click",()=>{
      if(owned)showPhoto(photoIndex);
      else if(isSpecial)requestSpecialPhotoPurchase();
      else requestRegularPhotoPurchase(photoIndex);
    });
    grid.append(card);
  });
  const ownedCount=CHARACTER_PHOTOS.filter((_,i)=>i===SPECIAL_PHOTO_INDEX?paymentSessionUnlocks.has(i):getOwnedPhotoIndices().has(i)).length;
  $("#galleryCount").textContent=ownedCount+"/"+CHARACTER_PHOTOS.length;
}
function showPhoto(i){
  if(i===SPECIAL_PHOTO_INDEX&&!paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX)){
    requestSpecialPhotoPurchase();return;
  }
  currentViewerPhotoIndex=i;
  $("#viewerImage").classList.remove("locked-preview");
  $("#viewerImage").src=CHARACTER_PHOTOS[i];
  $("#photoViewer").classList.add("active");
}
function showProfilePortrait(){
  currentViewerPhotoIndex=null;$("#viewerImage").classList.remove("locked-preview");
  $("#viewerImage").src=CHARACTER_AVATAR_FULL||CHARACTER_AVATAR;
  $("#photoViewer").classList.add("active");
}
function closePhoto(){$("#photoViewer").classList.remove("active");$("#viewerImage").classList.remove("locked-preview");currentViewerPhotoIndex=null;}
async function makeWatermarkedPhotoData(index){
  const [photoResponse, watermarkResponse]=await Promise.all([
    fetch(CHARACTER_PHOTOS[index]),
    fetch("assets/watermark/IG-hanya-raina.png")
  ]);
  if(!photoResponse.ok)throw new Error("Foto tidak dapat dimuat");
  if(!watermarkResponse.ok)throw new Error("Aset watermark PNG tidak dapat dimuat");
  const [photoBlob, watermarkBlob]=await Promise.all([photoResponse.blob(),watermarkResponse.blob()]);
  const [bitmap, watermark]=await Promise.all([createImageBitmap(photoBlob),createImageBitmap(watermarkBlob)]);
  const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0);
  // Gunakan artwork PNG transparan asli; tidak merender ulang teks/font.
  // Skala diperkecil agar watermark tetap terbaca tetapi tidak mendominasi foto.
  const sx=191, sy=0, sw=1664, sh=520;
  const markWidth=canvas.width*.36;
  const markHeight=markWidth*(sh/sw);
  const x=canvas.width*.055;
  const y=canvas.height-markHeight-canvas.height*.045;
  ctx.drawImage(watermark,sx,sy,sw,sh,x,y,markWidth,markHeight);
  bitmap.close();watermark.close();
  return canvas.toDataURL("image/jpeg",.95);
}
async function openWatermarkedPhotoTab(){
  if(!Number.isInteger(currentViewerPhotoIndex))return;
  const tab=window.open("about:blank","_blank");
  if(!tab){alert("Izinkan pop-up untuk membuka foto di tab baru.");return;}
  try{const data=await makeWatermarkedPhotoData(currentViewerPhotoIndex);tab.location.href=data;}
  catch(e){tab.close();alert("Foto belum bisa disiapkan. Coba lagi.");}
}
async function exportWatermarkedPhoto(){
  if(!Number.isInteger(currentViewerPhotoIndex))return;
  const index=currentViewerPhotoIndex;
  try{const data=await makeWatermarkedPhotoData(index);const a=document.createElement("a");a.href=data;a.download=(CHARACTER_PHOTOS[index].split("/").pop()||"raina-photo").replace(/\.[^.]+$/,"")+"-IG-hanya.raina.jpg";document.body.appendChild(a);a.click();a.remove();}
  catch(e){alert("Foto belum bisa disiapkan untuk disimpan. Coba lagi.");}
}
function addPhotoMessage(i){
  sentPhotoIndices.push(i);
  const row=document.createElement("div");row.className="rowmsg in photo";row.dataset.photoIndex=String(i);
  const bubble=document.createElement("div");bubble.className="bubble";
  const image=document.createElement("img");image.className="photo-bubble";image.src=CHARACTER_PHOTOS[i];image.alt="PAP Raina";
  if(i===SPECIAL_PHOTO_INDEX&&!paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX))image.classList.add("special-spoiler");
  image.addEventListener("click",()=>{
    if(i===SPECIAL_PHOTO_INDEX&&!paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX)){requestSpecialPhotoPurchase();return;}
    showPhoto(i);
  });
  const caption=document.createElement("div");caption.className="photo-caption";caption.textContent=PHOTO_CAPTIONS[i]||"Sedikit momen dari hariku. ❤️";
  bubble.append(image,caption);
  row.append(bubble);$("#messages").append(row);$("#messages").scrollTop=$("#messages").scrollHeight;
  updateHomePreview("Mengirim foto", "in");
  playIncomingBubble();papCount++;papPending=false;
  lastPapDate=localDayKey();lastPapAt=Date.now();if(!firstPapAt)firstPapAt=lastPapAt;lastPapHeartLevel=currentHeartLevel();
  const today=localDayKey();ensurePapQuotaDay(today);
  const sentKind=pendingPapKind||"daily";
  if(sentKind==="brownBonus")brownBonusUsed=true;
  else if(sentKind==="daily"||sentKind==="blueSlot")papUsedToday++;
  if(sentKind==="blueSlot"&&pendingPapSlot)papSlotUse[today+":"+pendingPapSlot]=true;
  pendingPapKind="";pendingPapSlot="";
  updateContactIdentity();
  if(typeof saveGame==="function") saveGame();
}
function endAfterRudeMessages(){
  if(blocked)return;
  clearFollowupTimer();
  followupState.active=false;
  followupState.dueAt=0;
  try{localStorage.removeItem(followupStorageKey);}catch(e){}
  blocked=true;
  clearSavedGame();
  const note=document.createElement("div");
  note.className="system-note";
  note.textContent="Raina telah memblokir nomor ini. Dia tidak ingin melanjutkan percakapan.";
  $("#messages").append(note);
  $("#messages").scrollTop=$("#messages").scrollHeight;
  $("#presence").textContent="Anda telah diblokir";
  updateContactIdentity();
  $("#messageInput").disabled=true;
  $("#messageInput").placeholder="Anda tidak dapat membalas";
  $("#chatForm").querySelector("button").disabled=true;
  $(".avatar").style.cursor="pointer";
  $(".name").style.cursor="pointer";
  $("#profileBio").textContent="Ada batas yang tidak ingin Raina lewati.";
  $("#profileStatus").textContent="“Aku sudah cukup memberimu kesempatan.”";
}
function endAfterPhotos(){
  blocked=true;
  clearSavedGame();
  const note=document.createElement("div");note.className="system-note";note.textContent="Raina telah memblokir nomor ini. Dia tidak ingin melanjutkan percakapan.";
  $("#messages").append(note);$("#messages").scrollTop=$("#messages").scrollHeight;
  $("#presence").textContent="Anda telah diblokir";
  updateContactIdentity();
  $("#messageInput").disabled=true;$("#messageInput").placeholder="Anda tidak dapat membalas";
  $("#chatForm").querySelector("button").disabled=true;
  $(".avatar").style.cursor="pointer";$(".name").style.cursor="pointer";
  $("#profileBio").textContent="Anak malam, penikmat kopi, musik random, dan obrolan yang awalnya nggak direncanakan. ♡";
  $("#profileStatus").textContent="“Kadang yang jauh malah lebih jujur daripada yang dekat.”";
}
function wantsPhoto(text){
  return /\b(pap|pp|foto|selfie|selfi|lihat muka|lihat wajah|kirim gambar|kirim foto|boleh lihat|boleh liat|minta foto|share foto)\b/i.test(text);
}
const papSlotUse={};
function photoIndexForLocalTime(count){
  const hour=wibHour();
  let slot;
  if(hour>=5&&hour<=9)slot=[2,8];
  else if(hour===10)slot=[3];
  else if(hour>=11&&hour<=13)slot=[4];
  else if(hour>=14&&hour<=16)slot=[0,5];
  else if(hour>=17&&hour<=18)slot=[6];
  else slot=[1,7];
  const available=slot.find(i=>!sentPhotoIndices.includes(i));
  if(available!==undefined)return available;
  const fallback=CHARACTER_PHOTOS.map((_,i)=>i).filter(i=>i!==SPECIAL_PHOTO_INDEX&&!sentPhotoIndices.includes(i));
  return fallback.length?fallback[0]:SPECIAL_PHOTO_INDEX;
}
function papReply(){
  if(papCount>=CHARACTER_PHOTOS.length||papPending)return "";
  const level=currentHeartLevel();
  if(!pendingPapKind){
    if(papCount===0)pendingPapKind="intro";
    else if(level===3&&!brownBonusUsed)pendingPapKind="brownBonus";
    else if(level===4){pendingPapKind="blueSlot";pendingPapSlot=currentPapSlot();}
    else if(level===6)pendingPapKind="red";
    else pendingPapKind="daily";
  }
  papPending=true;
  const i=(level===6 && papCount>=CHARACTER_PHOTOS.length-1)?SPECIAL_PHOTO_INDEX:photoIndexForLocalTime(papCount);
  const lead=[
    "Hahaha, penasaran banget sih. Nih, satu ya 🙈",
    "Oke deh… tapi khusus kamu. Jangan disebar ya 😅",
    "Kamu mulai bikin aku gampang luluh, tahu nggak? 🙃",
    "Ya ampun, kalau kamu yang minta susah nolaknya 😌",
    "Jangan senyum-senyum sendiri lihatnya, ya. Atau… boleh juga sih 😉",
    "Aku jadi agak salting kalau kamu perhatian begini.",
    "Pas banget kamu minta. Aku lagi pingin dimanja sedikit 🙈",
    "Kamu makin berani ya… untung aku mulai suka 😏",
    "Ini satu lagi. Tapi kayaknya aku mulai suka bikin kamu penasaran.",
    "Yang ini spesial. Jangan lupa, kamu sudah jadi orang yang cukup dekat buat aku ❤️"
  ];
  addMessage(lead[Math.min(i,lead.length-1)],"in");setTimeout(()=>addPhotoMessage(i),420);
  if(i===SPECIAL_PHOTO_INDEX || papCount+1>=CHARACTER_PHOTOS.length)setTimeout(endAfterPhotos,1800);
  return "__PHOTO_SENT__";
}

function flirtTone(reply, playerText=""){
  if(typeof reply!=="string"||!reply||reply.startsWith("__")||blocked)return reply;
  const level=currentHeartLevel();
  const n=norm(playerText);
  if(level<=0||state.turn<3)return reply;

  // Rayuan hanya dipakai jika pesan pemain memang membuka konteksnya.
  let context="";
  if(/\b(kangen|rindu)\b/i.test(n)) context="player_says_miss_you";
  else if(/\b(cantik|manis|imut|cantik banget|gemes|gemoy|lucu kamu|suka kamu|sayang kamu|nyaman sama kamu|bikin salting|salting|gombal|godain|rayu)\b/i.test(n)) context="compliment_received";
  else if(/\b(godain|gombal|rayu|salting|baper|cie|modus)\b/i.test(n)) context="player_teases";
  else if(/\b(malu|salting|jadi malu|salah tingkah)\b/i.test(n)) context="player_is_shy";

  if(context){
    const replies=flirtBank.contextualReplies[context]||[];
    if(replies.length && Math.random()<0.72) return reply+" "+pick(replies,"flirt-context-"+context);
    const levelKey=["white","yellow","orange","brown","blue","purple","red"][level]||"white";
    const lines=flirtBank.levels[levelKey]?.lines||[];
    if(lines.length && Math.random()<0.28) return reply+" "+pick(lines,"flirt-level-"+levelKey);
  }
  // Panggilan sayang hanya pada level merah, dan hanya jika konteks percakapan sudah romantis.
  if(level===6 && context && !/\bsayang\b/i.test(reply) && Math.random()<0.18){
    return "Sayang, "+reply.charAt(0).toLowerCase()+reply.slice(1);
  }
  return reply;
}
function keepOneQuestion(reply){
  if(typeof reply!=="string")return reply;
  const first=reply.indexOf("?");
  if(first<0)return reply;
  // Potong sisa balasan setelah pertanyaan pertama agar tidak ada pertanyaan susulan bertumpuk.
  const before=reply.slice(0,first+1);
  const after=reply.slice(first+1).replace(/(?:[^.!?]*[.!?]\s*)+/g,"").trim();
  return (before+(after?" "+after:" ")).trim();
}

// Response Bank: pilih jawaban berdasarkan pola pertanyaan yang paling spesifik.
function matchResponseBank(normalizedText){
  const responseBank=bankData.responseBank;
  if(!responseBank)return null;
  const candidates=[];
  for(const category of (responseBank.categories||[])){
    for(const pattern of (category.patterns||[])){
      const p=norm(pattern);
      if(p && (" "+normalizedText+" ").includes(" "+p+" "))candidates.push({category,score:p.length});
    }
  }
  if(!candidates.length)return null;
  candidates.sort((a,b)=>b.score-a.score);
  const top=candidates[0].score;
  const tied=candidates.filter(item=>item.score===top);
  const selected=tied[Math.floor(Math.random()*tied.length)].category;
  return selected.responses?.length?pick(selected.responses,"response-bank-"+selected.id):null;
}
function responseBankFallback(){
  const responses=bankData.responseBank?.fallback||[];
  return responses.length?pick(responses,"response-bank-fallback"):null;
}

function respondCore(text){
  const n=understandText(text);
  if(!n)return "Pesanmu kosong. Mau coba kirim lagi?";
  if(blocked)return "Pesan tidak terkirim.";
  const rudePattern=/\b(anjing|asu|bangsat|bajingan|kampret|jancuk|jancok|goblok|tolol|bego|idiot|kontol|memek|ngentot|fuck|fucking|shit|bitch|asshole|tai|monyet)\b/i;
  if(rudePattern.test(n)){
    rudeCount++;
    updateContactIdentity();
    if(rudeCount===1)return "Aku nggak nyaman kamu bicara seperti itu. Tolong jaga kata-katamu, ya. 🖤";
    if(rudeCount===2)return "Aku sudah bilang aku nggak suka diperlakukan begitu. Ini kesempatan terakhirmu. 💔";
    addMessage("Aku sudah mencoba bicara baik-baik, tapi kamu tetap memilih menyakitiku. Aku benar-benar kecewa. Sampai di sini saja.", "in");
    endAfterRudeMessages();
    return "__BLOCKED__";
  }
  // Setelah teguran pertama atau kedua, pesan non-kasar kembali mengikuti
  // jalur percakapan normal. rudeCount tetap tersimpan dan hanya bertambah
  // ketika rudePattern mendeteksi pesan kasar berikutnya.
  const {ws,topics}=learn(text);
  const nameSafetyKey="ss_name_safety_v1";
  const nameStopWords = new Set((slangLexicon.nameSafety?.neverTreatAsName||[]).map(word=>norm(word)));
  const commonNonNames = [
    "pap","p","masa","kata","hai","halo","hallo","hello","hey","heyy","hi","helo","hei","apa","apaan",
    "iya","ya","yoi","oke","ok","okay","sip","siap","tentu","benar","betul","enggak","nggak","gak","ga","tidak",
    "wkwk","wk","haha","hahaha","hehe","hihi","lol","lucu","ngakak","amin","makasih","terima","kasih","thanks",
    "pagi","siang","sore","malam","subuh","assalamualaikum","permisi","maaf","sorry","tolong",
    "sayang","cantik","ganteng","beb","bebeb","kak","bang","mas","mbak","bro","sis",
    "dong","deh","sih","nih","tuh","kok","lah","kan","aja","saja","juga","lagi","dulu","nanti",
    "suka","sayang","kangen","rindu","capek","lelah","sibuk","santai","tidur","bangun","kerja","kuliah",
    "makan","minum","mandi","lapar","laper","main","jalan","pergi","pulang","datang","lihat","dengar","tahu","tau",
    "boleh","bisa","mau","ingin","pengen","pingin","harus","sedang","udah","sudah","belum","masih",
    "kenapa","mengapa","siapa","kapan","dimana","kemana","bagaimana","gimana","begini","begitu","gini","gitu",
    "aku","saya","gue","gua","gw","kamu","anda","lu","lo","dia","kita","kami","mereka",
    "namaku","nama","namanya","bernama","dipanggil","panggil","orang","teman","temen","anak",
    "akuya","akutu","akuuu","wkwkwk","hmm","hม","huh","oh","ohh","wow","yah","yahh","ada","adalah","ialah","yaitu","yakni","jadi","menjadi","punya","memiliki","terdapat","bukan","jangan","tidak","nggak","enggak","masa","kata",
"banget","bgt","sangat","amat","terlalu","cukup","lumayan","agak","sedikit","banyak","semua","seluruh","setiap","beberapa",
"aku","kamu","dia","mereka","kita","kami","kalian","anda","dirinya","sendiri","seseorang","sesuatu","siapa-siapa","apapun","apa",
"kenapa","mengapa","bagaimana","gimana","gmn","kapan","sejak","sampai","selama","setelah","sebelum","ketika","saat","waktu",
"dimana","di-mana","kemana","ke-mana","dari","mana","darimana","kesini","kesana","disini","disana","begini","begitu","gini","gitu",
"begitulah","kayak","seperti","macam","jenis","hal","urusan","masalah","perkara","bagian","bagianya",
"mau","ingin","pengen","pingin","kepingin","perlu","butuh","boleh","bisa","dapat","mampu","harus","wajib","jangan","coba","silakan",
"sedang","tengah","lagi","masih","sudah","udah","telah","pernah","belum","bakal","akan","pasti","mungkin","barangkali","kayaknya",
"rasanya","sepertinya","tampaknya","ternyata","rupanya","memang","emang","tentu","tentu","saja","pastinya","biasanya",
"mungkinan","seharusnya","mestinya","harusnya","kayaknya","kiranya","agaknya",
"makan","makanan","minum","minuman","ngemil","nyemil","sarapan","makan","siang","makan","malam","kenyang","lapar","laper","haus",
"masak","memasak","pesan","pesanan","beli","belanja","bayar","gratis","mahal","murah","enak","lezat","pedas","manis","asin","pahit",
"tidur","tidur-tiduran","tidurku","bangun","bangunin","ngantuk","ngantuknya","mimpi","istirahat","rebahan","mandi","mandianku",
"kerja","bekerja","pekerjaan","kantor","rapat","meeting","lembur","tugas","tugasnya","kuliah","sekolah","belajar","belajaranku",
"kampus","kelas","dosen","guru","murid","siswa","mahasiswa","ujian","tugas","rumah","pulang","pergi","berangkat","sampai","datang",
"jalan","berjalan","jalan-jalan","lari","olahraga","gym","latihan","main","bermain","nongkrong","kumpul","ketemu","bertemu",
"duduk","berdiri","baring","rebahan","nonton","menonton","lihat","melihat","liat","baca","membaca","tulis","menulis","dengar",
"denger","mendengar","dengerin","bicara","ngomong","ngobrol","chat","chatting","telepon","telpon","panggil","kirim","balas",
"jawab","tanya","bertanya","cerita","curhat","bilang","kasih","beri","ambil","taruh","simpan","buka","tutup","cari","ketemu",
"suka","senang","bahagia","sedih","kecewa","marah","kesal","bete","bosan","bosen","takut","khawatir","cemas","capek","cape","lelah",
"sibuk","santai","tenang","nyaman","aman","sehat","sakit","pusing","bingung","heran","kaget","malu","salting","gugup","canggung",
"sendiri","kesepian","kesendirian","rindu","kangen","sayang","cinta","cinta-cintaan","perhatian","peduli",
"pagi","siang","sore","malam","subuh","dini","hari","tengah","malam","hari","minggu","senin","selasa","rabu","kamis","jumat","sabtu",
"sekarang","tadi","kemarin","besok","lusa","nanti","barusan","dahulu","dulu","awal","akhir","akhirnya","sebentar","sejenak",
"cepat","lambat","lama","sebentar","terus","selalu","sering","jarang","kadang","kadang-kadang","biasanya","mendadak",
"rumah","rumahku","kamar","dapur","ruang","ruang","tamu","kos","kontrakan","apartemen","hotel","jalan","gang","komplek",
"sini","situ","sana","atas","bawah","depan","belakang","samping","tengah","luar","dalam","dekat","jauh","kanan","kiri",
"hp","handphone","ponsel","telepon","nomor","pesan","aplikasi","internet","online","offline","sinyal","baterai","layar",
"foto","gambar","video","musik","lagu","film","serial","series","game","gim","buku","berita","informasi","kabar",
"kopi","teh","air","susu","jus","es","nasi","ayam","ikan","telur","roti","mie","mi","bakso","soto","sate","bubur","sayur","buah",
"uang","duit","rupiah","harga","diskon","promo","kerjaan","gaji","bisnis","usaha","toko","warung","kantor",
"teman","temen","sahabat","keluarga","orang","cowok","cewek","laki","perempuan","pria","wanita","anak","bayi","bapak","ibu",
"kakak","adik","abang","mas","mbak","bang","kak","bro","sis","om","tante","pak","bu","dek","nak",
"halo","hai","hey","helo","hello","hei","assalamualaikum","waalaikumsalam","selamat","salam","permisi","maaf","sorry",
"iya","ya","yoi","oke","ok","okay","sip","siap","tentu","benar","betul","setuju","paham","ngerti","ngertilah",
"nggak","gak","ga","enggak","tidak","kagak","kagaklah","bukan","belum","jangan","ogah","males","malas",
"dong","deh","sih","nih","tuh","kok","kan","lah","mah","tah","dah","aja","saja","juga","lagi","dulu","nanti","yaudah","iyaudah",
"hehe","haha","hahaha","hihi","wkwk","wkwkwk","wk","lol","lmao","ngakak","ketawa","lucu","kocak","receh","hmm","hm","hmmm","oh","ohh",
"ah","eh","uh","wah","wow","yah","yahh","waduh","aduh","astaga","ampun","buset","anjir","njir","wih","cie","ih","duh",
"makasih","terima","kasih","trims","thanks","thankyou","thank","you","sama-sama","amin","semoga","mudah-mudahan",
"tolong","bantu","bantuan","please","plis","coba","mohon","silahkan","silakan","monggo",
"mungkin","kayaknya","keknya","kek","gitu","gini","begini","begitu","begitulah","gituan","apaan","apaan","sih",
"laper","lapar","haus","kenyang","ngopi","ngeteh","ngemil","masak","masakan","gorengan","jajanan","jajan",
"hujan","panas","dingin","gerah","mendung","cerah","angin","banjir","macet","jalanan","kendaraan","motor","mobil",
"kerjaan","kegiatan","aktivitas","acara","rencana","jadwal","janji","agenda","urusan","kabar","cerita","pengalaman",
"bagus","jelek","keren","mantap","okeh","sippp","mantul","parah","gokil","asik","asyik","seru","menarik","biasa",
"benar-benar","bener","beneran","serius","bercanda","bohong","jujur","asli","nyata","mungkin",
"pertama","kedua","ketiga","terakhir","berikut","lanjut","selesai","mulai","mulaiin","berhenti","tunggu","tungguan",
"satu","dua","tiga","empat","lima","enam","tujuh","delapan","sembilan","sepuluh","1","2","3","4","5","biji","bijinya","biji-bijian","benih","bibit","kulit","daging","tulang","darah","rambut","kepala","wajah","mata","hidung","mulut",
"tangan","kaki","jari","perut","punggung","leher","bahu","dada","pinggang","lutut","siku","telinga","gigi","lidah","tenggorokan",
"badan","tubuh","organ","kuku","telapak","pipi","dagu","alis","bulu","kumis","jenggot",
"benda","barang","barangnya","sesuatu","apapun","apalah","apaan","hal-hal","barangsiapa",
"sendok","garpu","piring","gelas","mangkok","mangkuk","botol","kaleng","plastik","kertas","kardus","kain","baju","celana",
"sepatu","sandal","tas","dompet","kunci","pintu","jendela","meja","kursi","lemari","kasur","bantal","selimut","lampu","kipas",
"nasi","lauk","sayur","sambal","cabai","cabe","bawang","tomat","kentang","wortel","kol","kangkung","bayam","tahu","tempe",
"telur","ayam","bebek","sapi","kambing","ikan","udang","cumi","kerang","kepiting","seafood","buah","apel","jeruk","pisang","mangga",
"semangka","melon","pepaya","nanas","anggur","stroberi","durian","rambutan","salak","manggis","kelapa","alpukat",
"roti","mie","mi","pasta","bubur","sereal","jagung","kacang","kedelai","beras","tepung","gula","garam","lada","merica","minyak",
"air","es","kopi","teh","susu","cokelat","coklat","keju","mentega","margarin","madu","sirup","saus","kecap",
"nasi","goreng","mie","goreng","mie","ayam","bakso","soto","rawon","rendang","sate","gado-gado","ketoprak","pecel",
"lapar","laper","kelaparan","haus","dahaga","kenyang","eneg","mual","muntah","pusing","pening","demam","flu","batuk","pilek",
"panas","dingin","sakit","sehat","lemas","lelah","capek","cape","letih","pegal","linu","gatal","perih","nyeri",
"lapar","banget","haus","banget","ngantuk","ngantukan","tidur","pulas","mimpi","bangun","kesiangan",
"kerjaan","tugas","PR","pekerjaan","aktivitas","kegiatan","rutinitas","jadwal","acara","agenda","rencana","target","tujuan",
"rumah","kos","kontrakan","kamar","dapur","kamar","mandi","toilet","wc","ruang","tamu","halaman","teras","atap","lantai","tembok",
"sekolah","kampus","universitas","kelas","ruang","kelas","perpustakaan","kantin","kantor","toko","warung","pasar","mall",
"jalan","gang","ganggang","trotoar","halte","stasiun","terminal","bandara","pelabuhan","parkiran","jembatan",
"motor","mobil","sepeda","bus","kereta","pesawat","kapal","ojek","taksi","angkot","truk","bajaj","kendaraan","bensin","oli",
"uang","duit","saldo","rekening","transfer","tunai","cash","harga","biaya","ongkos","tagihan","cicilan","diskon","gratis","mahal","murah",
"pagi","siang","sore","malam","dinihari","subuh","tengah","malam","tengah","hari","senja","fajar","petang","hari","tanggal","bulan","tahun",
"detik","menit","jam","minggu","bulan","tahun","kemarin","besok","lusa","tadi","barusan","nanti","sekarang","dahulu","kelak",
"sini","situ","sana","mana","kemana","dimana","darimana","kesini","kesana","atas","bawah","depan","belakang","samping","tengah",
"bagus","jelek","buruk","baik","benar","salah","keliru","cocok","pas","sesuai","aneh","lucu","kocak","keren","mantap","hebat",
"mungkin","kayaknya","sepertinya","ternyata","memang","emang","tentu","pasti","jelas","tentu","saja",
"iya","ya","nggak","enggak","tidak","bukan","belum","sudah","udah","masih","sedang","lagi","pernah","jangan","boleh","bisa","mau",
"apa","siapa","kapan","kenapa","mengapa","bagaimana","gimana","berapa","dimana","kemana","yang","siapa-siapa",
"tolong","bantu","makasih","terima","kasih","maaf","permisi","halo","hai","hey","dadah","bye","sampai","jumpa",
"wkwk","haha","hehe","hihi","hmm","oh","ah","eh","uh","wah","aduh","waduh","astaga","ampun","anjir","njir"
  ];
  // Kosakata umum tambahan: kata tunggal seperti ini bukan nama pemain.
  // Dikelompokkan berdasarkan fungsi agar mudah dirawat dan diperluas.
  const extraNonNames = `
    ada adalah ialah yaitu yakni jadi menjadi punya memiliki terdapat bukan jangan tidak nggak enggak masa kata
    banget bgt sangat amat terlalu cukup lumayan agak sedikit banyak semua seluruh setiap beberapa
    aku kamu dia mereka kita kami kalian anda dirinya sendiri seseorang sesuatu siapa-siapa apapun apa
    kenapa mengapa bagaimana gimana gmn kapan sejak sampai selama setelah sebelum ketika saat waktu
    dimana di-mana kemana ke-mana dari mana darimana kesini kesana disini disana begini begitu gini gitu
    begitulah kayak seperti macam jenis hal urusan masalah perkara bagian bagianya
    mau ingin pengen pingin kepingin perlu butuh boleh bisa dapat mampu harus wajib jangan coba silakan
    sedang tengah lagi masih sudah udah telah pernah belum bakal akan pasti mungkin barangkali kayaknya
    rasanya sepertinya tampaknya ternyata rupanya memang emang tentu tentu saja pastinya biasanya
    mungkinan seharusnya mestinya harusnya kayaknya kiranya agaknya
    makan makanan minum minuman ngemil nyemil sarapan makan siang makan malam kenyang lapar laper haus
    masak memasak pesan pesanan beli belanja bayar gratis mahal murah enak lezat pedas manis asin pahit
    tidur tidur-tiduran tidurku bangun bangunin ngantuk ngantuknya mimpi istirahat rebahan mandi mandianku
    kerja bekerja pekerjaan kantor rapat meeting lembur tugas tugasnya kuliah sekolah belajar belajaranku
    kampus kelas dosen guru murid siswa mahasiswa ujian tugas rumah pulang pergi berangkat sampai datang
    jalan berjalan jalan-jalan lari olahraga gym latihan main bermain nongkrong kumpul ketemu bertemu
    duduk berdiri baring rebahan nonton menonton lihat melihat liat baca membaca tulis menulis dengar
    denger mendengar dengerin bicara ngomong ngobrol chat chatting telepon telpon panggil kirim balas
    jawab tanya bertanya cerita curhat bilang kasih beri ambil taruh simpan buka tutup cari ketemu
    suka senang bahagia sedih kecewa marah kesal bete bosan bosen takut khawatir cemas capek cape lelah
    sibuk santai tenang nyaman aman sehat sakit pusing bingung heran kaget malu salting gugup canggung
    sendiri kesepian kesendirian rindu kangen sayang cinta cinta-cintaan perhatian peduli
    pagi siang sore malam subuh dini hari tengah malam hari minggu senin selasa rabu kamis jumat sabtu
    sekarang tadi kemarin besok lusa nanti barusan dahulu dulu awal akhir akhirnya sebentar sejenak
    cepat lambat lama sebentar terus selalu sering jarang kadang kadang-kadang biasanya mendadak
    rumah rumahku kamar dapur ruang ruang tamu kos kontrakan apartemen hotel jalan gang komplek
    sini situ sana atas bawah depan belakang samping tengah luar dalam dekat jauh kanan kiri
    hp handphone ponsel telepon nomor pesan aplikasi internet online offline sinyal baterai layar
    foto gambar video musik lagu film serial series game gim buku berita informasi kabar
    kopi teh air susu jus es nasi ayam ikan telur roti mie mi bakso soto sate bubur sayur buah
    uang duit rupiah harga diskon promo kerjaan gaji bisnis usaha toko warung kantor
    teman temen sahabat keluarga orang cowok cewek laki perempuan pria wanita anak bayi bapak ibu
    kakak adik abang mas mbak bang kak bro sis om tante pak bu dek nak
    halo hai hey helo hello hei assalamualaikum waalaikumsalam selamat salam permisi maaf sorry
    iya ya yoi oke ok okay sip siap tentu benar betul setuju paham ngerti ngertilah
    nggak gak ga enggak tidak kagak kagaklah bukan belum jangan ogah males malas
    dong deh sih nih tuh kok kan lah mah tah dah aja saja juga lagi dulu nanti yaudah iyaudah
    hehe haha hahaha hihi wkwk wkwkwk wk lol lmao ngakak ketawa lucu kocak receh hmm hm hmmm oh ohh
    ah eh uh wah wow yah yahh waduh aduh astaga ampun buset anjir njir wih cie ih duh
    makasih terima kasih trims thanks thankyou thank you sama-sama amin semoga mudah-mudahan
    tolong bantu bantuan please plis coba mohon silahkan silakan monggo
    mungkin kayaknya keknya kek gitu gini begini begitu begitulah gituan apaan apaan sih
    laper lapar haus kenyang ngopi ngeteh ngemil masak masakan gorengan jajanan jajan
    hujan panas dingin gerah mendung cerah angin banjir macet jalanan kendaraan motor mobil
    kerjaan kegiatan aktivitas acara rencana jadwal janji agenda urusan kabar cerita pengalaman
    bagus jelek keren mantap okeh sippp mantul parah gokil asik asyik seru menarik biasa
    benar-benar bener beneran serius bercanda bohong jujur asli nyata mungkin
    pertama kedua ketiga terakhir berikut lanjut selesai mulai mulaiin berhenti tunggu tungguan
    satu dua tiga empat lima enam tujuh delapan sembilan sepuluh 1 2 3 4 5
  `.trim().split(/\s+/);
  // Tambahan kosakata umum yang sering muncul sebagai pesan tunggal, bukan nama orang.
  const everydayNonNames = `
    biji bijinya biji-bijian benih bibit kulit daging tulang darah rambut kepala wajah mata hidung mulut
    tangan kaki jari perut punggung leher bahu dada pinggang lutut siku telinga gigi lidah tenggorokan
    badan tubuh organ kuku telapak pipi dagu alis bulu kumis jenggot
    benda barang barangnya sesuatu apapun apalah apaan hal-hal barangsiapa
    sendok garpu piring gelas mangkok mangkuk botol kaleng plastik kertas kardus kain baju celana
    sepatu sandal tas dompet kunci pintu jendela meja kursi lemari kasur bantal selimut lampu kipas
    nasi lauk sayur sambal cabai cabe bawang tomat kentang wortel kol kangkung bayam tahu tempe
    telur ayam bebek sapi kambing ikan udang cumi kerang kepiting seafood buah apel jeruk pisang mangga
    semangka melon pepaya nanas anggur stroberi durian rambutan salak manggis kelapa alpukat
    roti mie mi pasta bubur sereal jagung kacang kedelai beras tepung gula garam lada merica minyak
    air es kopi teh susu cokelat coklat keju mentega margarin madu sirup saus kecap
    nasi goreng mie goreng mie ayam bakso soto rawon rendang sate gado-gado ketoprak pecel
    lapar laper kelaparan haus dahaga kenyang eneg mual muntah pusing pening demam flu batuk pilek
    panas dingin sakit sehat lemas lelah capek cape letih pegal linu gatal perih nyeri
    lapar banget haus banget ngantuk ngantukan tidur pulas mimpi bangun kesiangan
    kerjaan tugas PR pekerjaan aktivitas kegiatan rutinitas jadwal acara agenda rencana target tujuan
    rumah kos kontrakan kamar dapur kamar mandi toilet wc ruang tamu halaman teras atap lantai tembok
    sekolah kampus universitas kelas ruang kelas perpustakaan kantin kantor toko warung pasar mall
    jalan gang ganggang trotoar halte stasiun terminal bandara pelabuhan parkiran jembatan
    motor mobil sepeda bus kereta pesawat kapal ojek taksi angkot truk bajaj kendaraan bensin oli
    uang duit saldo rekening transfer tunai cash harga biaya ongkos tagihan cicilan diskon gratis mahal murah
    pagi siang sore malam dinihari subuh tengah malam tengah hari senja fajar petang hari tanggal bulan tahun
    detik menit jam minggu bulan tahun kemarin besok lusa tadi barusan nanti sekarang dahulu kelak
    sini situ sana mana kemana dimana darimana kesini kesana atas bawah depan belakang samping tengah
    bagus jelek buruk baik benar salah keliru cocok pas sesuai aneh lucu kocak keren mantap hebat
    mungkin kayaknya sepertinya ternyata memang emang tentu pasti jelas tentu saja
    iya ya nggak enggak tidak bukan belum sudah udah masih sedang lagi pernah jangan boleh bisa mau
    apa siapa kapan kenapa mengapa bagaimana gimana berapa dimana kemana yang siapa-siapa
    tolong bantu makasih terima kasih maaf permisi halo hai hey dadah bye sampai jumpa
    wkwk haha hehe hihi hmm oh ah eh uh wah aduh waduh astaga ampun anjir njir
    `;
  everydayNonNames.trim().split(/\s+/).forEach(word=>nameStopWords.add(norm(word)));
  extraNonNames.forEach(word=>nameStopWords.add(norm(word)));
  commonNonNames.forEach(word=>nameStopWords.add(norm(word)));
  let learnedNonNames = [];
  try {
    const savedNames = JSON.parse(localStorage.getItem(nameSafetyKey)||"{}");
    learnedNonNames = Array.isArray(savedNames.learnedNonNames) ? savedNames.learnedNonNames : [];
  } catch(e) {}
  learnedNonNames.forEach(word=>nameStopWords.add(norm(word)));

  const nameCandidates = [];
  const candidateIsValid = candidate => {
    const cleaned=norm(candidate).replace(/^[^a-zÀ-ÿ]+|[^a-zÀ-ÿ'-]+$/gi,"");
    if(cleaned.length<2 || nameStopWords.has(cleaned)) return false;
    // Hindari mengambil kata setelah kata ganti yang sebenarnya merupakan kata kerja/sifat umum.
    return /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,}$/u.test(cleaned);
  };
  const namePattern = /(?:nama\s+aku|nama\s+saya|namaku|nam\s+saya|aku\s+bernama|saya\s+bernama|panggil\s+aku|panggil\s+saya|gue\s+namanya|gw\s+namanya|aku\s+namanya|saya\s+namanya|\baku|\bsaya|\bgue|\bgua|\bgw)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})/gi;
  let nameHit;
  while((nameHit=namePattern.exec(text))!==null){
    if(candidateIsValid(nameHit[1])) nameCandidates.push(nameHit[1]);
  }

  // Nama satu kata diterima hanya pada fase perkenalan awal dan bila bukan
  // kata umum/sapaan/ekspresi yang sudah diketahui bukan nama.
  if(!state.playerName && state.turn<=6){
    const standalone=text.trim().match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})[.!? ]*$/u);
    if(standalone && candidateIsValid(standalone[1])) nameCandidates.push(standalone[1]);
  }

  // Pelajari kosakata percakapan dari kalimat multi-kata yang bukan pola perkenalan.
  // Ini membantu mencegah kata yang sering dipakai pemain dianggap nama di kemudian hari.
  const isExplicitIntro = /(?:nama\s+(?:aku|saya)|namaku|nam\s+saya|(?:aku|saya)\s+bernama|panggil\s+(?:aku|saya)|(?:gue|gw|aku|saya)\s+namanya|^(?:aku|saya|gue|gua|gw)\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]*$)/i.test(text.trim());
  const isStandaloneCandidate = /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,})[.!? ]*$/u.test(text.trim());
  if(!isExplicitIntro && !isStandaloneCandidate){
    const rawWords=(String(text).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]*/g)||[]);
    const repeatedLowercaseWords=rawWords.filter(raw=>raw===raw.toLowerCase() && raw.length>=3 && !nameStopWords.has(norm(raw)));
    const counts={};
    repeatedLowercaseWords.forEach(word=>{counts[norm(word)]=(counts[norm(word)]||0)+1;});
    Object.entries(counts).forEach(([word,count])=>{
      if(count>=2 && !nameStopWords.has(word)){
        learnedNonNames.push(word);
        nameStopWords.add(word);
      }
    });
    learnedNonNames=[...new Set(learnedNonNames)].slice(-500);
    try{localStorage.setItem(nameSafetyKey,JSON.stringify({learnedNonNames}));}catch(e){}
  }

  const nameMatch=nameCandidates.length ? [null,nameCandidates[nameCandidates.length-1]] : null;
  if(!characterNamed && nameMatch){
    const playerName=nameMatch[1];
    revealCharacterProfile();
    state.playerName=playerName;
    rainaKnown=true;
    updateContactIdentity();
    return pick(["Hai "+playerName+"! Aku Raina. Senang akhirnya kenalan juga. 😊","Ohh, "+playerName+" ya. Aku Raina. Aku panggil kamu begitu, ya. 😉","Oke, "+playerName+"! Aku Raina. Sekarang kita nggak asing-asing amat, hehe."],"save-name")+" "+askNextPlayerDiscovery();
  }
  if(wantsPhoto(text)){
    if(!characterNamed)return "Eits, kenalan dulu dong. Kamu siapa? 😄";
    if(papCount===0){
      if(!rainaKnown||!characterNamed)
        return "Hehe, kenalan dulu yang benar, dong. Aku sudah tahu kamu siapa, tapi kamu juga harus kenal aku dulu. 😊";
      if(papPending)return "Hehe, tunggu sebentar ya… fotonya lagi aku siapin 🙈";
      papReply();return "__PHOTO_SENT__";
    }
    const level=currentHeartLevel();
    const cooldownReply=papCooldownMessage();
    if(cooldownReply)return cooldownReply;
    if(level===5)return "Aku lagi pingin kamu fokus sama cerita kita dulu. Jangan cuma kangen fotoku, ya? 💜";
    if(papCount<CHARACTER_PHOTOS.length){papReply();return "__PHOTO_SENT__";}
    return "Hehe, semua fotoku sudah aku kirim. Yang terakhir itu memang khusus buat kamu ❤️";
  }
  // Pertanyaan langsung tentang perasaan Raina diprioritaskan sebelum fallback mood/empati.
  if(/\b(kamu|lu|lo|dirimu)\b/.test(n) && /\b(kangen|rindu)\b/.test(n) &&
     /\b(siapa|siape|sama siapa|ke siapa)\b/.test(n)){
    return pick(intentBank.directQuestions.who_raina_misses,"direct-who-raina-misses");
  }
  if(/\b(kamu|lu|lo|dirimu)\b/.test(n) && /\b(kangen|rindu)\b/.test(n) &&
     /\b(aku|saya|gue|gua|gw)\b/.test(n)){
    return pick(intentBank.directQuestions.does_raina_miss_player,"direct-does-raina-miss-player");
  }
  if(/\b(kenapa|mengapa|kok)\b/.test(n) && /\b(kangen|rindu)\b/.test(n)){
    return pick(intentBank.directQuestions.why_raina_misses,"direct-why-raina-misses");
  }
  // Pertanyaan sehari-hari dijawab dari Response Bank sebelum aturan generik/fallback.
  const bankedResponse=matchResponseBank(n);
  if(bankedResponse)return bankedResponse;
  if(state.lastProfileQuestion){
    const pendingKey=state.lastProfileQuestion;
    const discoveryReply=recordPlayerDiscovery(text);
    const asksRainaBack=/\b(kamu|lu|lo|dirimu|kalau kamu|kalo kamu)\b/i.test(text) && /\b(suka|favorit|kesukaan|apa|gimana|bagaimana|kamu sendiri)\b/i.test(text);
    if(asksRainaBack){
      const topicForKey={hobby:"interests",music:"music",food:"food",film:"film",routine:"daily"};
      const topic=topicForKey[pendingKey];
      if(topic && story.topics[topic]){
        const obj=story.topics[topic];
        return pick(obj.a,"topic-"+topic);
      }
    }
    if(discoveryReply)return discoveryReply;
  }
  for(const [re,key,answers] of rules){if(re.test(n))return pick(answers,key);}
  if(/\b(kamu punya pacar|punya pasangan|sudah menikah|status kamu)\b/.test(n))return "Hahaha, pertanyaannya mulai pribadi. Kita bahkan belum tahu nama masing-masing.";
  if(/\b(kamu umur berapa|berapa umurmu|usia kamu)\b/.test(n))return "Umur? Aku rasa itu bisa menunggu. Aku lebih penasaran kenapa kamu masih mau ngobrol denganku.";
  if(/\b(kamu kenal aku|kamu tahu aku|tahu nomor aku)\b/.test(n))return "Sepertinya tidak. Aku benar-benar mengira nomor ini milik orang lain.";
  if(/\b(kenapa memilih aku|kenapa cerita ke aku|percaya sama aku)\b/.test(n))return "Awalnya bukan memilih kamu. Tapi kamu membalas, lalu obrolannya berjalan. Mungkin itu saja dulu.";
  if(state.mood==="vulnerable" && !text.trim().endsWith("?")){
    const empathy=pick(["Terima kasih sudah cerita. Aku nggak mau asal memberi nasihat kalau belum benar-benar paham.","Aku dengar kamu. Kadang menceritakan sedikit saja sudah butuh keberanian.","Kamu nggak harus menyelesaikan semuanya malam ini. Pelan-pelan saja."],"empathy");
    const beat=state.turn>=7?revealBeat():"";
    return empathy+(beat?" "+beat:" Kalau kamu nyaman, bagian mana yang paling ingin kamu ceritakan?");
  }
  if(topics.length && /\b(kamu|lu|lo|dirimu|kamu sendiri)\b/i.test(text) && /\b(suka|favorit|kesukaan|apa|gimana|bagaimana)\b/i.test(text)){
    const askedTopic=topics.sort((a,b)=>(state.topics.get(b)||0)-(state.topics.get(a)||0))[0];
    const knownTopic=story.topics[askedTopic];
    if(knownTopic){state.lastTopic=askedTopic;return pick(knownTopic.a,"topic-"+askedTopic);}
  }
  if(topics.length){
    const t=topics.sort((a,b)=>(state.topics.get(b)||0)-(state.topics.get(a)||0))[0],obj=story.topics[t];
    // Jika pemain masih membahas topik yang sama, tanggapi detail jawabannya
    // dengan pertanyaan lanjutan; jangan mengulang pernyataan kesukaan Raina.
    const sameTopic=state.lastTopic===t;
    state.lastTopic=t;
    const beat=state.turn>=7&&state.turn%4===1?revealBeat():"";
    if(beat)return beat;
    if(sameTopic)return pick(obj.q,"question-"+t);
    return pick(obj.a,"topic-"+t)+" "+pick(obj.q,"question-"+t);
  }
  if(text.trim().endsWith("?"))return responseBankFallback()||pick(["Hmm, aku belum nangkep maksud pertanyaanmu. Bisa jelasin sedikit lagi?","Aku pingin jawab, tapi takut salah paham. Maksud kamu yang mana nih?"],"question");
  // Fase awal: bahasa ringan seperti dua orang yang baru salah sambung, bukan langsung membahas hubungan.
  if(state.turn<=5){
    return pick([
      "Hehe, aku juga tadinya cuma mau minta maaf lalu selesai. Ternyata kamu masih membalas. Lagi santai malam ini?",
      "Sepertinya kita sama-sama belum tidur. Aku biasanya sudah mau istirahat jam segini, tapi malam ini malah masih pegang HP.",
      "Tenang, aku nggak akan ganggu lama-lama. Aku cuma agak penasaran sama orang yang ternyata menerima pesanku.",
      "Btw, aku Raina. Rasanya kurang sopan kalau ngobrol tanpa kenalan sama sekali. Senang akhirnya kita sudah kenalan. Kamu lagi santai malam ini?",
      "Aku biasanya agak canggung kalau mulai ngobrol sama orang baru. Tapi sejauh ini kamu nggak bikin suasananya kaku, hehe.",
      "Kamu lagi di rumah atau masih ada kegiatan di luar? Aku sendiri sudah rebahan dari tadi.",
      pickTimeAwarePrompt()
    ].filter(Boolean),"new-acquaintance");
  }
  const beat=state.turn>=8&&state.turn%5===2?revealBeat():"";if(beat)return beat;
  if(state.mood==="playful")return pick(["Hahaha, ternyata kamu lumayan asyik diajak ngobrol.","Oke, bagian itu bikin aku senyum. Sepertinya obrolan kita nggak akan membosankan.","Aku mulai menangkap selera humormu. Tipis-tipis receh, ya?", ...smallTalkBanks.playful],"playful");
  if(state.trust>=3||state.comfort>=5)return pick(["Aku mulai merasa obrolan ini nggak sekaku waktu pertama kali salah nomor.","Ternyata ngobrol sama kamu cukup mudah. Aku suka suasana yang nggak dipaksakan begini.","Aku jadi lebih santai cerita sedikit-sedikit ke kamu.", ...smallTalkBanks.interests],"closer");
  const levelBank=levelDialogueBank();
  if(levelBank.topics?.length && Math.random()<0.28)return pick(levelBank.topics,"level-topic-"+HEART_LEVEL_KEYS[currentHeartLevel()]);
  return pick(["Oh begitu. Aku baru tahu sudut pandang itu.","Hehe, masuk akal juga. Aku suka dengar cerita orang, apalagi kalau mereka punya pengalaman sendiri.","Kita ternyata sudah ngobrol lumayan jauh untuk dua orang yang awalnya salah sambung.","Aku senang obrolannya mengalir begini. Nggak terasa canggung seperti tadi.","Menarik juga. Aku jadi punya gambaran sedikit tentang kamu.", ...smallTalkBanks.daily, ...smallTalkBanks.greeting, ...(levelBank.responses||[])],"fallback-"+HEART_LEVEL_KEYS[currentHeartLevel()]);
}
function respond(text){
  const rudeCountBefore=rudeCount;
  const reply=respondCore(text);
  const rudeInput=rudeCount>rudeCountBefore;

  // Balasan teguran dan sentinel alur sistem dikembalikan apa adanya.
  // Pemrosesan waktu/pertanyaan hanya berlaku untuk teks percakapan biasa.
  if(rudeInput || reply==="__BLOCKED__" || reply==="__PHOTO_SENT__") return reply;

  return timeAwareText(keepOneQuestion(flirtTone(reply,text)));
}

function now(){return new Date();}
function timeText(d=now()){return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false}).format(d);}
function dateText(d=now()){return new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(d);}

// Satu sumber konteks waktu untuk seluruh dialog: mengikuti kalender dan jam lokal perangkat.
function getRainaTimeContext(d=now()){
  const hour=d.getHours();
  const weekday=new Intl.DateTimeFormat("id-ID",{weekday:"long"}).format(d);
  const weekend=d.getDay()===0||d.getDay()===6;
  let period,periodPhrase,activity;
  if(hour>=5&&hour<11){period="pagi";periodPhrase="pagi ini";activity=weekend?"menikmati pagi dengan santai":"mulai menjalani aktivitas";}
  else if(hour>=11&&hour<15){period="siang";periodPhrase="siang ini";activity=weekend?"mencari makan siang":"istirahat sebentar dari aktivitas";}
  else if(hour>=15&&hour<18){period="sore";periodPhrase="sore ini";activity=weekend?"menikmati waktu santai":"baru punya waktu untuk beristirahat";}
  else if(hour>=18&&hour<23){period="malam";periodPhrase="malam ini";activity="mulai bersantai setelah aktivitas";
  }else{period="dini hari";periodPhrase="dini hari ini";activity="masih terjaga dan mencoba beristirahat";}
  return {date:d,weekday,weekend,period,periodPhrase,activity,hour};
}
function pickTimeAwarePrompt(d=now()){
  const c=getRainaTimeContext(d);
  const key=c.hour>=5&&c.hour<11?"morning":c.hour>=11&&c.hour<15?"afternoon":c.hour>=15&&c.hour<18?"evening":c.hour>=18&&c.hour<23?"night":"late_night";
  const bank=timeAwareConversationBank[key]||timeAwareConversationBank.time_neutral||[];
  return bank.length?pick(bank,"time-aware-"+key):"";
}
function timeAwareText(value,d=now()){
  if(typeof value!=="string"||!value)return value;
  const c=getRainaTimeContext(d);
  let text=value;
  // Tangani dialog yang khusus terjadi menjelang tidur sebelum mengganti frasa waktu umum.
  const lateNightPattern=/Sepertinya kita sama-sama belum tidur\. Aku biasanya sudah mau istirahat jam segini, tapi malam ini malah masih pegang HP\./gi;
  if(c.period==="malam"||c.period==="dini hari"){
    text=text.replace(lateNightPattern,"Sepertinya kita sama-sama belum tidur. Aku biasanya sudah mau istirahat jam segini, tapi "+c.periodPhrase+" malah masih pegang HP.");
  }else{
    text=text.replace(lateNightPattern,"Sepertinya kita sama-sama masih sempat pegang HP. Aku sendiri lagi "+c.activity+".");
  }
  text=text.replace(/Malam kamu sejauh ini/gi,c.period.charAt(0).toUpperCase()+c.period.slice(1)+" kamu sejauh ini");
  text=text.replace(/malam ini/gi,c.periodPhrase);
  text=text.replace(/malam-malam/gi,"sekarang");
  text=text.replace(/salah sambung malam ini/gi,"salah sambung "+c.periodPhrase);
  text=text.replace(/kamu lagi santai malam ini/gi,"kamu lagi santai "+c.periodPhrase);
  text=text.replace(/baik hati saja malam ini/gi,"baik hati saja "+c.periodPhrase);
  text=text.replace(/Maaf ganggu malam-malam/gi,"Maaf ganggu sekarang");
  if(c.period!=="malam"&&c.period!=="dini hari"){
    text=text.replace(/Menurutmu, kenapa ada orang yang justru lebih mudah bicara saat malam\?/gi,"Menurutmu, kenapa ada orang yang lebih mudah bicara saat suasananya tenang?");
    text=text.replace(/Selamat malam\./gi,"Istirahat yang cukup, ya.");
  }
  text=text.replace(/Hari ini aku lumayan banyak kegiatan\./gi,c.weekend?"Akhir pekan ini aku mencoba menikmati waktu dengan lebih santai.":"Hari "+c.weekday+" ini aku lumayan banyak kegiatan.");
  return text;
}
function updateHomePreview(message,side="in"){
  const preview=$("#whatsAppHome .wa-chat-preview");
  if(!preview)return;
  const dot=preview.querySelector(".wa-unread-dot");
  const text=String(message||"").replace(/\s+/g," ").trim();
  preview.textContent="";
  if(dot)preview.appendChild(dot);
  const label=document.createElement("span");
  label.textContent=(side==="out"?"Kamu: ":"")+text;
  label.style.minWidth="0";
  label.style.overflow="hidden";
  label.style.textOverflow="ellipsis";
  label.style.whiteSpace="nowrap";
  preview.appendChild(label);
}

function addMessage(text,side,stamp=now()){
  if(blocked && side==="in")return;
  $("#dateLabel").textContent=dateText(stamp);
  const row=document.createElement("div");row.className="rowmsg "+side;
  const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=side==="in"?timeAwareText(text,stamp):text;
  const meta=document.createElement("div");meta.className="meta";meta.textContent=(side==="out"?"Kamu":"Unknown")+" · "+timeText(stamp)+(side==="out"?" · Terkirim":"");
  row.append(bubble,meta);$("#messages").appendChild(row);$("#messages").scrollTop=$("#messages").scrollHeight;
  updateHomePreview(text,side);
  if(side==="in"){
    playIncomingBubble();
    // Incoming character message is now awaiting the player's reply.
    if(typeof followupState!=="undefined") scheduleRainaFollowup();
  } else {
    playOutgoingBubble();
    // Any player reply ends the current unanswered streak; next timer starts after Raina responds.
    if(typeof followupState!=="undefined") resetFollowupAfterPlayerReply();
  }
  if(typeof saveGame==="function") saveGame();
}

// SALAH SAMBUNG v0.8.7 — diagnostic instrumentation (no dialogue/mechanics changes)
const SS087_DIAGNOSTICS = true;
let ss087CurrentStage = "idle";
function ss087Snapshot(){
  return {
    stage:ss087CurrentStage,
    rudeCount:Number(rudeCount)||0,
    papCount:Number(papCount)||0,
    papPending:!!papPending,
    blocked:!!blocked,
    characterNamed:!!characterNamed,
    rainaKnown:!!rainaKnown,
    heartLevel:(typeof currentHeartLevel==="function"?(()=>{try{return currentHeartLevel()}catch(e){return "snapshot-error: "+e.message}})():null),
    turn:(typeof state!=="undefined"?state.turn:null),
    playerName:(typeof state!=="undefined"?state.playerName:null)
  };
}
function ss087LogError(stage,error,extra){
  if(!SS087_DIAGNOSTICS)return;
  console.group("[SALAH SAMBUNG v0.8.7] ERROR — "+stage);
  console.error("Exception:",error);
  console.error("Message:",error&&error.message);
  console.error("Stack:",error&&error.stack);
  console.table(ss087Snapshot());
  if(extra!==undefined)console.error("Additional context:",extra);
  console.groupEnd();
}
function ss087Trace(stage,fn){
  const previous=ss087CurrentStage;ss087CurrentStage=stage;
  try{return fn();}
  catch(error){ss087LogError(stage,error);throw error;}
  finally{ss087CurrentStage=previous;}
}
// Wrap the real functions so diagnostics observe their actual execution and rethrow errors unchanged.
const __ss087Learn=learn;
learn=function(...args){return ss087Trace("learn()",()=>__ss087Learn.apply(this,args));};
const __ss087PapReply=papReply;
papReply=function(...args){return ss087Trace("papReply()",()=>__ss087PapReply.apply(this,args));};
const __ss087AddMessage=addMessage;
addMessage=function(...args){return ss087Trace("addMessage("+(args[1]||"unknown")+")",()=>__ss087AddMessage.apply(this,args));};
const __ss087AddPhotoMessage=addPhotoMessage;
addPhotoMessage=function(...args){return ss087Trace("addPhotoMessage()",()=>__ss087AddPhotoMessage.apply(this,args));};
window.addEventListener("error",event=>{
  ss087LogError("window.error",event.error||new Error(event.message),{filename:event.filename,lineno:event.lineno,colno:event.colno});
});
window.addEventListener("unhandledrejection",event=>{
  ss087LogError("unhandledrejection",event.reason instanceof Error?event.reason:new Error(String(event.reason)));
});

// Raina follow-up bertahap: 1 menit, 3 menit berikutnya, lalu 5 menit berikutnya.
const followupStorageKey = "salahSambungRainaFollowup_v2";
const FOLLOWUP_DELAYS = [1, 3, 5].map(minutes => minutes * 60 * 1000);
const FOLLOWUP_LIMIT = 3;
let followupState = { dueAt: 0, count: 0, lastMessage: "", active: false };
let followupTimer = null;
try {
  const saved = JSON.parse(localStorage.getItem(followupStorageKey) || "null");
  if (saved && typeof saved === "object") {
    followupState = {
      dueAt: Number(saved.dueAt) || 0,
      count: Math.max(0, Math.min(FOLLOWUP_LIMIT, Number(saved.count) || 0)),
      lastMessage: String(saved.lastMessage || ""),
      active: !!saved.active
    };
  }
} catch (e) {}
function saveFollowupState() {
  try { localStorage.setItem(followupStorageKey, JSON.stringify(followupState)); } catch (e) {}
}
function clearFollowupTimer() {
  if (followupTimer) clearTimeout(followupTimer);
  followupTimer = null;
}
function resetFollowupAfterPlayerReply() {
  clearFollowupTimer();
  followupState = { dueAt: 0, count: 0, lastMessage: "", active: false };
  saveFollowupState();
}
function scheduleRainaFollowup() {
  clearFollowupTimer();
  if (blocked || followupState.count >= FOLLOWUP_LIMIT) {
    followupState.active = false;
    followupState.dueAt = 0;
    saveFollowupState();
    return;
  }
  followupState.active = true;
  if (!followupState.dueAt) {
    followupState.dueAt = Date.now() + FOLLOWUP_DELAYS[followupState.count];
  }
  saveFollowupState();
  followupTimer = setTimeout(sendRainaFollowup, Math.max(0, followupState.dueAt - Date.now()));
}
function endAfterIdleConfession() {
  if (blocked) return;
  blocked = true;
  idleGameOverCallPending = true;
  clearSavedGame();
  followupState.active = false;
  followupState.dueAt = 0;
  saveFollowupState();
  const note = document.createElement("div");
  note.className = "system-note";
  note.textContent = "Raina telah memblokir nomor ini. Dia tidak ingin melanjutkan percakapan.";
  $("#messages").append(note);
  $("#messages").scrollTop = $("#messages").scrollHeight;
  $("#presence").textContent = "Anda telah diblokir";
  updateContactIdentity();
  $("#messageInput").disabled = true;
  $("#messageInput").placeholder = "Anda tidak dapat membalas";
  $("#chatForm").querySelector("button").disabled = true;
  $(".avatar").style.cursor = "pointer";
  $(".name").style.cursor = "pointer";
  $("#profileBio").textContent = "Ada satu kenangan terakhir yang Raina tinggalkan.";
  $("#profileStatus").textContent = "“Ada perasaan yang terlambat disampaikan.”";
}
function sendRainaFollowup() {
  clearFollowupTimer();
  if (blocked || !followupState.active || followupState.count >= FOLLOWUP_LIMIT) return;

  const idleBank = bankData.idleFollowupBank;
  const stage = followupState.count;
  if (stage === 0 || stage === 1) {
    const choices = stage === 0 ? idleBank.stage1 : idleBank.stage2;
    const message = pick(choices, "idle-stage-" + (stage + 1));
    followupState.count = stage + 1;
    followupState.lastMessage = message;
    followupState.dueAt = Date.now() + FOLLOWUP_DELAYS[followupState.count];
    followupState.active = true;
    saveFollowupState();
    addMessage(message, "in");
    scheduleRainaFollowup();
    return;
  }

  // Tahap ketiga: pengakuan, langsung hati merah, PAP spesial, lalu Game Over.
  state.relationshipScore = Math.max(state.relationshipScore, 22);
  forcedHeartLevel=6;
  updateContactIdentity();
  const confession = pick(idleBank.stage3Confession, "idle-stage-3-confession");
  const offer = pick(idleBank.specialMomentOffer, "idle-special-moment-offer");
  followupState.count = FOLLOWUP_LIMIT;
  followupState.lastMessage = confession;
  followupState.dueAt = 0;
  followupState.active = false;
  saveFollowupState();

  addMessage(confession, "in");
  setTimeout(() => {
    if (blocked) return;
    addMessage(offer, "in");
    setTimeout(() => {
      if (blocked) return;
      papPending = true;
      addPhotoMessage(9);
      setTimeout(endAfterIdleConfession, 1500);
    }, 850);
  }, 1100);
}
function resumeRainaFollowup() {
  if (followupState.active && followupState.count < FOLLOWUP_LIMIT) scheduleRainaFollowup();
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && followupState.active && followupState.dueAt && Date.now() >= followupState.dueAt) {
    sendRainaFollowup();
  }
});
window.addEventListener("pageshow", () => {
  if (followupState.active && followupState.dueAt && Date.now() >= followupState.dueAt) {
    sendRainaFollowup();
  } else {
    resumeRainaFollowup();
  }
});

// Simpan seluruh progres chat dan game di localStorage, seperti penyimpanan skor Firebird.
// Data hanya berada di browser/perangkat yang sama dan origin yang sama.
function serializeGameState() {
  return {
    version: 1,
    savedAt: Date.now(),
    state: {
      ...state,
      words: Array.from(state.words.entries()),
      links: Array.from(state.links.entries()).map(([k,v])=>[k,Array.from(v.entries())]),
      topics: Array.from(state.topics.entries()),
      profileAsked: Array.from(state.profileAsked),
      revealed: Array.from(state.revealed)
    },
    flags: { papCount, characterNamed, rainaKnown, blocked, rudeCount, papPending, lastPapDate, lastPapHeartLevel, lastPapAt, firstPapAt, papQuotaDate, papUsedToday, brownBonusUsed, pendingPapKind, pendingPapSlot, revealedSpecialPhoto, forcedHeartLevel, sentPhotoIndices },
    followupState,
    papSlotUse,
    chatOpened,
    messages: Array.from($("#messages").children).map(el => {
      if (el.classList.contains("rowmsg")) {
        if (el.classList.contains("photo")) {
          const img=el.querySelector("img");
          return { type:"photo", index:Number(el.dataset.photoIndex), caption:el.querySelector(".photo-caption")?.textContent||"", meta:el.querySelector(".meta")?.textContent||"" };
        }
        return { type:"message", side:el.classList.contains("out")?"out":"in", text:el.querySelector(".bubble")?.textContent||"", meta:el.querySelector(".meta")?.textContent||"" };
      }
      if (el.classList.contains("system-note")) return { type:"system", text:el.textContent||"" };
      return null;
    }).filter(Boolean)
  };
}
function saveGame() {
  try {
    if (blocked) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(serializeGameState()));
  } catch (e) { /* Storage may be disabled or full; game remains playable in memory. */ }
}
function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(followupStorageKey);
  } catch (e) {}
}
function restoreGame() {
  let saved=null;
  try { saved=JSON.parse(localStorage.getItem(SAVE_KEY)||"null"); } catch(e) {}
  if (!saved || saved.version!==1 || !saved.state) return false;
  try {
    const s=saved.state;
    Object.assign(state,s.state||s);
    if(!Number.isFinite(Number(s.relationshipActiveMs))){
      state.relationshipActiveMs=0;
      state.lastPlayerActivityAt=0;
      state.relationshipLastSyncAt=0;
    }else{
      state.relationshipActiveMs=Math.max(0,Number(s.relationshipActiveMs)||0);
      // Save lama belum memiliki penanda sync terpisah. Demi mencegah
      // waktu saat game ditutup ikut dihitung, hentikan sesi aktivitas lama.
      if(!Number.isFinite(Number(s.relationshipLastSyncAt))){
        state.lastPlayerActivityAt=0;
        state.relationshipLastSyncAt=0;
      }else{
        state.lastPlayerActivityAt=Math.max(0,Number(s.lastPlayerActivityAt)||0);
        state.relationshipLastSyncAt=Math.max(0,Number(s.relationshipLastSyncAt)||0);
      }
    }
    state.words=new Map(s.words||[]);
    state.links=new Map((s.links||[]).map(([k,v])=>[k,new Map(v)]));
    state.topics=new Map(s.topics||[]);
    state.profileAsked=new Set(s.profileAsked||[]);
    state.revealed=new Set(s.revealed||[]);

    const f=saved.flags||{};
    papCount=Number(f.papCount)||0;
    characterNamed=!!f.characterNamed;
    rainaKnown=!!f.rainaKnown;
    blocked=!!f.blocked;
    rudeCount=Number(f.rudeCount)||0;
    papPending=!!f.papPending;
    pendingPapKind=f.pendingPapKind||"";
    pendingPapSlot=f.pendingPapSlot||"";
    lastPapDate=f.lastPapDate||"";
    lastPapHeartLevel=Number.isFinite(f.lastPapHeartLevel)?f.lastPapHeartLevel:-1;
    lastPapAt=Number(f.lastPapAt)||0;
    firstPapAt=Number(f.firstPapAt)||lastPapAt;
    papQuotaDate=f.papQuotaDate||"";
    papUsedToday=Number(f.papUsedToday)||0;
    brownBonusUsed=!!f.brownBonusUsed;
    revealedSpecialPhoto=false;
    forcedHeartLevel=Number(f.forcedHeartLevel)||0;
    sentPhotoIndices.splice(0,sentPhotoIndices.length,...(f.sentPhotoIndices||[]));

    if(saved.followupState) {
      followupState={
        dueAt:Number(saved.followupState.dueAt)||0,
        count:Math.max(0,Math.min(FOLLOWUP_LIMIT,Number(saved.followupState.count)||0)),
        lastMessage:String(saved.followupState.lastMessage||""),
        active:!!saved.followupState.active
      };
    }
    Object.keys(papSlotUse).forEach(k=>delete papSlotUse[k]);
    Object.assign(papSlotUse,saved.papSlotUse||{});
    chatOpened=!!saved.chatOpened;

    if(characterNamed && rainaKnown) revealCharacterProfile();
    $("#messages").innerHTML="";
    (saved.messages||[]).forEach(item=>{
      if(item.type==="message"){
        const row=document.createElement("div");row.className="rowmsg "+item.side;
        const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=item.text;
        const meta=document.createElement("div");meta.className="meta";meta.textContent=item.meta;
        row.append(bubble,meta);$("#messages").append(row);
      } else if(item.type==="photo" && Number.isInteger(item.index) && item.index>=0 && item.index<CHARACTER_PHOTOS.length){
        const row=document.createElement("div");row.className="rowmsg in photo";row.dataset.photoIndex=String(item.index);
        const bubble=document.createElement("div");bubble.className="bubble";
        const image=document.createElement("img");image.className="photo-bubble";image.src=CHARACTER_PHOTOS[item.index];image.alt="PAP Raina";
        if(item.index===SPECIAL_PHOTO_INDEX&&!revealedSpecialPhoto)image.classList.add("special-spoiler");
        image.addEventListener("click",()=>{
          if(item.index===SPECIAL_PHOTO_INDEX&&!paymentSessionUnlocks.has(SPECIAL_PHOTO_INDEX)){requestSpecialPhotoPurchase();return;}
          showPhoto(item.index);
        });
        const caption=document.createElement("div");caption.className="photo-caption";caption.textContent=item.caption;
        bubble.append(image,caption);row.append(bubble);$("#messages").append(row);
      } else if(item.type==="system"){
        const note=document.createElement("div");note.className="system-note";note.textContent=item.text;$("#messages").append(note);
      }
    });
    $("#messages").scrollTop=$("#messages").scrollHeight;
    if(saved.messages?.length){
      const last=saved.messages[saved.messages.length-1];
      updateHomePreview(last.type==="photo"?"Mengirim foto":(last.text||last.caption||""), last.side||"in");
    }
    updateContactIdentity();
    if(blocked){
      $("#presence").textContent="Anda telah diblokir";
      $("#messageInput").disabled=true;
      $("#messageInput").placeholder="Anda tidak dapat membalas";
      $("#chatForm").querySelector("button").disabled=true;
    } else if(followupState.active) {
      resumeRainaFollowup();
    }
    return true;
  } catch(e) {
    console.warn("Save game tidak dapat dipulihkan:",e);
    return false;
  }
}
window.addEventListener("pagehide",saveGame);
document.addEventListener("visibilitychange",()=>{ if(document.hidden) saveGame(); });


function showTyping(on){$("#typing").classList.toggle("show",on);if(on)$("#messages").scrollTop=$("#messages").scrollHeight;}
$("#dateLabel").textContent=dateText();
$("#messages").innerHTML="";
const opening=[["in","Halo… maaf, ini benar nomor yang tadi aku hubungi?"],["out","Kayaknya kamu salah nomor."],["in","Aduh, iya ya. Maaf banget, aku salah simpan satu angka."],["out","Hehe, nggak apa-apa."],["in","Untung kamu jawab baik-baik. Aku sempat takut dikira orang iseng."],["in","Kamu lagi sibuk atau kebetulan masih pegang HP?"]];
let chatOpened=false;
function showScreen(id){
  ["splash","whatsAppHome","conversation"].forEach(x=>$("#"+x).classList.toggle("active",x===id));
}
function enterChat(){
  showScreen("conversation");
  if(chatOpened){setTimeout(()=>$("#messageInput").focus(),80);return;}
  chatOpened=true;
  const base=new Date(Date.now()-5*60000);
  opening.forEach(([side,message],i)=>{
    const row=document.createElement("div");row.className="rowmsg "+side;
    const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=message;
    const meta=document.createElement("div");meta.className="meta";meta.textContent=(side==="out"?"Kamu":"Unknown")+" · "+timeText(new Date(base.getTime()+i*45000))+(side==="out"?" · Terkirim":"");
    row.append(bubble,meta);$("#messages").appendChild(row);
  });
  $("#messages").scrollTop=$("#messages").scrollHeight;
  updateHomePreview(opening[opening.length-1][1],"in");
  // Opening incoming bubbles receive a soft chat sound after audio is unlocked.
  playIncomingBubble();
  if(typeof followupState!=="undefined") scheduleRainaFollowup();
  if(typeof saveGame==="function") saveGame();
  setTimeout(()=>$("#messageInput").focus(),120);
}

let idleGameOverCallPending=false;
let callRingtoneTimer=null;
let callSpeechUtterance=null;
let callAnswerTimer=null;
let callEndTimer=null;
let rainaNewsTimer=null;
const callerVoiceAudio=new Audio("assets/audio/caller-serena.mp3");
callerVoiceAudio.preload="auto";
callerVoiceAudio.volume=0.75;
let callerVoiceBuffer=null,callerVoiceBufferPromise=null,callerVoiceSource=null,callerVoiceGainNode=null;
let speakerphoneEnabled=false;
function prepareCallerVoice(){
  if(callerVoiceBuffer)return Promise.resolve(callerVoiceBuffer);
  if(callerVoiceBufferPromise)return callerVoiceBufferPromise;
  callerVoiceBufferPromise=(async()=>{
    try{
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)return null;
      if(!audioCtx)audioCtx=new Ctx();
      const encoded=callerVoiceAudio.src.split(",")[1];
      const raw=atob(encoded);
      const bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      callerVoiceBuffer=await audioCtx.decodeAudioData(bytes.buffer);
      return callerVoiceBuffer;
    }catch(e){callerVoiceBufferPromise=null;return null;}
  })();
  return callerVoiceBufferPromise;
}

function stopCallRingtone(){
  if(callRingtoneTimer){clearInterval(callRingtoneTimer);callRingtoneTimer=null;}
}
function playCallRingtone(){
  stopCallRingtone();
  armAudioUnlock();
  const startRing=()=>{
    if(!audioCtx)return;
    audioCtx.resume().then(()=>{
      audioReady=audioCtx.state==="running";
      if(!audioReady)return;
      const ring=()=>{
        tone(520,0,.24,.75,"sine");
        tone(660,.28,.24,.75,"sine");
        tone(520,.56,.24,.75,"sine");
      };
      ring();
      callRingtoneTimer=setInterval(ring,1800);
    }).catch(()=>{});
  };
  startRing();
}
function showIncomingCall(){
  const overlay=$("#incomingCallOverlay");
  if(!overlay)return;
  overlay.hidden=false;
  armAudioUnlock();
  prepareCallerVoice();
  playCallRingtone();
}
function speakCallerLine(){
  try{
    if(callerVoiceSource){try{callerVoiceSource.stop();}catch(e){} callerVoiceSource=null;}callerVoiceGainNode=null;
    if(callerVoiceBuffer && audioCtx){
      const source=audioCtx.createBufferSource();
      const gain=audioCtx.createGain();
      source.buffer=callerVoiceBuffer;
      gain.gain.value=speakerphoneEnabled?1:0.75;
      callerVoiceGainNode=gain;
      source.connect(gain);
      gain.connect(audioCtx.destination);
      source.onended=()=>{
        callerVoiceSource=null;callerVoiceGainNode=null;
        if(callEndTimer)clearTimeout(callEndTimer);
        callEndTimer=setTimeout(finishIncomingCall,2000);
      };
      callerVoiceSource=source;
      audioCtx.resume().then(()=>{
        source.start(audioCtx.currentTime);
      }).catch(()=>{
        $("#activeCallStatus").textContent="Panggilan tersambung";
        if(callEndTimer)clearTimeout(callEndTimer);
        callEndTimer=setTimeout(finishIncomingCall,2000);
      });
      return;
    }
    // Fallback for browsers without WebAudio decoding support.
    callerVoiceAudio.pause();
    callerVoiceAudio.currentTime=0;
    callerVoiceAudio.volume=speakerphoneEnabled?1:0.75;
    callerVoiceAudio.onended=()=>{
      if(callEndTimer)clearTimeout(callEndTimer);
      callEndTimer=setTimeout(finishIncomingCall,2000);
    };
    const playback=callerVoiceAudio.play();
    if(playback&&typeof playback.catch==="function")playback.catch(()=>{
      if(callEndTimer)clearTimeout(callEndTimer);
      callEndTimer=setTimeout(finishIncomingCall,2000);
    });
  }catch(e){
    if(callEndTimer)clearTimeout(callEndTimer);
    callEndTimer=setTimeout(finishIncomingCall,2000);
  }
}
function finishIncomingCall(){
  stopCallRingtone();
  if(callAnswerTimer){clearTimeout(callAnswerTimer);callAnswerTimer=null;}
  if(callEndTimer){clearTimeout(callEndTimer);callEndTimer=null;}
  if(callerVoiceSource){try{callerVoiceSource.stop();}catch(e){} callerVoiceSource=null;}
  callerVoiceAudio.pause();
  callerVoiceAudio.currentTime=0;
  if(window.speechSynthesis)window.speechSynthesis.cancel();
  $("#incomingCallOverlay").hidden=true;
  $("#activeCallOverlay").hidden=true;
  idleGameOverCallPending=false;
  scheduleRainaNews();
}
function acceptIncomingCall(){
  armAudioUnlock();
  stopCallRingtone();
  $("#incomingCallOverlay").hidden=true;
  $("#activeCallOverlay").hidden=false;
  $("#activeCallStatus").textContent="Panggilan tersambung";
  if(callAnswerTimer)clearTimeout(callAnswerTimer);
  callAnswerTimer=setTimeout(()=>{
    callAnswerTimer=null;
    speakCallerLine();
  },1000);
}
$("#speakerCall").addEventListener("click",()=>{
  speakerphoneEnabled=!speakerphoneEnabled;
  const button=$("#speakerCall");
  button.classList.toggle("active",speakerphoneEnabled);
  button.setAttribute("aria-pressed",String(speakerphoneEnabled));
  button.setAttribute("aria-label",speakerphoneEnabled?"Matikan loadspeaker":"Aktifkan loadspeaker");
  if(callerVoiceGainNode)callerVoiceGainNode.gain.value=speakerphoneEnabled?1:0.75;
  callerVoiceAudio.volume=speakerphoneEnabled?1:0.75;
});
$("#acceptCall").addEventListener("click",()=>{
  speakerphoneEnabled=false;
  const speaker=$("#speakerCall");
  speaker.classList.remove("active");
  speaker.setAttribute("aria-pressed","false");
  speaker.setAttribute("aria-label","Aktifkan loadspeaker");
  acceptIncomingCall();
});
$("#declineCall").addEventListener("click",finishIncomingCall);
$("#hangupCall").addEventListener("click",finishIncomingCall);

function scheduleRainaNews(){
  const toast=$("#rainaNewsToast");
  if(!blocked || !toast)return;
  toast.hidden=true;
  if(rainaNewsTimer)clearTimeout(rainaNewsTimer);
  rainaNewsTimer=setTimeout(()=>{toast.hidden=false;},3000);
}
$("#backHome").addEventListener("click",()=>{
  showScreen("whatsAppHome");
  if(idleGameOverCallPending){
    setTimeout(showIncomingCall,850);
  }else{
    scheduleRainaNews();
  }
});
function closeRainaNews(){
  $("#rainaNewsOverlay").classList.remove("active");
  const toast=$("#rainaNewsToast");
  if(toast)toast.hidden=true;
  if(rainaNewsTimer){clearTimeout(rainaNewsTimer);rainaNewsTimer=null;}
}
$("#rainaNewsToast").addEventListener("click",()=>$("#rainaNewsOverlay").classList.add("active"));
$("#closeRainaNews").addEventListener("click",closeRainaNews);
$("#rainaNewsOverlay").addEventListener("click",e=>{
  if(e.target.id==="rainaNewsOverlay")closeRainaNews();
});

const AGE_COOKIE_NAME="ss_age_confirmed";
function hasAgeConsent(){
  return document.cookie.split(";").some(part=>part.trim()===AGE_COOKIE_NAME+"=yes");
}
function saveAgeConsent(){
  const secure=location.protocol==="https:"?"; Secure":"";
  document.cookie=AGE_COOKIE_NAME+"=yes; Max-Age=31536000; Path=/; SameSite=Lax"+secure;
}
function showAgeGate(){
  showScreen("conversation");
  $("#ageDenied").classList.remove("active");
  $("#ageGate").classList.add("active");
}
function showAgeDenied(){
  $("#ageGate").classList.remove("active");
  $("#ageDenied").classList.add("active");
}
$("#ageYes").addEventListener("click",()=>{
  saveAgeConsent();
  $("#ageGate").classList.remove("active");
  $("#ageDenied").classList.remove("active");
  showScreen("conversation");
  enterChat();
  setTimeout(()=>$("#messageInput").focus(),100);
});
$("#ageNo").addEventListener("click",showAgeDenied);
$("#openRainaChat").addEventListener("click",()=>{armAudioUnlock();if(hasAgeConsent())enterChat();else showAgeGate();});
// First-visit player guide appears before the splash logo. Once accepted, it
// is remembered on this browser; returning players proceed directly to splash.
const HOW_TO_PLAY_KEY="ss_how_to_play_seen_v1";
function hasSeenHowToPlay(){
  try{return localStorage.getItem(HOW_TO_PLAY_KEY)==="yes";}catch(e){return false;}
}
function beginSplashSequence(){
  $("#howToPlay").classList.remove("active");
  showScreen("splash");
  notificationPending=true;
  if(unlockAudio()){
    notificationPending=false;notificationPlayed=true;playNotification();
  }
  setTimeout(()=>{
    if(hasAgeConsent()){
      showScreen("conversation");
      enterChat();
    }else{
      showAgeGate();
    }
  },2400);
}
$("#howToPlayContinue").addEventListener("click",()=>{
  try{localStorage.setItem(HOW_TO_PLAY_KEY,"yes");}catch(e){}
  beginSplashSequence();
});
const restoredGame=restoreGame();
setInterval(()=>{if(chatOpened&&!blocked){syncLoveActivity();updateContactIdentity();saveGame();}},30000);
if(hasSeenHowToPlay()){
  beginSplashSequence();
}else{
  $("#howToPlay").classList.add("active");
  showScreen("splash");
}

$("#chatForm").addEventListener("submit",e=>{
  e.preventDefault();armAudioUnlock();
  const input=$("#messageInput"),v=input.value.trim();if(!v||blocked)return;
  registerPlayerLoveActivity();
  addMessage(v,"out");input.value="";input.focus();showTyping(true);
  // A little breathing room before the character replies; longer messages take slightly longer to read.
  const delay=Math.min(3200,1100+Math.min(v.length*18,1900)+Math.random()*450);
  setTimeout(()=>{
    try {
      const answer=respond(v);
      if(answer!=="__PHOTO_SENT__" && answer!=="__BLOCKED__" && !blocked)addMessage(answer,"in");
      if(typeof saveGame==="function" && !blocked) saveGame();
    } catch(replyError) {
      ss087LogError("chat submit → respond() pipeline",replyError,{playerMessage:v});
      console.error("SALAH SAMBUNG reply pipeline error:",replyError);
      if(!blocked)addMessage("Maaf, tadi pesanku sempat bermasalah. Coba kirim lagi, ya.", "in");
      if(typeof saveGame==="function" && !blocked) saveGame();
    } finally {
      showTyping(false);
    }
  },delay);
});
$("#infoButton").addEventListener("click",()=>{if(blocked)openProfile();else addMessage("Belum ada nama di kontakmu. Kita masih dua orang asing yang kebetulan sedang mengobrol.","in");});
$(".avatar").addEventListener("click",openProfile);$(".name").addEventListener("click",openProfile);
$(".avatar").style.cursor="pointer";$(".name").style.cursor="pointer";
$("#profileBack").addEventListener("click",closeProfile);
$("#profileAvatar").addEventListener("click",showProfilePortrait);
$("#profileAvatar").style.cursor="pointer";
$("#closeViewer").addEventListener("click",closePhoto);
document.addEventListener("contextmenu",e=>{
  if(e.target.closest(".gallery-photo, .photo-bubble, #profileAvatar")){
    e.preventDefault();
    e.stopPropagation();
  }
},true);
$("#photoViewer").addEventListener("contextmenu",e=>{e.preventDefault();exportWatermarkedPhoto();});
document.addEventListener("dragstart",e=>{
  if(e.target.closest(".gallery-photo, .photo-bubble, #profileAvatar"))e.preventDefault();
},true);
$("#photoViewer").addEventListener("click",e=>{if(e.target.id==="photoViewer")closePhoto();});
$("#paymentClose").addEventListener("click",closePaymentOverlay);
$("#paymentLayer").addEventListener("click",e=>{if(e.target.id==="paymentLayer")closePaymentOverlay();});
let selectedPaymentProof=null;
$("#paymentProofInput").addEventListener("change",e=>{
  const file=e.target.files&&e.target.files[0];if(!file)return;
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)){selectedPaymentProof=null;$("#paymentCheckButton").disabled=true;$("#paymentStatus").textContent="Format file tidak didukung. Gunakan PNG, JPG, atau WEBP.";return;}
  if(file.size>12*1024*1024){selectedPaymentProof=null;$("#paymentCheckButton").disabled=true;$("#paymentStatus").textContent="Ukuran screenshot maksimal 12 MB.";return;}
  selectedPaymentProof=file;$("#paymentUploadLabel").textContent=file.name;
  $("#paymentStatus").textContent="Screenshot siap diperiksa. Tekan tombol periksa pembayaran.";
  $("#paymentCheckButton").disabled=false;
});
async function runPaymentOCR(file){
  if(!window.Tesseract)throw new Error("Mesin OCR belum termuat. Periksa koneksi internet lalu muat ulang halaman.");
  const result=await window.Tesseract.recognize(file,"eng",{logger:m=>{
    if(m.status==="recognizing text")$("#paymentStatus").textContent="Membaca bukti transaksi… "+Math.round((m.progress||0)*100)+"%";
  }});
  return (result.data&&result.data.text)||"";
}
$("#paymentCheckButton").addEventListener("click",async()=>{
  if(!selectedPaymentProof||!pendingPaymentItem)return;
  const button=$("#paymentCheckButton");button.disabled=true;button.textContent="MEMERIKSA…";
  try{
    $("#paymentStatus").textContent="Membaca teks pada screenshot…";
    const ocrText=await runPaymentOCR(selectedPaymentProof);
    if(!ocrText.trim())throw new Error("Teks bukti tidak terbaca. Coba screenshot yang lebih jelas.");
    $("#paymentStatus").textContent="Mencocokkan nominal dan status transaksi…";
    let response;
    try {
      response=await fetch(PAYMENT_WORKER_URL.replace(/\/$/,"")+"/verify",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ocrText,expectedAmount:pendingPaymentItem.price,photoId:pendingPaymentItem.photoId,sessionId:PAYMENT_SESSION_ID})
      });
    } catch (networkError) {
      throw new Error("Tidak dapat terhubung ke Cloudflare Worker. Pastikan Worker sudah di-deploy, URL benar, dan endpoint /health bisa dibuka. Detail: "+(networkError.message||"koneksi/CORS gagal"));
    }
    let data={};try{data=await response.json();}catch(e){}
    if(!response.ok||!data.ok)throw new Error(data.message||"Bukti pembayaran belum dapat diverifikasi.");
    // Unlocks exist only in this page's memory; refreshing the page clears them.
    paymentSessionUnlocks.add(pendingPaymentItem.photoIndex);
    const item=pendingPaymentItem;pendingPaymentItem=null;$("#paymentLayer").classList.remove("active");
    button.textContent="PERIKSA PEMBAYARAN";button.disabled=true;selectedPaymentProof=null;
    if(item.kind==="regular")renderGallery();
    if(item.kind==="special"){
      const bubble=document.querySelector('.rowmsg.photo[data-photo-index="'+SPECIAL_PHOTO_INDEX+'"] .photo-bubble');
      if(bubble)bubble.classList.remove("special-spoiler");
      const preview=$("#viewerImage");preview.classList.remove("locked-preview");preview.src=CHARACTER_PHOTOS[SPECIAL_PHOTO_INDEX];
      currentViewerPhotoIndex=SPECIAL_PHOTO_INDEX;$("#photoViewer").classList.add("active");
    }else{
      currentViewerPhotoIndex=item.photoIndex;$("#viewerImage").classList.remove("locked-preview");$("#viewerImage").src=CHARACTER_PHOTOS[item.photoIndex];$("#photoViewer").classList.add("active");
    }
    if(blocked)renderGallery();
    alert(data.message||"Pembayaran cocok. Foto berhasil dibuka untuk sesi ini.");
  }catch(error){
    $("#paymentStatus").textContent=error.message||"Pemeriksaan gagal. Coba lagi.";
    button.disabled=!selectedPaymentProof;
  }finally{button.textContent="PERIKSA PEMBAYARAN";}
});

})().catch(err=>{console.error('SALAH SAMBUNG init error:',err);document.body.innerHTML='<div style="padding:24px;color:white;background:#081426;font:16px sans-serif">Gagal memuat bank.json. Pastikan folder proyek di-host melalui server atau GitHub Pages.</div>';});
