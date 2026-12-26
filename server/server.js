require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const Message = require("./models/Message");
const { fmtMsg } = require("./utils/format");
const { verifyToken } = require("./middleware/authMiddleware");
const { USE_CLOUDINARY } = require("./utils/uploadMedia");
const authRoutes = require("./routes/authRoutes");
const chatRoutes = require("./routes/chatRoutes");

const PORT = process.env.PORT || 5000;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  pingInterval: 25000,
  pingTimeout: 60000,
});

app.set("io", io);
app.use(cors({ origin: "*" })); // allow separate frontend hosting (Vercel/Netlify) too
app.use(express.json({ limit: "20mb" }));

// Local uploads (only used when Cloudinary keys are blank)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API routes
app.use("/api", authRoutes);
app.use("/api", chatRoutes);
app.get("/api/health", (req, res) =>
  res.json({ ok: true, stack: "MERN", cloudinary: USE_CLOUDINARY }),
);

// ---------- Socket.io : real-time chat ----------
const onlineUsers = new Map(); // userId -> socketId
const broadcastOnline = () =>
  io.emit("online_users", Array.from(onlineUsers.keys()));

io.on("connection", (socket) => {
  let myId = null;

  socket.on("join", (token) => {
    try {
      const user = verifyToken(token);
      myId = user.id;
      onlineUsers.set(myId, socket.id);
      socket.join(myId); // personal room per user
      broadcastOnline();
    } catch {
      /* ignore invalid token */
    }
  });

  socket.on("send_message", async (data, ack) => {
    if (!myId || !data || !data.to) return;
    try {
      const doc = await Message.create({
        from: myId,
        to: data.to,
        type: data.type || "text",
        text: data.text ? String(data.text).slice(0, 5000) : "",
        url: data.url || "",
      });
      const msg = fmtMsg(doc);
      io.to(data.to).emit("receive_message", msg); // live to the other person
      socket.emit("receive_message", msg); // back to me (other tabs/sync)
      if (ack) ack(msg);
    } catch (e) {
      console.error("send_message error", e);
    }
  });

  socket.on("typing", ({ to, typing }) => {
    if (myId && to) io.to(to).emit("typing", { from: myId, typing: !!typing });
  });

  socket.on("disconnect", () => {
    if (myId && onlineUsers.get(myId) === socket.id) onlineUsers.delete(myId);
    broadcastOnline();
  });
});

// ---------- Serve the built React app (production / single-service hosting) ----------
const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path.startsWith("/api/") ||
      req.path.startsWith("/socket.io/") ||
      req.path.startsWith("/uploads/")
    )
      return next();
    res.sendFile(path.join(clientDist, "index.html")); // SPA fallback
  });
  console.log("⚛️  Serving React build from client/dist");
}

// ---------- Start ----------
(async () => {
  await connectDB();
  console.log(
    USE_CLOUDINARY
      ? "☁️  Cloudinary connected"
      : "💾 Cloudinary not configured — uploads saved to server/uploads/",
  );
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🚀 MERN Chat server running on port ${PORT}`);
    console.log(
      "   Demo logins: aarav@demo.chat / priya@demo.chat / rohan@demo.chat (password: 123456)\n",
    );
  });
})();
