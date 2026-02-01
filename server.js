const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const rooms = require("./rooms");

const app = express();
app.use(cors());

/* ================= HTTP + WebSocket Setup ================= */

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

/* ================= Utility Helpers ================= */

function emitHistory(io, roomId, stateManager) {
  io.to(roomId).emit("history_update", {
    canUndo: stateManager.canUndo(),
    canRedo: stateManager.canRedo(),
  });
}

function safeGetRoom(roomId) {
  if (!roomId) return null;
  return rooms.get(roomId);
}

/* ================= Socket Logic ================= */

io.on("connection", (socket) => {
  let currentRoom = null;

  /**
   * Join Room
   */
  socket.on("join_room", (roomId) => {
    if (!roomId) return;

    if (currentRoom) socket.leave(currentRoom);

    currentRoom = roomId;
    socket.join(roomId);

    const room = rooms.get(roomId);

    const user = {
      userId: socket.id,
      color: `hsl(${Math.random() * 360}, 80%, 55%)`,
    };

    room.users.set(socket.id, user);

    io.to(roomId).emit("init", {
      userId: socket.id,
      users: [...room.users.values()],
      state: room.state.getState(),
      canUndo: room.state.canUndo(),
      canRedo: room.state.canRedo(),
    });
  });

  /**
   * New Stroke
   */
  socket.on("stroke", (stroke) => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    room.state.addStroke(stroke);

    socket.to(currentRoom).emit("stroke", stroke);
    emitHistory(io, currentRoom, room.state);
  });

  /**
   * Live Stroke Preview
   */
  socket.on("stroke_preview", (stroke) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit("stroke_preview", stroke);
  });

  /**
   * Cursor Movement
   */
  socket.on("cursor", (data) => {
    if (!currentRoom) return;

    socket.to(currentRoom).emit("cursor", {
      userId: socket.id,
      ...data,
    });
  });

  /**
   * Move Existing Stroke
   */
  socket.on("move_stroke", ({ id, updates }) => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    room.state.moveStroke(id, updates);

    socket.to(currentRoom).emit("move_stroke", { id, updates });
    emitHistory(io, currentRoom, room.state);
  });

  /**
   * Undo
   */
  socket.on("undo", () => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    if (room.state.undo()) {
      io.to(currentRoom).emit("sync", room.state.getState());
      emitHistory(io, currentRoom, room.state);
    }
  });

  /**
   * Redo
   */
  socket.on("redo", () => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    if (room.state.redo()) {
      io.to(currentRoom).emit("sync", room.state.getState());
      emitHistory(io, currentRoom, room.state);
    }
  });

  /**
   * Clear Canvas
   */
  socket.on("clear", () => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    room.state.clear();

    io.to(currentRoom).emit("sync", []);
    emitHistory(io, currentRoom, room.state);
  });

  /**
   * Disconnect
   */
  socket.on("disconnect", () => {
    const room = safeGetRoom(currentRoom);
    if (!room) return;

    room.users.delete(socket.id);
    socket.to(currentRoom).emit("user_left", { userId: socket.id });
  });
});

/* ================= Server Start ================= */

const PORT = process.env.PORT || 4000;

server.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
  console.log("WebSocket server ready");
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
});
