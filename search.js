// Search core for the IELTS course cards (Voca, Speaking, Listening, Reading). Pure (no DOM): runs in the page and in node tests.
(function (root) {
  "use strict";

  const fold = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
  const norm = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
  const ENT = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#x27;": "'" };
  const plain = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&(lt|gt|amp|quot|#x27);/g, (m) => ENT[m]);
  // A code typed any way: "W03B09-S-Cloze-05", "w3b9 s cloze 5", "V07-K-03", "v7k3" → "w3b9scloze5", "v7k3"
  const compact = (s) => norm(s).replace(/ /g, "").replace(/(\D|^)0+(?=\d)/g, "$1");

  function createIndex(data) {
    const rows = data.cards.map((c) => ({
      front: " " + norm(plain(c.f)) + " ",
      key: " " + norm(plain(c.a)) + " ",
      tags: c.tags.map((t) => norm(t)),
      tagText: " " + norm(c.tags.join(" ")) + " ",
      body: " " + norm(plain(c.b)) + " ",
    }));
    const codes = new Map();   // compact code → { card } or { lesson }
    data.cards.forEach((c, i) => {
      codes.set(compact(c.id), { card: i });
      codes.set(compact(c.id.replace(/-([A-Z])-(?=[A-Za-z])/, "-")), { card: i });   // without the course letter: w3b9cloze5
    });
    data.lessons.forEach((l, li) => {
      codes.set(compact(l.c), { lesson: li });
      if (l.n) { codes.set("b" + l.n, { lesson: li }); codes.set(compact(data.letter + "-B" + l.n), { lesson: li }); }
    });
    return { data, rows, codes, lessonTitle: data.lessons.map((l) => " " + norm(l.t) + " ") };
  }

  // A phrase matches when it starts at a word boundary; the last word may be unfinished (typing "paraph").
  const has = (text, q) => text.includes(" " + q);
  const hasWord = (text, q) => text.includes(" " + q + " ");
  const allWords = (text, words) => words.every((w) => has(text, w));

  function tierOf(r, q) {
    const words = q.split(" ");
    if (r.tags.includes(q)) return 1;
    if (hasWord(r.front, q)) return 2;
    if (hasWord(r.key, q)) return 3;
    if (has(r.front, q) || has(r.key, q)) return 4;
    if (allWords(r.tagText, words)) return 5;
    if (hasWord(r.body, q)) return 6;
    if (words.length > 1 && allWords(r.front + r.key + r.tagText, words)) return 7;
    if (has(r.body, q)) return 8;
    if (words.length > 1 && allWords(r.front + r.key + r.tagText + r.body, words)) return 9;
    return 0;
  }

  // Returns { kind: "card" | "lesson" | "text" | "none", card, lesson, hits: [{ i, tier }], lessons: [lesson index] }
  function search(index, query, opts = {}) {
    const keep = opts.filter || (() => true);
    const q = String(query ?? "").trim();
    if (!q) return { kind: "none", hits: [], lessons: [] };
    const code = index.codes.get(compact(q));
    if (code && code.card !== undefined) return { kind: "card", card: code.card, hits: [{ i: code.card, tier: 0 }], lessons: [index.data.cards[code.card].l] };
    if (code) return { kind: "lesson", lesson: code.lesson, hits: [], lessons: [code.lesson] };
    const qn = norm(q);
    if (!qn) return { kind: "none", hits: [], lessons: [] };
    const hits = [];
    index.rows.forEach((r, i) => {
      if (!keep(index.data.cards[i])) return;
      const t = tierOf(r, qn);
      if (t) hits.push({ i, tier: t });
    });
    hits.sort((a, b) => a.tier - b.tier || a.i - b.i);
    const lessons = [];
    index.lessonTitle.forEach((t, li) => { if (has(t, qn)) lessons.push(li); });
    return { kind: "text", hits, lessons };
  }

  const api = { fold, norm, plain, compact, createIndex, search };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CardSearch = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
