const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["text", "image", "video"], default: "text" },
    text: { type: String, default: "" },
    url: { type: String, default: "" }, // Cloudinary URL (or local /uploads/... path)
    reactions: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        emoji: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }, // createdAt / updatedAt automatic
);

module.exports = mongoose.model("Message", messageSchema);
