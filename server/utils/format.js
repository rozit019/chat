// Convert Mongoose documents to the shape the frontend expects: { id, from, to, ... }
function fmtUser(u) {
  if (!u) return null;
  const o = typeof u.toObject === "function" ? u.toObject() : u;
  return {
    id: String(o._id),
    name: o.name,
    email: o.email,
    avatarText: o.avatarText || "",
  };
}
function fmtMsg(m) {
  if (!m) return null;
  const o = typeof m.toObject === "function" ? m.toObject() : m;
  return {
    id: String(o._id),
    from: String(o.from),
    to: String(o.to),
    type: o.type,
    text: o.text || "",
    url: o.url || "",
    createdAt: o.createdAt ? new Date(o.createdAt).getTime() : Date.now(),
    reactions: (o.reactions || []).map((r) => ({
      user: String(r.user),
      emoji: r.emoji,
    })),
  };
}
function initials(name = "?") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("") || "?"
  );
}
module.exports = { fmtUser, fmtMsg, initials };
