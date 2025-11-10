const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const fs = require('fs');
const PORT = process.env.PORT || 3000;

app.use(express.static('public'));

// Lista parole
const WORDS = fs.readFileSync('./public/words.txt', 'utf8').split('\n').map(s=>s.trim()).filter(Boolean);

const rooms = {}; // { roomId: { players: [{id,nickname}], host, word, revealed, turnIndex, scores } }

function maskWord(word, revealedLetters){
  return word.split('').map(ch => (ch===' ' ? ' ' : (revealedLetters.has(ch.toLowerCase()) ? ch : '_'))).join('');
}

function pickWord(){ return WORDS[Math.floor(Math.random()*WORDS.length)].toUpperCase(); }

io.on('connection', socket => {
  let playerNickname = '';

  socket.on('setNickname', ({nickname}) => { playerNickname = nickname; });

  socket.on('createRoom', () => {
    const roomId = Math.random().toString(36).slice(2,7).toUpperCase();
    rooms[roomId] = { players: [{id: socket.id, nickname: playerNickname}], host: socket.id, word: null, revealed: new Set(), turnIndex: 0, scores: {[socket.id]:0}, started:false };
    socket.join(roomId);
    socket.emit('roomCreated', { roomId });
  });

  socket.on('joinRoom', ({roomId}) => {
    if(!rooms[roomId]){ socket.emit('err','Stanza non trovata'); return; }
    if(rooms[roomId].players.length>=6){ socket.emit('err','Stanza piena'); return; }
    rooms[roomId].players.push({id: socket.id, nickname: playerNickname});
    rooms[roomId].scores[socket.id]=0;
    socket.join(roomId);
    io.to(roomId).emit('playerJoined', { player: {id: socket.id, nickname: playerNickname} });
    socket.emit('joined', { roomId });
  });

  socket.on('startGame', ({roomId}) => {
    const room = rooms[roomId]; if(!room) return;
    room.word = pickWord();
    room.revealed = new Set();
    room.started = true;
    room.turnIndex = 0;
    io.to(roomId).emit('gameStarted', { masked: maskWord(room.word, room.revealed), players: room.players });
    io.to(room.players[room.turnIndex].id).emit('yourTurn');
  });

  socket.on('spinWheel', ({roomId}) => {
    const room = rooms[roomId]; if(!room) return;
    const outcomes = [100,200,300,400,500,'BANKRUPT','PASSA'];
    const outcome = outcomes[Math.floor(Math.random()*outcomes.length)];
    io.to(roomId).emit('wheelResult', { outcome });
  });

  socket.on('guessLetter', ({roomId, letter}) => {
    const room = rooms[roomId]; if(!room) return;
    letter = letter.toUpperCase();
    const occurrences = [...room.word].filter(c=>c===letter).length;
    if(occurrences>0) room.revealed.add(letter.toLowerCase()), room.scores[socket.id] += 100*occurrences;
    const masked = maskWord(room.word, room.revealed);
    io.to(roomId).emit('letterResult', { player: {id: socket.id, nickname: playerNickname}, letter, occurrences, masked, scores: room.scores });
    if(!masked.includes('_')) { io.to(roomId).emit('roundEnd', { winner: playerNickname, word: room.word, scores: room.scores }); room.started=false; return; }
    room.turnIndex = (room.turnIndex+1)%room.players.length;
    io.to(room.players[room.turnIndex].id).emit('yourTurn');
  });

  socket.on('guessWord', ({roomId, guess}) => {
    const room = rooms[roomId]; if(!room) return;
    if(guess.trim().toUpperCase()===room.word){
      room.scores[socket.id] += 500;
      io.to(roomId).emit('roundEnd', { winner: playerNickname, word: room.word, scores: room.scores });
      room.started=false;
    } else {
      io.to(roomId).emit('wrongGuess', { player: {id: socket.id, nickname: playerNickname} });
      room.turnIndex = (room.turnIndex+1)%room.players.length;
      io.to(room.players[room.turnIndex].id).emit('yourTurn');
    }
  });

  socket.on('disconnect', () => {
    for(const roomId of Object.keys(rooms)){
      const room = rooms[roomId];
      const idx = room.players.findIndex(p=>p.id===socket.id);
      if(idx!==-1){ room.players.splice(idx,1); delete room.scores[socket.id]; io.to(roomId).emit('playerLeft', { playerId: socket.id }); if(room.players.length===0) delete rooms[roomId]; }
    }
  });
});

http.listen(PORT, ()=>console.log('Server listening on', PORT));