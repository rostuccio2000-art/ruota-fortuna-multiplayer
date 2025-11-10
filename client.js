const socket = io();
const nicknameInput = document.getElementById('nickname');
const setNicknameBtn = document.getElementById('setNickname');
const lobby = document.getElementById('lobby');
const nicknameDiv = document.getElementById('nicknameDiv');
const createBtn = document.getElementById('create');
const joinBtn = document.getElementById('join');
const roomInput = document.getElementById('roomInput');
const roomInfo = document.getElementById('roomInfo');
const gameDiv = document.getElementById('game');
const maskedDiv = document.getElementById('masked');
const spinBtn = document.getElementById('spin');
const wheelResultDiv = document.getElementById('wheelResult');
const letterInput = document.getElementById('letter');
const guessLetterBtn = document.getElementById('guessLetter');
const guessWordBtn = document.getElementById('guessWord');
const wholeGuessInput = document.getElementById('wholeGuess');
const statusDiv = document.getElementById('status');
const scoresDiv = document.getElementById('scores');

let currentRoom = null;
let myTurn = false;
let nickname = '';

setNicknameBtn.onclick = ()=>{
  const n = nicknameInput.value.trim();
  if(!n){ alert('Inserisci un nickname'); return; }
  nickname=n;
  socket.emit('setNickname',{nickname});
  nicknameDiv.style.display='none';
  lobby.style.display='block';
};

createBtn.onclick = ()=>{ socket.emit('createRoom'); };
joinBtn.onclick = ()=>{ const r=roomInput.value.trim().toUpperCase(); if(r) socket.emit('joinRoom',{roomId:r}); };

socket.on('roomCreated',({roomId})=>{ roomInfo.textContent='Stanza creata: '+roomId+' — condividi il codice'; currentRoom=roomId; lobby.style.display='none'; gameDiv.style.display='block'; statusDiv.textContent='In attesa di un altro giocatore...'; });
socket.on('joined',({roomId})=>{ currentRoom=roomId; lobby.style.display='none'; gameDiv.style.display='block'; statusDiv.textContent='Sei entrato nella stanza '+roomId; });
socket.on('playerJoined',({player})=>{ statusDiv.textContent=`Giocatore ${player.nickname} connesso.`; if(nickname){ const startBtn=document.createElement('button'); startBtn.textContent='Avvia partita'; startBtn.onclick=()=>socket.emit('startGame',{roomId:currentRoom}); roomInfo.appendChild(startBtn); } });
socket.on('gameStarted',({masked,players})=>{ maskedDiv.textContent=masked; updateScores(players.map(p=>({nickname:p.nickname,id:p.id}))); statusDiv.textContent='Partita avviata!'; });
socket.on('yourTurn',()=>{ myTurn=true; statusDiv.textContent='È il tuo turno!'; });
spinBtn.onclick=()=>{ if(!myTurn){ alert('Non è il tuo turno'); return; } socket.emit('spinWheel',{roomId:currentRoom}); };
socket.on('wheelResult',({outcome})=>{ wheelResultDiv.textContent='Risultato: '+outcome; });
guessLetterBtn.onclick=()=>{ if(!myTurn){ alert('Non è il tuo turno'); return; } const l=letterInput.value.trim(); if(!l) return; socket.emit('guessLetter',{roomId:currentRoom,letter:l}); };
socket.on('letterResult',({player,letter,occurrences,masked,scores})=>{ maskedDiv.textContent=masked; updateScores(scores); myTurn=false; statusDiv.textContent=(occurrences>0?`La lettera ${letter} compare ${occurrences} volte.`:`La lettera ${letter} non è presente.`); });
guessWordBtn.onclick=()=>{ if(!myTurn){ alert('Non è il tuo turno'); return; } const g=wholeGuessInput.value.trim(); if(!g) return; socket.emit('guessWord',{roomId:currentRoom,guess:g}); };
socket.on('wrongGuess',({player})=>{ statusDiv.textContent=`${player.nickname} ha sbagliato. Turno successivo.`; myTurn=false; });
socket.on('roundEnd',({winner,word,scores})=>{ maskedDiv.textContent=word; updateScores(scores); statusDiv.textContent=`Fine round! Vincitore: ${winner}. Parola: ${word}`; myTurn=false; });
function updateScores(scores){ scoresDiv.innerHTML='<h3>Punteggi</h3>'+Object.keys(scores).map(id=>`<div>${id}: ${scores[id]}</div>`).join(''); }