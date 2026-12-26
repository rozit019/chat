const express = require("express");
const multer = require("multer");
const Message = require("../models/Message");
const { fmtMsg } = require("../utils/format");
const { uploadMedia } = require("../utils/uploadMedia");
const { authRequired } = require("../middleware/authMiddleware");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

// GET /api/chats/:userId/messages — history with one person
router.get("/chats/:userId/messages", authRequired, async (req, res) => {
  const msgs = await Message.find({
    $or: [
      { from: req.user.id, to: req.params.userId },
      { from: req.params.userId, to: req.user.id },
    ],
  }).sort({ createdAt: 1 });
  res.json(msgs.map(fmtMsg));
});

// POST /api/upload — photo/video -> Cloudinary (or local fallback)
router.post(
  "/upload",
  authRequired,
  upload.single("file"),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file received" });
    if (
      !req.file.mimetype.startsWith("image/") &&
      !req.file.mimetype.startsWith("video/")
    ) {
      return res
        .status(400)
        .json({ error: "Only photo and video files are allowed" });
    }
    try {
      const result = await uploadMedia(req.file);
      res.json(result);
    } catch (e) {
      console.error("Upload error", e);
      res.status(500).json({ error: "Upload failed. Please try again." });
    }
  },
);

// DELETE /api/messages/:id — sender deletes a message (for everyone, live)
router.delete("/messages/:id", authRequired, async (req, res) => {
  const msg = await Message.findById(req.params.id);
  if (!msg) return res.status(404).json({ error: "Message not found" });
  if (String(msg.from) !== req.user.id)
    return res
      .status(403)
      .json({ error: "You can only delete your own messages" });
  const { from, to } = msg;
  await Message.findByIdAndDelete(req.params.id);
  const io = req.app.get("io");
  if (io) {
    io.to(String(to)).emit("message_deleted", { id: String(msg._id) });
    io.to(String(from)).emit("message_deleted", { id: String(msg._id) });
  }
  res.json({ ok: true, id: String(msg._id) });
});

// POST /api/messages/:id/react  { emoji } — tap same emoji again to remove,
// tap a different emoji to change your reaction (one reaction per person)
router.post("/messages/:id/react", authRequired, async (req, res) => {
  const emoji = String((req.body || {}).emoji || "").slice(0, 8);
  if (!emoji) return res.status(400).json({ error: "Emoji is required" });
  const msg = await Message.findById(req.params.id);
  if (!msg) return res.status(404).json({ error: "Message not found" });
  const isParticipant = [String(msg.from), String(msg.to)].includes(
    req.user.id,
  );
  if (!isParticipant)
    return res.status(403).json({ error: "You are not part of this chat" });
  msg.reactions = msg.reactions || [];
  const existing = msg.reactions.find((r) => String(r.user) === req.user.id);
  if (existing && existing.emoji === emoji) {
    msg.reactions = msg.reactions.filter((r) => String(r.user) !== req.user.id); // toggle off
  } else if (existing) {
    existing.emoji = emoji; // change reaction
  } else {
    msg.reactions.push({ user: req.user.id, emoji });
  }
  await msg.save();
  const updated = fmtMsg(msg);
  const io = req.app.get("io");
  if (io) {
    io.to(String(msg.to)).emit("message_reaction", updated);
    io.to(String(msg.from)).emit("message_reaction", updated);
  }
  res.json(updated);
});

module.exports = router;
