import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = Router();
const publicUser = user => ({
  id: user._id, name: user.name, email: user.email,
  feeds: user.feeds, readArticles: user.readArticles, savedArticles: user.savedArticles
});
const tokenFor = user => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ error: "Name, email and password are required." });
    if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });
    const normalized = email.toLowerCase().trim();
    if (await User.findOne({ email: normalized })) return res.status(409).json({ error: "An account with this email already exists." });
    const user = await User.create({
      name: name.trim(), email: normalized, password: await bcrypt.hash(password, 12),
      feeds: [
        { title: "The Verge", url: "https://www.theverge.com/rss/index.xml", category: "Technology" },
        { title: "Hacker News", url: "https://hnrss.org/frontpage", category: "Technology" },
        { title: "NASA", url: "https://www.nasa.gov/feed/", category: "Science" }
      ]
    });
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) { res.status(500).json({ error: "Could not create account." }); }
});

router.post("/login", async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email?.toLowerCase().trim() }).select("+password");
    if (!user || !(await bcrypt.compare(req.body.password || "", user.password))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch { res.status(500).json({ error: "Could not sign in." }); }
});

router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
