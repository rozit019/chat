const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { fmtUser, initials } = require("../utils/format");
const { signToken, authRequired } = require("../middleware/authMiddleware");

const router = express.Router();

// POST /api/auth/register
router.post("/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password)
      return res
        .status(400)
        .json({ error: "Name, email and password are required" });
    if (password.length < 6)
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    const cleanEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: cleanEmail });
    if (exists)
      return res
        .status(400)
        .json({ error: "This email is already registered. Please login." });

    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash: await bcrypt.hash(password, 10),
      avatarText: initials(String(name)),
    });
    res.status(201).json({ token: signToken(user), user: fmtUser(user) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Registration failed" });
  }
});

// POST /api/auth/login
router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ error: "Email and password are required" });
    const user = await User.findOne({
      email: String(email).trim().toLowerCase(),
    });
    if (!user)
      return res
        .status(401)
        .json({
          error:
            "No account found with this email. Tap Register above to create your account.",
        });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok)
      return res
        .status(401)
        .json({ error: "Wrong password for this email. Please try again." });
    res.json({ token: signToken(user), user: fmtUser(user) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Login failed" });
  }
});

// GET /api/me
router.get("/me", authRequired, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(fmtUser(user));
});

// GET /api/users  (only MY added contacts — for the sidebar. Other registered
// people do NOT appear here until I search for them and add them.)
router.get("/users", authRequired, async (req, res) => {
  const me = await User.findById(req.user.id).populate("contacts");
  const contacts = (me.contacts || [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json(contacts.map(fmtUser));
});

// GET /api/users/search?q=  (find people by name or email, excluding me)
router.get("/users/search", authRequired, async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json([]);
  const me = await User.findById(req.user.id);
  const myContactIds = new Set((me.contacts || []).map((c) => String(c)));
  const regex = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const results = await User.find({
    _id: { $ne: req.user.id },
    $or: [
      { name: { $regex: regex, $options: "i" } },
      { email: { $regex: regex, $options: "i" } },
    ],
  })
    .limit(20)
    .sort({ name: 1 });
  res.json(
    results.map((u) => ({
      ...fmtUser(u),
      isContact: myContactIds.has(String(u._id)),
    })),
  );
});

// POST /api/users/:id/add  (add a person — mutual: they also get me in their contacts,
// so they can reply. After adding, chat appears in both sidebars.)
router.post("/users/:id/add", authRequired, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id)
      return res.status(400).json({ error: "You cannot add yourself" });
    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ error: "User not found" });
    await User.findByIdAndUpdate(req.user.id, {
      $addToSet: { contacts: targetId },
    });
    await User.findByIdAndUpdate(targetId, {
      $addToSet: { contacts: req.user.id },
    });
    // Tell both users' open tabs to refresh their contact list LIVE (no refresh needed)
    const io = req.app.get("io");
    if (io) {
      io.to(req.user.id).emit("contacts_updated");
      io.to(targetId).emit("contacts_updated");
    }
    res.json({ ok: true, user: fmtUser(target) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not add user" });
  }
});

module.exports = router;
