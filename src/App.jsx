import { useEffect, useMemo, useState } from "react";
import {
  Rss, Search, Plus, Bookmark, BookmarkCheck, Check, RefreshCw, ExternalLink,
  X, Moon, Sun, LogOut, Newspaper, ChevronLeft, ChevronRight,
  FolderOpen, LoaderCircle
} from "lucide-react";

const CATEGORIES = ["General", "Technology", "Business", "Sports", "Science", "Design", "World", "Entertainment"];
const API = "/api";
const getToken = () => localStorage.getItem("briefly-token");
async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
const dateLabel = date => date ? new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Recently";

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify({ name, email, password }) });
      localStorage.setItem("briefly-token", data.token);
      onAuth(data.user);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <div className="auth-screen"><div className="auth-card">
    <div className="brand-mark"><Rss size={20}/></div><div className="eyebrow">A CALMER WAY TO KEEP UP</div>
    <h1>{mode === "login" ? "Welcome back." : "Make room to read."}</h1>
    <p className="auth-sub">{mode === "login" ? "Sign in to pick up where you left off." : "Create your Briefly account and build your reading space."}</p>
    <form onSubmit={submit}>
      {mode === "signup" && <label>Your name<input required value={name} onChange={e => setName(e.target.value)} placeholder="Alex Morgan"/></label>}
      <label>Email address<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label>Password<input required minLength={8} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
      {error && <div className="error-banner">{error}</div>}
      <button className="primary-button auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
    </form>
    <div className="auth-switch">{mode === "login" ? "New to Briefly?" : "Already have an account?"} <button onClick={() => {setMode(mode === "login" ? "signup" : "login");setError("");}}>{mode === "login" ? "Create an account" : "Sign in"}</button></div>
  </div></div>;
}

function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [feeds, setFeeds] = useState([]);
  const [articles, setArticles] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [filter, setFilter] = useState("all");
  const [feedFilter, setFeedFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [fullArticle, setFullArticle] = useState(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("briefly-theme") === "dark");
  const [collapsed, setCollapsed] = useState(false);
  const [feedForm, setFeedForm] = useState({ url: "", title: "", category: "General" });

  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; localStorage.setItem("briefly-theme", dark ? "dark" : "light"); }, [dark]);
  useEffect(() => {
    const token = getToken();
    if (!token) { setAuthChecked(true); return; }
    api("/auth/me").then(({user}) => setUser(user)).catch(() => localStorage.removeItem("briefly-token")).finally(() => setAuthChecked(true));
  }, []);
  useEffect(() => {
    if (!user) return;
    setFeeds(user.feeds || []); setReadIds(user.readArticles || []); setSavedIds(user.savedArticles || []);
  }, [user]);
  useEffect(() => { if (user) refreshArticles(1); }, [user, feedFilter, categoryFilter, filter]);

  async function refreshArticles(nextPage = page) {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ page: String(nextPage), limit: "10" });
      if (feedFilter !== "all") params.set("feedId", feedFilter);
      if (categoryFilter !== "All") params.set("category", categoryFilter);
      if (filter === "saved") params.set("saved", "true");
      const data = await api(`/feeds/articles?${params}`);
      setArticles(data.articles); setPage(data.pagination.page); setPages(data.pagination.pages); setTotal(data.pagination.total);
      if (data.failedFeeds) setError(`${data.failedFeeds} feed(s) could not be refreshed.`);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  async function reloadUser() {
    const data = await api("/auth/me"); setUser(data.user);
    setFeeds(data.user.feeds || []); setReadIds(data.user.readArticles || []); setSavedIds(data.user.savedArticles || []);
  }
  async function addFeed(e) {
    e.preventDefault(); setLoading(true); setError("");
    try {
      await api("/feeds", { method: "POST", body: JSON.stringify(feedForm) });
      await reloadUser(); setShowAdd(false); setFeedForm({url:"",title:"",category:"General"}); setFeedFilter("all"); setPage(1);
      setTimeout(() => refreshArticles(1), 50);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  async function deleteFeed(id) {
    if (!confirm("Remove this feed from your subscriptions?")) return;
    try { await api(`/feeds/${id}`, { method: "DELETE" }); await reloadUser(); if (feedFilter === id) setFeedFilter("all"); }
    catch (err) { setError(err.message); }
  }
  async function setArticleState(article, state) {
    try {
      const data = await api("/feeds/state", { method: "PATCH", body: JSON.stringify({ articleId: article.id, state }) });
      setReadIds(data.readArticles); setSavedIds(data.savedArticles);
      if (filter === "saved" && (state === "unsaved" || state === "saved")) await refreshArticles(1);
    } catch (err) { setError(err.message); }
  }
  async function openArticle(article) {
    setSelected(article); setFullArticle(null);
    if (!readIds.includes(article.id)) setArticleState(article, "read");
  }
  async function loadFullArticle() {
    if (!selected?.link) return;
    setReaderLoading(true); setError("");
    try { setFullArticle(await api(`/reader?url=${encodeURIComponent(selected.link)}`)); }
    catch (err) { setError(err.message); }
    finally { setReaderLoading(false); }
  }

  const visibleArticles = useMemo(() => articles.filter(a => {
    const matchesQuery = `${a.title} ${a.contentSnippet} ${a.feedTitle}`.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter !== "unread" || !readIds.includes(a.id);
    return matchesQuery && matchesFilter;
  }), [articles, query, filter, readIds]);
  const unreadCount = Math.max(0, total - readIds.length);
  const categories = ["All", ...new Set(feeds.map(f => f.category || "General"))];

  if (!authChecked) return <div className="loading-screen"><LoaderCircle className="spin"/> Loading Briefly…</div>;
  if (!user) return <AuthScreen onAuth={setUser}/>;

  return <div className="app-shell">
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="brand-row"><div className="brand-mark"><Rss size={19}/></div>{!collapsed && <span className="brand-name">briefly<span>.</span></span>}</div>
      <div className="side-section">
        {!collapsed && <div className="side-label">YOUR LIBRARY</div>}
        <button className={`nav-item ${filter==="all" && feedFilter==="all" ? "active":""}`} onClick={()=>{setFilter("all");setFeedFilter("all");}}><Newspaper size={17}/>{!collapsed&&<><span>All articles</span><b>{total}</b></>}</button>
        <button className={`nav-item ${filter==="unread"?"active":""}`} onClick={()=>{setFilter("unread");}}><span className="dot-icon"/>{!collapsed&&<><span>Unread</span><b>{unreadCount}</b></>}</button>
        <button className={`nav-item ${filter==="saved"?"active":""}`} onClick={()=>{setPage(1);setFilter("saved");}}><Bookmark size={17}/>{!collapsed&&<><span>Saved</span><b>{savedIds.length}</b></>}</button>
      </div>
      <div className="side-section">
        <div className="feed-heading">{!collapsed&&<div className="side-label">CATEGORIES</div>}</div>
        {!collapsed && categories.map(cat=><button key={cat} className={`nav-item category-nav ${categoryFilter===cat?"active":""}`} onClick={()=>{setCategoryFilter(cat);setFeedFilter("all");}}><FolderOpen size={15}/><span>{cat}</span></button>)}
      </div>
      <div className="side-section feeds-section">
        <div className="feed-heading">{!collapsed&&<div className="side-label">SUBSCRIPTIONS</div>}<button className="tiny-icon" title="Add feed" onClick={()=>setShowAdd(true)}><Plus size={16}/></button></div>
        {feeds.map(feed=><div className={`feed-row ${feedFilter===String(feed._id)?"active":""}`} key={feed._id}>
          <button className="feed-select" onClick={()=>{setFeedFilter(String(feed._id));setCategoryFilter("All");setFilter("all");}}><span className="feed-favicon">{feed.title.slice(0,1).toUpperCase()}</span>{!collapsed&&<span className="feed-name">{feed.title}</span>}</button>
          {!collapsed&&<button className="remove-feed" title="Remove feed" onClick={()=>deleteFeed(feed._id)}><X size={13}/></button>}
        </div>)}
      </div>
      <div className="sidebar-bottom">
        <button className="nav-item" onClick={()=>setDark(!dark)}>{dark?<Sun size={17}/>:<Moon size={17}/ >}{!collapsed&&<span>{dark?"Light mode":"Dark mode"}</span>}</button>
        <div className="profile-row"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div>{!collapsed&&<><div className="profile-info"><b>{user.name}</b><small>{user.email}</small></div><button className="tiny-icon" title="Sign out" onClick={()=>{localStorage.removeItem("briefly-token");setUser(null);}}><LogOut size={16}/></button></>}</div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="crumb">{feedFilter==="all"?"Inbox":feeds.find(f=>String(f._id)===feedFilter)?.title||"Inbox"} <span>/</span> {filter==="all"?"All articles":filter}</div>
        <div className="top-actions"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this page…"/></div><button className="icon-button refresh-button" onClick={()=>refreshArticles(page)} disabled={loading} title="Refresh"><RefreshCw size={17} className={loading?"spin":""}/></button></div>
      </header>
      {error&&<div className="global-error">{error}<button onClick={()=>setError("")}><X size={14}/></button></div>}
      <div className={`content-grid ${selected?"with-reader":""}`}>
        <section className="article-column">
          <div className="page-heading"><div><div className="eyebrow">YOUR DAILY BRIEFING</div><h1>{filter==="saved"?"Saved for later":filter==="unread"?"Unread articles":"The latest"}</h1><p>{total} stories across your subscriptions</p></div><button className="add-feed-button" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add feed</button></div>
          {loading&&articles.length===0?<div className="empty-state"><RefreshCw className="spin"/><p>Gathering your feeds…</p></div>:visibleArticles.length===0?<div className="empty-state"><Rss size={27}/><h3>Nothing here just yet</h3><p>Add a feed or try a different filter.</p><button className="primary-button" onClick={()=>setShowAdd(true)}>Add a feed</button></div>:
            <div className="article-list">{visibleArticles.map(article=><article key={article.id} className={`article-card ${selected?.id===article.id?"selected":""} ${readIds.includes(article.id)?"is-read":""}`}>
              <button className="article-main" onClick={()=>openArticle(article)}><div className="article-meta"><span className="source-name">{article.feedTitle}</span><span className="meta-dot">·</span><span>{dateLabel(article.pubDate)}</span><span className="category-tag">{article.category}</span>{!readIds.includes(article.id)&&<span className="unread-pill">NEW</span>}</div><h2>{article.title}</h2><p>{article.contentSnippet||"Open this story to read more."}</p></button>
              <div className="article-actions"><button className="tiny-icon" title="Save article" onClick={()=>setArticleState(article,savedIds.includes(article.id)?"unsaved":"saved")}>{savedIds.includes(article.id)?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}</button><button className="tiny-icon" title="Mark unread" onClick={()=>setArticleState(article,"unread")}><Check size={17}/></button></div>
            </article>)}</div>}
          <div className="pagination"><span>Page {page} of {Math.max(1,pages)}</span><div><button className="icon-button" disabled={page<=1||loading} onClick={()=>refreshArticles(page-1)}><ChevronLeft size={17}/></button><button className="icon-button" disabled={page>=pages||loading} onClick={()=>refreshArticles(page+1)}><ChevronRight size={17}/></button></div></div>
        </section>
        {selected&&<aside className="reader-panel"><div className="reader-toolbar"><span className="eyebrow">ARTICLE READER</span><div><button className="icon-button" onClick={()=>setArticleState(selected,savedIds.includes(selected.id)?"unsaved":"saved")} title="Save">{savedIds.includes(selected.id)?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}</button><button className="icon-button" onClick={()=>{setSelected(null);setFullArticle(null);}} title="Close"><X size={18}/></button></div></div>
          <div className="reader-content"><div className="article-meta"><span className="source-name">{selected.feedTitle}</span><span>·</span><span>{dateLabel(selected.pubDate)}</span></div>
            <h2>{fullArticle?.title||selected.title}</h2>{(fullArticle?.byline||selected.author)&&<p className="byline">By {fullArticle?.byline||selected.author}</p>}
            {fullArticle?.content?<div className="full-article-body" dangerouslySetInnerHTML={{__html:fullArticle.content}}/>:<><p className="reader-summary">{selected.contentSnippet}</p><div className="reader-note">This is the summary supplied by the feed. Load the publisher's readable article below.</div><button className="primary-button load-article" disabled={readerLoading||!selected.link} onClick={loadFullArticle}>{readerLoading?<><RefreshCw size={15} className="spin"/> Loading article…</>:<><Newspaper size={15}/> Read full article here</>}</button></>}
            {fullArticle&&<p className="reader-source-note">Article content is extracted from the publisher's page. Some sites may block extraction.</p>}
            {selected.link&&<a className="read-original" href={selected.link} target="_blank" rel="noreferrer">Open publisher website <ExternalLink size={15}/></a>}
          </div>
        </aside>}
      </div>
    </main>

    {showAdd&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowAdd(false)}><form className="modal" onSubmit={addFeed}>
      <button type="button" className="modal-close icon-button" onClick={()=>setShowAdd(false)}><X size={18}/></button><div className="modal-icon"><Rss size={20}/></div><h2>Add a feed</h2><p>Subscribe to an RSS or Atom feed.</p>
      <label>Feed URL<input type="url" required autoFocus placeholder="https://example.com/feed.xml" value={feedForm.url} onChange={e=>setFeedForm({...feedForm,url:e.target.value})}/></label>
      <label>Name <span className="optional">(optional)</span><input placeholder="e.g. Design Weekly" value={feedForm.title} onChange={e=>setFeedForm({...feedForm,title:e.target.value})}/></label>
      <label>Category<select value={feedForm.category} onChange={e=>setFeedForm({...feedForm,category:e.target.value})}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
      <button className="primary-button modal-submit" disabled={loading}>{loading?"Adding…":"Add subscription"}</button>
    </form></div>}
  </div>;
}
export default App;
