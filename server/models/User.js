import mongoose from "mongoose";

const feedSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  category: { type: String, default: "General" },
  addedAt: { type: Date, default: Date.now }
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  feeds: { type: [feedSchema], default: [] },
  readArticles: { type: [String], default: [] },
  savedArticles: { type: [String], default: [] }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
