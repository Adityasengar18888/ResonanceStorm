import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
  }
});

let pendulums: Record<string, any> = {};
let springs: any[] = [];
let globalSettings: any = {
  gravity: -9.81,
  globalDamping: 1.0,
  globalSpringK: 1.0,
  paused: false
};

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.emit('init', { pendulums, springs, globalSettings });

  socket.on('CREATE_PENDULUM', (data) => {
    pendulums[data.id] = data;
    socket.broadcast.emit('STATE_UPDATE', { type: 'CREATE_PENDULUM', data });
  });

  socket.on('UPDATE_PENDULUM', (data) => {
    if (pendulums[data.id]) {
      pendulums[data.id] = { ...pendulums[data.id], ...data };
      socket.broadcast.emit('STATE_UPDATE', { type: 'UPDATE_PENDULUM', data });
    }
  });

  socket.on('CONNECT_SPRING', (data) => {
    springs.push(data);
    socket.broadcast.emit('STATE_UPDATE', { type: 'CONNECT_SPRING', data });
  });

  socket.on('CLEAR_SCENE', () => {
    pendulums = {};
    springs = [];
    socket.broadcast.emit('STATE_UPDATE', { type: 'CLEAR_SCENE', data: null });
  });

  socket.on('GLOBAL_SETTINGS', (data) => {
    globalSettings = { ...globalSettings, ...data };
    socket.broadcast.emit('STATE_UPDATE', { type: 'GLOBAL_SETTINGS', data });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
