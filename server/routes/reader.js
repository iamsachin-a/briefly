import { Router } from "express";
import axios from "axios";
import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import { protect } from "../middleware/auth.js";
import { validatePublicHttpUrl } from "../utils.js";

const router = Router();
router.use(protect);

router.get("/", async (req, res) => {
  try {
    const url = await validatePublicHttpUrl(req.query.url);
    const response = await axios.get(url.toString(), {
      timeout: 12000, maxRedirects: 0, responseType: "text",
      maxContentLength: 3 * 1024 * 1024,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BrieflyReader/2.0)", Accept: "text/html" }
    });
    const type = response.headers["content-type"] || "";
    if (!type.includes("text/html")) return res.status(415).json({ error: "This link does not appear to be an HTML article." });
    const dom = new JSDOM(response.data, { url: url.toString() });
    const article = new Readability(dom.window.document).parse();
    if (!article) return res.status(422).json({ error: "The publisher does not expose a readable article preview." });
    res.json({
      title: article.title, byline: article.byline, siteName: article.siteName,
      excerpt: article.excerpt, content: article.content, textContent: article.textContent,
      publishedTime: article.publishedTime, url: url.toString()
    });
  } catch (error) {
    res.status(400).json({ error: error.response?.status === 301 || error.response?.status === 302
      ? "This article redirects. Open the publisher's page instead."
      : error.message || "Could not extract this article." });
  }
});

export default router;
