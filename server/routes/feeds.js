import { Router } from "express";
import Parser from "rss-parser";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";
import { validatePublicHttpUrl } from "../utils.js";

const router = Router();
const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": "BrieflyRSS/2.0 (+personal RSS reader)" }
});
router.use(protect);

router.get("/", async (req, res) => {
  const category = req.query.category;
  const feeds = category && category !== "All"
    ? req.user.feeds.filter(feed => feed.category === category) : req.user.feeds;
  res.json({ feeds });
});

router.post("/", async (req, res) => {
  try {
    const url = await validatePublicHttpUrl(req.body.url);
    const parsed = await parser.parseURL(url.toString());
    const exists = req.user.feeds.some(feed => feed.url === url.toString());
    if (exists) return res.status(409).json({ error: "You already follow this feed." });
    const feed = {
      title: (req.body.title?.trim() || parsed.title || url.hostname).slice(0, 120),
      url: url.toString(),
      category: req.body.category || "General"
    };
    req.user.feeds.push(feed);
    await req.user.save();
    res.status(201).json({ feed: req.user.feeds.at(-1), parsedTitle: parsed.title });
  } catch (error) {
    res.status(400).json({ error: error.message || "Could not read this RSS feed." });
  }
});

router.patch("/state", async (req, res) => {
  const { articleId, state } = req.body;
  if (!articleId || !["read", "unread", "saved", "unsaved"].includes(state)) {
    return res.status(400).json({ error: "Invalid article state." });
  }
  const list = state === "read" || state === "unread" ? "readArticles" : "savedArticles";
  const shouldAdd = state === "read" || state === "saved";
  const current = req.user[list];
  const exists = current.includes(articleId);
  if (shouldAdd && !exists) current.push(articleId);
  if (!shouldAdd && exists) req.user[list] = current.filter(id => id !== articleId);
  await req.user.save();
  res.json({ readArticles: req.user.readArticles, savedArticles: req.user.savedArticles });
});

router.patch("/:id", async (req, res) => {
  const feed = req.user.feeds.id(req.params.id);
  if (!feed) return res.status(404).json({ error: "Feed not found." });
  if (req.body.title) feed.title = req.body.title.trim().slice(0, 120);
  if (req.body.category) feed.category = req.body.category;
  await req.user.save();
  res.json({ feed });
});

router.delete("/:id", async (req, res) => {
  const feed = req.user.feeds.id(req.params.id);
  if (!feed) return res.status(404).json({ error: "Feed not found." });
  feed.deleteOne();
  await req.user.save();
  res.json({ success: true });
});

router.get("/articles", async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10));
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit || "10", 10)));
  const feedIds = req.query.feedId ? [req.query.feedId] : req.user.feeds.map(f => String(f._id));
  const feeds = req.user.feeds.filter(f => feedIds.includes(String(f._id)));
  const category = req.query.category;
  const selectedFeeds = category && category !== "All" ? feeds.filter(f => f.category === category) : feeds;

  const results = await Promise.allSettled(selectedFeeds.map(async feed => {
    const parsed = await parser.parseURL(feed.url);
    return (parsed.items || []).map((item, index) => ({
      id: item.link || `${feed._id}-${index}-${item.title}`,
      title: item.title || "Untitled article",
      link: item.link || "",
      pubDate: item.isoDate || item.pubDate || null,
      author: item.creator || item.author || "",
      contentSnippet: item.contentSnippet || item.summary || "",
      content: item["content:encoded"] || item.content || item.contentSnippet || "",
      categories: item.categories || [],
      feedId: String(feed._id),
      feedTitle: feed.title,
      category: feed.category
    }));
  }));
  const articles = results.filter(r => r.status === "fulfilled").flatMap(r => r.value)
    .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
  // Apply the user's saved filter before pagination. Filtering only the
  // current page in the client caused Saved to appear incomplete and broke
  // page counts/navigation.
  const filteredArticles = req.query.saved === "true"
    ? articles.filter(article => req.user.savedArticles.includes(article.id))
    : articles;
  const total = filteredArticles.length;
  res.json({
    articles: filteredArticles.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    failedFeeds: results.filter(r => r.status === "rejected").length
  });
});

export default router;
