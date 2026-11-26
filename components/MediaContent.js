import React, { useState, useEffect } from "react";
import { flushSync } from "react-dom";
import { ArrowUpRight, AlertTriangle, CheckCircle2, XCircle, Download } from "lucide-react";
import AUDIT from "../data/socialAudit.json";

// ============================================================
// MEDIA & CONTENT · Social audit 2025–26 (public data only)
// Data collected 2026-11-26. Source + range for every figure lives in
// data/socialAudit.json (each dataset carries its own `meta`).
// Static snapshot: no Notion or API calls.
// ============================================================

// ---------- helpers ----------
const median = (xs) => {
  const v = xs.filter((x) => x != null && !Number.isNaN(+x)).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + +b, 0) / xs.length : null);
const sum = (xs) => xs.reduce((a, b) => a + +b, 0);
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
const fmtInt = (v) => (v == null ? 'n/a' : Math.round(v).toLocaleString('en-US'));
const fmtK = (v) => (v == null ? 'n/a' : v >= 1e6 ? `${r1(v / 1e6)}M` : v >= 1e4 ? `${r1(v / 1e3)}K` : fmtInt(v));
const fmtPct = (v) => (v == null ? 'n/a' : `${v.toFixed(2)}%`);
const fmtDate = (s) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const groupBy = (rows, key) => rows.reduce((m, r) => { const k = typeof key === 'function' ? key(r) : r[key]; (m[k] = m[k] || []).push(r); return m; }, {});

// ---------- derived numbers (same logic as the reviewed artifact) ----------
const rows = (k) => AUDIT[k].rows;
const profile = (p) => rows('profiles').find((r) => r.platform === p);
const IG_F = profile('Instagram').followers;
const reels = rows('ig_reels');

const reelYear = ['2025', '2026'].map((year) => {
  const r = reels.filter((x) => x.date.startsWith(year));
  const liked = r.filter((x) => x.likes != null);
  return {
    year, reels: r.length,
    median_plays: median(r.map((x) => x.plays)),
    total_plays: sum(r.map((x) => x.plays)),
    median_likes: median(liked.map((x) => x.likes)),
    avg_comments: r1(mean(r.map((x) => x.comments))),
    median_er: r2(median(liked.map((x) => (x.likes + x.comments) / IG_F * 100))),
  };
});
const ry = Object.fromEntries(reelYear.map((r) => [r.year, r]));

const reelMonth = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
  const key = `${y}-${String(m).padStart(2, '0')}`;
  if (key > '2026-11') break;
  reelMonth.push({ month: key, reels: reels.filter((x) => x.date.startsWith(key)).length });
}

const CAT_LABEL = { highlight: 'Game highlight', promo: 'Game promo', personality: 'Player personality', alumni: 'Alumni / pro', recruiting: 'Recruiting', bts: 'Behind the scenes', community: 'Community', podcast: 'Podcast', honor: 'Award', fundraising: 'Fundraising' };
const reelCat = Object.entries(groupBy(reels, 'category')).map(([category, r]) => ({
  category, label: CAT_LABEL[category] || category, reels: r.length,
  median_plays: median(r.map((x) => x.plays)),
  median_likes: median(r.map((x) => x.likes)),
  avg_comments: r1(mean(r.map((x) => x.comments))),
})).sort((a, b) => b.median_plays - a.median_plays);
const cat = Object.fromEntries(reelCat.map((r) => [r.category, r]));

const feedFmt = Object.entries(groupBy(rows('ig_feed').filter((x) => x.date >= '2026-10-13'), 'format')).map(([format, g]) => ({
  format, posts: g.length,
  median_likes: median(g.map((x) => x.likes)),
  avg_comments: r1(mean(g.map((x) => x.comments))),
  median_er: r2(median(g.map((x) => (x.likes + x.comments) / IG_F * 100))),
})).sort((a, b) => b.avg_comments - a.avg_comments);
const fmtRow = Object.fromEntries(feedFmt.map((r) => [r.format, r]));

const igSigning = rows('ig_feed').filter((x) => x.format === 'Signing-day post');
const xSigning = rows('x_posts').filter((x) => x.date === '2026-11-11');
const signing = {
  ig: { posts: igSigning.length, likes: r1(mean(igSigning.map((x) => x.likes))), comments: r1(mean(igSigning.map((x) => x.comments))) },
  x: { posts: xSigning.length, likes: r1(mean(xSigning.map((x) => x.likes))), comments: r1(mean(xSigning.map((x) => x.replies))),
       er: r2(mean(xSigning.map((x) => (x.likes + x.replies) / profile('X').followers * 100))) },
};

const pitt12 = reels.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
const peerCmp = rows('peers').map((p) => {
  const r = p.program === 'Pitt' ? pitt12 : rows('peer_reels').filter((x) => x.program === p.program);
  const mp = median(r.map((x) => x.plays));
  return {
    ...p, median_plays: mp, plays_per_follower: r2(mp / p.ig_followers),
    median_er: r2(median(r.map((x) => (x.likes + x.comments) / p.ig_followers * 100))),
    avg_comments: r1(mean(r.map((x) => x.comments))),
  };
});

const ttCmp = Object.entries(groupBy(rows('tiktok').filter((x) => x.kind !== 'Local media'), 'kind')).map(([kind, g]) => ({
  kind, videos: g.length, max_views: Math.max(...g.map((x) => x.views)), median_views: median(g.map((x) => x.views)), shares: sum(g.map((x) => x.shares)),
})).sort((a, b) => b.max_views - a.max_views);
const tt = Object.fromEntries(ttCmp.map((r) => [r.kind, r]));

const ytCmp = Object.entries(groupBy(rows('youtube'), (x) => `${x.channel} · ${x.kind}`)).map(([group, g]) => ({
  group, videos: g.length, median_views: median(g.map((x) => x.views)), max_views: Math.max(...g.map((x) => x.views)),
})).sort((a, b) => b.median_views - a.median_views);

const randy = rows('randy_posts');
const randyCmp = ['Pitt-linked', 'Positive', 'Neutral', 'Critical'].map((tone) => {
  const g = randy.filter((p) => p.tone === tone);
  const mx = Math.max(...g.map((p) => p.views));
  return { tone, posts: g.length, max_views: mx, median_views: median(g.map((p) => p.views)), median_likes: median(g.map((p) => p.likes)), x_vs_pitt_reel: r1(mx / ry['2026'].median_plays) };
});
const rc = Object.fromEntries(randyCmp.map((r) => [r.tone, r]));
const fact = (k) => rows('side_facts').find((r) => r.key === k).value;

// ---------- styles (match pages/index.js palette) ----------
const C = {
  navy: "#062a5e", navy2: "#0a3a7a", gold: "#FFB81C", ink: "#101725",
  muted: "#64718a", panel: "#ffffff", bg: "#eef1f5", line: "#dde3ec",
  ok: "#16a34a", warn: "#b45309", bad: "#dc2626",
};
const card = (extra = {}) => ({ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 18, minWidth: 0, ...extra });
const H2 = { fontSize: 22, fontWeight: 900, color: C.navy, margin: 0 };
const H3 = { fontSize: 14, fontWeight: 800, color: C.navy, margin: "0 0 10px" };
const SUB = { fontSize: 12.5, color: C.muted, margin: "4px 0 0", maxWidth: 760, lineHeight: 1.5 };
const P = { fontSize: 14, color: C.ink, lineHeight: 1.6, margin: 0, maxWidth: 780 };
const grid = (min) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit,minmax(${min}px,1fr))`, gap: 14 });

// ---------- small UI pieces ----------
const Section = ({ title, sub, children }) => (
  <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <div><h2 style={H2}>{title}</h2>{sub && <p style={SUB}>{sub}</p>}</div>
    {children}
  </section>
);
const Pill = ({ tone, children }) => {
  const c = { ok: C.ok, warn: C.warn, bad: C.bad }[tone];
  return <span className="rcc-uc" style={{ display: "inline-block", fontSize: 10.5, fontWeight: 700, padding: "2px 9px", borderRadius: 999, border: `1.5px solid ${c}`, color: c, whiteSpace: "nowrap" }}>{children}</span>;
};
const N = ({ children }) => <b style={{ color: C.navy, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{children}</b>;
const Ext = ({ href, children }) => /^https?:\/\//.test(href || "") ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: C.navy2 }}>{children}</a> : <>{children}</>;
const Note = ({ children }) => (
  <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: "#7c4a03", background: "#fff7e0", border: "1px solid #f5d27a", borderRadius: 10, padding: 12, maxWidth: 780 }}>
    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} /><span>{children}</span>
  </div>
);

const Table = ({ cols, data, rowKey }) => (
  <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead><tr>{cols.map((c) => <th key={c.k} className="rcc-uc" style={{ textAlign: c.n ? "right" : "left", padding: "7px 8px", fontSize: 11, color: C.muted, borderBottom: `1.5px solid ${C.line}`, whiteSpace: "nowrap" }}>{c.h}</th>)}</tr></thead>
      <tbody>
        {data.map((r, i) => (
          <tr key={rowKey ? rowKey(r) : i} style={{ background: r.program === "Pitt" ? "#fff8e6" : "transparent" }}>
            {cols.map((c) => <td key={c.k} style={{ padding: "7px 8px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top", textAlign: c.n ? "right" : "left", fontVariantNumeric: c.n ? "tabular-nums" : undefined, whiteSpace: c.n ? "nowrap" : undefined }}>{c.f ? c.f(r[c.k], r) : r[c.k] ?? ""}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const HBars = ({ data, valueKey, labelKey, fmt = fmtInt, highlight }) => {
  const max = Math.max(...data.map((r) => r[valueKey] || 0)) || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      {data.map((r) => (
        <div key={r[labelKey]} title={`${r[labelKey]}: ${fmt(r[valueKey])}`} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
          <div style={{ width: 130, flexShrink: 0, textAlign: "right", color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r[labelKey]}</div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ height: 14, borderRadius: 4, width: `${(r[valueKey] / max) * 85}%`, background: highlight?.(r) ? C.gold : C.navy2 }} />
            <span style={{ fontWeight: 700, color: C.navy, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmt(r[valueKey])}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

const Cadence = () => {
  const max = Math.max(...reelMonth.map((r) => r.reels)) || 1;
  return (
    <div>
      <div role="img" aria-label="Instagram reels posted per month, January 2025 to November 2026" style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 160 }}>
        {reelMonth.map((r) => (
          <div key={r.month} title={`${r.month}: ${r.reels} reels`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <span style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>{r.reels}</span>
            <div style={{ width: "100%", borderRadius: "3px 3px 0 0", height: r.reels ? `${(r.reels / max) * 85}%` : 3, background: r.reels ? C.navy2 : C.bad }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 3, marginTop: 4 }}>
        {reelMonth.map((r, i) => <div key={r.month} style={{ flex: 1, textAlign: "center", fontSize: 9.5, color: C.muted }}>{i % 3 === 0 ? new Date(`${r.month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }) : ""}</div>)}
      </div>
    </div>
  );
};

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "platforms", label: "Platforms" },
  { id: "peers", label: "ACC Peers" },
  { id: "takeaways", label: "Takeaways" },
  { id: "opportunities", label: "Side Opportunities" },
  { id: "sources", label: "Sources" },
];
const Stack = ({ children }) => <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>{children}</div>;
const OL = ({ children }) => <ol style={{ ...P, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 10 }}>{children}</ol>;

export default function MediaContent({ initialTab = "overview" }) {
  const [tab, setTab] = useState(initialTab);
  // printAll lays every section out in sequence so the PDF holds the whole report.
  const [printAll, setPrintAll] = useState(false);
  const show = (id) => printAll || tab === id;

  useEffect(() => {
    // Also catch Cmd/Ctrl+P, not just the button.
    const before = () => flushSync(() => setPrintAll(true));
    const after = () => setPrintAll(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);

  const exportPdf = () => {
    flushSync(() => setPrintAll(true));
    const prev = document.title;
    document.title = "Pitt WSOC Social Audit 2025-26";
    window.print();
    document.title = prev;
  };
  const tabBtn = (id) => ({
    padding: "8px 13px", borderRadius: 9, cursor: "pointer", fontWeight: 700, fontSize: 13,
    background: tab === id ? C.navy : C.panel, color: tab === id ? "#fff" : C.navy,
    border: `1.5px solid ${tab === id ? C.navy : C.line}`,
  });

  return (
    <div className="media-root" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={card({ borderTop: `4px solid ${C.gold}`, display: "flex", flexDirection: "column", gap: 10 })}>
        <div className="rcc-uc" style={{ fontSize: 11.5, color: C.muted }}>Social audit · Jan 2025 – Nov 26, 2026 · public data only</div>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: C.navy, margin: 0 }}>Media &amp; Content</h1>
        <p style={{ ...P, fontSize: 15.5 }}>
          Instagram carries the program: <N>{fmtInt(IG_F)}</N> followers and a median of <N>{fmtInt(ry["2026"].median_plays)}</N> plays per reel in 2026.
          Game highlights drive reach, signing-day posts drive conversation, and X and Facebook return a small share of the same attention.
        </p>
        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} style={tabBtn(t.id)}>{t.label}</button>)}
          <button onClick={exportPdf} style={{ ...tabBtn("__pdf"), marginLeft: "auto", background: C.gold, color: C.navy, borderColor: C.gold, display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Download size={15} /> Export PDF
          </button>
        </div>
        <div className="print-only" style={{ fontSize: 11.5, color: C.muted }}>Exported from Pitt Command Center · public data collected Nov 26, 2026 · every figure's source is listed under Sources.</div>
      </div>

      {show("overview") && (
        <Stack>
          <Section title="Cross-platform snapshot" sub="Followers on Nov 26, 2026. TikTok and YouTube are Pitt Athletics accounts; the program has none of its own there.">
            <div style={grid(180)}>
              {[
                ["Instagram · @pitt_wsoc", fmtInt(IG_F), `followers · ${fmtPct(profile("Instagram").metric2_value)} ER (Social Blade)`, "ok", "Primary channel"],
                ["X · @Pitt_WSOC", fmtK(profile("X").followers), `followers · ${fmtInt(profile("X").posts)} posts`, "warn", "Low return"],
                ["Facebook", fmtInt(profile("Facebook").followers), `followers · ${profile("Facebook").metric2_value} talking about it`, "bad", "Needs a fix"],
                ["TikTok · @pitt_athletics", fmtK(profile("TikTok").followers), "Athletics account · no WSOC account", "warn", "No WSOC account"],
                ["YouTube · Pitt Panthers", fmtK(profile("YouTube").followers), "Athletics channel · no WSOC channel", "warn", "No WSOC channel"],
              ].map(([t, v, s, tone, pill]) => (
                <div key={t} style={card({ display: "flex", flexDirection: "column", gap: 6 })}>
                  <div className="rcc-uc" style={{ fontSize: 11, color: C.muted }}>{t}</div>
                  <div style={{ fontSize: 28, fontWeight: 900, color: C.navy, fontVariantNumeric: "tabular-nums" }}>{v}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>{s}</div>
                  <div><Pill tone={tone}>{pill}</Pill></div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="The metrics you asked for" sub="Engagement rate = (likes + comments) ÷ followers on Nov 26, 2026. Follower counts at the time of each post aren't public, so older posts read slightly high.">
            <div style={card()}>
              <Table rowKey={(r) => r.m} cols={[
                { k: "m", h: "Metric", f: (v) => <b>{v}</b> },
                { k: "s", h: "Status", f: (v) => <Pill tone={v === "Available" ? "ok" : "bad"}>{v}</Pill> },
                { k: "d", h: "What public data shows" },
                { k: "h", h: "How to get the full number" },
              ]} data={[
                { m: "Engagement rate", s: "Available", d: <>IG reels: median <N>{fmtPct(ry["2025"].median_er)}</N> (2025), <N>{fmtPct(ry["2026"].median_er)}</N> (2026). X signing-day posts: <N>{fmtPct(signing.x.er)}</N>.</>, h: "Instagram Insights gives engagement on reach." },
                { m: "Reach", s: "Unavailable", d: <>Not public. Closest proxy: <N>{fmtInt(ry["2026"].total_plays)}</N> plays on 2026 reels.</>, h: "Meta Business Suite, X Analytics." },
                { m: "Follower growth rate", s: "Unavailable", d: "Only today's counts are public. Social Blade has no history yet; Wayback snapshots hold no counts.", h: "Insights follower charts, or log counts monthly." },
                { m: "IG Story engagement", s: "Unavailable", d: "Stories expire after 24 hours; views and replies are private.", h: "Instagram Insights, Stories tab." },
                { m: "Website traffic", s: "Unavailable", d: "Not public. The IG bio links to the camp site.", h: "Google Analytics + UTM-tagged bio links." },
                { m: "Comments per post", s: "Available", d: <>Reels averaged <N>{ry["2026"].avg_comments}</N> in 2026; signing-day posts <N>{fmtRow["Signing-day post"]?.avg_comments}</N>.</>, h: "Public counts are complete." },
              ]} />
            </div>
          </Section>
        </Stack>
      )}

      {show("platforms") && (
        <Stack>
          <Section title="Instagram" sub={`Every reel from 2025 (${ry["2025"].reels}) and 2026 (${ry["2026"].reels}), plus every post of any format Oct 13 – Nov 19, 2026.`}>
            <div style={card()}>
              <Table rowKey={(r) => r.year} data={reelYear} cols={[
                { k: "year", h: "Year" }, { k: "reels", h: "Reels", n: 1 }, { k: "median_plays", h: "Median plays", n: 1, f: fmtInt },
                { k: "total_plays", h: "Total plays", n: 1, f: fmtInt }, { k: "median_likes", h: "Median likes", n: 1, f: fmtInt },
                { k: "avg_comments", h: "Avg comments", n: 1 }, { k: "median_er", h: "Median ER", n: 1, f: fmtPct },
              ]} />
            </div>
            <div style={grid(340)}>
              <div style={card()}>
                <h3 style={H3}>Reels posted per month</h3>
                <p style={{ ...SUB, margin: "0 0 12px" }}>Red marks months with no reels: Jan, Mar, May, Nov, Dec 2025 and Mar–May 2026.</p>
                <Cadence />
              </div>
              <div style={card()}>
                <h3 style={H3}>Median plays by content type</h3>
                <HBars data={reelCat} valueKey="median_plays" labelKey="label" highlight={(r) => r.category === "highlight"} />
              </div>
            </div>
            <div style={card()}>
              <h3 style={H3}>By post format, Oct 13 – Nov 19, 2026</h3>
              <Table rowKey={(r) => r.format} data={feedFmt} cols={[
                { k: "format", h: "Format" }, { k: "posts", h: "Posts", n: 1 }, { k: "median_likes", h: "Median likes", n: 1, f: fmtInt },
                { k: "avg_comments", h: "Avg comments", n: 1 }, { k: "median_er", h: "Median ER", n: 1, f: fmtPct },
              ]} />
            </div>
            <div style={card()}>
              <h3 style={H3}>Top 8 reels by plays</h3>
              <Table rowKey={(r) => r.id} data={reels.slice().sort((a, b) => b.plays - a.plays).slice(0, 8)} cols={[
                { k: "date", h: "Date", f: fmtDate }, { k: "caption", h: "Reel", f: (v, r) => <Ext href={r.url}>{v}</Ext> },
                { k: "category", h: "Type", f: (v) => CAT_LABEL[v] || v }, { k: "plays", h: "Plays", n: 1, f: fmtInt },
                { k: "likes", h: "Likes", n: 1, f: fmtInt }, { k: "comments", h: "Comments", n: 1, f: fmtInt },
              ]} />
            </div>
          </Section>

          <Section title="X (@Pitt_WSOC)">
            <p style={P}>The same Nov 11, 2026 signing announcements averaged <N>{signing.x.likes}</N> likes on X vs <N>{signing.ig.likes}</N> on Instagram, and <N>{signing.x.comments}</N> replies vs <N>{signing.ig.comments}</N> comments. Of the account's 99 top posts, five are from 2025 and none from 2026.</p>
            <div style={card()}>
              <Table rowKey={(r) => r.date + r.post} data={rows("x_posts").slice().sort((a, b) => b.date.localeCompare(a.date))} cols={[
                { k: "date", h: "Date", f: fmtDate }, { k: "post", h: "Post" }, { k: "sample", h: "Sample" },
                { k: "views", h: "Views", n: 1, f: (v) => (v == null ? "" : fmtInt(v)) }, { k: "likes", h: "Likes", n: 1 }, { k: "reposts", h: "Reposts", n: 1 }, { k: "replies", h: "Replies", n: 1 },
              ]} />
            </div>
          </Section>

          <Section title="Facebook (PittWomensSoccer)">
            <p style={P}><N>{profile("Facebook").metric2_value}</N> people are "talking about" the page vs <N>{rows("peers").find((p) => p.program === "Louisville").fb_talking}</N> for Louisville, whose page has a similar <N>{fmtInt(rows("peers").find((p) => p.program === "Louisville").fb_followers)}</N> followers. Recent posts mirror Instagram reels.</p>
            <Note>Quick fix: the page's website field points to x.com/PittWSoccer, an empty X account, not @Pitt_WSOC.</Note>
          </Section>

          <Section title="TikTok" sub="No @pitt_wsoc TikTok exists. WSOC content appears on @pitt_athletics, the ACC Digital Network and players' own accounts. Keyword-search results, Jan 2025 – Nov 2026.">
            <div style={card({ display: "flex", flexDirection: "column", gap: 16 })}>
              <Table rowKey={(r) => r.kind} data={ttCmp} cols={[
                { k: "kind", h: "Posted by" }, { k: "videos", h: "Videos", n: 1 }, { k: "max_views", h: "Best views", n: 1, f: fmtInt },
                { k: "median_views", h: "Median views", n: 1, f: fmtInt }, { k: "shares", h: "Total shares", n: 1, f: fmtInt },
              ]} />
              <Table rowKey={(r) => r.url} data={rows("tiktok").slice().sort((a, b) => b.views - a.views).slice(0, 10)} cols={[
                { k: "date", h: "Date", f: fmtDate }, { k: "account", h: "Account" }, { k: "video", h: "Video", f: (v, r) => <Ext href={r.url}>{v}</Ext> },
                { k: "views", h: "Views", n: 1, f: fmtInt }, { k: "likes", h: "Likes", n: 1, f: fmtInt }, { k: "shares", h: "Shares", n: 1, f: fmtInt },
              ]} />
            </div>
          </Section>

          <Section title="YouTube" sub="No WSOC channel. Full matches and highlights live on the ACC Digital Network; Pitt Panthers carries a few clips and the Beyond the Script podcast.">
            <div style={card()}>
              <Table rowKey={(r) => r.group} data={ytCmp} cols={[
                { k: "group", h: "Channel and type" }, { k: "videos", h: "Videos", n: 1 }, { k: "median_views", h: "Median views", n: 1, f: fmtInt }, { k: "max_views", h: "Best views", n: 1, f: fmtInt },
              ]} />
            </div>
          </Section>
        </Stack>
      )}

      {show("peers") && (
        <Section title="ACC peers on Instagram" sub="Latest 12 reels per program. Pitt's run Sep 15 – Nov 6, 2026; peers' run into the NCAA tournament, which lifts their numbers.">
          <div style={grid(340)}>
            <div style={card()}>
              <h3 style={H3}>Median reel plays per follower</h3>
              <HBars data={peerCmp} valueKey="plays_per_follower" labelKey="program" fmt={(v) => v.toFixed(2)} highlight={(r) => r.program === "Pitt"} />
            </div>
            <div style={card()}>
              <Table rowKey={(r) => r.program} data={peerCmp} cols={[
                { k: "program", h: "Program" }, { k: "ig_followers", h: "IG", n: 1, f: fmtInt }, { k: "x_followers", h: "X", n: 1, f: fmtInt },
                { k: "median_plays", h: "Med. plays", n: 1, f: fmtInt }, { k: "median_er", h: "Med. ER", n: 1, f: fmtPct }, { k: "avg_comments", h: "Avg comm.", n: 1 },
              ]} />
            </div>
          </div>
        </Section>
      )}

      {show("takeaways") && (
        <Stack>
          <Section title="Takeaways for recruiting and visibility" sub="Ordered by expected impact.">
            <div style={card()}>
              <OL>
                <li><b>Fill the off-season.</b> No reels went out Mar–May 2026 or Nov–Dec 2025, while recruits and club coaches research programs year-round. Two posts a week of player features, training clips and "Why Pitt" stories would close the gap.</li>
                <li><b>Lead with highlights, posted fast.</b> Highlight reels had the highest median plays (<N>{fmtInt(cat.highlight?.median_plays)}</N>); the top three reels are all goals or saves. ACC Network collab reels reach beyond Pitt's followers.</li>
                <li><b>Build on signing-day energy.</b> Signing-day posts averaged <N>{fmtRow["Signing-day post"]?.avg_comments}</N> comments, the most of any format. Make commit, signing and "meet the class" content a recurring series.</li>
                <li><b>Recruiting-specific reels underperform.</b> "Why Pitt" and class content had a median of <N>{fmtInt(cat.recruiting?.median_plays)}</N> plays. Put current players and game footage at the front.</li>
                <li><b>Use players as creators on TikTok.</b> A player-made TikTok drew <N>{fmtInt(tt["Player account"]?.max_views)}</N> views vs <N>{fmtInt(tt["Pitt Athletics account"]?.max_views)}</N> for the best WSOC video on @pitt_athletics.</li>
                <li><b>Tell the pro-pathway story.</b> Alumni reels had the highest median likes of any type (<N>{fmtInt(cat.alumni?.median_likes)}</N>).</li>
                <li><b>Treat X and Facebook as distribution.</b> Keep results and news there, fix the Facebook link, put creative effort into Instagram and TikTok.</li>
                <li><b>Link full-match video.</b> Add an ACC Digital Network playlist to the Instagram bio links for recruits and club coaches.</li>
              </OL>
            </div>
          </Section>
          <Section title="Other metrics worth tracking">
            <div style={card()}>
              <Table rowKey={(r) => r.m} cols={[{ k: "m", h: "Metric", f: (v) => <b>{v}</b> }, { k: "p", h: "Public?" }, { k: "w", h: "Why it matters" }]} data={[
                { m: "Reel plays per follower", p: "Yes", w: "Best public stand-in for reach; fair across program sizes." },
                { m: "Posting cadence by month", p: "Yes", w: "Shows whether the account stays active through the recruiting calendar." },
                { m: "Shares and saves", p: "TikTok yes; IG needs Insights", w: "Shares reach people who don't follow Pitt yet." },
                { m: "Audience age and location", p: "Needs Insights", w: "Are recruits (13–17) and target regions in the audience?" },
                { m: "Profile visits and link clicks", p: "Needs Insights", w: "Does social move people to camp and recruiting pages?" },
                { m: "Camp sign-ups from social", p: "Needs UTM tags", w: "Camps are a primary ID tool; tagged links show which posts bring campers." },
                { m: "Commit and signee tags", p: "Yes", w: "How often recruits and clubs tag @pitt_wsoc shows word of mouth." },
                { m: "Peer benchmark, quarterly", p: "Yes", w: "Keeps Pitt in context vs VT, Louisville, Syracuse, Notre Dame." },
              ]} />
            </div>
          </Section>
        </Stack>
      )}

      {show("opportunities") && (
        <Stack>
          <Section title="Side opportunities that point back to Pitt">
            <div style={grid(300)}>
              <div style={card({ display: "flex", flexDirection: "column", gap: 8 })}>
                <h3 style={H3}>Randy Waldrum: Malawi, 2027 World Cup</h3>
                <p style={P}>ESPN (Nov 18, 2026): Randy, Pitt's technical director since May 2025, was named Malawi's head coach on a <N>{fact("malawi_contract_years")}</N>-year contract. Malawi reached the 2026 WAFCON final and qualified for the 2027 World Cup in Brazil. Before that Randy coached Nigeria from Oct 2020, including the 2023 World Cup round of 16 and the 2024 Olympics.</p>
                <p style={SUB}>Confirm with Pitt Athletics and Malawi's federation what can be shared before planning content.</p>
              </div>
              <div style={card({ display: "flex", flexDirection: "column", gap: 8 })}>
                <h3 style={H3}>Pro and national-team alumni</h3>
                <p style={P}>Sarah Schupansky (Gotham FC, 2025 NWSL champion), Deborah Abiodun (Washington Spirit), Samiah Phiri (FC Nantes) and Anna Bout (Vancouver Rise, 2025 NSL champion). An alum's first-Spirit-start collab reel drew <N>{fact("alumni_spirit_comments")}</N> comments. A standing "Panthers in the pros" series answers the question recruits ask most.</p>
              </div>
              <div style={card({ display: "flex", flexDirection: "column", gap: 8 })}>
                <h3 style={H3}>Coach visibility and learning</h3>
                <p style={P}>Beyond the Script (WSOC promo reel <N>{fmtInt(fact("podcast_ig_plays"))}</N> IG plays vs <N>{fact("podcast_yt_views")}</N> YouTube views), the Clutcher partnership (<N>{fmtInt(fact("clutcher_plays"))}</N> plays) and staff coaching videos. Short coaching clips build the staff's profile with club coaches, who steer recruits.</p>
              </div>
            </div>
          </Section>

          <Section title="Randy's national-team posts vs. a typical Pitt WSOC post" sub="Public X posts found by search. X views and Instagram plays are different measures; tone assigned from the post text.">
            <p style={P}>
              The best Pitt-linked Nigeria post drew <N>{fmtInt(rc["Pitt-linked"].max_views)}</N> views, about <N>{rc["Pitt-linked"].x_vs_pitt_reel}×</N> the median 2026 Pitt reel and far beyond the <N>{signing.x.likes}</N> likes a 2026 Pitt X post averages.
              Posts naming Pitt or its player, like the 2024 Olympic squad list naming Deborah Abiodun "(University of Pittsburgh)", carried the program to Nigerian audiences many times larger than Pitt's own.
            </p>
            <div style={card({ display: "flex", flexDirection: "column", gap: 16 })}>
              <Table rowKey={(r) => r.tone} data={randyCmp} cols={[
                { k: "tone", h: "Tone" }, { k: "posts", h: "Posts", n: 1 }, { k: "max_views", h: "Best views", n: 1, f: fmtInt },
                { k: "median_views", h: "Median views", n: 1, f: fmtInt }, { k: "median_likes", h: "Median likes", n: 1, f: fmtInt },
              ]} />
              <Table rowKey={(r) => r.id} data={randy.slice().sort((a, b) => b.views - a.views)} cols={[
                { k: "date", h: "Date", f: fmtDate }, { k: "topic", h: "Topic" }, { k: "account", h: "Account" },
                { k: "post", h: "Post", f: (v, r) => <Ext href={r.url}>{v}</Ext> },
                { k: "tone", h: "Tone", f: (v) => <Pill tone={v === "Critical" ? "bad" : v === "Neutral" ? "warn" : "ok"}>{v}</Pill> },
                { k: "views", h: "Views", n: 1, f: fmtInt }, { k: "likes", h: "Likes", n: 1, f: fmtInt },
              ]} />
            </div>
            <Note>The largest (up to {fmtInt(rc.Critical.max_views)} views) are Randy's public criticism of Nigeria's federation in Nov 2025: proof of reach, not content to amplify. Malawi coverage is small so far (median {fmtInt(rc.Neutral.median_views)} views) and none mentions Pitt, which is the opening: Pitt can tell the Malawi World Cup story.</Note>
          </Section>
        </Stack>
      )}

      {show("sources") && (
        <Section title="Sources, date ranges and limits" sub={`Collected ${fmtDate(AUDIT.collectedAt)}. Window: ${AUDIT.window}.`}>
          <div style={grid(340)}>
            {Object.entries(AUDIT).filter(([, v]) => v && v.meta).map(([k, v]) => (
              <div key={k} style={card({ display: "flex", flexDirection: "column", gap: 5 })}>
                <div className="rcc-uc" style={{ fontSize: 11, color: C.muted }}>{k} · {v.rows.length} rows</div>
                {v.meta.map((m) => <div key={m.label} style={{ fontSize: 12.5, color: C.ink }}><b>{m.label}:</b> {m.value}</div>)}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, maxWidth: 780 }}>
            <div style={{ display: "flex", gap: 8 }}><CheckCircle2 size={14} color={C.ok} style={{ flexShrink: 0, marginTop: 2 }} />Instagram: every reel in the window; other formats Oct 13 – Nov 19, 2026 only.</div>
            <div style={{ display: "flex", gap: 8 }}><CheckCircle2 size={14} color={C.ok} style={{ flexShrink: 0, marginTop: 2 }} />Engagement rate uses today's follower count; content types assigned from captions.</div>
            <div style={{ display: "flex", gap: 8 }}><XCircle size={14} color={C.bad} style={{ flexShrink: 0, marginTop: 2 }} />Not estimated anywhere: Reach, Story engagement, website traffic, follower growth.</div>
            <div style={{ display: "flex", gap: 8 }}><ArrowUpRight size={14} color={C.muted} style={{ flexShrink: 0, marginTop: 2 }} />Randy facts: ESPN (Nov 18, 2026), Wikipedia, X posts linked above.</div>
          </div>
        </Section>
      )}
    </div>
  );
}
