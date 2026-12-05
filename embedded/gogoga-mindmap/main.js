"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => MindMapPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian11 = require("obsidian");

// src/codeblock.ts
var OPEN_RE = /^\s{0,3}(`{3,}|~{3,})\s*(?:gogoga-)?mindmap(?![\w-])/;
var CLOSE_RE = /^\s{0,3}(`{3,}|~{3,})\s*$/;
function stripTrailingNewline(s) {
  return s.replace(/\n$/, "");
}
function findMindmapBlocks(text) {
  const lines = text.split("\n");
  const blocks = [];
  let open = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (open) {
      const m2 = CLOSE_RE.exec(l);
      if (m2 && m2[1][0] === open.fence[0] && m2[1].length >= open.fence.length) {
        blocks.push({ lineStart: open.line, lineEnd: i, inner: lines.slice(open.line + 1, i).join("\n") });
        open = null;
      }
      continue;
    }
    const m = OPEN_RE.exec(l);
    if (m) open = { line: i, fence: m[1] };
  }
  return blocks;
}
function locateBlock(text, hint, expectedInner) {
  const expected = stripTrailingNewline(expectedInner);
  const blocks = findMindmapBlocks(text);
  if (hint) {
    const hit = blocks.find((b) => b.lineStart === hint.lineStart && b.lineEnd === hint.lineEnd);
    if (hit && stripTrailingNewline(hit.inner) === expected) return { lineStart: hit.lineStart, lineEnd: hit.lineEnd };
  }
  const same = blocks.filter((b) => stripTrailingNewline(b.inner) === expected);
  if (same.length === 1) return { lineStart: same[0].lineStart, lineEnd: same[0].lineEnd };
  if (same.length === 0 && hint) {
    const hit = blocks.find((b) => b.lineStart === hint.lineStart && b.lineEnd === hint.lineEnd);
    if (hit) return { lineStart: hit.lineStart, lineEnd: hit.lineEnd };
  }
  return null;
}
function replaceBlock(text, range, nextInner) {
  const lines = text.split("\n");
  const inner = stripTrailingNewline(nextInner);
  const body = inner === "" ? [] : inner.split("\n");
  return [...lines.slice(0, range.lineStart + 1), ...body, ...lines.slice(range.lineEnd)].join("\n");
}

// src/merge.ts
function matchLines(a, b) {
  const ia = [];
  const ib = [];
  a.forEach((l, i) => l.trim() !== "" && ia.push(i));
  b.forEach((l, i) => l.trim() !== "" && ib.push(i));
  if (ia.length === a.length && ib.length === b.length) return matchPlain(a, b);
  const anchors = matchPlain(ia.map((i) => a[i]), ib.map((i) => b[i])).map(([x, y]) => [ia[x], ib[y]]);
  const pairs2 = [];
  let pa = 0;
  let pb = 0;
  for (const [x, y] of [...anchors, [a.length, b.length]]) {
    for (const [i, j] of matchPlain(a.slice(pa, x), b.slice(pb, y))) pairs2.push([i + pa, j + pb]);
    if (x < a.length) pairs2.push([x, y]);
    pa = x + 1;
    pb = y + 1;
  }
  return pairs2;
}
function matchPlain(a, b) {
  const n = a.length;
  const m = b.length;
  let head = 0;
  while (head < n && head < m && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < n - head && tail < m - head && a[n - 1 - tail] === b[m - 1 - tail]) tail++;
  const pairs2 = [];
  for (let i = 0; i < head; i++) pairs2.push([i, i]);
  const mid = myers(a.slice(head, n - tail), b.slice(head, m - tail));
  for (const [i, j] of mid) pairs2.push([i + head, j + head]);
  for (let k = tail; k > 0; k--) pairs2.push([n - k, m - k]);
  return pairs2;
}
function myers(a, b) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return [];
  const max = n + m;
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace = [];
  let done = false;
  for (let d = 0; d <= max && !done; d++) {
    trace.push(v.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x2 = k === -d || k !== d && v[offset + k - 1] < v[offset + k + 1] ? v[offset + k + 1] : v[offset + k - 1] + 1;
      let y2 = x2 - k;
      while (x2 < n && y2 < m && a[x2] === b[y2]) {
        x2++;
        y2++;
      }
      v[offset + k] = x2;
      if (x2 >= n && y2 >= m) {
        done = true;
        break;
      }
    }
  }
  const pairs2 = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const vd = trace[d];
    const at = (k2) => vd[k2 + d + 1];
    const k = x - y;
    const prevK = k === -d || k !== d && at(k - 1) < at(k + 1) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : at(prevK);
    const prevY = d === 0 ? 0 : prevX - prevK;
    while (x > prevX && y > prevY) {
      x--;
      y--;
      pairs2.push([x, y]);
    }
    x = prevX;
    y = prevY;
  }
  return pairs2.reverse();
}
function hunksOf(base, other) {
  const hunks = [];
  let pb = 0;
  let po = 0;
  for (const [b, o] of [...matchLines(base, other), [base.length, other.length]]) {
    if (b > pb || o > po) hunks.push({ start: pb, end: b, lines: other.slice(po, o) });
    pb = b + 1;
    po = o + 1;
  }
  return hunks;
}
function clash(a, b, touching) {
  if (touching) return a.start <= b.end && b.start <= a.end;
  if (a.start === a.end && b.start === b.end) return a.start === b.start;
  return a.start < b.end && b.start < a.end;
}
function merge3(base, ours, theirs, touching = false, refine = false) {
  const all = [...hunksOf(base, ours).map((h) => ({ ...h, side: "ours" })), ...hunksOf(base, theirs).map((h) => ({ ...h, side: "theirs" }))].sort(
    (a, b) => a.start - b.start || a.end - b.end || (a.side === "theirs" ? 1 : -1)
  );
  const out = [];
  let pos = 0;
  for (let i = 0; i < all.length; ) {
    const group = [all[i]];
    let end = all[i].end;
    let j = i + 1;
    while (j < all.length && group.some((g) => clash(g, all[j], touching))) {
      group.push(all[j]);
      end = Math.max(end, all[j].end);
      j++;
    }
    const start = group[0].start;
    out.push(...base.slice(pos, start));
    const theirsHunks = group.filter((g) => g.side === "theirs");
    if (group.length === 1) {
      out.push(...group[0].lines);
    } else if (refine) {
      out.push(...resolve(base, start, end, group.filter((g) => g.side === "ours"), theirsHunks));
    } else {
      let p = start;
      for (const h of theirsHunks) {
        out.push(...base.slice(p, h.start), ...h.lines);
        p = h.end;
      }
      out.push(...base.slice(p, end));
    }
    pos = end;
    i = j;
  }
  out.push(...base.slice(pos));
  return out;
}
function applyHunks(base, start, end, hunks) {
  const out = [];
  let p = start;
  for (const h of hunks) {
    out.push(...base.slice(p, h.start), ...h.lines);
    p = h.end;
  }
  out.push(...base.slice(p, end));
  return out;
}
var indentOf = (line) => /^\s*/.exec(line)[0];
function resolve(base, start, end, oursHunks, theirsHunks) {
  const slice = base.slice(start, end);
  const oursLines = applyHunks(base, start, end, oursHunks);
  const counterpart = new Map(matchPlain(slice.map((l) => l.trim()), oursLines.map((l) => l.trim())).map(([b, o]) => [b + start, o]));
  const out = [];
  let q = 0;
  const takeOursUpTo = (o) => {
    for (; q < o; q++) if (oursLines[q].trim() === "") out.push(oursLines[q]);
    q = o + 1;
  };
  let p = start;
  const emitBase = (to) => {
    for (; p < to; p++) {
      const o = counterpart.get(p);
      if (o === void 0) continue;
      takeOursUpTo(o);
      out.push(oursLines[o]);
    }
  };
  for (const h of theirsHunks) {
    emitBase(h.start);
    const same = h.end - h.start === h.lines.length;
    h.lines.forEach((line, k) => {
      const o = same ? counterpart.get(h.start + k) : void 0;
      if (o === void 0) {
        out.push(line);
        return;
      }
      takeOursUpTo(o);
      const from = indentOf(base[h.start + k]);
      out.push(line.startsWith(from) ? indentOf(oursLines[o]) + line.slice(from.length) : line);
    });
    p = h.end;
  }
  emitBase(end);
  takeOursUpTo(oursLines.length);
  return out;
}
function restoreMoved(base, ours, merged) {
  const asBase = new Map(matchPlain(ours.map((l) => l.trim()), base.map((l) => l.trim())).map(([o, b]) => [o, base[b]]));
  const matched = matchLines(ours, merged);
  const keptOurs = new Set(matched.map(([o]) => o));
  const keptMerged = new Set(matched.map(([, m]) => m));
  const removed = /* @__PURE__ */ new Map();
  ours.forEach((l, i) => {
    const b = asBase.get(i);
    if (keptOurs.has(i) || b === void 0 || l.trim() === "" || b === l) return;
    const list = removed.get(b) ?? [];
    list.push(l);
    removed.set(b, list);
  });
  return merged.map((l, i) => keptMerged.has(i) ? l : removed.get(l)?.shift() ?? l);
}
function preserveFormat(original, next, canonical) {
  if (next === original) return next;
  const crlf = original.includes("\r\n") && !/(^|[^\r])\n/.test(original);
  const ours = crlf ? original.replace(/\r\n/g, "\n") : original;
  const finish = (text) => {
    const ended = ours === "" || ours.endsWith("\n") ? text : text.replace(/\n$/, "");
    return crlf ? ended.replace(/\n/g, "\r\n") : ended;
  };
  const base = canonical(ours);
  if (base === ours) return finish(next);
  if (base === next) return original;
  const oursLines = ours.split("\n");
  const baseLines = base.split("\n");
  for (const [touching, refine] of [[false, true], [false, false], [true, true], [true, false]]) {
    const lines = merge3(baseLines, oursLines, next.split("\n"), touching, refine);
    for (const merged of [restoreMoved(baseLines, oursLines, lines).join("\n"), lines.join("\n")]) {
      if (canonical(merged) === next) return finish(merged);
    }
  }
  return finish(next);
}
function mergeExternal(base, ours, theirs) {
  if (ours === base || ours === theirs) return theirs;
  if (theirs === base) return ours;
  const b = base.split("\n");
  const mine = hunksOf(b, ours.split("\n"));
  const other = hunksOf(b, theirs.split("\n"));
  const same = (x, y) => x.start === y.start && x.end === y.end && x.lines.join("\n") === y.lines.join("\n");
  const extra = other.filter((h) => !mine.some((m) => same(m, h)));
  if (mine.some((m) => extra.some((h) => clash(m, h, false)))) return null;
  return applyHunks(b, 0, b.length, [...mine, ...extra].sort((x, y) => x.start - y.start || x.end - y.end)).join("\n");
}

// src/format.ts
var HIGHLIGHT_COLORS = { red: "\u{1F534}", orange: "\u{1F7E0}", yellow: "\u{1F7E1}", green: "\u{1F7E2}", blue: "\u{1F535}", purple: "\u{1F7E3}" };
var HIGHLIGHT_EMOJI = {
  "\u{1F534}": "red",
  "\u{1F7E5}": "red",
  "\u{1F7E0}": "orange",
  "\u{1F7E7}": "orange",
  "\u{1F7E1}": "yellow",
  "\u{1F7E8}": "yellow",
  "\u{1F7E2}": "green",
  "\u{1F7E9}": "green",
  "\u{1F535}": "blue",
  "\u{1F7E6}": "blue",
  "\u{1F7E3}": "purple",
  "\u{1F7EA}": "purple"
};
function highlightColor(inner) {
  const cp = inner.codePointAt(0);
  if (cp === void 0) return null;
  const ch = String.fromCodePoint(cp);
  const color = HIGHLIGHT_EMOJI[ch];
  return color ? { color, length: ch.length } : null;
}
var EMOJI_ALT = Object.keys(HIGHLIGHT_EMOJI).join("|");
var HIGHLIGHT_OPEN_BEFORE = new RegExp(`==(?:${EMOJI_ALT})?$`, "u");
var WHOLE_HIGHLIGHT = new RegExp(`^==(${EMOJI_ALT})?([\\s\\S]+)==$`, "u");
var COLORED_HIGHLIGHT = new RegExp(`==(${EMOJI_ALT})(.+?)==`, "gu");
var COLOR = String.raw`#[0-9a-fA-F]{3,8}|[a-zA-Z]+|rgba?\([\d\s.,%]+\)`;
var COLOR_OPEN_SRC = String.raw`<span style="color:\s*(${COLOR})\s*;?\s*">`;
var BG_OPEN_SRC = String.raw`<mark style="background(?:-color)?:\s*(${COLOR})\s*;?\s*">`;
var TAG_RE = {
  color: new RegExp(`${COLOR_OPEN_SRC}|</span>`, "g"),
  bg: new RegExp(`${BG_OPEN_SRC}|</mark>`, "g")
};
function parseColorList(input, highlights = false) {
  const one = new RegExp(`^(?:${COLOR})$`);
  return input.split(/[,，\s]+(?![^(]*\))/).map((s) => s.trim()).filter((s) => one.test(s) || highlights && s in HIGHLIGHT_EMOJI);
}
function highlightOf(entry) {
  return HIGHLIGHT_EMOJI[entry] ?? null;
}
function openTag(kind, color) {
  return kind === "color" ? `<span style="color:${color}">` : `<mark style="background:${color}">`;
}
var closeTag = (kind) => kind === "color" ? "</span>" : "</mark>";
function pairs(text, kind) {
  const out = [];
  const stack = [];
  for (const m of text.matchAll(TAG_RE[kind])) {
    const i = m.index ?? 0;
    if (m[1] !== void 0) stack.push({ start: i, end: i + m[0].length, color: m[1] });
    else {
      const o = stack.pop();
      if (o) out.push({ openStart: o.start, openEnd: o.end, closeStart: i, closeEnd: i + m[0].length, color: o.color });
    }
  }
  return out;
}
function trimRange(text, s, e) {
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  return [s, e];
}
function wrapLines(sel, open, close) {
  return sel.split("\n").map((line) => {
    const m = /^(\s*)(.*?)(\s*)$/.exec(line);
    if (!m || !m[2]) return line;
    return `${m[1]}${open}${m[2]}${close}${m[3]}`;
  }).join("\n");
}
function starsBefore(text, s) {
  let n = 0;
  while (s - n - 1 >= 0 && text[s - n - 1] === "*") n++;
  return n;
}
function starsAfter(text, e) {
  let n = 0;
  while (e + n < text.length && text[e + n] === "*") n++;
  return n;
}
function toggleHighlight(text, s, e, color) {
  const emoji = color ? HIGHLIGHT_COLORS[color] : "";
  const open = HIGHLIGHT_OPEN_BEFORE.exec(text.slice(0, s));
  if (open && text.slice(e, e + 2) === "==") {
    const was = highlightColor(open[0].slice(2))?.color;
    const from = s - open[0].length;
    if (was === color) return { text: text.slice(0, from) + text.slice(s, e) + text.slice(e + 2), start: from, end: from + (e - s) };
    const opener = `==${emoji}`;
    return { text: text.slice(0, from) + opener + text.slice(s), start: from + opener.length, end: from + opener.length + (e - s) };
  }
  const whole = WHOLE_HIGHLIGHT.exec(text.slice(s, e));
  if (whole) {
    const was = whole[1] ? HIGHLIGHT_EMOJI[whole[1]] : void 0;
    const inner = whole[2];
    const next = was === color ? inner : `==${emoji}${inner}==`;
    const lead = was === color ? 0 : 2 + emoji.length;
    return { text: text.slice(0, s) + next + text.slice(e), start: s + lead, end: s + lead + inner.length };
  }
  const sel = text.slice(s, e);
  const wrapped = wrapLines(sel, `==${emoji}`, "==");
  return { text: text.slice(0, s) + wrapped + text.slice(e), start: s + 2 + emoji.length, end: s + wrapped.length - 2 };
}
function clearHighlightColors(text, start, end) {
  let out = "";
  let last = 0;
  let [s, e] = [start, end];
  for (const m of text.matchAll(COLORED_HIGHLIGHT)) {
    const from = m.index ?? 0;
    const to = from + m[0].length;
    if (to <= start || from >= end) continue;
    const at = from + 2;
    const len = m[1].length;
    out += text.slice(last, at);
    last = at + len;
    if (at < start) s -= Math.min(len, start - at);
    if (at < end) e -= Math.min(len, end - at);
  }
  return { text: out + text.slice(last), start: s, end: e };
}
function toggleMark(text, s, e, kind) {
  const m = kind === "bold" ? "**" : "*";
  const len = m.length;
  const has = (before, after) => {
    const n = Math.min(before, after);
    return kind === "bold" ? n >= 2 : n % 2 === 1;
  };
  if (has(starsBefore(text, s), starsAfter(text, e))) {
    return { text: text.slice(0, s - len) + text.slice(s, e) + text.slice(e + len), start: s - len, end: e - len };
  }
  const sel0 = text.slice(s, e);
  const lead = /^\*+/.exec(sel0)?.[0].length ?? 0;
  const tail = /\*+$/.exec(sel0)?.[0].length ?? 0;
  if (sel0.length > lead + tail && has(lead, tail)) {
    return { text: text.slice(0, s) + sel0.slice(len, -len) + text.slice(e), start: s, end: e - len * 2 };
  }
  const sel = text.slice(s, e);
  const wrapped = wrapLines(sel, m, m);
  return { text: text.slice(0, s) + wrapped + text.slice(e), start: s + len, end: s + wrapped.length - len };
}
function dropEmptyColors(text) {
  return dropEmpty(dropEmpty(text, "color"), "bg");
}
function dropEmpty(text, kind) {
  const re = new RegExp(`${kind === "color" ? COLOR_OPEN_SRC : BG_OPEN_SRC}${closeTag(kind).replace("/", "\\/")}`, "g");
  return text.replace(re, "");
}
var ANY_TAG = `${COLOR_OPEN_SRC}|${BG_OPEN_SRC}|</span>|</mark>`;
var LEADING_TAG = new RegExp(`^(?:${ANY_TAG})`);
var TRAILING_TAG = new RegExp(`(?:${ANY_TAG})$`);
function alignToTags(text, s, e) {
  for (let m; s < e && (m = LEADING_TAG.exec(text.slice(s, e))); ) s += m[0].length;
  for (let m; s < e && (m = TRAILING_TAG.exec(text.slice(s, e))); ) e -= m[0].length;
  if (s === e) return [s, e];
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of [...pairs(text, "color"), ...pairs(text, "bg")]) {
      const openIn = p.openStart >= s && p.openStart < e;
      const closeIn = p.closeEnd > s && p.closeEnd <= e;
      if (openIn !== closeIn) {
        s = Math.min(s, p.openStart);
        e = Math.max(e, p.closeEnd);
        changed = true;
      }
    }
  }
  return [s, e];
}
function applyColor(text, s, e, kind, color) {
  const exact = pairs(text, kind).find((p) => p.openStart === s && p.closeEnd === e);
  if (exact) {
    s = exact.openEnd;
    e = exact.closeStart;
  }
  const enclosing = pairs(text, kind).filter((p) => p.openEnd <= s && p.closeStart >= e).sort((a, b) => b.openEnd - a.openEnd)[0];
  if (enclosing) {
    const other = kind === "color" ? "bg" : "color";
    for (let changed = true; changed; ) {
      changed = false;
      for (const p of pairs(text, other)) {
        if (p.openEnd === s && p.closeStart === e && p.openStart >= enclosing.openEnd && p.closeEnd <= enclosing.closeStart) {
          s = p.openStart;
          e = p.closeEnd;
          changed = true;
        }
      }
    }
  }
  let before;
  let after;
  let sel = text.slice(s, e);
  let toggledOff = false;
  if (enclosing) {
    const open = text.slice(enclosing.openStart, enclosing.openEnd);
    const close = closeTag(kind);
    before = text.slice(0, enclosing.openStart) + open + text.slice(enclosing.openEnd, s) + close;
    after = open + text.slice(e, enclosing.closeStart) + close + text.slice(enclosing.closeEnd);
    toggledOff = color !== null && enclosing.color.toLowerCase() === color.toLowerCase();
  } else {
    before = text.slice(0, s);
    after = text.slice(e);
  }
  sel = sel.replace(TAG_RE[kind], "");
  const wrapped = color !== null && !toggledOff ? wrapLines(sel, openTag(kind, color), closeTag(kind)) : sel;
  const cleanBefore = dropEmpty(before, kind);
  const cleanAfter = dropEmpty(after, kind);
  const lead = wrapped === sel ? 0 : openTag(kind, color ?? "").length;
  const tail = wrapped === sel ? 0 : closeTag(kind).length;
  return {
    text: cleanBefore + wrapped + cleanAfter,
    start: cleanBefore.length + lead,
    end: cleanBefore.length + wrapped.length - tail
  };
}
function applyInlineFormat(text, start, end, fmt2) {
  let [s, e] = start === end ? [0, text.length] : [Math.min(start, end), Math.max(start, end)];
  [s, e] = trimRange(text, s, e);
  [s, e] = alignToTags(text, s, e);
  if (s === e) return { text, start, end };
  switch (fmt2.kind) {
    case "bold":
    case "italic":
      return toggleMark(text, s, e, fmt2.kind);
    case "highlight":
      return toggleHighlight(text, s, e, fmt2.color);
    case "color":
    case "bg":
      return applyColor(text, s, e, fmt2.kind, fmt2.color);
    case "clear": {
      const a = applyColor(text, s, e, "color", null);
      const b = applyColor(a.text, a.start, a.end, "bg", null);
      return clearHighlightColors(b.text, b.start, b.end);
    }
  }
}

// src/paste-link.ts
var URL_RE = /^(?:[a-z][a-z0-9+.-]*:\/\/\S+|(?:mailto|tel|obsidian):\S+)$/i;
var POSIX_PATH_RE = /^\/[^/\s][^\n]*\/[^\n]*[^/\s]$/;
var WIN_PATH_RE = /^[a-z]:[\\/][^\n]*$/i;
var UNC_PATH_RE = /^\\\\[^\\\s]+\\[^\n]+$/;
function escapeDest(s) {
  return s.replace(/[\s()<>]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"));
}
function linkDestination(clip) {
  const s = clip.trim();
  if (!s || s.includes("\n")) return null;
  if (URL_RE.test(s)) return escapeDest(s);
  let path = null;
  if (POSIX_PATH_RE.test(s)) path = s;
  else if (WIN_PATH_RE.test(s)) path = "/" + s.replace(/\\/g, "/");
  else if (UNC_PATH_RE.test(s)) path = s.replace(/\\/g, "/").replace(/^\/\//, "");
  if (path === null) return null;
  return "file://" + escapeDest(path.replace(/%/g, "%25"));
}
function linkableLabel(selected) {
  return !!selected.trim() && !/[\n[\]]/.test(selected);
}
function pastedLink(selected, clip) {
  if (!linkableLabel(selected)) return null;
  const dest = linkDestination(clip);
  return dest ? `[${selected}](${dest})` : null;
}
function isWebUrl(clip) {
  return /^https?:\/\/\S+$/i.test(clip.trim());
}
var ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 1114111 ? String.fromCodePoint(code) : all;
    }
    return ENTITIES[e.toLowerCase()] ?? all;
  });
}
function titleFromHtml(html) {
  const og = /<meta[^>]+property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["']/i.exec(html)?.[1] ?? /<meta[^>]+content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["']/i.exec(html)?.[1];
  const raw = og || /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || "";
  const title = decodeEntities(raw).replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  return title || null;
}
function htmlCharset(contentType, head) {
  const fromHeader = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType ?? "")?.[1];
  const fromMeta = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1];
  return (fromHeader || fromMeta || "utf-8").toLowerCase();
}

// src/pdf-excerpt.ts
var import_obsidian = require("obsidian");

// src/i18n.ts
var en = {
  // 命令、功能区、菜单
  "command.toggleView": "Toggle between mind map and Markdown",
  "command.openPreview": "Markdown and mind map side by side",
  "command.newMindMap": "New mind map",
  "command.linkNote": "Link to note or create note",
  "command.toggleOutline": "Toggle outline panel",
  "command.toggleHidden": "Show / stop showing hidden nodes",
  "command.addListIcons": "Add file list icons to existing mind map notes",
  "command.focusBranch": "Focus on selected branch",
  "command.exitFocus": "Exit focus",
  "command.copyNodeLink": "Copy node link",
  "command.search": "Search nodes",
  "command.expandAll": "Expand all nodes",
  "command.collapseAll": "Collapse all nodes",
  "command.toggleFold": "Fold or unfold the selected node",
  "command.showLevel": "Show {n} levels below the selected node (whole map when nothing or the central topic is selected)",
  "command.fitBranch": "Zoom to the selected branch",
  "command.toggleBox": "Add or remove a boundary",
  "command.toggleRecite": "Toggle recite mode",
  "command.togglePdfExcerpt": "Toggle PDF auto-excerpt into this mind map",
  "action.stopExcerpt": "PDF auto-excerpt is on. Click to stop",
  "notice.excerptOn": "PDF auto-excerpt is on: every link PDF++ copies is added under the selected node of this mind map. Turn on auto-copy in PDF++ to add a selection as soon as you make it",
  "notice.excerptOff": "PDF auto-excerpt is off",
  "notice.excerptNeedsPdfPlus": "PDF auto-excerpt needs the PDF++ plugin installed and enabled",
  "pdfExcerpt.status": "Link copied & added to the mind map",
  "command.toggleLock": "Lock / unlock editing",
  "command.editCallout": "Add / edit callout",
  "command.addRel": "Add relationship from the selected node",
  "command.toggleCallouts": "Show / hide callouts",
  "command.toggleNotes": "Expand / collapse notes",
  "command.exportPng": "Export as PNG",
  "command.exportSvg": "Export as SVG",
  "command.copyPng": "Copy as image",
  "menu.openAsMarkdown": "Open as Markdown",
  "menu.openAsMindMap": "Open as mind map",
  // main.ts
  "hover.display": "Mind map",
  "notice.setIconFirst": "Set an icon value in settings first",
  "notice.allHaveIcons": "All mind map notes already have an icon",
  "notice.iconsAdded": "Added an icon to {count} mind map notes",
  "log.iconWriteFailed": "Failed to write the icon to {path}",
  "notice.created": "Created {path}",
  "notice.writeBackFailed": "Failed to write back to the code block: {error}",
  "notice.externalConflict": "{file} was changed outside the mind map, overlapping unsaved edits here. Kept the mind map version",
  "error.fileNotFound": "File not found: {path}",
  "error.blockNotFound": "Couldn't find this code block in the note",
  "notice.createNoteFailed": "Failed to create note: {error}",
  "newFile.baseName": "Untitled mind map",
  "newFile.topic": "Topic {n}",
  "notice.templateMissing": "Template note not found: {path}. Used the default content instead.",
  "notice.headingLinksUpdated": "Updated {n} link(s) to this note's headings",
  // view.ts
  "view.displayText": "Mind map",
  "error.noOpenFile": "No file is open",
  "notice.exported": "Exported {path}",
  "notice.exportFailed": "Export failed: {error}",
  "notice.copiedAsImage": "Copied as image",
  "notice.copyFailedWithError": "Copy failed: {error}",
  // xmind-view.ts / xmind.ts
  "xmind.convert": "Convert to Markdown note",
  "xmind.readFailed": "Couldn't read {name}: {error}",
  "xmind.converted": "Converted to {path}",
  "xmind.sheet": "Sheet {n}",
  "xmind.notZip": "Not a valid zip file",
  "xmind.zipCorrupt": "The zip directory is corrupted",
  "xmind.unsupportedCompression": "Unsupported compression method {method}",
  "xmind.noContent": "Couldn't find content.json or content.xml; this may not be an XMind file",
  "xmind.lost": "Not supported yet, so not shown and not kept when converting: {items}",
  "xmind.lost.sep": ", ",
  "xmind.lost.detached": "{n} floating topics",
  "xmind.lost.relationships": "{n} relationships",
  "xmind.lost.summaries": "{n} summaries",
  "xmind.lost.comments": "{n} comments",
  "xmind.lost.images": "{n} images missing from the file",
  // export.ts
  "export.readFailed": "Read failed",
  "export.nothing": "Nothing to export",
  "export.svgRenderFailed": "SVG rendering failed",
  "export.noCanvas": "Couldn't create the canvas",
  "export.pngEncodeFailed": "PNG encoding failed",
  // 结构、主题、工具栏位置、颜色、标记分组
  "structure.logicRight": "Logic chart (rightward)",
  "structure.mindmap": "Mind map (left and right)",
  "structure.orgDown": "Org chart (downward)",
  "structure.treeRight": "Tree chart",
  "theme.label": "{name} \xB7 {desc}",
  "theme.snow": "Snow",
  "theme.snow.desc": "Dark center, gray nodes",
  "theme.rainbow": "Rainbow",
  "theme.rainbow.desc": "One color per branch, curves",
  "theme.business": "Business",
  "theme.business.desc": "Blue tones, elbow lines",
  "theme.warm": "Warm",
  "theme.warm.desc": "Orange tones, rounded curves",
  "theme.mono": "Mono",
  "theme.mono.desc": "Black-and-white outlines, thin lines",
  "theme.line": "Line",
  "theme.line.desc": "Text-only nodes, thin elbow lines",
  "theme.forest": "Forest",
  "theme.forest.desc": "Green-toned branches, curves",
  "toolbarPos.bottom": "Bottom (horizontal)",
  "toolbarPos.top": "Top (horizontal)",
  "toolbarPos.left": "Left (vertical)",
  "toolbarPos.right": "Right (vertical)",
  "color.red": "Red",
  "color.orange": "Orange",
  "color.yellow": "Yellow",
  "color.green": "Green",
  "color.teal": "Teal",
  "color.blue": "Blue",
  "color.purple": "Purple",
  "color.pink": "Pink",
  "color.gray": "Gray",
  "marker.priority": "Priority",
  "marker.progress": "Progress",
  "marker.flags": "Flags",
  "marker.symbols": "Symbols",
  "marker.custom": "Custom",
  "marker.recite": "Recite",
  "marker.answerTip": "Answer: covered in recite mode (with its children), click to reveal",
  // inline.ts
  "inline.toggleTask": "Click to toggle",
  "inline.activate": "Activate",
  // canvas.ts：工具栏
  "canvas.themeTip": "Theme: {name} \xB7 click to switch",
  "canvas.structureTip": "Structure: {name} \xB7 click to switch",
  "canvas.doneEditing": "Done editing, back to read-only",
  "canvas.editEmbedded": "Edit this mind map \xB7 changes are written back to the code block",
  "canvas.openEmbeddedFile": "Open this mind map to edit it",
  "canvas.recite": "Recite mode \xB7 hide ==highlights== and quiz answers, click to reveal",
  "canvas.toggleCallouts": "Show / hide callouts",
  "canvas.showCallouts": "Show callouts",
  "canvas.hideCallouts": "Hide callouts",
  "canvas.viewCallout": "View callout",
  "canvas.calloutPlaceholder": "Callout",
  "canvas.singleChoice": "Single",
  "canvas.multiChoice": "Multiple",
  "canvas.answerCovered": "Answer \xB7 click to reveal",
  "canvas.lockEditing": "Lock editing (view only: zoom, pan and fold still work)",
  "canvas.unlockEditing": "Editing is locked \xB7 click to unlock",
  "canvas.toolbarContextTip": "Right-click to change the toolbar position",
  "canvas.outline": "Outline panel \xB7 tree list, rename and change levels",
  "canvas.zoomOut": "Zoom out {key}",
  "canvas.zoomLevel": "Current zoom \xB7 click to reset to 100%",
  "canvas.zoomIn": "Zoom in {key}",
  "canvas.fit": "Fit to canvas \xB7 zoom to show all nodes {key}",
  "canvas.center": "Back to center \xB7 center the central topic at 100% zoom",
  "canvas.undo": "Undo {key}",
  "canvas.redo": "Redo {key}",
  "canvas.search": "Search nodes {key}",
  "canvas.foldLevels": "Fold levels \xB7 expand all or show only the first few levels",
  // canvas.ts：节点
  "canvas.centralTopic": "Central topic",
  "canvas.frameShield": "Double-click the player or click the activate button to play it and follow its links",
  "canvas.viewNote": "View note",
  "canvas.toggleNotes": "Expand / collapse notes",
  "canvas.expandNotes": "Expand notes under their nodes",
  "canvas.collapseNotes": "Collapse notes",
  "canvas.expandNote": "Expand this note",
  "canvas.collapseNote": "Collapse this note",
  "canvas.showHidden": "Show hidden nodes",
  "canvas.hideHidden": "Stop showing hidden nodes",
  "canvas.resizeNote": "Drag to resize this note; double-click to reset",
  "canvas.boxTitleDefault": "Boundary",
  "theme.custom.desc": "custom",
  "theme.custom.missing": "Custom theme (missing)",
  "customTheme.heading": "Custom themes",
  "customTheme.new": "New custom theme",
  "customTheme.newDesc": "Pick a built-in theme to start from, then adjust it.",
  "customTheme.create": "Create",
  "customTheme.defaultName": "My theme {n}",
  "customTheme.basedOn": "Based on {base}",
  "customTheme.edit": "Edit",
  "customTheme.duplicate": "Duplicate",
  "customTheme.copyName": "{name} copy",
  "customTheme.delete": "Delete",
  "customTheme.deleteConfirm": `Delete the custom theme "{name}"? Notes that use it fall back to the default theme; their content isn't affected.`,
  "customTheme.editTitle": "Edit custom theme",
  "customTheme.preview": "Live preview",
  "customTheme.cancel": "Cancel",
  "customTheme.save": "Save",
  "customTheme.untitled": "Untitled theme",
  "customTheme.name": "Name",
  "customTheme.base": "Base theme",
  "customTheme.baseDesc": "Changing it refills the values below from that theme.",
  "customTheme.overall": "Overall",
  "customTheme.edge": "Lines",
  "customTheme.branchColors": "One color per branch",
  "customTheme.spacing": "Spacing",
  "customTheme.spacing.compact": "Compact",
  "customTheme.spacing.normal": "Normal",
  "customTheme.spacing.loose": "Loose",
  "customTheme.byLevel": "By level",
  "customTheme.tier0": "Central topic",
  "customTheme.tier1": "Main topics",
  "customTheme.tier2": "Subtopics",
  "customTheme.tier3": "Level 3 and deeper",
  "customTheme.fontSize": "Font size",
  "customTheme.bold": "Bold",
  "customTheme.italic": "Italic",
  "customTheme.textColor": "Text color",
  "customTheme.shape": "Shape",
  "customTheme.shape.fill": "Filled",
  "customTheme.shape.none": "No background",
  "customTheme.shape.underline": "Underline",
  "customTheme.fill": "Background",
  "customTheme.radius": "Corner radius",
  "customTheme.border": "Border",
  "customTheme.border.none": "None",
  "customTheme.border.solid": "Solid",
  "customTheme.border.dashed": "Dashed",
  "customTheme.borderWidth": "Border width",
  "customTheme.borderColor": "Border color",
  "customTheme.width": "Maximum width",
  "customTheme.widthDesc": "Short text keeps its own width; longer text wraps at the maximum. A width dragged on a single node still wins.",
  "customTheme.width.auto": "Default",
  "customTheme.width.custom": "Custom",
  "customTheme.widthPx": "Maximum width",
  "customTheme.align": "Align widths in this level",
  "customTheme.alignDesc": "Every node in the level takes the width of the widest one, so they line up. Nodes with a dragged width keep their own.",
  "customTheme.lineColor": "Line into this level: color",
  "customTheme.lineWidth": "Line into this level: width",
  "canvas.edgeTip": "Lines: {name}",
  "edge.theme": "Theme default",
  "edge.curve": "Curved",
  "edge.elbow": "Right-angled",
  "edge.straight": "Straight",
  "edge.dashed": "Dashed",
  "edge.rounded": "Rounded corners",
  "canvas.resizeWidth": "Drag to set the width \xB7 double-click to reset",
  "canvas.expandChildren": "Expand {count} child nodes /",
  "canvas.collapseBranch": "Collapse this branch /",
  "canvas.colorTip": "{color} \xB7 color the selected nodes",
  "canvas.clearColor": "Clear color",
  "canvas.addChildTip": "Add child node {key}",
  "canvas.addSiblingTip": "Add sibling node {key}",
  "canvas.markersTip": "Markers \xB7 priority, progress, flags, symbols",
  "canvas.noteTip": "Note \xB7 supports Markdown, including lists",
  "canvas.boxTip": "Boundary {key} \xB7 add one, or click again for title / remove",
  "canvas.linkTip": "Link to a note, or create one by name {key}",
  "canvas.copyTip": "Copy this subtree {key}",
  "canvas.pasteTip": "Paste as child node {key}",
  "canvas.deleteTip": "Delete node and its subtree {key}",
  "canvas.resizeFrame": "Drag to resize. Shift-drag changes height only. Double-click to reset to 560\xD7315",
  "canvas.resizeImage": "Drag to resize the image, double-click to restore the original size",
  "canvas.notePlaceholder": "Note (supports Markdown, including lists)",
  "canvas.clearMarkers": "Clear all markers",
  "canvas.wholeMap": "Whole map",
  "canvas.emptyNode": "Empty",
  "canvas.untitled": "Untitled",
  // canvas.ts：折叠层级、搜索
  "canvas.expandAll": "Expand all",
  "canvas.mainTopicsOnly": "Show main topics only",
  "canvas.showToLevel": "Show up to level {n}",
  "canvas.searchPlaceholder": "Search nodes",
  "canvas.prevMatch": "Previous match {key}",
  "canvas.nextMatch": "Next match {key}",
  "canvas.closeSearch": "Close search {key}",
  // canvas.ts：右键菜单
  "menu.edit": "Edit",
  "menu.addChild": "Add child node",
  "menu.addSibling": "Add sibling node",
  "menu.insertBefore": "Insert sibling before",
  "menu.insertParent": "Insert parent node",
  "menu.insertGroup": "Insert",
  "menu.foldGroup": "Fold & view",
  "menu.boxGroup": "Boundary",
  "menu.summaryGroup": "Summary",
  "menu.more": "More",
  "menu.newFloat": "New floating topic here",
  "menu.toFloat": "Make floating topic",
  "menu.attachFloat": "Attach to central topic",
  "menu.revealInMarkdown": "Show in Markdown",
  "menu.exitFocus": "Exit focus",
  "menu.focusBranch": "Focus on this branch",
  "menu.expand": "Expand",
  "menu.collapse": "Collapse",
  "menu.expandBranch": "Expand all sub-branches",
  "menu.expandNextLevel": "Show next level only",
  "menu.collapseBranch": "Collapse all sub-branches",
  "menu.expandLevel": "Expand one level",
  "menu.collapseLevel": "Collapse one level",
  "menu.openLink": 'Open "{target}"',
  "menu.unlink": "Remove link",
  "menu.linkNote": "Link to note\u2026",
  "menu.editNote": "Edit note",
  "menu.addNote": "Add note",
  "menu.deleteNote": "Delete note",
  "menu.addRel": "Add relationship",
  "menu.editRelLabel": "Edit text",
  "menu.reverseRel": "Reverse direction",
  "menu.resetRelCurve": "Reset curve",
  "menu.deleteRel": "Delete relationship",
  "canvas.relHint": "Click the node to connect to \xB7 Esc to cancel",
  "menu.splitByPunctuation": "Split into subtopics at commas",
  "canvas.jumpToPdf": "Go to this spot in the PDF",
  "menu.markers": "Markers\u2026",
  "menu.task": "Task checkbox",
  "menu.addBox": "Add boundary",
  "menu.fitBranch": "Zoom to this branch",
  "menu.resetWidth": "Reset to automatic width",
  "menu.relGoSource": "Go to start",
  "menu.relGoTarget": "Go to end",
  "menu.removeBox": "Remove boundary",
  "menu.addSummary": "Add summary",
  "menu.editSummary": "Edit summary",
  "menu.removeSummary": "Remove summary",
  "menu.addSummaryTopic": "Add subtopic  Tab",
  "menu.summaryToText": "Convert to plain summary",
  "canvas.summaryDefault": "Summary",
  "command.toggleSummary": "Add or remove a summary",
  "command.addChild": "Add child node",
  "command.addSibling": "Add sibling node",
  "command.insertBefore": "Insert sibling before",
  "command.insertParent": "Insert parent node (wrap the selected nodes)",
  "command.revealInMarkdown": "Show the selected node in Markdown",
  "command.editNode": "Edit node",
  "command.deleteNode": "Delete node and its subtree",
  "command.deleteNodeOnly": "Delete this node only (keep its children)",
  "command.moveUp": "Move node up",
  "command.moveDown": "Move node down",
  "command.outdent": "Promote node (move out a level)",
  "command.indent": "Demote node (move under previous sibling)",
  "command.expandBranch": "Expand all sub-branches of the selected node",
  "command.collapseBranch": "Collapse all sub-branches of the selected node",
  "command.expandLevel": "Expand one more level of the selected branch",
  "command.collapseLevel": "Collapse one level of the selected branch",
  "menu.addBoxTitle": "Add boundary title",
  "menu.editBoxTitle": "Edit boundary title",
  "menu.toHeading": "Convert level to headings",
  "menu.toList": "Convert level to lists",
  "menu.hideNode": "Hide in mind map",
  "menu.unhideNode": "Unhide",
  "menu.copy": "Copy",
  "menu.copyImage": "Copy image",
  "menu.addCallout": "Add callout",
  "menu.editCallout": "Edit callout",
  "menu.removeCallout": "Remove callout",
  "menu.calloutColor": "Callout color",
  "menu.insertTable": "Insert table",
  "menu.tableInNode": "Show table in node",
  "menu.tableToNote": "Move table back to note",
  "menu.deleteTable": "Delete table",
  "menu.cut": "Cut",
  "menu.pasteChild": "Paste as child node",
  "menu.copyNodeLink": "Copy node link",
  "menu.delete": "Delete",
  "menu.deleteOnly": "Delete this node only",
  "menu.extendRange": "Extend range by one node",
  "menu.shrinkRange": "Shrink range by one node",
  "menu.paste": "Paste",
  "menu.fit": "Fit to canvas",
  // canvas.ts：提示
  "notice.promotedToHeading": "Headings can't come before list items at the same level, so {count} item(s) after it became headings: {names}. Press {key} to undo.",
  "notice.nodesHidden": 'Hid {count} node(s) from the mind map (marked %%hide%%, still in the note). Turn on "Show hidden nodes" in the toolbar to see or unhide them.',
  "notice.tooDeepForHeadings": `With "Only headings as nodes" on, nodes deeper than heading level 6 are saved as part of the heading's note.`,
  "notice.cannotHeading": "This level can't be converted to headings: its parent isn't a heading, or it's already at heading level 6",
  "notice.saveImageUnsupported": "Saving images isn't supported here",
  "notice.saveImageFailed": "Failed to save image: {error}",
  "notice.imageAddedToNote": "Image added to this node's note",
  "notice.noBlockId": "This node has no block ID yet; one can only be generated while editing",
  "notice.copied": "Copied {link}",
  "notice.copyFailed": "Copy failed",
  "notice.imageCopied": "Image copied",
  // outline.ts
  "outline.title": "Outline",
  "outline.close": "Close outline panel",
  // 选择器
  "picker.navigate": "Navigate",
  "picker.use": "Use",
  "picker.link": "Link",
  "picker.dismiss": "Dismiss",
  "iconPicker.placeholder": "Search icon names, or paste an emoji",
  "iconPicker.useEmoji": "Use this emoji",
  "iconPicker.builtIn": "Built-in",
  "notePicker.placeholder": "Type a note name to link an existing note or create a new one",
  "notePicker.create": 'Create note "{name}"',
  "propertyIcon.choose": "Choose icon",
  "propertyIcon.chooseCurrent": "Choose icon \xB7 current: {value}",
  // settings.ts
  "settings.structure.name": "Default structure",
  "settings.structure.desc": "Layout for new files. Override it per file with mindmap-structure in the frontmatter.",
  "settings.theme.name": "Default theme",
  "settings.theme.desc": "Theme for new files. The palette button in the toolbar switches the theme per file and writes the choice to mindmap-theme.",
  "settings.fileNameAsRoot.name": "Use the file name as the central topic",
  "settings.fileNameAsRoot.desc": "Off: a note's only level-1 heading becomes the central topic. On: the central topic is always the file name and the level-1 heading becomes a first-level branch. Only changes how notes are shown; the file stays the same.",
  "settings.headingLevel.name": "Deepest heading level",
  "settings.headingLevel.desc": "When adding nodes, levels deeper than this are written back as list items instead of headings. Existing content keeps its format.",
  "settings.headingLevel.h2": "H2 (main topics)",
  "settings.template.name": "Template for new mind maps",
  "settings.template.desc": "Pick a note whose content becomes the starting content of every new mind map. Supports {{title}}, {{date}} and {{time}} (also {{date:YYYY-MM-DD}} with a format), like the core Templates plugin. Leave empty to start with Topic 1/2/3.",
  "settings.template.placeholder": "Path of the template note",
  "settings.indent.name": "List indentation for new files",
  "settings.indent.desc": "Existing files keep the indentation detected in the file.",
  "settings.indent.tab": "Tab",
  "settings.indent.spaces": "{n} spaces",
  "settings.listIcon.name": "Icon in the file list",
  "settings.listIcon.desc": `Written to the note's icon property, which file list plugins such as Notebook Navigator and Iconize use to show an icon. This isn't a core Obsidian property, so without such a plugin it's just an ordinary property. Only affects notes created or converted from now on; for existing notes, run the command "{command}".`,
  "settings.listIcon.none": "Not written",
  "settings.listIcon.choose": "Choose icon",
  "settings.listIcon.reset": "Restore default",
  "settings.listIcon.clear": "Don't write an icon",
  "settings.toolbar.name": "Toolbar position",
  "settings.support.name": "Support the author",
  "settings.support.desc": "This plugin is free and open source. If it helps you, you can support it on afdian.",
  "settings.support.button": "\u2615 Open afdian",
  "settings.rememberView.name": "Remember the mind map view",
  "settings.rememberView.desc": 'On: switching adds mindmap: true to the properties, so the note always opens as a mind map. Off: only the current tab switches and the file is left alone, so it opens as Markdown next time. To write and watch side by side, use the command "Markdown and mind map side by side".',
  "settings.toolbar.desc": "Top and bottom are horizontal bars, left and right are vertical bars. You can also right-click the toolbar to change it.",
  "settings.nodeColors.name": "Node colors",
  "settings.nodeColors.desc": "Colors offered in the floating toolbar and the callout color menu, separated by commas. Built-in names (red, orange, yellow, green, teal, blue, purple, pink, gray) follow the theme and dark mode; hex values like #ff8800 stay the same everywhere. Remove the ones you don't use or add your own.",
  "settings.showNodebar.name": "Floating toolbar on selected nodes",
  "settings.showNodebar.desc": "The small toolbar (colors, add child, markers\u2026) above the selected node. Turn it off if it gets in the way of clicking nearby nodes; everything on it is also in the node's context menu.",
  "settings.group.open": "Opening and display",
  "settings.group.newMap": "New maps",
  "settings.group.parse": "How Markdown becomes nodes",
  "settings.group.edit": "Editing and interaction",
  "settings.group.toolbar": "Toolbars and colors",
  "settings.group.markers": "Markers",
  "settings.group.notes": "Notes",
  "settings.group.sync": "Side by side with Markdown",
  "settings.group.markdown": "Markdown and embeds",
  "settings.page.open": "What a map shows when opened, default layout and theme, spacing and font size",
  "settings.page.edit": "Editing nodes, the mouse wheel and dragging, copying, custom markers",
  "settings.page.toolbar": "Toolbar position, the floating toolbar, node colors, text and highlighter colors",
  "settings.page.notes": "How notes show, their size, preview while editing",
  "settings.page.markdown": "How headings and lists become nodes, side-by-side sync, folding along, code blocks and embeds",
  "settings.page.newMap": "Template, indentation, central topic, the icon in the file list",
  "settings.page.colorCount": "{n} node colors",
  "settings.page.themeCount": "{n}",
  "settings.group.embed": "Embeds",
  "settings.customThemes.desc": "Make your own themes from a built-in one: font sizes, colors, borders and lines for each level.",
  "settings.wheel.name": "Mouse wheel",
  "settings.wheel.desc": "Pan: the wheel scrolls the map, Cmd/Ctrl + wheel zooms. Zoom: the wheel zooms, Shift + wheel scrolls.",
  "settings.wheel.pan": "Pan",
  "settings.wheel.zoom": "Zoom",
  "settings.rememberViewport.name": "Remember where you left off",
  "settings.rememberViewport.desc": "Reopening a mind map, or switching back from Markdown, restores its last position, zoom and selection. Kept for the 50 most recent files, outside your notes.",
  "settings.openView.name": "When opening a map",
  "settings.openView.desc": "How a map is shown when there is no remembered position (first time opened, or remembering is off).",
  "settings.openView.fit": "Fit the whole map",
  "settings.openView.center": "Central topic at 100%",
  "settings.syncSplit.name": "Sync with Markdown side by side",
  "settings.syncSplit.desc": "When the same note is open as a mind map and as Markdown at the same time: selecting a node scrolls the Markdown to its line, and moving the cursor in Markdown selects the matching node.",
  "settings.followExpand.name": "Expand collapsed nodes when syncing",
  "settings.followExpand.desc": 'With "Sync with Markdown side by side" on, moving the cursor in Markdown to a line inside a collapsed branch expands the map down to that node, instead of selecting the collapsed ancestor. Expanding is saved to the note like any other expand.',
  "settings.foldFollow.name": "Fold Markdown along with the map",
  "settings.foldFollow.desc": "Branches collapsed in the map are also folded in the Markdown editor and reading view of the same note, and expanded when you expand them in the map. Folds you make yourself in Markdown are left alone; folding in Markdown does not change the map.",
  "settings.customMarkers.name": "Custom markers",
  "settings.customMarkers.desc": "Emoji or symbols, separated by spaces; they show up as a Custom group in the marker panel. Letters, digits and ASCII symbols are ignored, since node text often starts with them.",
  "settings.customMarkersExclusive.name": "Only one custom marker per node",
  "settings.customMarkersExclusive.desc": "Like priority: picking one replaces the other custom marker on the node.",
  "settings.claimBlock.name": "Render ```mindmap code blocks",
  "settings.claimBlock.desc": "```gogoga-mindmap always works. Turn this off if another plugin (such as Markmind) should handle ```mindmap blocks. Takes effect after reloading the plugin or restarting Obsidian.",
  "settings.editCaret.name": "When editing a node",
  "settings.editCaret.desc": "Select all: typing replaces the text. Cursor at end: typing continues it (\u2318A / Ctrl+A still selects all).",
  "settings.editCaret.select": "Select all text",
  "settings.editCaret.end": "Put the cursor at the end",
  "settings.dragToFloat.name": "Drag a topic to empty space",
  "settings.dragToFloat.desc": "Off: dropping on empty space cancels the drag. On (XMind style): the topic and its branch become a floating topic there.",
  "settings.leftDrag.name": "Left-drag on empty space",
  "settings.leftDrag.desc": "Pan: dragging moves the map, Shift + drag selects. Select (XMind style): dragging draws a selection box, right- or middle-drag moves the map.",
  "settings.leftDrag.pan": "Pan",
  "settings.leftDrag.select": "Select",
  "settings.hover.name": "Hover preview for linked nodes",
  "settings.hover.desc": 'Ctrl-hover (\u2318-hover on macOS) over a node that links to a note to see a preview of the note, as elsewhere in Obsidian. To show it without holding a key, find "{source}" in the settings of the Page preview core plugin.',
  "settings.followActive.name": "Follow the active note",
  "settings.followActive.desc": "When a mind map is open beside a Markdown note, switching to another note in the editor shows that note in the mind map too. Pinned mind map tabs stay where they are.",
  "settings.spacing.name": "Node spacing",
  "settings.spacing.desc": "Scales the gaps between nodes in every theme. 100% is the theme's own spacing.",
  "settings.fontScale.name": "Node text size",
  "settings.fontScale.desc": "Scales node text in every theme, including custom themes. 100% is the theme's own size.",
  "settings.reset": "Reset to 100%",
  "settings.resetNoteHeight": "Reset to 240",
  "settings.notePreview.name": "Preview notes while editing",
  "settings.notePreview.desc": "When you edit a note, show how it renders next to the text box (below it when the window is narrow), updated as you type: formulas, lists, images and links look as they do in reading view. Applies the next time you edit a note.",
  "settings.formatBar.name": "Format bar when selecting text",
  "settings.formatBar.desc": "While editing a node, selecting part of the text shows a small bar above it: bold, italic, highlight, text colors, highlighter colors and clear. Without it, use the commands (bind your own hotkeys in Settings \u2192 Hotkeys).",
  "settings.textColors.name": "Text colors",
  "settings.textColors.desc": 'Colors offered in the format bar and by the "Text color 1\u20135" commands, separated by commas. Hex (#e03e3e), color names and rgba() work. Saved as <span style="color:\u2026">, which Markdown shows too.',
  "settings.highlightColors.name": "Highlighter colors",
  "settings.highlightColors.desc": `Background colors offered in the format bar and by the "Highlighter color 1\u20135" commands. A bit of transparency (#ffd43b99) keeps text readable in dark themes. Saved as <mark style="background:\u2026">, the same as the Highlightr plugin. You can also add \u{1F534} \u{1F7E0} \u{1F7E1} \u{1F7E2} \u{1F535} \u{1F7E3} to use Obsidian's own colored highlights (==\u{1F534}text==, Obsidian 1.15+), which follow the theme.`,
  "settings.copyPlain.name": "Copy nodes without map markers",
  "settings.copyPlain.desc": "Copied nodes go to the clipboard as plain Markdown, without the %%\u2026%% markers for width, folding, callouts and the like. Pasting back into a map still restores them.",
  "settings.hideSyntax.name": "Keep format marks hidden while editing",
  "settings.hideSyntax.desc": "While editing a node, ** == ~~ and other format marks stay hidden even when the cursor is right next to bold or highlighted text, so the line width doesn't jump. When off, the marks show up while the cursor is at the formatted text, like Obsidian's live preview.",
  "settings.widthHandleOnHover.name": "Resize width from the right edge on hover",
  "settings.widthHandleOnHover.desc": "Hovering over any node's right edge shows the width handle: drag it to change the width without selecting the node first; double-click it to go back to automatic width, or to stretch wrapped text to one line. The selected node's handle also stays hidden until you point at the edge. When off, only the selected node has the handle.",
  "settings.centerOnSelect.name": "Center the selected node",
  "settings.centerOnSelect.desc": "Selecting a node by clicking, with the arrow keys, or by adding one with Tab or Enter smoothly moves it to the middle of the canvas. Shift/\u2318 multi-select, marquee selection and dragging don't move the canvas. When off, the canvas only moves when the node is out of view.",
  "settings.pasteLinkTitle.name": "Fetch page titles for pasted links",
  "settings.pasteLinkTitle.desc": "When pasting a web address while editing a node with no text selected, fetch the page title and turn it into [title](address). Selecting text first and pasting an address always links the selected text.",
  "format.bold": "Bold",
  "format.italic": "Italic",
  "format.highlight": "Highlight (==text==)",
  "format.textColor": "Text color {color}",
  "format.highlightColor": "Highlighter {color}",
  "format.clear": "Clear text and highlighter colors",
  "command.formatBold": "Bold the selected text",
  "command.formatItalic": "Italicize the selected text",
  "command.formatHighlight": "Highlight the selected text",
  "command.formatTextColor": "Text color {n}",
  "command.formatHighlightColor": "Highlighter color {n}",
  "command.formatClear": "Clear text and highlighter colors",
  "settings.notesExpanded.name": "Expand notes",
  "settings.notesExpanded.desc": "Show node notes in a box under the node, and move the nodes around it out of the way, instead of opening them from the note icon. This sets the default; the note button on the toolbar switches a single map and is remembered per file. Nothing is written to your notes.",
  "settings.noteMaxHeight.name": "Maximum height of expanded notes",
  "settings.noteMaxHeight.desc": "Longer notes scroll inside their box. In pixels, scaled with the node text size.",
  "settings.noteMaxWidth.name": "Maximum width of expanded notes",
  "settings.noteMaxWidth.desc": "Wider boxes show images in notes larger. In pixels, scaled with the node text size. Drag the corner of a single note to give it its own size.",
  "settings.resetNoteWidth": "Reset to 320",
  "settings.tableMaxWidth.name": "Maximum width of tables in nodes",
  "settings.tableMaxWidth.desc": "Wider tables scroll sideways inside the node. Columns you haven't resized are at most 240 wide and wrap their text. In pixels, scaled with the node text size.",
  "settings.tableMaxHeight.name": "Maximum height of tables in nodes",
  "settings.tableMaxHeight.desc": "Taller tables scroll inside the node with the header row kept at the top. Scrolling anywhere on such a node scrolls the table, and the node stays put. In pixels, scaled with the node text size.",
  "settings.resetTableWidth": "Reset to 640",
  "settings.resetTableHeight": "Reset to 480",
  "settings.embedToolbar.name": "Hide the toolbar of embedded maps",
  "settings.embedToolbar.desc": "For mind maps embedded in notes and canvas cards (mindmap code blocks and ![[note]] embeds): no toolbar in reading view; in editing view and on canvas cards it shows only while the mouse is over the map or the map has focus.",
  "settings.outlineWrap.name": "Show full titles in the outline",
  "settings.outlineWrap.desc": "Long titles in the mind map's outline panel wrap onto more lines instead of being cut off.",
  "settings.headingsOnly.name": "Only headings as nodes",
  "settings.headingsOnly.desc": "Mind maps of notes show only headings as nodes; lists and paragraphs under a heading become its note, kept exactly as written. Code-block mind maps are not affected.",
  "settings.codeBlockHeight.name": "Maximum height of embedded code blocks",
  "settings.codeBlockHeight.desc": "Embedded mindmap code blocks fit their content, up to this height in pixels."
};
var zh = {
  "command.toggleView": "\u5728\u601D\u7EF4\u5BFC\u56FE\u548C Markdown \u4E4B\u95F4\u5207\u6362",
  "command.openPreview": "Markdown \u548C\u601D\u7EF4\u5BFC\u56FE\u5206\u5C4F\u5BF9\u7167",
  "command.newMindMap": "\u65B0\u5EFA\u601D\u7EF4\u5BFC\u56FE",
  "command.linkNote": "\u94FE\u63A5\u5230\u7B14\u8BB0 / \u65B0\u5EFA\u7B14\u8BB0",
  "command.toggleOutline": "\u5207\u6362\u5927\u7EB2\u9762\u677F",
  "command.toggleHidden": "\u663E\u793A / \u4E0D\u663E\u793A\u9690\u85CF\u7684\u8282\u70B9",
  "command.addListIcons": "\u7ED9\u5DF2\u6709\u8111\u56FE\u7B14\u8BB0\u8865\u4E0A\u5217\u8868\u56FE\u6807",
  "command.focusBranch": "\u805A\u7126\u9009\u4E2D\u5206\u652F",
  "command.exitFocus": "\u9000\u51FA\u805A\u7126",
  "command.copyNodeLink": "\u590D\u5236\u8282\u70B9\u94FE\u63A5",
  "command.search": "\u641C\u7D22\u8282\u70B9",
  "command.expandAll": "\u5C55\u5F00\u5168\u90E8\u8282\u70B9",
  "command.collapseAll": "\u6298\u53E0\u5168\u90E8\u8282\u70B9",
  "command.toggleFold": "\u6298\u53E0 / \u5C55\u5F00\u9009\u4E2D\u8282\u70B9",
  "command.showLevel": "\u9009\u4E2D\u8282\u70B9\u5F80\u4E0B\u53EA\u663E\u793A {n} \u5C42\uFF08\u6CA1\u9009\u6216\u9009\u4E2D\u4E2D\u5FC3\u4E3B\u9898\u65F6\u4E3A\u6574\u5F20\u56FE\uFF09",
  "command.fitBranch": "\u7F29\u653E\u5230\u9009\u4E2D\u5206\u652F",
  "command.toggleBox": "\u6DFB\u52A0 / \u79FB\u9664\u5916\u6846",
  "command.toggleRecite": "\u5207\u6362\u80CC\u8BF5\u6A21\u5F0F",
  "command.togglePdfExcerpt": "PDF \u81EA\u52A8\u6458\u5F55\u5230\u8FD9\u5F20\u8111\u56FE\uFF08\u5F00/\u5173\uFF09",
  "action.stopExcerpt": "PDF \u81EA\u52A8\u6458\u5F55\u4E2D\uFF0C\u70B9\u51FB\u505C\u6B62",
  "notice.excerptOn": "\u5DF2\u5F00\u59CB PDF \u81EA\u52A8\u6458\u5F55\uFF1APDF++ \u6BCF\u590D\u5236\u4E00\u6B21\u94FE\u63A5\uFF0C\u5C31\u52A0\u5230\u8FD9\u5F20\u8111\u56FE\u7684\u9009\u4E2D\u8282\u70B9\u4E0B\u3002\u5728 PDF++ \u8BBE\u7F6E\u91CC\u6253\u5F00 Auto-copy\uFF0C\u9009\u4E2D\u6587\u5B57\u5C31\u76F4\u63A5\u52A0\u8FDB\u6765",
  "notice.excerptOff": "\u5DF2\u505C\u6B62 PDF \u81EA\u52A8\u6458\u5F55",
  "notice.excerptNeedsPdfPlus": "PDF \u81EA\u52A8\u6458\u5F55\u9700\u8981\u5148\u5B89\u88C5\u5E76\u542F\u7528 PDF++ \u63D2\u4EF6",
  "pdfExcerpt.status": "\u5DF2\u590D\u5236\u5E76\u52A0\u5230\u8111\u56FE",
  "command.toggleLock": "\u9501\u5B9A / \u89E3\u9501\u7F16\u8F91",
  "command.editCallout": "\u6DFB\u52A0 / \u7F16\u8F91\u6807\u6CE8",
  "command.addRel": "\u4ECE\u9009\u4E2D\u7684\u8282\u70B9\u6DFB\u52A0\u5173\u8054\u7EBF",
  "command.toggleCallouts": "\u663E\u793A / \u9690\u85CF\u6807\u6CE8",
  "command.toggleNotes": "\u5C55\u5F00 / \u6536\u8D77\u5907\u6CE8",
  "command.exportPng": "\u5BFC\u51FA\u4E3A PNG",
  "command.exportSvg": "\u5BFC\u51FA\u4E3A SVG",
  "command.copyPng": "\u590D\u5236\u4E3A\u56FE\u7247",
  "menu.openAsMarkdown": "\u4EE5 Markdown \u6253\u5F00",
  "menu.openAsMindMap": "\u4EE5\u601D\u7EF4\u5BFC\u56FE\u6253\u5F00",
  "hover.display": "\u601D\u7EF4\u5BFC\u56FE",
  "notice.setIconFirst": "\u5148\u5728\u8BBE\u7F6E\u91CC\u586B\u4E00\u4E2A\u56FE\u6807\u503C",
  "notice.allHaveIcons": "\u6240\u6709\u8111\u56FE\u7B14\u8BB0\u90FD\u5DF2\u7ECF\u6709\u56FE\u6807\u4E86",
  "notice.iconsAdded": "\u5DF2\u7ED9 {count} \u7BC7\u8111\u56FE\u7B14\u8BB0\u8865\u4E0A\u56FE\u6807",
  "log.iconWriteFailed": "\u7ED9 {path} \u5199\u56FE\u6807\u5931\u8D25",
  "notice.created": "\u5DF2\u521B\u5EFA {path}",
  "notice.writeBackFailed": "\u5199\u56DE\u4EE3\u7801\u5757\u5931\u8D25\uFF1A{error}",
  "notice.externalConflict": "{file} \u5728\u5916\u90E8\u88AB\u6539\u52A8\uFF0C\u548C\u8111\u56FE\u91CC\u8FD8\u6CA1\u4FDD\u5B58\u7684\u7F16\u8F91\u6539\u5230\u4E86\u540C\u4E00\u5904\uFF0C\u5DF2\u4FDD\u7559\u8111\u56FE\u91CC\u7684\u7248\u672C",
  "error.fileNotFound": "\u627E\u4E0D\u5230\u6587\u4EF6 {path}",
  "error.blockNotFound": "\u5728\u7B14\u8BB0\u91CC\u627E\u4E0D\u5230\u8FD9\u4E2A\u4EE3\u7801\u5757",
  "notice.createNoteFailed": "\u65B0\u5EFA\u7B14\u8BB0\u5931\u8D25\uFF1A{error}",
  "newFile.baseName": "\u672A\u547D\u540D\u601D\u7EF4\u5BFC\u56FE",
  "newFile.topic": "\u4E3B\u9898 {n}",
  "notice.templateMissing": "\u627E\u4E0D\u5230\u6A21\u677F\u7B14\u8BB0\uFF1A{path}\uFF0C\u5DF2\u7528\u9ED8\u8BA4\u5185\u5BB9\u65B0\u5EFA\u3002",
  "notice.headingLinksUpdated": "\u5DF2\u66F4\u65B0 {n} \u5904\u6307\u5411\u8FD9\u7BC7\u7B14\u8BB0\u6807\u9898\u7684\u94FE\u63A5",
  "view.displayText": "\u601D\u7EF4\u5BFC\u56FE",
  "error.noOpenFile": "\u6CA1\u6709\u6253\u5F00\u7684\u6587\u4EF6",
  "notice.exported": "\u5DF2\u5BFC\u51FA {path}",
  "notice.exportFailed": "\u5BFC\u51FA\u5931\u8D25\uFF1A{error}",
  "notice.copiedAsImage": "\u5DF2\u590D\u5236\u4E3A\u56FE\u7247",
  "notice.copyFailedWithError": "\u590D\u5236\u5931\u8D25\uFF1A{error}",
  "xmind.convert": "\u8F6C\u6362\u4E3A Markdown \u7B14\u8BB0",
  "xmind.readFailed": "\u65E0\u6CD5\u8BFB\u53D6 {name}\uFF1A{error}",
  "xmind.converted": "\u5DF2\u8F6C\u6362\u4E3A {path}",
  "xmind.sheet": "\u5DE5\u4F5C\u8868 {n}",
  "xmind.notZip": "\u4E0D\u662F\u6709\u6548\u7684 zip \u6587\u4EF6",
  "xmind.zipCorrupt": "zip \u76EE\u5F55\u635F\u574F",
  "xmind.unsupportedCompression": "\u4E0D\u652F\u6301\u7684\u538B\u7F29\u65B9\u5F0F {method}",
  "xmind.noContent": "\u627E\u4E0D\u5230 content.json \u6216 content.xml\uFF0C\u53EF\u80FD\u4E0D\u662F XMind \u6587\u4EF6",
  "xmind.lost": "\u4EE5\u4E0B\u5185\u5BB9\u6682\u4E0D\u652F\u6301\uFF0C\u4E0D\u4F1A\u663E\u793A\uFF0C\u8F6C\u6362\u65F6\u4E5F\u4E0D\u4F1A\u4FDD\u7559\uFF1A{items}",
  "xmind.lost.sep": "\u3001",
  "xmind.lost.detached": "{n} \u4E2A\u81EA\u7531\u4E3B\u9898",
  "xmind.lost.relationships": "{n} \u6761\u8054\u7CFB\u7EBF",
  "xmind.lost.summaries": "{n} \u4E2A\u6982\u8981",
  "xmind.lost.comments": "{n} \u6761\u8BC4\u8BBA",
  "xmind.lost.images": "{n} \u5F20\u56FE\u7247\uFF08\u6587\u4EF6\u91CC\u7F3A\u56FE\u7247\uFF09",
  "export.readFailed": "\u8BFB\u53D6\u5931\u8D25",
  "export.nothing": "\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u5185\u5BB9",
  "export.svgRenderFailed": "SVG \u6E32\u67D3\u5931\u8D25",
  "export.noCanvas": "\u65E0\u6CD5\u521B\u5EFA\u753B\u5E03",
  "export.pngEncodeFailed": "PNG \u7F16\u7801\u5931\u8D25",
  "structure.logicRight": "\u903B\u8F91\u56FE\uFF08\u5411\u53F3\uFF09",
  "structure.mindmap": "\u601D\u7EF4\u5BFC\u56FE\uFF08\u5DE6\u53F3\u5206\u5E03\uFF09",
  "structure.orgDown": "\u7EC4\u7EC7\u7ED3\u6784\u56FE\uFF08\u5411\u4E0B\uFF09",
  "structure.treeRight": "\u6811\u5F62\u56FE",
  "theme.label": "{name} \xB7 {desc}",
  "theme.snow": "\u96EA\u677E",
  "theme.snow.desc": "\u6DF1\u8272\u4E2D\u5FC3\uFF0C\u7070\u5E95\u8282\u70B9",
  "theme.rainbow": "\u5F69\u8679",
  "theme.rainbow.desc": "\u5206\u652F\u5404\u4E00\u8272\uFF0C\u66F2\u7EBF",
  "theme.business": "\u5546\u52A1",
  "theme.business.desc": "\u84DD\u8272\u7CFB\uFF0C\u76F4\u89D2\u6298\u7EBF",
  "theme.warm": "\u6696\u9633",
  "theme.warm.desc": "\u6A59\u8C03\uFF0C\u5927\u5706\u89D2\u66F2\u7EBF",
  "theme.mono": "\u6781\u7B80",
  "theme.mono.desc": "\u9ED1\u767D\u63CF\u8FB9\uFF0C\u7EC6\u7EBF",
  "theme.line": "\u7EBF\u6761",
  "theme.line.desc": "\u7EAF\u6587\u5B57\u8282\u70B9\uFF0C\u7EC6\u6298\u7EBF",
  "theme.forest": "\u68EE\u6797",
  "theme.forest.desc": "\u7EFF\u8C03\u5206\u652F\uFF0C\u66F2\u7EBF",
  "toolbarPos.bottom": "\u4E0B\u65B9\uFF08\u6C34\u5E73\uFF09",
  "toolbarPos.top": "\u4E0A\u65B9\uFF08\u6C34\u5E73\uFF09",
  "toolbarPos.left": "\u5DE6\u4FA7\uFF08\u5782\u76F4\uFF09",
  "toolbarPos.right": "\u53F3\u4FA7\uFF08\u5782\u76F4\uFF09",
  "color.red": "\u7EA2\u8272",
  "color.orange": "\u6A59\u8272",
  "color.yellow": "\u9EC4\u8272",
  "color.green": "\u7EFF\u8272",
  "color.teal": "\u9752\u8272",
  "color.blue": "\u84DD\u8272",
  "color.purple": "\u7D2B\u8272",
  "color.pink": "\u7C89\u8272",
  "color.gray": "\u7070\u8272",
  "marker.priority": "\u4F18\u5148\u7EA7",
  "marker.progress": "\u8FDB\u5EA6",
  "marker.flags": "\u65D7\u5E1C",
  "marker.symbols": "\u7B26\u53F7",
  "marker.custom": "\u81EA\u5B9A\u4E49",
  "marker.recite": "\u80CC\u8BF5",
  "marker.answerTip": "\u7B54\u6848\uFF1A\u80CC\u8BF5\u6A21\u5F0F\u4E0B\u8FDE\u540C\u5B50\u8282\u70B9\u4E00\u8D77\u906E\u4F4F\uFF0C\u70B9\u4E00\u4E0B\u63ED\u5F00",
  "inline.toggleTask": "\u70B9\u51FB\u5207\u6362",
  "inline.activate": "\u6FC0\u6D3B",
  "canvas.themeTip": "\u4E3B\u9898\uFF1A{name} \xB7 \u70B9\u51FB\u5207\u6362",
  "canvas.structureTip": "\u7ED3\u6784\uFF1A{name} \xB7 \u70B9\u51FB\u5207\u6362",
  "canvas.doneEditing": "\u5B8C\u6210\u7F16\u8F91\uFF0C\u56DE\u5230\u53EA\u8BFB",
  "canvas.editEmbedded": "\u7F16\u8F91\u8FD9\u5F20\u8111\u56FE \xB7 \u6539\u52A8\u5199\u56DE\u4EE3\u7801\u5757",
  "canvas.openEmbeddedFile": "\u6253\u5F00\u8FD9\u5F20\u8111\u56FE\u8FDB\u884C\u7F16\u8F91",
  "canvas.recite": "\u80CC\u8BF5\u6A21\u5F0F \xB7 \u906E\u4F4F ==\u9AD8\u4EAE== \u548C\u9009\u62E9\u9898\u7B54\u6848\uFF0C\u70B9\u4E00\u4E0B\u63ED\u6653",
  "canvas.toggleCallouts": "\u663E\u793A / \u9690\u85CF\u6807\u6CE8",
  "canvas.showCallouts": "\u663E\u793A\u6807\u6CE8",
  "canvas.hideCallouts": "\u9690\u85CF\u6807\u6CE8",
  "canvas.viewCallout": "\u67E5\u770B\u6807\u6CE8",
  "canvas.calloutPlaceholder": "\u6807\u6CE8",
  "canvas.singleChoice": "\u5355\u9009",
  "canvas.multiChoice": "\u591A\u9009",
  "canvas.answerCovered": "\u7B54\u6848 \xB7 \u70B9\u4E00\u4E0B\u63ED\u5F00",
  "canvas.lockEditing": "\u9501\u5B9A\u7F16\u8F91\uFF08\u53EA\u80FD\u67E5\u770B\uFF1A\u7F29\u653E\u3001\u5E73\u79FB\u3001\u6298\u53E0\u7167\u5E38\uFF09",
  "canvas.unlockEditing": "\u5DF2\u9501\u5B9A\u7F16\u8F91 \xB7 \u70B9\u4E00\u4E0B\u89E3\u9501",
  "canvas.toolbarContextTip": "\u53F3\u952E\u53EF\u5207\u6362\u5DE5\u5177\u680F\u4F4D\u7F6E",
  "canvas.outline": "\u5927\u7EB2\u9762\u677F \xB7 \u6811\u5F62\u5217\u8868\uFF0C\u53EF\u6539\u540D\u548C\u8C03\u5C42\u7EA7",
  "canvas.zoomOut": "\u7F29\u5C0F {key}",
  "canvas.zoomLevel": "\u5F53\u524D\u7F29\u653E \xB7 \u70B9\u51FB\u56DE\u5230 100%",
  "canvas.zoomIn": "\u653E\u5927 {key}",
  "canvas.fit": "\u9002\u5E94\u753B\u5E03 \xB7 \u7F29\u653E\u5230\u770B\u5F97\u89C1\u5168\u90E8\u8282\u70B9 {key}",
  "canvas.center": "\u56DE\u5230\u4E2D\u5FC3 \xB7 \u4E2D\u5FC3\u4E3B\u9898\u5C45\u4E2D\uFF0C\u7F29\u653E 100%",
  "canvas.undo": "\u64A4\u9500 {key}",
  "canvas.redo": "\u91CD\u505A {key}",
  "canvas.search": "\u641C\u7D22\u8282\u70B9 {key}",
  "canvas.foldLevels": "\u6298\u53E0\u5C42\u7EA7 \xB7 \u5C55\u5F00\u5168\u90E8\u6216\u53EA\u770B\u524D\u51E0\u5C42",
  "canvas.centralTopic": "\u4E2D\u5FC3\u4E3B\u9898",
  "canvas.frameShield": "\u53CC\u51FB\u753B\u9762\u6216\u70B9\u300C\u6FC0\u6D3B\u300D\uFF0C\u4E4B\u540E\u624D\u80FD\u64AD\u653E\u548C\u8DF3\u8F6C",
  "canvas.viewNote": "\u67E5\u770B\u5907\u6CE8",
  "canvas.toggleNotes": "\u5C55\u5F00 / \u6536\u8D77\u5907\u6CE8",
  "canvas.expandNotes": "\u5728\u8282\u70B9\u4E0B\u65B9\u5C55\u5F00\u5907\u6CE8",
  "canvas.collapseNotes": "\u6536\u8D77\u5907\u6CE8",
  "canvas.expandNote": "\u5C55\u5F00\u8FD9\u6761\u5907\u6CE8",
  "canvas.collapseNote": "\u6536\u8D77\u8FD9\u6761\u5907\u6CE8",
  "canvas.showHidden": "\u663E\u793A\u9690\u85CF\u7684\u8282\u70B9",
  "canvas.hideHidden": "\u4E0D\u518D\u663E\u793A\u9690\u85CF\u7684\u8282\u70B9",
  "canvas.resizeNote": "\u62D6\u52A8\u8C03\u6574\u8FD9\u6761\u5907\u6CE8\u7684\u5927\u5C0F\uFF0C\u53CC\u51FB\u6062\u590D\u9ED8\u8BA4",
  "canvas.boxTitleDefault": "\u5916\u6846",
  "theme.custom.desc": "\u81EA\u5B9A\u4E49",
  "theme.custom.missing": "\u81EA\u5B9A\u4E49\u4E3B\u9898\uFF08\u672A\u627E\u5230\uFF09",
  "customTheme.heading": "\u81EA\u5B9A\u4E49\u4E3B\u9898",
  "customTheme.new": "\u65B0\u5EFA\u81EA\u5B9A\u4E49\u4E3B\u9898",
  "customTheme.newDesc": "\u5148\u9009\u4E00\u4E2A\u5185\u7F6E\u4E3B\u9898\u4F5C\u4E3A\u8D77\u70B9\uFF0C\u5728\u5B83\u7684\u57FA\u7840\u4E0A\u6539\u3002",
  "customTheme.create": "\u65B0\u5EFA",
  "customTheme.defaultName": "\u6211\u7684\u4E3B\u9898 {n}",
  "customTheme.basedOn": "\u57FA\u4E8E\u300C{base}\u300D",
  "customTheme.edit": "\u7F16\u8F91",
  "customTheme.duplicate": "\u590D\u5236",
  "customTheme.copyName": "{name} \u526F\u672C",
  "customTheme.delete": "\u5220\u9664",
  "customTheme.deleteConfirm": "\u5220\u9664\u81EA\u5B9A\u4E49\u4E3B\u9898\u300C{name}\u300D\uFF1F\u7528\u5B83\u7684\u7B14\u8BB0\u4F1A\u9000\u56DE\u9ED8\u8BA4\u4E3B\u9898\uFF0C\u7B14\u8BB0\u5185\u5BB9\u4E0D\u53D7\u5F71\u54CD\u3002",
  "customTheme.editTitle": "\u7F16\u8F91\u81EA\u5B9A\u4E49\u4E3B\u9898",
  "customTheme.preview": "\u5B9E\u65F6\u9884\u89C8",
  "customTheme.cancel": "\u53D6\u6D88",
  "customTheme.save": "\u4FDD\u5B58",
  "customTheme.untitled": "\u672A\u547D\u540D\u4E3B\u9898",
  "customTheme.name": "\u540D\u79F0",
  "customTheme.base": "\u57FA\u7840\u4E3B\u9898",
  "customTheme.baseDesc": "\u6362\u57FA\u7840\u4E3B\u9898\u4F1A\u6309\u5B83\u91CD\u65B0\u586B\u4E00\u904D\u4E0B\u9762\u7684\u503C\u3002",
  "customTheme.overall": "\u6574\u4F53",
  "customTheme.edge": "\u8FDE\u7EBF",
  "customTheme.branchColors": "\u5206\u652F\u5404\u4E00\u8272",
  "customTheme.spacing": "\u95F4\u8DDD",
  "customTheme.spacing.compact": "\u7D27\u51D1",
  "customTheme.spacing.normal": "\u6807\u51C6",
  "customTheme.spacing.loose": "\u5BBD\u677E",
  "customTheme.byLevel": "\u6309\u5C42\u7EA7",
  "customTheme.tier0": "\u4E2D\u5FC3\u4E3B\u9898",
  "customTheme.tier1": "\u4E3B\u4E3B\u9898",
  "customTheme.tier2": "\u5B50\u4E3B\u9898",
  "customTheme.tier3": "\u7B2C 3 \u5C42\u53CA\u4EE5\u4E0B",
  "customTheme.fontSize": "\u5B57\u53F7",
  "customTheme.bold": "\u7C97\u4F53",
  "customTheme.italic": "\u659C\u4F53",
  "customTheme.textColor": "\u6587\u5B57\u989C\u8272",
  "customTheme.shape": "\u5916\u5F62",
  "customTheme.shape.fill": "\u6709\u80CC\u666F",
  "customTheme.shape.none": "\u65E0\u80CC\u666F",
  "customTheme.shape.underline": "\u4E0B\u5212\u7EBF",
  "customTheme.fill": "\u80CC\u666F\u8272",
  "customTheme.radius": "\u5706\u89D2",
  "customTheme.border": "\u8FB9\u6846",
  "customTheme.border.none": "\u65E0",
  "customTheme.border.solid": "\u5B9E\u7EBF",
  "customTheme.border.dashed": "\u865A\u7EBF",
  "customTheme.borderWidth": "\u8FB9\u6846\u7C97\u7EC6",
  "customTheme.borderColor": "\u8FB9\u6846\u989C\u8272",
  "customTheme.width": "\u6700\u5927\u5BBD\u5EA6",
  "customTheme.widthDesc": "\u5185\u5BB9\u77ED\u5C31\u6309\u5185\u5BB9\u5BBD\u5EA6\uFF0C\u8D85\u8FC7\u5C31\u5728\u6700\u5927\u5BBD\u5EA6\u5904\u6362\u884C\uFF1B\u5355\u4E2A\u8282\u70B9\u62D6\u51FA\u6765\u7684\u5BBD\u5EA6\u4ECD\u7136\u4F18\u5148\u3002",
  "customTheme.width.auto": "\u9ED8\u8BA4",
  "customTheme.width.custom": "\u81EA\u5B9A\u4E49",
  "customTheme.widthPx": "\u6700\u5927\u5BBD\u5EA6",
  "customTheme.align": "\u540C\u5C42\u5BBD\u5EA6\u5BF9\u9F50",
  "customTheme.alignDesc": "\u8FD9\u4E00\u5C42\u7684\u8282\u70B9\u7EDF\u4E00\u6210\u540C\u5C42\u6700\u5BBD\u90A3\u4E2A\u7684\u5BBD\u5EA6\uFF0C\u6392\u5F97\u6574\u9F50\uFF1B\u5355\u72EC\u62D6\u8FC7\u5BBD\u5EA6\u7684\u8282\u70B9\u4FDD\u6301\u81EA\u5DF1\u7684\u5BBD\u5EA6\u3002",
  "customTheme.lineColor": "\u8FDE\u5230\u8FD9\u4E00\u5C42\u7684\u7EBF\uFF1A\u989C\u8272",
  "customTheme.lineWidth": "\u8FDE\u5230\u8FD9\u4E00\u5C42\u7684\u7EBF\uFF1A\u7C97\u7EC6",
  "canvas.edgeTip": "\u8FDE\u7EBF\uFF1A{name}",
  "edge.theme": "\u8DDF\u968F\u4E3B\u9898",
  "edge.curve": "\u66F2\u7EBF",
  "edge.elbow": "\u76F4\u89D2\u6298\u7EBF",
  "edge.straight": "\u76F4\u7EBF",
  "edge.dashed": "\u865A\u7EBF",
  "edge.rounded": "\u5706\u89D2\u62D0\u89D2",
  "canvas.resizeWidth": "\u62D6\u52A8\u6539\u5BBD\u5EA6 \xB7 \u53CC\u51FB\u6062\u590D\u81EA\u52A8",
  "canvas.expandChildren": "\u5C55\u5F00 {count} \u4E2A\u5B50\u8282\u70B9 /",
  "canvas.collapseBranch": "\u6298\u53E0\u8FD9\u4E00\u652F /",
  "canvas.colorTip": "{color} \xB7 \u7ED9\u9009\u4E2D\u7684\u8282\u70B9\u4E0A\u8272",
  "canvas.clearColor": "\u6E05\u9664\u989C\u8272",
  "canvas.addChildTip": "\u6DFB\u52A0\u5B50\u8282\u70B9 {key}",
  "canvas.addSiblingTip": "\u6DFB\u52A0\u5144\u5F1F\u8282\u70B9 {key}",
  "canvas.markersTip": "\u6807\u8BB0 \xB7 \u4F18\u5148\u7EA7\u3001\u8FDB\u5EA6\u3001\u65D7\u5E1C\u3001\u7B26\u53F7",
  "canvas.noteTip": "\u5907\u6CE8 \xB7 \u652F\u6301 Markdown\uFF0C\u53EF\u5199\u5217\u8868",
  "canvas.boxTip": "\u5916\u6846 {key} \xB7 \u518D\u70B9\u4E00\u6B21\u53EF\u52A0\u6807\u9898\u6216\u79FB\u9664",
  "canvas.linkTip": "\u94FE\u63A5\u5230\u7B14\u8BB0\uFF0C\u6216\u6309\u540D\u5B57\u65B0\u5EFA {key}",
  "canvas.copyTip": "\u590D\u5236\u8FD9\u68F5\u5B50\u6811 {key}",
  "canvas.pasteTip": "\u7C98\u8D34\u4E3A\u5B50\u8282\u70B9 {key}",
  "canvas.deleteTip": "\u5220\u9664\u8282\u70B9\u53CA\u5176\u5B50\u6811 {key}",
  "canvas.resizeFrame": "\u62D6\u52A8\u6539\u5927\u5C0F\uFF08\u6309\u4F4F Shift \u5355\u72EC\u8C03\u9AD8\u5EA6\uFF09\uFF0C\u53CC\u51FB\u6062\u590D 560\xD7315",
  "canvas.resizeImage": "\u62D6\u52A8\u6539\u56FE\u7247\u5927\u5C0F\uFF0C\u53CC\u51FB\u6062\u590D\u539F\u59CB\u5C3A\u5BF8",
  "canvas.notePlaceholder": "\u5907\u6CE8\uFF08\u652F\u6301 Markdown\uFF0C\u53EF\u4EE5\u5199\u5217\u8868\uFF09",
  "canvas.clearMarkers": "\u6E05\u9664\u5168\u90E8\u6807\u8BB0",
  "canvas.wholeMap": "\u5168\u56FE",
  "canvas.emptyNode": "\uFF08\u7A7A\uFF09",
  "canvas.untitled": "\u672A\u547D\u540D",
  "canvas.expandAll": "\u5C55\u5F00\u5168\u90E8",
  "canvas.mainTopicsOnly": "\u53EA\u663E\u793A\u4E3B\u4E3B\u9898",
  "canvas.showToLevel": "\u663E\u793A\u5230\u7B2C {n} \u5C42",
  "canvas.searchPlaceholder": "\u641C\u7D22\u8282\u70B9",
  "canvas.prevMatch": "\u4E0A\u4E00\u4E2A\u5339\u914D {key}",
  "canvas.nextMatch": "\u4E0B\u4E00\u4E2A\u5339\u914D {key}",
  "canvas.closeSearch": "\u5173\u95ED\u641C\u7D22 {key}",
  "menu.edit": "\u7F16\u8F91",
  "menu.addChild": "\u6DFB\u52A0\u5B50\u8282\u70B9",
  "menu.addSibling": "\u6DFB\u52A0\u5144\u5F1F\u8282\u70B9",
  "menu.insertBefore": "\u5728\u524D\u9762\u63D2\u5165\u8282\u70B9",
  "menu.insertParent": "\u63D2\u5165\u7236\u8282\u70B9",
  "menu.insertGroup": "\u63D2\u5165",
  "menu.foldGroup": "\u6298\u53E0\u4E0E\u89C6\u56FE",
  "menu.boxGroup": "\u5916\u6846",
  "menu.summaryGroup": "\u6982\u8981",
  "menu.more": "\u66F4\u591A",
  "menu.newFloat": "\u5728\u8FD9\u91CC\u65B0\u5EFA\u81EA\u7531\u4E3B\u9898",
  "menu.toFloat": "\u8F6C\u4E3A\u81EA\u7531\u4E3B\u9898",
  "menu.attachFloat": "\u6302\u56DE\u4E2D\u5FC3\u4E3B\u9898",
  "menu.revealInMarkdown": "\u5728 Markdown \u4E2D\u5B9A\u4F4D",
  "menu.exitFocus": "\u9000\u51FA\u805A\u7126",
  "menu.focusBranch": "\u805A\u7126\u6B64\u5206\u652F",
  "menu.expand": "\u5C55\u5F00",
  "menu.collapse": "\u6298\u53E0",
  "menu.expandBranch": "\u5C55\u5F00\u5168\u90E8\u5B50\u5206\u652F",
  "menu.expandNextLevel": "\u53EA\u5C55\u5F00\u4E0B\u4E00\u7EA7",
  "menu.collapseBranch": "\u6298\u53E0\u5168\u90E8\u5B50\u5206\u652F",
  "menu.expandLevel": "\u5C55\u5F00\u4E00\u7EA7",
  "menu.collapseLevel": "\u6298\u53E0\u4E00\u7EA7",
  "menu.openLink": "\u6253\u5F00\u300C{target}\u300D",
  "menu.unlink": "\u53D6\u6D88\u94FE\u63A5",
  "menu.linkNote": "\u94FE\u63A5\u5230\u7B14\u8BB0\u2026",
  "menu.editNote": "\u7F16\u8F91\u5907\u6CE8",
  "menu.addNote": "\u6DFB\u52A0\u5907\u6CE8",
  "menu.deleteNote": "\u5220\u9664\u5907\u6CE8",
  "menu.addRel": "\u6DFB\u52A0\u5173\u8054\u7EBF",
  "menu.editRelLabel": "\u7F16\u8F91\u6587\u5B57",
  "menu.reverseRel": "\u53CD\u8F6C\u65B9\u5411",
  "menu.resetRelCurve": "\u6062\u590D\u9ED8\u8BA4\u5F2F\u66F2",
  "menu.deleteRel": "\u5220\u9664\u5173\u8054\u7EBF",
  "canvas.relHint": "\u70B9\u8981\u8FDE\u5230\u7684\u8282\u70B9 \xB7 Esc \u53D6\u6D88",
  "menu.splitByPunctuation": "\u6309\u6807\u70B9\u62C6\u6210\u5B50\u8282\u70B9",
  "canvas.jumpToPdf": "\u8DF3\u5230 PDF \u91CC\u8FD9\u4E2A\u4F4D\u7F6E",
  "menu.markers": "\u6807\u8BB0\u2026",
  "menu.task": "\u4EFB\u52A1\u590D\u9009\u6846",
  "menu.addBox": "\u6DFB\u52A0\u5916\u6846",
  "menu.fitBranch": "\u7F29\u653E\u5230\u6B64\u5206\u652F",
  "menu.resetWidth": "\u6062\u590D\u81EA\u52A8\u5BBD\u5EA6",
  "menu.relGoSource": "\u8DF3\u5230\u8D77\u70B9",
  "menu.relGoTarget": "\u8DF3\u5230\u7EC8\u70B9",
  "menu.removeBox": "\u79FB\u9664\u5916\u6846",
  "menu.addSummary": "\u6DFB\u52A0\u6982\u8981",
  "menu.editSummary": "\u7F16\u8F91\u6982\u8981",
  "menu.removeSummary": "\u79FB\u9664\u6982\u8981",
  "menu.addSummaryTopic": "\u6DFB\u52A0\u5B50\u4E3B\u9898  Tab",
  "menu.summaryToText": "\u8F6C\u4E3A\u666E\u901A\u6982\u8981",
  "canvas.summaryDefault": "\u6982\u8981",
  "command.toggleSummary": "\u6DFB\u52A0 / \u79FB\u9664\u6982\u8981",
  "command.addChild": "\u6DFB\u52A0\u5B50\u8282\u70B9",
  "command.addSibling": "\u6DFB\u52A0\u5144\u5F1F\u8282\u70B9",
  "command.insertBefore": "\u5728\u524D\u9762\u63D2\u5165\u8282\u70B9",
  "command.insertParent": "\u63D2\u5165\u7236\u8282\u70B9\uFF08\u628A\u9009\u4E2D\u7684\u8282\u70B9\u6536\u8FDB\u53BB\uFF09",
  "command.revealInMarkdown": "\u5728 Markdown \u4E2D\u5B9A\u4F4D\u9009\u4E2D\u7684\u8282\u70B9",
  "command.editNode": "\u7F16\u8F91\u8282\u70B9",
  "command.deleteNode": "\u5220\u9664\u8282\u70B9\u53CA\u5176\u5B50\u6811",
  "command.deleteNodeOnly": "\u4EC5\u5220\u9664\u6B64\u8282\u70B9\uFF08\u4FDD\u7559\u5B50\u8282\u70B9\uFF09",
  "command.moveUp": "\u8282\u70B9\u4E0A\u79FB",
  "command.moveDown": "\u8282\u70B9\u4E0B\u79FB",
  "command.outdent": "\u8282\u70B9\u5347\u7EA7\uFF08\u79FB\u5230\u4E0A\u4E00\u5C42\uFF09",
  "command.indent": "\u8282\u70B9\u964D\u7EA7\uFF08\u6302\u5230\u524D\u4E00\u4E2A\u5144\u5F1F\u4E0B\uFF09",
  "command.expandBranch": "\u5C55\u5F00\u9009\u4E2D\u8282\u70B9\u7684\u5168\u90E8\u5B50\u5206\u652F",
  "command.collapseBranch": "\u6298\u53E0\u9009\u4E2D\u8282\u70B9\u7684\u5168\u90E8\u5B50\u5206\u652F",
  "command.expandLevel": "\u9009\u4E2D\u7684\u5206\u652F\u5C55\u5F00\u4E00\u7EA7",
  "command.collapseLevel": "\u9009\u4E2D\u7684\u5206\u652F\u6298\u53E0\u4E00\u7EA7",
  "menu.addBoxTitle": "\u6DFB\u52A0\u5916\u6846\u6807\u9898",
  "menu.editBoxTitle": "\u7F16\u8F91\u5916\u6846\u6807\u9898",
  "menu.toHeading": "\u672C\u7EA7\u8F6C\u4E3A\u6807\u9898",
  "menu.toList": "\u672C\u7EA7\u8F6C\u4E3A\u5217\u8868",
  "menu.hideNode": "\u5728\u8111\u56FE\u4E2D\u9690\u85CF",
  "menu.unhideNode": "\u53D6\u6D88\u9690\u85CF",
  "menu.copy": "\u590D\u5236",
  "menu.copyImage": "\u590D\u5236\u56FE\u7247",
  "menu.addCallout": "\u6DFB\u52A0\u6807\u6CE8",
  "menu.editCallout": "\u7F16\u8F91\u6807\u6CE8",
  "menu.removeCallout": "\u5220\u9664\u6807\u6CE8",
  "menu.calloutColor": "\u6807\u6CE8\u989C\u8272",
  "menu.insertTable": "\u63D2\u5165\u8868\u683C",
  "menu.tableInNode": "\u8868\u683C\u663E\u793A\u5728\u8282\u70B9\u91CC",
  "menu.tableToNote": "\u8868\u683C\u653E\u56DE\u5907\u6CE8",
  "menu.deleteTable": "\u5220\u9664\u8868\u683C",
  "menu.cut": "\u526A\u5207",
  "menu.pasteChild": "\u7C98\u8D34\u4E3A\u5B50\u8282\u70B9",
  "menu.copyNodeLink": "\u590D\u5236\u8282\u70B9\u94FE\u63A5",
  "menu.delete": "\u5220\u9664",
  "menu.deleteOnly": "\u4EC5\u5220\u9664\u6B64\u8282\u70B9\uFF08\u4FDD\u7559\u5B50\u8282\u70B9\uFF09",
  "menu.extendRange": "\u8303\u56F4\u591A\u62EC\u4E00\u4E2A\u8282\u70B9",
  "menu.shrinkRange": "\u8303\u56F4\u5C11\u62EC\u4E00\u4E2A\u8282\u70B9",
  "menu.paste": "\u7C98\u8D34",
  "menu.fit": "\u9002\u5E94\u753B\u5E03",
  "notice.promotedToHeading": "\u540C\u4E00\u5C42\u91CC\u6807\u9898\u4E0D\u80FD\u6392\u5728\u5217\u8868\u524D\u9762\uFF0C\u5DF2\u628A\u540E\u9762\u7684 {count} \u9879\u5347\u4E3A\u6807\u9898\uFF1A{names}\u3002\u6309 {key} \u53EF\u4EE5\u64A4\u9500\u3002",
  "notice.nodesHidden": "\u5DF2\u5728\u8111\u56FE\u4E2D\u9690\u85CF {count} \u4E2A\u8282\u70B9\uFF08\u6253\u4E0A\u4E86 %%hide%%\uFF0C\u7B14\u8BB0\u91CC\u8FD8\u5728\uFF09\u3002\u70B9\u5DE5\u5177\u680F\u300C\u663E\u793A\u9690\u85CF\u7684\u8282\u70B9\u300D\u53EF\u4EE5\u770B\u5230\u6216\u53D6\u6D88\u9690\u85CF\u3002",
  "notice.tooDeepForHeadings": "\u6253\u5F00\u4E86\u300C\u53EA\u628A\u6807\u9898\u5F53\u8282\u70B9\u300D\uFF0C\u6BD4\u516D\u7EA7\u6807\u9898\u66F4\u6DF1\u7684\u8282\u70B9\u4F1A\u5B58\u6210\u4E0A\u4E00\u7EA7\u6807\u9898\u7684\u5907\u6CE8\u3002",
  "notice.cannotHeading": "\u8FD9\u4E00\u5C42\u4E0D\u80FD\u8F6C\u4E3A\u6807\u9898\uFF1A\u7236\u8282\u70B9\u4E0D\u662F\u6807\u9898\uFF0C\u6216\u5DF2\u7ECF\u662F\u516D\u7EA7\u6807\u9898",
  "notice.saveImageUnsupported": "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u4FDD\u5B58\u56FE\u7247",
  "notice.saveImageFailed": "\u4FDD\u5B58\u56FE\u7247\u5931\u8D25\uFF1A{error}",
  "notice.imageAddedToNote": "\u56FE\u7247\u5DF2\u52A0\u5230\u8FD9\u4E2A\u8282\u70B9\u7684\u5907\u6CE8\u91CC",
  "notice.noBlockId": "\u8FD9\u4E2A\u8282\u70B9\u8FD8\u6CA1\u6709\u5757 id\uFF0C\u9700\u8981\u5728\u53EF\u7F16\u8F91\u72B6\u6001\u4E0B\u751F\u6210",
  "notice.copied": "\u5DF2\u590D\u5236 {link}",
  "notice.copyFailed": "\u590D\u5236\u5931\u8D25",
  "notice.imageCopied": "\u5DF2\u590D\u5236\u56FE\u7247",
  "outline.title": "\u5927\u7EB2",
  "outline.close": "\u5173\u95ED\u5927\u7EB2\u9762\u677F",
  "picker.navigate": "\u9009\u62E9",
  "picker.use": "\u4F7F\u7528",
  "picker.link": "\u94FE\u63A5",
  "picker.dismiss": "\u53D6\u6D88",
  "iconPicker.placeholder": "\u641C\u7D22\u56FE\u6807\u540D\uFF0C\u6216\u76F4\u63A5\u7C98\u8D34\u4E00\u4E2A emoji",
  "iconPicker.useEmoji": "\u4F7F\u7528\u8FD9\u4E2A emoji",
  "iconPicker.builtIn": "\u63D2\u4EF6\u81EA\u5E26",
  "notePicker.placeholder": "\u8F93\u5165\u7B14\u8BB0\u540D\uFF1A\u9009\u62E9\u5DF2\u6709\u7B14\u8BB0\uFF0C\u6216\u56DE\u8F66\u65B0\u5EFA",
  "notePicker.create": "\u65B0\u5EFA\u7B14\u8BB0\u300C{name}\u300D",
  "propertyIcon.choose": "\u9009\u62E9\u56FE\u6807",
  "propertyIcon.chooseCurrent": "\u9009\u62E9\u56FE\u6807 \xB7 \u5F53\u524D {value}",
  "settings.structure.name": "\u9ED8\u8BA4\u7ED3\u6784",
  "settings.structure.desc": "\u65B0\u6587\u4EF6\u7684\u5E03\u5C40\u3002\u5355\u4E2A\u6587\u4EF6\u53EF\u5728 frontmatter \u91CC\u7528 mindmap-structure \u8986\u76D6\u3002",
  "settings.theme.name": "\u9ED8\u8BA4\u4E3B\u9898",
  "settings.theme.desc": "\u65B0\u6587\u4EF6\u7528\u7684\u4E3B\u9898\u3002\u5DE5\u5177\u680F\u7684\u8C03\u8272\u76D8\u6309\u94AE\u53EF\u4EE5\u6309\u6587\u4EF6\u5207\u6362\uFF0C\u5207\u6362\u7ED3\u679C\u4F1A\u5199\u8FDB mindmap-theme\u3002",
  "settings.fileNameAsRoot.name": "\u7528\u6587\u4EF6\u540D\u4F5C\u4E2D\u5FC3\u4E3B\u9898",
  "settings.fileNameAsRoot.desc": "\u5173\u95ED\u65F6\uFF0C\u7B14\u8BB0\u91CC\u552F\u4E00\u7684\u4E00\u7EA7\u6807\u9898\u5C31\u662F\u4E2D\u5FC3\u4E3B\u9898\uFF1B\u6253\u5F00\u540E\u4E2D\u5FC3\u4E3B\u9898\u59CB\u7EC8\u662F\u6587\u4EF6\u540D\uFF0C\u4E00\u7EA7\u6807\u9898\u4F5C\u4E3A\u7B2C\u4E00\u7EA7\u5206\u652F\u3002\u53EA\u6539\u53D8\u663E\u793A\u65B9\u5F0F\uFF0C\u4E0D\u6539\u6587\u4EF6\u5185\u5BB9\u3002",
  "settings.headingLevel.name": "\u6807\u9898\u7684\u6700\u6DF1\u7EA7\u522B",
  "settings.headingLevel.desc": "\u65B0\u5EFA\u8282\u70B9\u65F6\uFF0C\u6BD4\u8FD9\u66F4\u6DF1\u7684\u5C42\u7EA7\u7528\u5217\u8868\u800C\u4E0D\u662F\u6807\u9898\u5199\u56DE\u3002\u5DF2\u6709\u5185\u5BB9\u7684\u5199\u6CD5\u4E0D\u53D7\u5F71\u54CD\u3002",
  "settings.headingLevel.h2": "H2\uFF08\u4E3B\u4E3B\u9898\uFF09",
  "settings.template.name": "\u65B0\u5EFA\u601D\u7EF4\u5BFC\u56FE\u7684\u6A21\u677F",
  "settings.template.desc": "\u9009\u4E00\u7BC7\u7B14\u8BB0\uFF0C\u65B0\u5EFA\u601D\u7EF4\u5BFC\u56FE\u65F6\u7528\u5B83\u7684\u5185\u5BB9\u4F5C\u4E3A\u521D\u59CB\u5185\u5BB9\u3002\u652F\u6301 {{title}}\u3001{{date}}\u3001{{time}}\uFF0C\u4E5F\u53EF\u4EE5\u5199 {{date:YYYY-MM-DD}} \u6307\u5B9A\u683C\u5F0F\uFF0C\u548C\u6838\u5FC3\u63D2\u4EF6\u300C\u6A21\u677F\u300D\u4E00\u6837\u3002\u7559\u7A7A\u5C31\u7528\u9ED8\u8BA4\u7684\u300C\u4E3B\u9898 1/2/3\u300D\u3002",
  "settings.template.placeholder": "\u6A21\u677F\u7B14\u8BB0\u7684\u8DEF\u5F84",
  "settings.indent.name": "\u65B0\u6587\u4EF6\u7684\u5217\u8868\u7F29\u8FDB",
  "settings.indent.desc": "\u5DF2\u6709\u6587\u4EF6\u4F1A\u6CBF\u7528\u6587\u4EF6\u91CC\u68C0\u6D4B\u5230\u7684\u7F29\u8FDB\u3002",
  "settings.indent.tab": "Tab",
  "settings.indent.spaces": "{n} \u7A7A\u683C",
  "settings.listIcon.name": "\u6587\u4EF6\u5217\u8868\u91CC\u7684\u56FE\u6807",
  "settings.listIcon.desc": "\u5199\u8FDB\u7B14\u8BB0\u7684 icon \u5C5E\u6027\uFF0CNotebook Navigator\u3001Iconize \u7B49\u6587\u4EF6\u5217\u8868\u4F1A\u636E\u6B64\u663E\u793A\u56FE\u6807\u3002\u8FD9\u4E0D\u662F Obsidian \u6838\u5FC3\u5C5E\u6027\uFF0C\u6CA1\u88C5\u8FD9\u7C7B\u63D2\u4EF6\u65F6\u5B83\u53EA\u662F\u4E00\u884C\u666E\u901A\u5C5E\u6027\u3002\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u5EFA\u6216\u8F6C\u6362\u7684\u7B14\u8BB0\uFF1B\u5DF2\u6709\u7684\u7528\u547D\u4EE4\u300C{command}\u300D\u6279\u91CF\u8865\u3002",
  "settings.listIcon.none": "\u4E0D\u5199\u5165",
  "settings.listIcon.choose": "\u9009\u62E9\u56FE\u6807",
  "settings.listIcon.reset": "\u6062\u590D\u9ED8\u8BA4",
  "settings.listIcon.clear": "\u4E0D\u5199\u5165\u56FE\u6807",
  "settings.toolbar.name": "\u5DE5\u5177\u680F\u4F4D\u7F6E",
  "settings.support.name": "\u652F\u6301\u4F5C\u8005",
  "settings.support.desc": "\u63D2\u4EF6\u514D\u8D39\u5F00\u6E90\u3002\u5982\u679C\u5B83\u5E2E\u5230\u4E86\u4F60\uFF0C\u6B22\u8FCE\u5728\u7231\u53D1\u7535\u652F\u6301\u4E00\u4E0B\u3002",
  "settings.support.button": "\u2615 \u53BB\u7231\u53D1\u7535",
  "settings.rememberView.name": "\u5207\u6362\u6210\u601D\u7EF4\u5BFC\u56FE\u65F6\u8BB0\u4F4F",
  "settings.rememberView.desc": "\u5F00\u542F\uFF1A\u5207\u6362\u65F6\u5728\u5C5E\u6027\u91CC\u5199\u5165 mindmap: true\uFF0C\u4EE5\u540E\u6253\u5F00\u8FD9\u7BC7\u7B14\u8BB0\u90FD\u662F\u601D\u7EF4\u5BFC\u56FE\u3002\u5173\u95ED\uFF1A\u53EA\u5207\u6362\u5F53\u524D\u6807\u7B7E\u9875\uFF0C\u4E0D\u6539\u6587\u4EF6\uFF0C\u4E0B\u6B21\u6253\u5F00\u8FD8\u662F Markdown\u3002\u53EA\u60F3\u8FB9\u5199\u8FB9\u770B\uFF0C\u4E5F\u53EF\u4EE5\u7528\u547D\u4EE4\u300CMarkdown \u548C\u601D\u7EF4\u5BFC\u56FE\u5206\u5C4F\u5BF9\u7167\u300D\u3002",
  "settings.toolbar.desc": "\u4E0A\u4E0B\u662F\u6C34\u5E73\u6761\uFF0C\u5DE6\u53F3\u662F\u5782\u76F4\u6761\u3002\u5728\u5DE5\u5177\u680F\u4E0A\u53F3\u952E\u4E5F\u80FD\u5207\u6362\u3002",
  "settings.nodeColors.name": "\u8282\u70B9\u989C\u8272",
  "settings.nodeColors.desc": "\u6D6E\u52A8\u5DE5\u5177\u680F\u548C\u6807\u6CE8\u989C\u8272\u83DC\u5355\u91CC\u5217\u51FA\u7684\u989C\u8272\uFF0C\u9017\u53F7\u9694\u5F00\u3002\u5185\u7F6E\u7684\u989C\u8272\u540D\uFF08red\u3001orange\u3001yellow\u3001green\u3001teal\u3001blue\u3001purple\u3001pink\u3001gray\uFF09\u4F1A\u8DDF\u7740\u4E3B\u9898\u548C\u6697\u8272\u6A21\u5F0F\u53D8\uFF1B#ff8800 \u8FD9\u6837\u7684\u8272\u503C\u5728\u54EA\u91CC\u90FD\u662F\u8FD9\u4E2A\u989C\u8272\u3002\u4E0D\u5E38\u7528\u7684\u53EF\u4EE5\u5220\u6389\uFF0C\u4E5F\u53EF\u4EE5\u52A0\u4E0A\u81EA\u5DF1\u7684\u3002",
  "settings.showNodebar.name": "\u9009\u4E2D\u8282\u70B9\u65F6\u663E\u793A\u6D6E\u52A8\u5DE5\u5177\u680F",
  "settings.showNodebar.desc": "\u9009\u4E2D\u8282\u70B9\u65F6\u4E0A\u65B9\u90A3\u6392\u5C0F\u5DE5\u5177\uFF08\u989C\u8272\u3001\u52A0\u5B50\u8282\u70B9\u3001\u6807\u8BB0\u2026\u2026\uFF09\u3002\u6321\u7740\u70B9\u65C1\u8FB9\u7684\u8282\u70B9\u65F6\u53EF\u4EE5\u5173\u6389\uFF0C\u4E0A\u9762\u7684\u64CD\u4F5C\u53F3\u952E\u83DC\u5355\u91CC\u90FD\u6709\u3002",
  "settings.group.open": "\u6253\u5F00\u4E0E\u663E\u793A",
  "settings.group.newMap": "\u65B0\u5EFA\u8111\u56FE",
  "settings.group.parse": "Markdown \u600E\u4E48\u53D8\u6210\u8282\u70B9",
  "settings.group.edit": "\u7F16\u8F91\u4E0E\u64CD\u4F5C",
  "settings.group.toolbar": "\u5DE5\u5177\u680F\u4E0E\u989C\u8272",
  "settings.group.markers": "\u6807\u8BB0",
  "settings.group.notes": "\u5907\u6CE8",
  "settings.group.sync": "\u548C Markdown \u5206\u5C4F\u8054\u52A8",
  "settings.group.markdown": "Markdown \u4E0E\u5D4C\u5165",
  "settings.page.open": "\u6253\u5F00\u8111\u56FE\u65F6\u663E\u793A\u4EC0\u4E48\u3001\u9ED8\u8BA4\u7ED3\u6784\u548C\u4E3B\u9898\u3001\u8282\u70B9\u95F4\u8DDD\u548C\u5B57\u53F7",
  "settings.page.edit": "\u7F16\u8F91\u8282\u70B9\u3001\u9F20\u6807\u6EDA\u8F6E\u548C\u62D6\u52A8\u3001\u590D\u5236\u3001\u81EA\u5B9A\u4E49\u6807\u8BB0",
  "settings.page.toolbar": "\u5DE5\u5177\u680F\u4F4D\u7F6E\u3001\u6D6E\u52A8\u5DE5\u5177\u680F\u3001\u8282\u70B9\u989C\u8272\u3001\u6587\u5B57\u989C\u8272\u548C\u8367\u5149\u7B14",
  "settings.page.notes": "\u5907\u6CE8\u600E\u4E48\u663E\u793A\u3001\u591A\u5927\u3001\u7F16\u8F91\u65F6\u9884\u89C8",
  "settings.page.markdown": "\u6807\u9898\u548C\u5217\u8868\u600E\u4E48\u53D8\u6210\u8282\u70B9\u3001\u5206\u5C4F\u8054\u52A8\u3001\u6298\u53E0\u8DDF\u968F\u3001\u4EE3\u7801\u5757\u548C\u5D4C\u5165",
  "settings.page.newMap": "\u6A21\u677F\u3001\u7F29\u8FDB\u3001\u4E2D\u5FC3\u4E3B\u9898\u3001\u6587\u4EF6\u5217\u8868\u91CC\u7684\u56FE\u6807",
  "settings.page.colorCount": "{n} \u79CD\u8282\u70B9\u989C\u8272",
  "settings.page.themeCount": "{n} \u4E2A",
  "settings.group.embed": "\u5D4C\u5165",
  "settings.customThemes.desc": "\u4ECE\u5185\u7F6E\u4E3B\u9898\u51FA\u53D1\u505A\u81EA\u5DF1\u7684\u4E3B\u9898\uFF1A\u6309\u5C42\u7EA7\u6539\u5B57\u53F7\u3001\u989C\u8272\u3001\u8FB9\u6846\u548C\u8FDE\u7EBF\u3002",
  "settings.wheel.name": "\u9F20\u6807\u6EDA\u8F6E",
  "settings.wheel.desc": "\u5E73\u79FB\uFF1A\u6EDA\u8F6E\u79FB\u52A8\u753B\u5E03\uFF0CCmd/Ctrl + \u6EDA\u8F6E\u7F29\u653E\u3002\u7F29\u653E\uFF1A\u6EDA\u8F6E\u76F4\u63A5\u7F29\u653E\uFF0CShift + \u6EDA\u8F6E\u79FB\u52A8\u753B\u5E03\u3002",
  "settings.wheel.pan": "\u5E73\u79FB",
  "settings.wheel.zoom": "\u7F29\u653E",
  "settings.rememberViewport.name": "\u8BB0\u4F4F\u4E0A\u6B21\u7684\u4F4D\u7F6E",
  "settings.rememberViewport.desc": "\u91CD\u65B0\u6253\u5F00\u8111\u56FE\u3001\u6216\u4ECE Markdown \u5207\u56DE\u6765\u65F6\uFF0C\u6062\u590D\u4E0A\u6B21\u7684\u4F4D\u7F6E\u3001\u7F29\u653E\u548C\u9009\u4E2D\u7684\u8282\u70B9\u3002\u53EA\u8BB0\u6700\u8FD1 50 \u4E2A\u6587\u4EF6\uFF0C\u5B58\u5728\u63D2\u4EF6\u8BBE\u7F6E\u91CC\uFF0C\u4E0D\u5199\u8FDB\u7B14\u8BB0\u3002",
  "settings.openView.name": "\u6253\u5F00\u8111\u56FE\u65F6",
  "settings.openView.desc": "\u6CA1\u6709\u8BB0\u4F4F\u7684\u4F4D\u7F6E\u65F6\uFF08\u7B2C\u4E00\u6B21\u6253\u5F00\uFF0C\u6216\u5173\u6389\u4E86\u8BB0\u4F4F\u4F4D\u7F6E\uFF09\u600E\u4E48\u663E\u793A\u3002",
  "settings.openView.fit": "\u9002\u5E94\u753B\u5E03\uFF08\u663E\u793A\u6574\u5F20\u56FE\uFF09",
  "settings.openView.center": "\u4E2D\u5FC3\u4E3B\u9898\uFF0C100% \u5927\u5C0F",
  "settings.syncSplit.name": "\u548C Markdown \u5206\u5C4F\u8054\u52A8",
  "settings.syncSplit.desc": "\u540C\u4E00\u7BC7\u7B14\u8BB0\u7684\u8111\u56FE\u548C Markdown \u540C\u65F6\u5F00\u7740\u65F6\uFF1A\u9009\u4E2D\u8111\u56FE\u8282\u70B9\uFF0CMarkdown \u6EDA\u5230\u5BF9\u5E94\u90A3\u4E00\u884C\uFF1B\u5728 Markdown \u91CC\u79FB\u52A8\u5149\u6807\uFF0C\u8111\u56FE\u9009\u4E2D\u5BF9\u5E94\u7684\u8282\u70B9\u3002",
  "settings.followExpand.name": "\u8054\u52A8\u5B9A\u4F4D\u65F6\u5C55\u5F00\u6298\u53E0\u7684\u8282\u70B9",
  "settings.followExpand.desc": "\u6253\u5F00\u300C\u548C Markdown \u5206\u5C4F\u8054\u52A8\u300D\u65F6\uFF0CMarkdown \u5149\u6807\u79FB\u5230\u6298\u53E0\u7740\u7684\u5206\u652F\u91CC\uFF0C\u8111\u56FE\u5C55\u5F00\u5230\u5BF9\u5E94\u7684\u90A3\u4E2A\u8282\u70B9\uFF0C\u800C\u4E0D\u662F\u53EA\u9009\u4E2D\u6298\u53E0\u7740\u7684\u4E0A\u7EA7\u3002\u5C55\u5F00\u4F1A\u548C\u5E73\u65F6\u4E00\u6837\u5199\u8FDB\u7B14\u8BB0\u3002",
  "settings.foldFollow.name": "Markdown \u8DDF\u7740\u8111\u56FE\u6298\u53E0",
  "settings.foldFollow.desc": "\u8111\u56FE\u91CC\u6298\u53E0\u7684\u5206\u652F\uFF0C\u5728\u540C\u4E00\u7BC7\u7B14\u8BB0\u7684 Markdown \u7F16\u8F91\u5668\u548C\u9605\u8BFB\u89C6\u56FE\u91CC\u4E5F\u6298\u8D77\u6765\uFF1B\u5728\u8111\u56FE\u91CC\u5C55\u5F00\uFF0CMarkdown \u4E5F\u8DDF\u7740\u5C55\u5F00\u3002\u5728 Markdown \u91CC\u81EA\u5DF1\u6298\u7684\u4E0D\u53D7\u5F71\u54CD\uFF1B\u5728 Markdown \u91CC\u6298\u53E0\u4E0D\u4F1A\u6539\u8111\u56FE\u3002",
  "settings.customMarkers.name": "\u81EA\u5B9A\u4E49\u6807\u8BB0",
  "settings.customMarkers.desc": "\u586B emoji \u6216\u7B26\u53F7\uFF0C\u7528\u7A7A\u683C\u9694\u5F00\uFF0C\u4F1A\u51FA\u73B0\u5728\u6807\u8BB0\u9762\u677F\u7684\u300C\u81EA\u5B9A\u4E49\u300D\u4E00\u7EC4\u91CC\u3002\u5B57\u6BCD\u3001\u6570\u5B57\u548C\u82F1\u6587\u7B26\u53F7\u4F1A\u88AB\u5FFD\u7565\uFF0C\u56E0\u4E3A\u8282\u70B9\u6587\u5B57\u7ECF\u5E38\u4EE5\u5B83\u4EEC\u5F00\u5934\u3002",
  "settings.customMarkersExclusive.name": "\u81EA\u5B9A\u4E49\u6807\u8BB0\u6BCF\u4E2A\u8282\u70B9\u53EA\u80FD\u9009\u4E00\u4E2A",
  "settings.customMarkersExclusive.desc": "\u50CF\u4F18\u5148\u7EA7\u4E00\u6837\uFF1A\u9009\u4E86\u4E00\u4E2A\u4F1A\u66FF\u6362\u6389\u8282\u70B9\u4E0A\u7684\u53E6\u4E00\u4E2A\u81EA\u5B9A\u4E49\u6807\u8BB0\u3002",
  "settings.claimBlock.name": "\u6E32\u67D3 ```mindmap \u4EE3\u7801\u5757",
  "settings.claimBlock.desc": "```gogoga-mindmap \u59CB\u7EC8\u53EF\u7528\u3002\u5982\u679C\u60F3\u8BA9 Markmind \u7B49\u5176\u4ED6\u63D2\u4EF6\u5904\u7406 ```mindmap \u4EE3\u7801\u5757\uFF0C\u5C31\u5173\u6389\u8FD9\u9879\u3002\u91CD\u65B0\u52A0\u8F7D\u63D2\u4EF6\u6216\u91CD\u542F Obsidian \u540E\u751F\u6548\u3002",
  "settings.editCaret.name": "\u8FDB\u5165\u7F16\u8F91\u8282\u70B9\u65F6",
  "settings.editCaret.desc": "\u5168\u9009\u6587\u5B57\uFF1A\u6253\u5B57\u76F4\u63A5\u66FF\u6362\u3002\u5149\u6807\u5728\u672B\u5C3E\uFF1A\u6253\u5B57\u63A5\u7740\u5199\uFF08\u2318A / Ctrl+A \u4ECD\u53EF\u5168\u9009\uFF09\u3002",
  "settings.editCaret.select": "\u5168\u9009\u6587\u5B57",
  "settings.editCaret.end": "\u5149\u6807\u653E\u5728\u672B\u5C3E",
  "settings.dragToFloat.name": "\u628A\u8282\u70B9\u62D6\u5230\u7A7A\u767D\u5904\u53D8\u6210\u81EA\u7531\u4E3B\u9898",
  "settings.dragToFloat.desc": "\u5173\uFF1A\u62D6\u5230\u7A7A\u767D\u5904\u677E\u624B\u7B49\u4E8E\u53D6\u6D88\u3002\u5F00\uFF08XMind \u7684\u4E60\u60EF\uFF09\uFF1A\u8282\u70B9\u8FDE\u540C\u5206\u652F\u5728\u90A3\u91CC\u53D8\u6210\u81EA\u7531\u4E3B\u9898\u3002",
  "settings.leftDrag.name": "\u5DE6\u952E\u62D6\u52A8\u7A7A\u767D\u5904",
  "settings.leftDrag.desc": "\u5E73\u79FB\uFF1A\u62D6\u52A8\u79FB\u52A8\u753B\u5E03\uFF0C\u6309\u4F4F Shift \u62D6\u52A8\u6846\u9009\u3002\u6846\u9009\uFF08XMind \u7684\u4E60\u60EF\uFF09\uFF1A\u62D6\u52A8\u753B\u6846\u9009\u4E2D\u8282\u70B9\uFF0C\u53F3\u952E\u6216\u4E2D\u952E\u62D6\u52A8\u79FB\u52A8\u753B\u5E03\u3002",
  "settings.leftDrag.pan": "\u5E73\u79FB",
  "settings.leftDrag.select": "\u6846\u9009",
  "settings.hover.name": "\u94FE\u63A5\u8282\u70B9\u7684\u60AC\u505C\u9884\u89C8",
  "settings.hover.desc": "\u6309\u4F4F \u2318 / Ctrl \u628A\u9F20\u6807\u505C\u5728\u94FE\u63A5\u5230\u7B14\u8BB0\u7684\u8282\u70B9\u4E0A\uFF0C\u4F1A\u5F39\u51FA\u7B14\u8BB0\u9884\u89C8\uFF0C\u548C Obsidian \u5176\u4ED6\u5730\u65B9\u4E00\u81F4\u3002\u60F3\u4E0D\u6309\u952E\u5C31\u663E\u793A\uFF0C\u53BB\u6838\u5FC3\u63D2\u4EF6\u300C\u9875\u9762\u9884\u89C8\u300D\u7684\u8BBE\u7F6E\u91CC\u627E\u300C{source}\u300D\u90A3\u4E00\u9879\u3002",
  "settings.followActive.name": "\u8DDF\u968F\u5F53\u524D\u7B14\u8BB0",
  "settings.followActive.desc": "\u8111\u56FE\u5F00\u5728 Markdown \u7B14\u8BB0\u65C1\u8FB9\u65F6\uFF0C\u5728\u7F16\u8F91\u5668\u91CC\u5207\u6362\u5230\u522B\u7684\u7B14\u8BB0\uFF0C\u8111\u56FE\u4E5F\u8DDF\u7740\u663E\u793A\u90A3\u7BC7\u7B14\u8BB0\u3002\u56FA\u5B9A\uFF08\u9489\u4F4F\uFF09\u7684\u8111\u56FE\u6807\u7B7E\u9875\u4E0D\u8DDF\u968F\u3002",
  "settings.spacing.name": "\u8282\u70B9\u95F4\u8DDD",
  "settings.spacing.desc": "\u6309\u6BD4\u4F8B\u653E\u5927\u6216\u7F29\u5C0F\u6240\u6709\u4E3B\u9898\u91CC\u8282\u70B9\u4E4B\u95F4\u7684\u95F4\u8DDD\uFF0C100% \u662F\u4E3B\u9898\u539F\u672C\u7684\u95F4\u8DDD\u3002",
  "settings.fontScale.name": "\u8282\u70B9\u5B57\u53F7",
  "settings.fontScale.desc": "\u6309\u6BD4\u4F8B\u653E\u5927\u6216\u7F29\u5C0F\u6240\u6709\u4E3B\u9898\uFF08\u5305\u62EC\u81EA\u5B9A\u4E49\u4E3B\u9898\uFF09\u7684\u8282\u70B9\u6587\u5B57\uFF0C100% \u662F\u4E3B\u9898\u539F\u672C\u7684\u5B57\u53F7\u3002",
  "settings.reset": "\u6062\u590D 100%",
  "settings.resetNoteHeight": "\u6062\u590D 240",
  "settings.notePreview.name": "\u7F16\u8F91\u5907\u6CE8\u65F6\u5206\u680F\u9884\u89C8",
  "settings.notePreview.desc": "\u7F16\u8F91\u5907\u6CE8\u65F6\uFF0C\u5728\u8F93\u5165\u6846\u65C1\u8FB9\uFF08\u7A97\u53E3\u7A84\u65F6\u5728\u4E0B\u9762\uFF09\u5B9E\u65F6\u663E\u793A\u6E32\u67D3\u6548\u679C\uFF1A\u516C\u5F0F\u3001\u5217\u8868\u3001\u56FE\u7247\u3001\u53CC\u94FE\u548C\u9605\u8BFB\u89C6\u56FE\u91CC\u4E00\u6837\u3002\u4E0B\u6B21\u7F16\u8F91\u5907\u6CE8\u65F6\u751F\u6548\u3002",
  "settings.formatBar.name": "\u9009\u4E2D\u6587\u5B57\u65F6\u663E\u793A\u683C\u5F0F\u680F",
  "settings.formatBar.desc": "\u7F16\u8F91\u8282\u70B9\u65F6\u9009\u4E2D\u4E00\u6BB5\u6587\u5B57\uFF0C\u4E0A\u65B9\u6D6E\u51FA\u4E00\u6392\u6309\u94AE\uFF1A\u52A0\u7C97\u3001\u659C\u4F53\u3001\u9AD8\u4EAE\u3001\u6587\u5B57\u989C\u8272\u3001\u8367\u5149\u7B14\u548C\u6E05\u9664\u989C\u8272\u3002\u4E0D\u6253\u5F00\u4E5F\u80FD\u7528\u547D\u4EE4\uFF08\u53EF\u4EE5\u5728\u300C\u8BBE\u7F6E \u2192 \u5FEB\u6377\u952E\u300D\u91CC\u7ED1\u952E\uFF09\u3002",
  "settings.textColors.name": "\u5E38\u7528\u6587\u5B57\u989C\u8272",
  "settings.textColors.desc": '\u683C\u5F0F\u680F\u548C\u300C\u6587\u5B57\u989C\u8272 1\u20135\u300D\u547D\u4EE4\u7528\u7684\u989C\u8272\uFF0C\u9017\u53F7\u9694\u5F00\u3002\u53EF\u4EE5\u5199 #e03e3e\u3001\u989C\u8272\u540D\u6216 rgba()\u3002\u5B58\u6210 <span style="color:\u2026">\uFF0CMarkdown \u91CC\u4E5F\u663E\u793A\u989C\u8272\u3002',
  "settings.highlightColors.name": "\u5E38\u7528\u8367\u5149\u7B14\u989C\u8272",
  "settings.highlightColors.desc": '\u683C\u5F0F\u680F\u548C\u300C\u8367\u5149\u7B14\u989C\u8272 1\u20135\u300D\u547D\u4EE4\u7528\u7684\u5E95\u8272\u3002\u5E26\u4E00\u70B9\u900F\u660E\uFF08#ffd43b99\uFF09\u5728\u6697\u8272\u4E3B\u9898\u4E0B\u6587\u5B57\u4E5F\u770B\u5F97\u6E05\u3002\u5B58\u6210 <mark style="background:\u2026">\uFF0C\u548C Highlightr \u63D2\u4EF6\u7684\u5199\u6CD5\u4E00\u6837\u3002\u4E5F\u53EF\u4EE5\u586B \u{1F534} \u{1F7E0} \u{1F7E1} \u{1F7E2} \u{1F535} \u{1F7E3}\uFF0C\u7528 Obsidian \u81EA\u5E26\u7684\u5F69\u8272\u9AD8\u4EAE\uFF08==\u{1F534}\u6587\u5B57==\uFF0CObsidian 1.15 \u8D77\uFF09\uFF0C\u989C\u8272\u8DDF\u7740\u4E3B\u9898\u8D70\u3002',
  "settings.copyPlain.name": "\u590D\u5236\u8282\u70B9\u65F6\u53BB\u6389\u8111\u56FE\u6807\u8BB0",
  "settings.copyPlain.desc": "\u590D\u5236\u7684\u8282\u70B9\u5728\u526A\u8D34\u677F\u91CC\u662F\u5E72\u51C0\u7684 Markdown\uFF0C\u4E0D\u5E26\u5BBD\u5EA6\u3001\u6298\u53E0\u3001\u6807\u6CE8\u8FD9\u4E9B %%\u2026%% \u6807\u8BB0\uFF0C\u65B9\u4FBF\u8D34\u5230\u522B\u5904\u3002\u7C98\u56DE\u8111\u56FE\u65F6\u7167\u6837\u8FD8\u539F\u8FD9\u4E9B\u4FE1\u606F\u3002",
  "settings.hideSyntax.name": "\u7F16\u8F91\u65F6\u4E0D\u9732\u51FA\u683C\u5F0F\u6807\u8BB0",
  "settings.hideSyntax.desc": "\u7F16\u8F91\u8282\u70B9\u65F6\uFF0C\u5149\u6807\u6328\u7740\u52A0\u7C97\u3001\u8367\u5149\u7B14\u8FD9\u4E9B\u683C\u5F0F\u4E5F\u4E0D\u9732\u51FA ** == ~~ \u7B49\u6807\u8BB0\uFF0C\u4E00\u884C\u7684\u957F\u5EA6\u4E0D\u4F1A\u8DF3\u3002\u5173\u6389\u65F6\u5149\u6807\u505C\u5728\u683C\u5F0F\u4E0A\u4F1A\u9732\u51FA\u6807\u8BB0\uFF0C\u548C Obsidian \u7684\u5B9E\u65F6\u9884\u89C8\u4E00\u6837\u3002",
  "settings.widthHandleOnHover.name": "\u9F20\u6807\u79FB\u5230\u8282\u70B9\u53F3\u8FB9\u7F18\u5C31\u80FD\u8C03\u5BBD\u5EA6",
  "settings.widthHandleOnHover.desc": "\u9F20\u6807\u79FB\u5230\u4EFB\u610F\u8282\u70B9\u7684\u53F3\u8FB9\u7F18\u4F1A\u51FA\u73B0\u5BBD\u5EA6\u624B\u67C4\uFF0C\u4E0D\u7528\u5148\u9009\u4E2D\u8282\u70B9\u5C31\u80FD\u76F4\u63A5\u62D6\u52A8\u6539\u5BBD\uFF1B\u53CC\u51FB\u6062\u590D\u81EA\u52A8\u5BBD\u5EA6\uFF0C\u6587\u5B57\u6298\u4E86\u884C\u7684\u62C9\u6210\u4E00\u884C\u3002\u6253\u5F00\u540E\u9009\u4E2D\u7684\u8282\u70B9\u4E5F\u4E00\u6837\uFF0C\u7AD6\u6761\u5E73\u65F6\u4E0D\u663E\u793A\uFF0C\u6307\u5230\u53F3\u8FB9\u7F18\u624D\u51FA\u73B0\u3002\u5173\u6389\u65F6\u53EA\u6709\u9009\u4E2D\u7684\u8282\u70B9\u6709\u624B\u67C4\u3002",
  "settings.centerOnSelect.name": "\u9009\u4E2D\u8282\u70B9\u65F6\u81EA\u52A8\u5C45\u4E2D",
  "settings.centerOnSelect.desc": "\u70B9\u9009\u8282\u70B9\u3001\u7528\u65B9\u5411\u952E\u5207\u6362\u3001\u6309 Tab / Enter \u65B0\u5EFA\u8282\u70B9\u65F6\uFF0C\u628A\u9009\u4E2D\u7684\u8282\u70B9\u5E73\u6ED1\u79FB\u5230\u753B\u5E03\u4E2D\u95F4\u3002\u6309\u4F4F Shift/\u2318 \u591A\u9009\u3001\u6846\u9009\u3001\u62D6\u52A8\u8282\u70B9\u65F6\u4E0D\u79FB\u52A8\u3002\u5173\u6389\u65F6\u53EA\u5728\u8282\u70B9\u51FA\u4E86\u89C6\u91CE\u65F6\u624D\u632A\u56DE\u6765\u3002",
  "settings.pasteLinkTitle.name": "\u7C98\u8D34\u7F51\u5740\u65F6\u6293\u53D6\u7F51\u9875\u6807\u9898",
  "settings.pasteLinkTitle.desc": "\u7F16\u8F91\u8282\u70B9\u65F6\u6CA1\u9009\u4E2D\u6587\u5B57\u76F4\u63A5\u7C98\u8D34\u7F51\u5740\uFF0C\u4F1A\u53BB\u6293\u7F51\u9875\u7684\u6807\u9898\uFF0C\u7C98\u6210 [\u6807\u9898](\u7F51\u5740)\u3002\u5148\u9009\u4E2D\u6587\u5B57\u518D\u7C98\u8D34\u7F51\u5740\uFF0C\u603B\u662F\u628A\u9009\u4E2D\u7684\u6587\u5B57\u53D8\u6210\u94FE\u63A5\uFF0C\u4E0D\u53D7\u8FD9\u4E00\u9879\u5F71\u54CD\u3002",
  "format.bold": "\u52A0\u7C97",
  "format.italic": "\u659C\u4F53",
  "format.highlight": "\u9AD8\u4EAE\uFF08==\u6587\u5B57==\uFF09",
  "format.textColor": "\u6587\u5B57\u989C\u8272 {color}",
  "format.highlightColor": "\u8367\u5149\u7B14 {color}",
  "format.clear": "\u6E05\u9664\u6587\u5B57\u989C\u8272\u548C\u8367\u5149\u7B14",
  "command.formatBold": "\u52A0\u7C97\u9009\u4E2D\u7684\u6587\u5B57",
  "command.formatItalic": "\u9009\u4E2D\u7684\u6587\u5B57\u8BBE\u4E3A\u659C\u4F53",
  "command.formatHighlight": "\u9AD8\u4EAE\u9009\u4E2D\u7684\u6587\u5B57",
  "command.formatTextColor": "\u6587\u5B57\u989C\u8272 {n}",
  "command.formatHighlightColor": "\u8367\u5149\u7B14\u989C\u8272 {n}",
  "command.formatClear": "\u6E05\u9664\u6587\u5B57\u989C\u8272\u548C\u8367\u5149\u7B14",
  "settings.notesExpanded.name": "\u5907\u6CE8\u5C55\u5F00\u663E\u793A",
  "settings.notesExpanded.desc": "\u8282\u70B9\u7684\u5907\u6CE8\u76F4\u63A5\u663E\u793A\u5728\u8282\u70B9\u4E0B\u65B9\u7684\u6846\u91CC\uFF0C\u5468\u56F4\u7684\u8282\u70B9\u81EA\u52A8\u8BA9\u5F00\uFF0C\u4E0D\u7528\u518D\u70B9\u5907\u6CE8\u56FE\u6807\u5F39\u7A97\u770B\u3002\u8FD9\u91CC\u662F\u9ED8\u8BA4\u503C\uFF1B\u5DE5\u5177\u680F\u7684\u5907\u6CE8\u6309\u94AE\u53EA\u5207\u6362\u5F53\u524D\u8FD9\u5F20\u56FE\uFF0C\u6309\u6587\u4EF6\u8BB0\u4F4F\u3002\u4E0D\u5F80\u7B14\u8BB0\u91CC\u5199\u4EFB\u4F55\u4E1C\u897F\u3002",
  "settings.noteMaxHeight.name": "\u5C55\u5F00\u5907\u6CE8\u7684\u6700\u5927\u9AD8\u5EA6",
  "settings.noteMaxHeight.desc": "\u8D85\u51FA\u7684\u90E8\u5206\u5728\u6846\u91CC\u6EDA\u52A8\u3002\u5355\u4F4D\u662F\u50CF\u7D20\uFF0C\u8DDF\u7740\u300C\u8282\u70B9\u5B57\u53F7\u300D\u4E00\u8D77\u7F29\u653E\u3002",
  "settings.noteMaxWidth.name": "\u5C55\u5F00\u5907\u6CE8\u7684\u6700\u5927\u5BBD\u5EA6",
  "settings.noteMaxWidth.desc": "\u6846\u8D8A\u5BBD\uFF0C\u5907\u6CE8\u91CC\u7684\u56FE\u7247\u663E\u793A\u5F97\u8D8A\u5927\u3002\u5355\u4F4D\u662F\u50CF\u7D20\uFF0C\u8DDF\u7740\u300C\u8282\u70B9\u5B57\u53F7\u300D\u4E00\u8D77\u7F29\u653E\u3002\u60F3\u5355\u72EC\u8C03\u67D0\u4E00\u6761\uFF0C\u62D6\u5B83\u53F3\u4E0B\u89D2\u3002",
  "settings.resetNoteWidth": "\u6062\u590D 320",
  "settings.tableMaxWidth.name": "\u8282\u70B9\u91CC\u8868\u683C\u7684\u6700\u5927\u5BBD\u5EA6",
  "settings.tableMaxWidth.desc": "\u66F4\u5BBD\u7684\u8868\u683C\u5728\u8282\u70B9\u91CC\u5DE6\u53F3\u6EDA\u52A8\u3002\u6CA1\u62D6\u8FC7\u5BBD\u5EA6\u7684\u5217\u6700\u5BBD 240\uFF0C\u8D85\u51FA\u7684\u6587\u5B57\u6362\u884C\u3002\u5355\u4F4D\u662F\u50CF\u7D20\uFF0C\u8DDF\u7740\u300C\u8282\u70B9\u5B57\u53F7\u300D\u4E00\u8D77\u7F29\u653E\u3002",
  "settings.tableMaxHeight.name": "\u8282\u70B9\u91CC\u8868\u683C\u7684\u6700\u5927\u9AD8\u5EA6",
  "settings.tableMaxHeight.desc": "\u66F4\u9AD8\u7684\u8868\u683C\u5728\u8282\u70B9\u91CC\u4E0A\u4E0B\u6EDA\u52A8\uFF0C\u8868\u5934\u7559\u5728\u9876\u4E0A\u3002\u9F20\u6807\u5728\u8FD9\u79CD\u8282\u70B9\u4E0A\u4EFB\u4F55\u4F4D\u7F6E\u6ED1\u52A8\u90FD\u53EA\u6EDA\u8868\u683C\uFF0C\u8282\u70B9\u4E0D\u52A8\u3002\u5355\u4F4D\u662F\u50CF\u7D20\uFF0C\u8DDF\u7740\u300C\u8282\u70B9\u5B57\u53F7\u300D\u4E00\u8D77\u7F29\u653E\u3002",
  "settings.resetTableWidth": "\u6062\u590D 640",
  "settings.resetTableHeight": "\u6062\u590D 480",
  "settings.embedToolbar.name": "\u5D4C\u5165\u7684\u8111\u56FE\u9690\u85CF\u5DE5\u5177\u680F",
  "settings.embedToolbar.desc": "\u7B14\u8BB0\u548C\u767D\u677F\u5361\u7247\u91CC\u5D4C\u5165\u7684\u8111\u56FE\uFF08```mindmap \u4EE3\u7801\u5757\u548C ![[\u7B14\u8BB0]] \u5D4C\u5165\uFF09\uFF1A\u9605\u8BFB\u6A21\u5F0F\u4E0B\u4E0D\u663E\u793A\u5DE5\u5177\u680F\uFF1B\u7F16\u8F91\u6A21\u5F0F\u548C\u767D\u677F\u5361\u7247\u91CC\uFF0C\u9F20\u6807\u79FB\u5230\u8111\u56FE\u4E0A\u3001\u6216\u8005\u7126\u70B9\u5728\u8111\u56FE\u91CC\u65F6\u624D\u663E\u793A\u3002",
  "settings.outlineWrap.name": "\u5927\u7EB2\u663E\u793A\u5B8C\u6574\u6807\u9898",
  "settings.outlineWrap.desc": "\u8111\u56FE\u5927\u7EB2\u9762\u677F\u91CC\u592A\u957F\u7684\u6807\u9898\u6362\u884C\u663E\u793A\u5168\u6587\uFF0C\u4E0D\u518D\u7701\u7565\u6210\u4E00\u884C\u3002",
  "settings.headingsOnly.name": "\u53EA\u628A\u6807\u9898\u5F53\u8282\u70B9",
  "settings.headingsOnly.desc": "\u7B14\u8BB0\u7684\u8111\u56FE\u53EA\u628A\u6807\u9898\u5F53\u8282\u70B9\uFF0C\u6807\u9898\u4E0B\u9762\u7684\u5217\u8868\u548C\u6BB5\u843D\u7B97\u4F5C\u5B83\u7684\u5907\u6CE8\uFF0C\u539F\u6837\u4FDD\u7559\u3002\u4EE3\u7801\u5757\u91CC\u7684\u8111\u56FE\u4E0D\u53D7\u5F71\u54CD\u3002",
  "settings.codeBlockHeight.name": "\u4EE3\u7801\u5757\u5D4C\u5165\u7684\u6700\u5927\u9AD8\u5EA6",
  "settings.codeBlockHeight.desc": "```mindmap \u4EE3\u7801\u5757\u6309\u5185\u5BB9\u81EA\u9002\u5E94\u9AD8\u5EA6\uFF0C\u4F46\u4E0D\u8D85\u8FC7\u8FD9\u4E2A\u503C\uFF08\u50CF\u7D20\uFF09\u3002"
};
var current = en;
function setLocale(lang2) {
  current = lang2.toLowerCase().startsWith("zh") ? zh : en;
}
function t(key, vars) {
  const text = current[key] ?? en[key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name) => name in vars ? String(vars[name]) : m);
}

// src/pdf-excerpt.ts
function pdfPlusCopyLink(app) {
  const plugins = app.plugins?.plugins;
  const copyLink = plugins?.["pdf-plus"]?.lib?.copyLink;
  return copyLink && typeof copyLink.autoFocusOrAutoPaste === "function" ? copyLink : null;
}
var PdfExcerpt = class {
  constructor(app) {
    this.app = app;
    this.target = null;
    this.patched = null;
  }
  isOn(target) {
    return this.target === target;
  }
  toggle(target) {
    if (this.target === target) {
      this.stop();
      new import_obsidian.Notice(t("notice.excerptOff"));
      return;
    }
    const copyLink = pdfPlusCopyLink(this.app);
    if (!copyLink) {
      new import_obsidian.Notice(t("notice.excerptNeedsPdfPlus"));
      return;
    }
    this.stop();
    this.hook(copyLink);
    this.target = target;
    target.setExcerpting(true);
    new import_obsidian.Notice(t("notice.excerptOn"));
  }
  /** 关掉摘录，把 PDF++ 的方法换回去（插件卸载时也调） */
  stop() {
    this.target?.setExcerpting(false);
    this.target = null;
    const p = this.patched;
    this.patched = null;
    if (!p || p.copyLink.autoFocusOrAutoPaste !== p.hook) return;
    if (p.own) p.copyLink.autoFocusOrAutoPaste = p.original;
    else delete p.copyLink.autoFocusOrAutoPaste;
  }
  hook(copyLink) {
    const original = copyLink.autoFocusOrAutoPaste;
    const own = Object.prototype.hasOwnProperty.call(copyLink, "autoFocusOrAutoPaste");
    const take = (text, self, palette) => this.take(text, self, palette);
    const hook = async function(text, ...rest) {
      if (take(text, this, rest[1])) return;
      return original.call(this, text, ...rest);
    };
    copyLink.autoFocusOrAutoPaste = hook;
    this.patched = { copyLink, original, hook, own };
  }
  /** 交给脑图；脑图已经关了就停掉摘录，这一次照旧交还 PDF++ */
  take(text, copyLink, palette) {
    const target = this.target;
    if (!target) return false;
    if (!target.isAlive()) {
      this.stop();
      return false;
    }
    if (!target.pasteExcerpt(text)) return false;
    palette?.setStatus?.(t("pdfExcerpt.status"), copyLink.statusDurationMs ?? 2e3);
    return true;
  }
};

// src/table/editor/i18n.ts
var zh2 = {
  insertRowAbove: "\u5728\u4E0A\u65B9\u63D2\u5165\u884C",
  insertRowsAbove: "\u5728\u4E0A\u65B9\u63D2\u5165 {n} \u884C",
  insertRowsBelow: "\u5728\u4E0B\u65B9\u63D2\u5165 {n} \u884C",
  insertColsLeft: "\u5728\u5DE6\u4FA7\u63D2\u5165 {n} \u5217",
  insertColsRight: "\u5728\u53F3\u4FA7\u63D2\u5165 {n} \u5217",
  duplicateRow: "\u590D\u5236\u6B64\u884C",
  duplicateCol: "\u590D\u5236\u6B64\u5217",
  sortAsc: "\u6309\u6B64\u5217\u5347\u5E8F\u6392\u5E8F",
  sortDesc: "\u6309\u6B64\u5217\u964D\u5E8F\u6392\u5E8F",
  addCheckbox: "\u53D8\u6210\u52FE\u9009\u6846",
  cmd_insertTable: "\u63D2\u5165\u8868\u683C",
  cmd_textToTable: "\u628A\u9009\u4E2D\u7684\u6587\u5B57\u8F6C\u6210\u8868\u683C",
  cmd_insert_row_above: "\u5728\u4E0A\u65B9\u63D2\u5165\u884C",
  cmd_insert_row_below: "\u5728\u4E0B\u65B9\u63D2\u5165\u884C",
  cmd_insert_col_left: "\u5728\u5DE6\u4FA7\u63D2\u5165\u5217",
  cmd_insert_col_right: "\u5728\u53F3\u4FA7\u63D2\u5165\u5217",
  cmd_duplicate_row: "\u590D\u5236\u5F53\u524D\u884C",
  cmd_duplicate_col: "\u590D\u5236\u5F53\u524D\u5217",
  cmd_delete_row: "\u5220\u9664\u5F53\u524D\u884C",
  cmd_delete_col: "\u5220\u9664\u5F53\u524D\u5217",
  cmd_sort_asc: "\u6309\u5F53\u524D\u5217\u5347\u5E8F\u6392\u5E8F",
  cmd_sort_desc: "\u6309\u5F53\u524D\u5217\u964D\u5E8F\u6392\u5E8F",
  cmd_merge_cells: "\u5408\u5E76\u9009\u4E2D\u7684\u683C\u5B50",
  cmd_unmerge_cells: "\u53D6\u6D88\u5408\u5E76",
  cmd_clear_cells: "\u6E05\u7A7A\u9009\u4E2D\u7684\u683C\u5B50",
  cmd_align_left: "\u9009\u4E2D\u7684\u5217\u5DE6\u5BF9\u9F50",
  cmd_align_center: "\u9009\u4E2D\u7684\u5217\u5C45\u4E2D",
  cmd_align_right: "\u9009\u4E2D\u7684\u5217\u53F3\u5BF9\u9F50",
  cmd_select_row: "\u9009\u4E2D\u6574\u884C",
  cmd_select_col: "\u9009\u4E2D\u6574\u5217",
  cmd_toggle_checkbox: "\u5207\u6362\u52FE\u9009\u6846",
  gridTitle: "\u63D2\u5165\u8868\u683C",
  gridHint: "{r} \u884C \xD7 {c} \u5217\uFF08\u542B\u8868\u5934\uFF09",
  removeCheckbox: "\u53BB\u6389\u52FE\u9009\u6846",
  insertRowBelow: "\u5728\u4E0B\u65B9\u63D2\u5165\u884C",
  insertColLeft: "\u5728\u5DE6\u4FA7\u63D2\u5165\u5217",
  insertColRight: "\u5728\u53F3\u4FA7\u63D2\u5165\u5217",
  deleteRow: "\u5220\u9664\u884C",
  deleteCol: "\u5220\u9664\u5217",
  moveRowUp: "\u4E0A\u79FB\u4E00\u884C",
  moveRowDown: "\u4E0B\u79FB\u4E00\u884C",
  moveColLeft: "\u5DE6\u79FB\u4E00\u5217",
  moveColRight: "\u53F3\u79FB\u4E00\u5217",
  align: "\u5BF9\u9F50",
  alignLeft: "\u5DE6\u5BF9\u9F50",
  alignCenter: "\u5C45\u4E2D",
  alignRight: "\u53F3\u5BF9\u9F50",
  color: "\u5E95\u8272",
  noColor: "\u65E0\u5E95\u8272",
  autoWidth: "\u81EA\u52A8\u5217\u5BBD",
  clearCell: "\u6E05\u7A7A\u5185\u5BB9",
  mergeCells: "\u5408\u5E76\u5355\u5143\u683C",
  fill: "\u62D6\u52A8\u6309\u89C4\u5F8B\u586B\u5145\uFF0C\u6309\u4F4F \u2325 \u7167\u6284",
  tableMenu: "\u8868\u683C\u8BBE\u7F6E",
  tableStyle: "\u8FD9\u5F20\u8868\u7684\u6837\u5F0F",
  rowSpacing: "\u884C\u8DDD",
  followSettings: "\u8DDF\u968F\u8BBE\u7F6E",
  style_default: "\u9ED8\u8BA4",
  style_zebra: "\u6591\u9A6C\u7EB9",
  style_minimal: "\u6781\u7B80\u7EBF",
  style_academic: "\u4E09\u7EBF\u8868",
  textColor: "\u6587\u5B57\u989C\u8272",
  calcTitle: "\u5408\u8BA1",
  calc_sum: "\u6C42\u548C",
  calc_avg: "\u5E73\u5747",
  calc_count: "\u8BA1\u6570",
  calc_max: "\u6700\u5927",
  calc_min: "\u6700\u5C0F",
  calc_none: "\u4E0D\u5408\u8BA1",
  totalLabel: "\u5408\u8BA1",
  statusOn: "\u8BBE\u4E3A\u72B6\u6001\u5217",
  statusOff: "\u53D6\u6D88\u72B6\u6001\u5217",
  statusColor: "\u300C{v}\u300D\u7684\u989C\u8272",
  defaultText: "\u9ED8\u8BA4\u6587\u5B57\u989C\u8272",
  headerColumn: "\u7B2C\u4E00\u5217\u4F5C\u4E3A\u6807\u9898\u5217",
  distributeCols: "\u5E73\u5747\u5206\u5E03\u5217\u5BBD",
  fitWidth: "\u6491\u6EE1\u9875\u9762\u5BBD\u5EA6",
  density_comfortable: "\u8212\u9002",
  density_compact: "\u7D27\u51D1",
  alignAllLeft: "\u6574\u8868\u5DE6\u5BF9\u9F50",
  alignAllCenter: "\u6574\u8868\u5C45\u4E2D",
  alignAllRight: "\u6574\u8868\u53F3\u5BF9\u9F50",
  autoWidthAll: "\u6240\u6709\u5217\u6062\u590D\u81EA\u52A8\u5BBD\u5EA6",
  clearAllBg: "\u6E05\u9664\u6240\u6709\u989C\u8272",
  unmergeCells: "\u53D6\u6D88\u5408\u5E76",
  addRow: "\u52A0\u4E00\u884C",
  addCol: "\u52A0\u4E00\u5217",
  rowMenu: "\u884C\u64CD\u4F5C",
  colMenu: "\u5217\u64CD\u4F5C",
  resize: "\u62D6\u52A8\u6539\u5217\u5BBD\uFF0C\u53CC\u51FB\u81EA\u52A8",
  gray: "\u7070",
  red: "\u7EA2",
  orange: "\u6A59",
  yellow: "\u9EC4",
  green: "\u7EFF",
  blue: "\u84DD",
  purple: "\u7D2B"
};
var en2 = {
  insertRowAbove: "Insert row above",
  insertRowsAbove: "Insert {n} rows above",
  insertRowsBelow: "Insert {n} rows below",
  insertColsLeft: "Insert {n} columns left",
  insertColsRight: "Insert {n} columns right",
  duplicateRow: "Duplicate row",
  duplicateCol: "Duplicate column",
  sortAsc: "Sort by this column, A\u2192Z",
  sortDesc: "Sort by this column, Z\u2192A",
  addCheckbox: "Turn into checkbox",
  cmd_insertTable: "Insert table",
  cmd_textToTable: "Convert selected text to table",
  cmd_insert_row_above: "Insert row above",
  cmd_insert_row_below: "Insert row below",
  cmd_insert_col_left: "Insert column left",
  cmd_insert_col_right: "Insert column right",
  cmd_duplicate_row: "Duplicate row",
  cmd_duplicate_col: "Duplicate column",
  cmd_delete_row: "Delete row",
  cmd_delete_col: "Delete column",
  cmd_sort_asc: "Sort by current column, A\u2192Z",
  cmd_sort_desc: "Sort by current column, Z\u2192A",
  cmd_merge_cells: "Merge selected cells",
  cmd_unmerge_cells: "Unmerge cells",
  cmd_clear_cells: "Clear selected cells",
  cmd_align_left: "Align selected columns left",
  cmd_align_center: "Center selected columns",
  cmd_align_right: "Align selected columns right",
  cmd_select_row: "Select row",
  cmd_select_col: "Select column",
  cmd_toggle_checkbox: "Toggle checkbox",
  gridTitle: "Insert table",
  gridHint: "{r} rows \xD7 {c} columns (with header)",
  removeCheckbox: "Remove checkbox",
  insertRowBelow: "Insert row below",
  insertColLeft: "Insert column left",
  insertColRight: "Insert column right",
  deleteRow: "Delete row",
  deleteCol: "Delete column",
  moveRowUp: "Move row up",
  moveRowDown: "Move row down",
  moveColLeft: "Move column left",
  moveColRight: "Move column right",
  align: "Align",
  alignLeft: "Align left",
  alignCenter: "Align center",
  alignRight: "Align right",
  color: "Background",
  noColor: "No background",
  autoWidth: "Auto width",
  clearCell: "Clear contents",
  mergeCells: "Merge cells",
  fill: "Drag to fill a series, hold \u2325 to copy",
  tableMenu: "Table options",
  tableStyle: "Style for this table",
  rowSpacing: "Row spacing",
  followSettings: "Follow settings",
  style_default: "Default",
  style_zebra: "Zebra",
  style_minimal: "Minimal",
  style_academic: "Three-line",
  textColor: "Text color",
  calcTitle: "Total",
  calc_sum: "Sum",
  calc_avg: "Average",
  calc_count: "Count",
  calc_max: "Max",
  calc_min: "Min",
  calc_none: "No total",
  totalLabel: "Total",
  statusOn: "Use as status column",
  statusOff: "Stop using as status column",
  statusColor: "Color of \u201C{v}\u201D",
  defaultText: "Default text color",
  headerColumn: "First column as header",
  distributeCols: "Distribute columns evenly",
  fitWidth: "Fit to page width",
  density_comfortable: "Comfortable",
  density_compact: "Compact",
  alignAllLeft: "Align table left",
  alignAllCenter: "Center table",
  alignAllRight: "Align table right",
  autoWidthAll: "Auto width for all columns",
  clearAllBg: "Clear all colors",
  unmergeCells: "Unmerge cells",
  addRow: "Add row",
  addCol: "Add column",
  rowMenu: "Row actions",
  colMenu: "Column actions",
  resize: "Drag to resize, double-click for auto",
  gray: "Gray",
  red: "Red",
  orange: "Orange",
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  purple: "Purple"
};
var lang = "en";
function setLanguage(code) {
  lang = code?.toLowerCase().startsWith("zh") ? "zh" : "en";
}
function t2(key) {
  return (lang === "zh" ? zh2 : en2)[key];
}

// src/icon.ts
var import_obsidian2 = require("obsidian");
var MINDMAP_ICON = "mindmap-tree";
var MINDMAP_LIST_ICON = `lucide:${MINDMAP_ICON}`;
var SCALE = "scale(0.390625)";
var CONTENT = '<path d="M160,112h48a16,16,0,0,0,16-16V48a16,16,0,0,0-16-16H160a16,16,0,0,0-16,16V64H128a24,24,0,0,0-24,24v32H72v-8A16,16,0,0,0,56,96H24A16,16,0,0,0,8,112v32a16,16,0,0,0,16,16H56a16,16,0,0,0,16-16v-8h32v32a24,24,0,0,0,24,24h16v16a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V160a16,16,0,0,0-16-16H160a16,16,0,0,0-16,16v16H128a8,8,0,0,1-8-8V88a8,8,0,0,1,8-8h16V96A16,16,0,0,0,160,112ZM56,144H24V112H56v32Zm104,16h48v48H160Zm0-112h48V96H160Z"/>';
var MARKDOWN_ICON = "mindmap-markdown";
var MARKDOWN_CONTENT = '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>';
function registerMindMapIcon() {
  (0, import_obsidian2.addIcon)(MINDMAP_ICON, `<g transform="${SCALE}" fill="currentColor" stroke="none">${CONTENT}</g>`);
  (0, import_obsidian2.addIcon)(MARKDOWN_ICON, `<g transform="scale(4.1666667)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${MARKDOWN_CONTENT}</g>`);
}

// src/property-icon.ts
var import_obsidian4 = require("obsidian");

// src/icon-picker.ts
var import_obsidian3 = require("obsidian");

// src/icon-value.ts
function bareId(id) {
  return id.startsWith("lucide-") ? id.slice("lucide-".length) : id;
}
function iconIdOf(value) {
  const v = value.trim();
  if (!v || v.startsWith("emoji:")) return null;
  const name = v.startsWith("lucide:") ? v.slice("lucide:".length) : v;
  return /^[a-z0-9-]+$/i.test(name) ? name : null;
}
function isEmojiValue(value) {
  const v = value.trim();
  if (!v) return false;
  if (v.startsWith("emoji:")) return true;
  return v.length <= 8 && /\p{Extended_Pictographic}/u.test(v);
}
function displayEmoji(value) {
  return value.trim().replace(/^emoji:/, "");
}

// src/icon-picker.ts
function storedValue(pick) {
  return pick.kind === "emoji" ? pick.value : `lucide:${bareId(pick.id)}`;
}
var RECOMMENDED = ["mindmap-tree", "lucide-network", "lucide-waypoints", "lucide-workflow", "lucide-list-tree", "lucide-git-fork", "lucide-brain"];
var IconPickerModal = class extends import_obsidian3.FuzzySuggestModal {
  constructor(app, onPick) {
    super(app);
    this.onPick = onPick;
    this.picked = false;
    this.setPlaceholder(t("iconPicker.placeholder"));
    this.setInstructions([
      { command: "\u2191\u2193", purpose: t("picker.navigate") },
      { command: "\u21B5", purpose: t("picker.use") },
      { command: "esc", purpose: t("picker.dismiss") }
    ]);
    this.modalEl.addClass("mm-icon-picker");
  }
  getItems() {
    const all = (0, import_obsidian3.getIconIds)();
    const seen = /* @__PURE__ */ new Set();
    const ordered = [];
    for (const id of RECOMMENDED) {
      if (all.includes(id) && !seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
    for (const id of [...all].sort()) {
      if (!seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
    return ordered.map((id) => ({ kind: "icon", id }));
  }
  getItemText(item) {
    return item.kind === "emoji" ? item.value : bareId(item.id);
  }
  getSuggestions(query) {
    const list = super.getSuggestions(query);
    const q = query.trim();
    if (q && !/^[\x20-\x7e]*$/.test(q)) {
      return [{ item: { kind: "emoji", value: q }, match: { score: 0, matches: [] } }, ...list];
    }
    return list;
  }
  renderSuggestion(match, el) {
    el.addClass("mm-icon-row");
    const preview2 = el.createSpan({ cls: "mm-icon-preview" });
    if (match.item.kind === "emoji") {
      preview2.setText(match.item.value);
      el.createSpan({ text: t("iconPicker.useEmoji"), cls: "mm-icon-label" });
      return;
    }
    (0, import_obsidian3.setIcon)(preview2, match.item.id);
    el.createSpan({ text: bareId(match.item.id), cls: "mm-icon-label" });
    if (match.item.id === MINDMAP_ICON) el.createSpan({ text: t("iconPicker.builtIn"), cls: "mm-icon-tag" });
  }
  onChooseItem(item) {
    this.picked = true;
    this.onPick(item);
  }
  onClose() {
    super.onClose();
    window.setTimeout(() => {
      if (!this.picked) this.onPick(null);
    }, 0);
  }
};

// src/property-icon.ts
var KEY = "icon";
var MARK = "mm-icon-prop";
var PropertyIconDecorator = class {
  constructor(app) {
    this.app = app;
    this.timer = null;
  }
  /** 主窗口和打开着的独立窗口：属性面板也可能在独立窗口里 */
  docs() {
    const docs = /* @__PURE__ */ new Set([document]);
    this.app.workspace.iterateAllLeaves((l) => docs.add(l.view.containerEl.doc));
    return [...docs];
  }
  /** 合并短时间内的多次触发 */
  schedule() {
    if (this.timer !== null) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.run();
    }, 60);
  }
  destroy() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    for (const el of this.docs().flatMap((d) => Array.from(d.querySelectorAll(`.${MARK}`)))) {
      el.classList.remove(MARK);
      el.querySelector(".mm-icon-prop-preview")?.remove();
    }
  }
  run() {
    try {
      for (const doc of this.docs()) {
        const rows = doc.querySelectorAll(`.metadata-property[data-property-key="${KEY}"]`);
        for (const row of Array.from(rows)) this.decorate(row);
      }
    } catch {
    }
  }
  /** 这一行属于哪个文件：先看它所在的视图，取不到就退回当前活动文件 */
  fileOf(row) {
    let found = null;
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (found) return;
      const view = leaf.view;
      if (view.file && view.containerEl?.contains(row)) found = view.file;
    });
    return found ?? this.app.workspace.getActiveFile();
  }
  pick(row) {
    const file = this.fileOf(row);
    if (!file) return;
    new IconPickerModal(this.app, (choice) => {
      if (!choice) return;
      void this.app.fileManager.processFrontMatter(file, (fm) => {
        fm[KEY] = storedValue(choice);
      });
    }).open();
  }
  decorate(row) {
    const valueEl = row.querySelector(".metadata-property-value");
    if (!valueEl) return;
    const raw = (valueEl.textContent ?? "").trim();
    let preview2 = valueEl.querySelector(".mm-icon-prop-preview");
    if (!raw) {
      preview2?.remove();
      row.classList.remove(MARK);
      return;
    }
    if (!preview2) {
      preview2 = createSpan({ cls: "mm-icon-prop-preview" });
      preview2.setAttribute("role", "button");
      preview2.tabIndex = 0;
      (0, import_obsidian4.setTooltip)(preview2, t("propertyIcon.choose"), { placement: "top" });
      preview2.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.pick(row);
      });
      preview2.addEventListener("keydown", (ev) => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        this.pick(row);
      });
      valueEl.prepend(preview2);
    }
    if (preview2.dataset.value === raw) return;
    preview2.dataset.value = raw;
    (0, import_obsidian4.setTooltip)(preview2, t("propertyIcon.chooseCurrent", { value: raw }), { placement: "top" });
    preview2.empty();
    preview2.toggleClass("is-emoji", isEmojiValue(raw));
    if (isEmojiValue(raw)) preview2.setText(displayEmoji(raw));
    else {
      const id = iconIdOf(raw);
      if (id) (0, import_obsidian4.setIcon)(preview2, id);
    }
    const ok = preview2.childElementCount > 0 || !!preview2.textContent;
    row.classList.toggle(MARK, ok);
    if (!ok) preview2.remove();
  }
};

// src/nn-menus.ts
var NN_ID = "notebook-navigator";
function menusApi(app) {
  const plugins = app.plugins;
  const nn = plugins?.plugins?.[NN_ID];
  return nn?.api?.menus ?? null;
}
function placeInCreateGroup(item) {
  item.setSection("");
  const owner = item;
  const items = owner.menu?.items;
  if (!Array.isArray(items)) return;
  const at = items.indexOf(item);
  const sep = items.findIndex((it) => !it?.titleEl);
  if (at < 0 || sep < 0 || sep >= at) return;
  items.splice(at, 1);
  items.splice(sep, 0, item);
}
function registerNotebookNavigatorMenus(app, handlers) {
  let offs = [];
  let disposed = false;
  const attach = () => {
    const api = menusApi(app);
    if (!api) return false;
    try {
      const asMenu = (addItem) => ({ addItem: (cb) => addItem(cb) });
      if (api.registerFolderMenu) {
        offs.push(
          api.registerFolderMenu((ctx) => handlers.folder(asMenu(ctx.addItem), ctx.folder, placeInCreateGroup))
        );
      }
      if (api.registerFileMenu) {
        offs.push(api.registerFileMenu((ctx) => handlers.file(asMenu(ctx.addItem), ctx.file)));
      }
    } catch {
    }
    return offs.length > 0;
  };
  if (!attach()) {
    const ref = app.workspace.on("layout-change", () => {
      if (disposed || attach()) app.workspace.offref(ref);
    });
    offs.push(() => app.workspace.offref(ref));
  }
  return () => {
    disposed = true;
    for (const off of offs) {
      try {
        off();
      } catch {
      }
    }
    offs = [];
  };
}

// src/note-picker.ts
var import_obsidian5 = require("obsidian");
var NotePickerModal = class extends import_obsidian5.FuzzySuggestModal {
  constructor(app, suggested, onPick) {
    super(app);
    this.suggested = suggested;
    this.onPick = onPick;
    this.picked = false;
    this.setPlaceholder(t("notePicker.placeholder"));
    this.setInstructions([
      { command: "\u2191\u2193", purpose: t("picker.navigate") },
      { command: "\u21B5", purpose: t("picker.link") },
      { command: "esc", purpose: t("picker.dismiss") }
    ]);
  }
  getItems() {
    return this.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime).map((file) => ({ kind: "file", file }));
  }
  getItemText(item) {
    if (item.kind === "new") return item.name;
    const folder = item.file.parent?.path;
    return folder && folder !== "/" ? `${item.file.basename}  ${folder}` : item.file.basename;
  }
  getSuggestions(query) {
    const name = query.trim() || this.suggested;
    const list = super.getSuggestions(query);
    const exact = list.find((m) => m.item.kind === "file" && m.item.file.basename === name);
    const head = exact ? [] : [{ item: { kind: "new", name }, match: { score: 0, matches: [] } }];
    return [...head, ...list];
  }
  renderSuggestion(match, el) {
    if (match.item.kind === "new") {
      el.createSpan({ text: t("notePicker.create", { name: match.item.name }), cls: "mm-picker-new" });
      return;
    }
    super.renderSuggestion(match, el);
  }
  onChooseItem(item) {
    this.picked = true;
    this.onPick(item);
  }
  onClose() {
    super.onClose();
    window.setTimeout(() => {
      if (!this.picked) this.onPick(null);
    }, 0);
  }
};

// src/model.ts
var NODE_MIN_WIDTH = 60;
var NODE_MAX_WIDTH = 1200;
var counter = 0;
function newId() {
  counter += 1;
  return `n${counter}`;
}
function createNode(init) {
  const parent = init.parent;
  const node = {
    id: init.id ?? newId(),
    text: init.text ?? "",
    note: init.note ?? "",
    tail: init.tail ?? "",
    lead: init.lead ?? "",
    hardBreak: init.hardBreak,
    color: init.color,
    folded: init.folded ?? false,
    box: init.box,
    summary: init.summary,
    width: init.width,
    side: init.side,
    float: init.float,
    callout: init.callout,
    calloutColor: init.callout === void 0 ? void 0 : init.calloutColor,
    kind: init.kind ?? "list",
    level: init.level ?? 0,
    bullet: init.bullet ?? "",
    blockId: init.blockId,
    hidden: init.hidden,
    table: init.table,
    anchor: init.anchor,
    rels: init.rels,
    topicSpan: init.topicSpan,
    children: init.children ?? [],
    parent,
    depth: parent ? parent.depth + 1 : 0
  };
  return node;
}
function walk(node, fn) {
  fn(node);
  for (const c of node.children) walk(c, fn);
}
function walkAll(node, fn) {
  fn(node);
  for (const h of node.hiddenFirst ?? []) walkAll(h, fn);
  for (const c of node.children) {
    walkAll(c, fn);
    for (const h of c.hiddenAfter ?? []) walkAll(h, fn);
  }
  for (const t3 of topicsOf(node)) walkAll(t3, fn);
}
function topicsOf(node) {
  let out = null;
  for (const c of node.children) if (c.summary?.topic) (out ?? (out = [])).push(c.summary.topic);
  return out ?? [];
}
function visibleTopics(node) {
  return node.folded ? [] : topicsOf(node);
}
function isSummaryTopic(node) {
  return !!node.topicOf && node.topicOf.summary?.topic === node;
}
function walkMap(node, fn) {
  fn(node);
  for (const c of node.children) walkMap(c, fn);
  for (const t3 of topicsOf(node)) walkMap(t3, fn);
}
function fixTopics(root) {
  walkMap(root, (n) => {
    const t3 = n.summary?.topic;
    if (!t3) return;
    const sibs = n.parent?.children ?? [n];
    const i = Math.max(0, sibs.indexOf(n));
    const last = sibs[Math.min(sibs.length - 1, i + Math.max(1, n.summary.span) - 1)] ?? n;
    t3.parent = n.parent;
    t3.topicOf = n;
    t3.float = void 0;
    t3.side = void 0;
    if (t3.kind !== last.kind || t3.level !== last.level) {
      t3.kind = last.kind;
      t3.level = last.level;
    }
    t3.depth = n.depth;
    walkMap(t3, (d) => {
      if (d !== t3) d.depth = d.parent ? d.parent.depth + 1 : 0;
    });
  });
}
function fileChildren(node) {
  const all = allChildren(node);
  if (!node.children.some((c) => c.summary?.topic)) return all;
  const after = /* @__PURE__ */ new Map();
  for (const c of node.children) {
    const t3 = c.summary?.topic;
    if (!t3) continue;
    const g = c.summary;
    const span = g.raw && g.raw.visible === g.span ? g.raw.span : g.span;
    const at = Math.min(all.length - 1, all.indexOf(c) + Math.max(1, span) - 1);
    after.set(at, [...after.get(at) ?? [], t3]);
  }
  const out = [];
  all.forEach((c, i) => out.push(c, ...after.get(i) ?? []));
  return out;
}
function withTopics(list) {
  if (!list.some((c) => c.summary?.topic)) return list;
  const after = /* @__PURE__ */ new Map();
  list.forEach((c, i) => {
    const t3 = c.summary?.topic;
    if (!t3) return;
    const at = Math.min(list.length - 1, i + Math.max(1, c.summary.span) - 1);
    after.set(at, [...after.get(at) ?? [], t3]);
  });
  const out = [];
  list.forEach((c, i) => out.push(c, ...after.get(i) ?? []));
  return out;
}
function attachSummaryTopics(node) {
  const sibs = node.children;
  for (let i = 0; i < sibs.length; i++) {
    const c = sibs[i];
    if (c.topicSpan === void 0 || c.hidden || c.float || i === 0) continue;
    const span = Math.min(c.topicSpan, i);
    const from = i - span;
    const start = sibs[from];
    const members = sibs.slice(from, i);
    if (start.summary || start.hidden || members.some((m) => m.topicSpan !== void 0 || m.float)) continue;
    const covered = sibs.slice(0, from).some((s, j) => s.summary && j + Math.max(1, s.summary.span) > from);
    if (covered) continue;
    sibs.splice(i, 1);
    i--;
    c.topicSpan = void 0;
    start.summary = { span, text: "", topic: c };
    c.topicOf = start;
  }
  for (const c of sibs) attachSummaryTopics(c);
  for (const t3 of topicsOf(node)) attachSummaryTopics(t3);
}
function normalizeBoxes(root) {
  walkMap(root, (n) => {
    if (!n.box && !n.summary) return;
    const siblings = n.parent?.children;
    const rest = siblings ? siblings.length - siblings.indexOf(n) : 1;
    if (n.box) n.box.span = Math.max(1, Math.min(n.box.span, rest));
    if (n.summary) n.summary.span = Math.max(1, Math.min(n.summary.span, rest));
  });
}
function boxGroups(siblings) {
  const out = /* @__PURE__ */ new Map();
  for (let i = 0; i < siblings.length; i++) {
    const start = siblings[i];
    if (!start.box || out.has(start.id)) continue;
    const end = Math.min(siblings.length, i + Math.max(1, start.box.span));
    for (let j = i; j < end; j++) out.set(siblings[j].id, start);
  }
  return out;
}
function shrinkGroupsAround(node) {
  const sibs = node.parent?.children;
  if (!sibs) return;
  const idx = sibs.indexOf(node);
  sibs.forEach((s, i) => {
    if (i >= idx) return;
    if (s.box && i + s.box.span > idx) s.box.span = Math.max(1, s.box.span - 1);
    if (s.summary && i + s.summary.span > idx) s.summary.span = Math.max(1, s.summary.span - 1);
  });
}
function groupRange(start, kind) {
  const sibs = start.parent?.children ?? [start];
  const i = sibs.indexOf(start);
  const span = Math.max(1, start[kind]?.span ?? 1);
  return [i, Math.min(sibs.length - 1, i + span - 1)];
}
function groupLimits(start, kind) {
  const sibs = start.parent?.children ?? [start];
  const me = sibs.indexOf(start);
  let lo = 0;
  let hi = sibs.length - 1;
  const floatAt = (i) => !start.parent?.parent && !!sibs[i]?.float;
  if (floatAt(me)) return { lo: me, hi: me };
  for (let i = 0; i < sibs.length; i++) {
    if (i !== me && floatAt(i)) {
      if (i < me) lo = Math.max(lo, i + 1);
      else hi = Math.min(hi, i - 1);
      continue;
    }
    const g = sibs[i][kind];
    if (!g || i === me) continue;
    const end = i + Math.max(1, g.span) - 1;
    if (end < me) lo = Math.max(lo, end + 1);
    else if (i > me) hi = Math.min(hi, i - 1);
  }
  return { lo, hi };
}
function setGroupRange(start, kind, from, to) {
  const sibs = start.parent?.children;
  if (!sibs || !start[kind]) return start;
  const { lo, hi } = groupLimits(start, kind);
  const a = Math.max(lo, Math.min(from, to));
  const b = Math.min(hi, Math.max(from, to));
  if (a > b) return start;
  const next = sibs[a];
  const span = b - a + 1;
  if (kind === "box") {
    const g = start.box;
    start.box = void 0;
    next.box = { ...g, span };
  } else {
    const g = start.summary;
    start.summary = void 0;
    next.summary = { ...g, span };
  }
  return next;
}
function insertParents(nodes, style) {
  const groups = /* @__PURE__ */ new Map();
  for (const n of nodes) {
    if (!n.parent) continue;
    const arr = groups.get(n.parent) ?? [];
    if (!arr.includes(n)) arr.push(n);
    groups.set(n.parent, arr);
  }
  const created = [];
  for (const [parent, members] of groups) {
    const sibs = parent.children;
    members.sort((a, b) => sibs.indexOf(a) - sibs.indexOf(b));
    const saved = [];
    sibs.forEach((s, i) => {
      for (const kind of ["box", "summary"]) {
        const g = s[kind];
        if (g) saved.push({ kind, start: s, covered: sibs.slice(i, i + Math.max(1, g.span)) });
      }
    });
    const data = new Map(saved.map((g) => [g, g.start[g.kind]]));
    for (const g of saved) g.start[g.kind] = void 0;
    const first = members[0];
    const wrap2 = createNode({ parent, text: "", kind: first.kind, level: first.level, bullet: first.bullet });
    wrap2.depth = parent.depth + 1;
    if (first.side) wrap2.side = first.side;
    if (first.float && !parent.parent) wrap2.float = { ...first.float };
    sibs.splice(sibs.indexOf(first), 0, wrap2);
    members.forEach((m, i) => moveNode(m, wrap2, i, style));
    for (const m of members) m.side = void 0;
    const inside = new Set(members);
    for (const g of saved) {
      const idx = g.covered.map((n) => sibs.indexOf(inside.has(n) ? wrap2 : n)).filter((i) => i >= 0);
      if (!idx.length) continue;
      const lo = Math.min(...idx);
      const hi = Math.max(...idx);
      const start = sibs[lo];
      const prev = start[g.kind];
      const span = Math.max(hi - lo + 1, prev?.span ?? 0);
      if (g.kind === "box") start.box = { ...data.get(g), ...prev, span };
      else start.summary = { ...data.get(g), ...prev, span };
    }
    created.push(wrap2);
  }
  return created;
}
function summaryGroups(siblings) {
  const out = /* @__PURE__ */ new Map();
  for (let i = 0; i < siblings.length; i++) {
    const start = siblings[i];
    if (!start.summary || out.has(start.id)) continue;
    const end = Math.min(siblings.length, i + Math.max(1, start.summary.span));
    for (let j = i; j < end; j++) out.set(siblings[j].id, start);
  }
  return out;
}
function visibleChildren(node) {
  return node.folded ? [] : node.children;
}
function pathOf(node) {
  const parts = [];
  let cur = node;
  while (cur.parent) {
    const i = cur.parent.children.indexOf(cur);
    parts.unshift(i < 0 && cur.topicOf ? `s${cur.parent.children.indexOf(cur.topicOf)}` : String(i));
    cur = cur.parent;
  }
  return parts.join("/");
}
function findByPath(root, path) {
  if (path === "") return root;
  let cur = root;
  for (const p of path.split("/")) {
    cur = p.startsWith("s") ? cur?.children[Number(p.slice(1))]?.summary?.topic : cur?.children[Number(p)];
    if (!cur) return null;
  }
  return cur;
}
function isAncestor(maybeAncestor, node) {
  let cur = node.parent;
  while (cur) {
    if (cur === maybeAncestor) return true;
    cur = cur.parent;
  }
  return false;
}
function refreshDepth(node) {
  walkMap(node, (n) => {
    n.depth = n.parent ? n.parent.depth + 1 : 0;
  });
}
function kindForNewChild(parent, style) {
  const sibling = parent.children[0];
  if (sibling) return { kind: sibling.kind, level: sibling.level };
  if (parent.kind === "heading" && parent.level + 1 <= Math.min(6, style.maxHeadingLevel)) {
    return { kind: "heading", level: parent.level + 1 };
  }
  return { kind: "list", level: 0 };
}
function addChild(parent, style, text = "", index) {
  const { kind, level } = kindForNewChild(parent, style);
  const node = createNode({ parent, text, kind, level });
  const at = index === void 0 ? parent.children.length : Math.max(0, Math.min(index, parent.children.length));
  parent.children.splice(at, 0, node);
  return node;
}
function addSibling(node, text = "", after = true) {
  const parent = node.parent;
  if (!parent || isSummaryTopic(node)) return null;
  const idx = parent.children.indexOf(node);
  const sibling = createNode({ parent, text, kind: node.kind, level: node.level, bullet: node.bullet });
  parent.children.splice(after ? idx + 1 : idx, 0, sibling);
  return sibling;
}
function releaseLead(node) {
  const parent = node.parent;
  if (!node.lead || !parent) return;
  const next = parent.children[parent.children.indexOf(node) + 1];
  const join = (a, b) => [a, b].filter(Boolean).join("\n\n");
  if (next && next.kind === "list") next.lead = join(node.lead, next.lead);
  else parent.tail = join(node.lead, parent.tail);
  node.lead = "";
}
function releaseHidden(node) {
  const parent = node.parent;
  const after = node.hiddenAfter;
  if (!parent || !after?.length) return;
  node.hiddenAfter = void 0;
  const prev = parent.children[parent.children.indexOf(node) - 1];
  if (prev) prev.hiddenAfter = [...prev.hiddenAfter ?? [], ...after];
  else parent.hiddenFirst = [...parent.hiddenFirst ?? [], ...after];
}
function allChildren(node) {
  if (!node.hiddenFirst?.length && !node.children.some((c) => c.hiddenAfter?.length)) return node.children;
  const out = [...node.hiddenFirst ?? []];
  for (const c of node.children) out.push(c, ...c.hiddenAfter ?? []);
  return out;
}
function countHidden(root) {
  let n = 0;
  const visit = (node) => {
    for (const c of fileChildren(node)) {
      if (c.hidden) n++;
      visit(c);
    }
  };
  visit(root);
  return n;
}
function stripHidden(node, onRemove) {
  const all = node.children;
  if (all.some((c) => c.hidden)) {
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      if (c.hidden) continue;
      for (const g of [c.box, c.summary]) {
        if (!g || g.span <= 1) continue;
        const visible = all.slice(i, i + g.span).filter((x) => !x.hidden).length;
        if (visible !== g.span) {
          g.raw = { span: g.span, visible };
          g.span = visible;
        }
      }
    }
    const kept = [];
    for (const c of all) {
      if (!c.hidden) {
        kept.push(c);
        continue;
      }
      const prev = kept[kept.length - 1];
      if (prev) prev.hiddenAfter = [...prev.hiddenAfter ?? [], c];
      else node.hiddenFirst = [...node.hiddenFirst ?? [], c];
      if (onRemove) walk(c, onRemove);
    }
    node.children = kept;
  }
  for (const c of node.children) stripHidden(c, onRemove);
  for (const t3 of topicsOf(node)) stripHidden(t3, onRemove);
}
function hideNode(node) {
  const parent = node.parent;
  if (!parent) return false;
  const idx = parent.children.indexOf(node);
  if (idx < 0) return false;
  passTopic(node);
  node.hidden = true;
  const prev = parent.children[idx - 1];
  const moving = [node, ...node.hiddenAfter ?? []];
  node.hiddenAfter = void 0;
  if (prev) prev.hiddenAfter = [...prev.hiddenAfter ?? [], ...moving];
  else parent.hiddenFirst = [...parent.hiddenFirst ?? [], ...moving];
  parent.children.splice(idx, 1);
  parent.children.forEach((s, i) => {
    if (i >= idx) return;
    for (const g of [s.box, s.summary]) if (g && i + g.span > idx) g.span = Math.max(1, g.span - 1);
  });
  return true;
}
function removeNode(node) {
  const parent = node.parent;
  if (!parent) return false;
  if (isSummaryTopic(node)) {
    node.topicOf.summary = void 0;
    node.topicOf = void 0;
    node.parent = null;
    return true;
  }
  const idx = parent.children.indexOf(node);
  if (idx < 0) return false;
  releaseLead(node);
  releaseHidden(node);
  passTopic(node);
  parent.children.splice(idx, 1);
  node.parent = null;
  return true;
}
function passTopic(node) {
  const g = node.summary;
  const t3 = g?.topic;
  if (!g || !t3) return;
  const sibs = node.parent.children;
  const idx = sibs.indexOf(node);
  const next = sibs[idx + 1];
  node.summary = void 0;
  if (g.span > 1 && next && !next.summary) {
    next.summary = { span: g.span - 1, text: "", topic: t3 };
    t3.topicOf = next;
    return;
  }
  t3.topicOf = void 0;
  sibs.splice(idx + 1, 0, t3);
}
function removeNodeKeepChildren(node, style) {
  const parent = node.parent;
  if (!parent) return [];
  const idx = parent.children.indexOf(node);
  const kids = [...node.children];
  const extra = kids.length - 1;
  const own = node.summary;
  if (own?.topic && kids.length && !kids[0].summary) {
    node.summary = void 0;
    kids[0].summary = { ...own, span: own.span + extra, raw: void 0 };
    own.topic.topicOf = kids[0];
  }
  parent.children.forEach((s, i) => {
    if (i >= idx) return;
    if (s.box && i + s.box.span > idx) s.box.span = Math.max(1, s.box.span + extra);
    if (s.summary && i + s.summary.span > idx) s.summary.span = Math.max(1, s.summary.span + extra);
  });
  kids.forEach((c, i) => moveNode(c, parent, idx + 1 + i, style));
  removeNode(node);
  return kids;
}
function moveNode(node, newParent, index, style, promoted) {
  if (node === newParent || isAncestor(node, newParent) || !node.parent || isSummaryTopic(node)) return false;
  const oldParent = node.parent;
  releaseLead(node);
  releaseHidden(node);
  const oldIdx = oldParent.children.indexOf(node);
  oldParent.children.splice(oldIdx, 1);
  if (oldParent === newParent && index > oldIdx) index -= 1;
  const at = Math.max(0, Math.min(index, newParent.children.length));
  newParent.children.splice(at, 0, node);
  node.parent = newParent;
  if (newParent.parent) node.float = void 0;
  settleKind(node, style, promoted);
  refreshDepth(node);
  return true;
}
function settleKind(node, style, promoted) {
  const parent = node.parent;
  const sibs = parent.children;
  const at = sibs.indexOf(node);
  const otherHeading = sibs.find((c) => c !== node && c.kind === "heading");
  const below = kindBelow(parent, style);
  const headingLevel = otherHeading?.level ?? (below.kind === "heading" ? below.level : 0);
  const headingBefore = sibs.slice(0, at).some((c) => c.kind === "heading");
  if (headingLevel && (node.kind === "heading" || headingBefore)) {
    toHeading(node, headingLevel);
    for (const c of sibs.slice(at + 1)) {
      if (c.kind === "heading") continue;
      toHeading(c, headingLevel);
      promoted?.push(c);
    }
    return;
  }
  node.kind = "list";
  node.level = 0;
}
function toHeading(node, level) {
  if (node.kind === "list") {
    if (node.blockId) {
      node.text = `${node.text} ^${node.blockId}`.trim();
      node.blockId = void 0;
    }
    releaseLead(node);
    node.hardBreak = false;
  }
  node.kind = "heading";
  node.level = level;
}
function kindBelow(parent, style) {
  if (parent.kind === "heading" && parent.level + 1 <= Math.min(6, style.maxHeadingLevel)) {
    return { kind: "heading", level: parent.level + 1 };
  }
  return { kind: "list", level: 0 };
}
function attachSubtree(node, parent, style, index) {
  const top = kindForNewChild(parent, style);
  node.parent = parent;
  node.float = void 0;
  node.lead = "";
  const at = index === void 0 ? parent.children.length : Math.max(0, Math.min(index, parent.children.length));
  parent.children.splice(at, 0, node);
  node.kind = top.kind;
  node.level = top.level;
  node.depth = parent.depth + 1;
  const fix = (n) => {
    const k = kindBelow(n, style);
    for (const c of n.children) {
      c.parent = n;
      c.kind = k.kind;
      c.level = k.level;
      c.depth = n.depth + 1;
      fix(c);
    }
  };
  fix(node);
}

// src/layout.ts
var STRUCTURES = [
  { id: "logic-right", get label() {
    return t("structure.logicRight");
  } },
  { id: "mindmap", get label() {
    return t("structure.mindmap");
  } },
  { id: "org-down", get label() {
    return t("structure.orgDown");
  } },
  { id: "tree-right", get label() {
    return t("structure.treeRight");
  } }
];
function isStructure(s) {
  return STRUCTURES.some((x) => x.id === s);
}
var DEFAULT_LAYOUT = {
  structure: "logic-right",
  gapRoot: 96,
  gapLevel: 36,
  gapSibling: 12,
  gapMain: 40
};
var TREE_INDENT = 32;
var BOX_PAD = 10;
var BOX_TITLE_H = 24;
var SUMMARY_GAP = 10;
var BRACE_W = 12;
var SUMMARY_LABEL_GAP = 6;
var CALLOUT_GAP = 12;
var NOTE_GAP = 6;
function splitSides(kids) {
  const half = Math.ceil(kids.length / 2);
  let r3 = kids.filter((k) => k.side === "right").length;
  const right = [];
  const left = [];
  for (const k of kids) {
    if (k.side === "right") right.push(k);
    else if (k.side === "left") left.push(k);
    else if (r3 < half) {
      right.push(k);
      r3++;
    } else left.push(k);
  }
  return { right, left };
}
function layoutTree(root, measure, opts, measureSummary, skip, measureCallout, measureNote) {
  const childrenOf = (p) => skip?.size && p === root ? p.children.filter((c) => !skip.has(c)) : p.children;
  const sizes = /* @__PURE__ */ new Map();
  const extents = /* @__PURE__ */ new Map();
  const halfCache = /* @__PURE__ */ new Map();
  const wHalfCache = /* @__PURE__ */ new Map();
  const placed = /* @__PURE__ */ new Map();
  const depthOf = (n) => n.depth - root.depth;
  const calloutSizes = /* @__PURE__ */ new Map();
  const calloutOf = (n) => {
    if (n.callout === void 0 || !measureCallout) return null;
    let c = calloutSizes.get(n.id);
    if (c === void 0) {
      c = measureCallout(n);
      calloutSizes.set(n.id, c);
    }
    return c;
  };
  const callouts = [];
  const calloutRects = /* @__PURE__ */ new Map();
  const addCallout = (n, b, dir) => {
    callouts.push({ node: n, dir, ...b });
    calloutRects.set(n.id, b);
  };
  const noteSizes = /* @__PURE__ */ new Map();
  const noteOf = (n) => {
    if (!n.note || !measureNote) return null;
    let c = noteSizes.get(n.id);
    if (c === void 0) {
      c = measureNote(n);
      noteSizes.set(n.id, c);
    }
    return c;
  };
  const notes = [];
  const noteRects = /* @__PURE__ */ new Map();
  const addNote = (n, b, far = false) => {
    notes.push({ node: n, far, ...b });
    noteRects.set(n.id, b);
  };
  const noteLift = (n) => {
    if (opts.structure !== "org-down") return 0;
    const no = noteOf(n);
    const co = calloutOf(n);
    const s = sizeOf(n);
    return no && co && no.w > s.w + 2 * CALLOUT_GAP && co.h > s.h ? co.h - s.h : 0;
  };
  const stemOf = (n) => {
    const no = noteOf(n);
    return no ? noteLift(n) + NOTE_GAP + no.h : void 0;
  };
  const sizeOf = (n) => {
    let s = sizes.get(n.id);
    if (!s) {
      s = measure(n);
      sizes.set(n.id, s);
    }
    return s;
  };
  const groupCache = /* @__PURE__ */ new Map();
  const groupOf = (n) => {
    const p = n.parent;
    if (!p || n === root) return void 0;
    let g = groupCache.get(p.id);
    if (!g) {
      g = boxGroups(childrenOf(p));
      groupCache.set(p.id, g);
    }
    return g.get(n.id);
  };
  const boxTop = (start) => BOX_PAD + (start.box?.title ? BOX_TITLE_H : 0);
  function boxPads(list) {
    const gs = list.map(groupOf);
    const before = gs.map((g, i) => g && g !== gs[i - 1] ? boxTop(g) : 0);
    const after = gs.map((g, i) => g && g !== gs[i + 1] ? BOX_PAD : 0);
    for (const r3 of topicRuns(list, before, after, false)) {
      before[r3.first] += r3.extra / 2;
      after[r3.last] += r3.extra / 2;
    }
    return { before, after };
  }
  const padTotal = (list) => {
    const { before, after } = boxPads(list);
    return before.reduce((a, b) => a + b, 0) + after.reduce((a, b) => a + b, 0);
  };
  const sidePads = (list) => {
    const gs = list.map(groupOf);
    const box = gs.reduce((sum, g, i) => sum + (g && g !== gs[i - 1] ? 2 * BOX_PAD : 0), 0);
    return box + downTopicRuns(list).reduce((sum, r3) => sum + r3.extra, 0);
  };
  function downTopicRuns(list) {
    if (!list.some((c) => summaryOf(c)?.summary?.topic)) return [];
    const gs = list.map(groupOf);
    const before = gs.map((g, i) => g && g !== gs[i - 1] ? BOX_PAD : 0);
    const after = gs.map((g, i) => g && g !== gs[i + 1] ? BOX_PAD : 0);
    return topicRuns(list, before, after, true);
  }
  const runs = /* @__PURE__ */ new Map();
  const summaryRuns = /* @__PURE__ */ new Map();
  const summaryCache = /* @__PURE__ */ new Map();
  const summaryOf = (n) => {
    const p = n.parent;
    if (!p || n === root) return void 0;
    let g = summaryCache.get(p.id);
    if (!g) {
      g = summaryGroups(childrenOf(p));
      summaryCache.set(p.id, g);
    }
    return g.get(n.id);
  };
  const topicCache = /* @__PURE__ */ new Map();
  function topicLayout(start, down) {
    const topic = start.summary?.topic;
    if (!topic) return null;
    const key = `${start.id}/${down ? "d" : "h"}`;
    let r3 = topicCache.get(key);
    if (!r3) {
      const structure = down ? "org-down" : "logic-right";
      r3 = layoutTree(topic, measure, { ...opts, structure, gapRoot: opts.gapLevel, gapMain: opts.gapSibling }, measureSummary, void 0, measureCallout, measureNote);
      topicCache.set(key, r3);
    }
    return r3;
  }
  function topicRuns(list, before, after, down) {
    if (!list.some((c) => summaryOf(c)?.summary?.topic)) return [];
    const out = [];
    const tree = opts.structure === "tree-right";
    for (let i = 0; i < list.length; ) {
      const g = summaryOf(list[i]);
      const sub = g ? topicLayout(g, down) : null;
      let j = i;
      while (j + 1 < list.length && g && summaryOf(list[j + 1]) === g) j++;
      if (g && sub) {
        const parent = list[i].parent;
        const gap = down ? hGapFor(parent) : tree ? opts.gapSibling : gapFor(parent);
        let block = 0;
        for (let k = i; k <= j; k++) block += (down ? extentW(list[k]) : tree ? treeExtent(list[k]) : extentH(list[k])) + before[k] + after[k] + (k > i ? gap : 0);
        const need = down ? sub.bounds.w : sub.bounds.h;
        out.push({ start: g, first: i, last: j, extra: Math.max(0, need - block) });
      }
      i = j + 1;
    }
    return out;
  }
  const topicCenter = /* @__PURE__ */ new Map();
  function collect(into, of, parent, list, side) {
    let cur = null;
    for (const c of list) {
      const g = of(c);
      if (!g) {
        cur = null;
        continue;
      }
      if (!cur || cur.start !== g) {
        cur = { start: g, members: [], side };
        const arr = into.get(parent.id) ?? [];
        arr.push(cur);
        into.set(parent.id, arr);
      }
      cur.members.push(c);
    }
  }
  function recordRuns(parent, list, side) {
    collect(runs, groupOf, parent, list, side);
    collect(summaryRuns, summaryOf, parent, list, side);
  }
  const rs = sizeOf(root);
  const vertical = opts.structure === "org-down" || opts.structure === "tree-right";
  placed.set(root.id, { node: root, x: -rs.w / 2, y: -rs.h / 2, w: rs.w, h: rs.h, side: "right", stem: vertical ? stemOf(root) : void 0 });
  const kids = root.folded ? [] : childrenOf(root);
  if (opts.structure === "org-down") {
    layoutDown(root, kids);
  } else if (opts.structure === "tree-right") {
    layoutTreeRight(root, kids);
  } else if (opts.structure === "mindmap" && (kids.length > 1 || kids.some((k) => k.side === "left"))) {
    const { right, left } = splitSides(kids);
    placeColumn(root, right, "right", 0);
    placeColumn(root, left.reverse(), "left", 0);
  } else {
    placeColumn(root, kids, "right", 0);
  }
  function gapFor(parent) {
    return depthOf(parent) === 0 ? opts.gapMain : opts.gapSibling;
  }
  function extentOfList(nodes, gap) {
    return nodes.reduce((sum, c, i) => sum + extentH(c) + (i > 0 ? gap : 0), 0) + padTotal(nodes);
  }
  function extentH(n) {
    const v = halves(n);
    return v.up + v.down;
  }
  function halves(n) {
    const cached = halfCache.get(n.id);
    if (cached) return cached;
    const s = sizeOf(n);
    const k = visibleChildren(n);
    const kids2 = k.length ? extentOfList(k, gapFor(n)) / 2 : 0;
    const half = Math.max(s.h / 2, kids2);
    let up = half;
    let wide = false;
    const co = calloutOf(n);
    if (co) {
      wide = co.w > s.w && kids2 > s.h / 2 + CALLOUT_GAP;
      up = wide ? half + CALLOUT_GAP + co.h : Math.max(half, s.h / 2 + CALLOUT_GAP + co.h);
    }
    let down = half;
    let noteFar = false;
    const no = noteOf(n);
    if (no) {
      noteFar = no.w > s.w && kids2 > s.h / 2 + NOTE_GAP;
      down = noteFar ? half + NOTE_GAP + no.h : Math.max(half, s.h / 2 + NOTE_GAP + no.h);
    }
    const v = { up, down, kids: kids2, wide, noteFar };
    halfCache.set(n.id, v);
    return v;
  }
  function placeColumn(parent, list, side, cy) {
    if (!list.length) return;
    const p = placed.get(parent.id);
    const gapH = depthOf(parent) === 0 ? opts.gapRoot : opts.gapLevel;
    const gapV = gapFor(parent);
    let y = cy - extentOfList(list, gapV) / 2;
    const { before, after } = boxPads(list);
    recordRuns(parent, list, side);
    const tr = topicRuns(list, before.map(() => 0), after.map(() => 0), false);
    let runTop = 0;
    list.forEach((c, i) => {
      const run = tr.find((r3) => r3.first === i);
      if (run) runTop = y;
      y += before[i];
      const s = sizeOf(c);
      const v = halves(c);
      const e = v.up + v.down;
      const ccy = y + v.up;
      const x = side === "right" ? p.x + p.w + gapH : p.x - gapH - s.w;
      placed.set(c.id, { node: c, x, y: ccy - s.h / 2, w: s.w, h: s.h, side });
      const co = calloutOf(c);
      if (co) {
        const cx = side === "left" ? x + s.w - co.w : x;
        const top = v.wide ? ccy - Math.max(s.h / 2, v.kids) : ccy - s.h / 2;
        addCallout(c, { x: cx, y: top - CALLOUT_GAP - co.h, w: co.w, h: co.h }, "up");
      }
      const no = noteOf(c);
      if (no) {
        const nx = side === "left" ? x + s.w - no.w : x;
        const bottom = v.noteFar ? ccy + Math.max(s.h / 2, v.kids) : ccy + s.h / 2;
        addNote(c, { x: nx, y: bottom + NOTE_GAP, w: no.w, h: no.h }, v.noteFar);
      }
      placeColumn(c, visibleChildren(c), side, ccy);
      y += e + after[i];
      const end = tr.find((r3) => r3.last === i);
      if (end) topicCenter.set(end.start.id, (runTop + y) / 2);
      y += gapV;
    });
  }
  function hGapFor(parent) {
    return depthOf(parent) === 0 ? opts.gapMain : opts.gapSibling * 2;
  }
  function extentW(n) {
    const v = wHalves(n);
    return v.left + v.right;
  }
  function wHalves(n) {
    const cached = wHalfCache.get(n.id);
    if (cached) return cached;
    const s = sizeOf(n);
    const k = visibleChildren(n);
    const half = k.length ? Math.max(s.w / 2, (k.reduce((sum, c, i) => sum + extentW(c) + (i > 0 ? hGapFor(n) : 0), 0) + sidePads(k)) / 2) : s.w / 2;
    const co = calloutOf(n);
    const nh = (noteOf(n)?.w ?? 0) / 2;
    const v = { left: Math.max(half, nh), right: Math.max(co ? Math.max(half, s.w / 2 + CALLOUT_GAP + co.w) : half, nh) };
    wHalfCache.set(n.id, v);
    return v;
  }
  function rowDrop(p, gapV) {
    const co = calloutOf(p.node);
    const stem = p.stem ?? 0;
    const base = p.h + stem + gapV;
    return co ? Math.max(base, 2 * (co.h + 4) - p.h - stem) : base;
  }
  function layoutDown(parent, list) {
    if (!list.length) return;
    const p = placed.get(parent.id);
    const gapV = depthOf(parent) === 0 ? Math.round(opts.gapRoot * 0.6) : opts.gapLevel + 8;
    const gapX = hGapFor(parent);
    const total = list.reduce((sum, c, i) => sum + extentW(c) + (i > 0 ? gapX : 0), 0) + sidePads(list);
    let x = p.x + p.w / 2 - total / 2;
    const y = p.y + rowDrop(p, gapV);
    const gs = list.map(groupOf);
    recordRuns(parent, list, "down");
    const tr = downTopicRuns(list);
    let runLeft = 0;
    list.forEach((c, i) => {
      const run = tr.find((r3) => r3.first === i);
      if (run) {
        runLeft = x;
        x += run.extra / 2;
      }
      if (gs[i] && gs[i] !== gs[i - 1]) x += BOX_PAD;
      const s = sizeOf(c);
      const v = wHalves(c);
      const e = v.left + v.right;
      const ccx = x + v.left;
      placed.set(c.id, { node: c, x: ccx - s.w / 2, y, w: s.w, h: s.h, side: "down", stem: stemOf(c) });
      const co = calloutOf(c);
      if (co) addCallout(c, { x: ccx + s.w / 2 + CALLOUT_GAP, y, w: co.w, h: co.h }, "right");
      const no = noteOf(c);
      if (no) addNote(c, { x: ccx - no.w / 2, y: y + s.h + noteLift(c) + NOTE_GAP, w: no.w, h: no.h });
      layoutDown(c, visibleChildren(c));
      x += e + (gs[i] && gs[i] !== gs[i + 1] ? BOX_PAD : 0);
      const end = tr.find((r3) => r3.last === i);
      if (end) {
        x += end.extra / 2;
        topicCenter.set(end.start.id, (runLeft + x) / 2);
      }
      x += gapX;
    });
  }
  function treeExtent(n) {
    const cached = extents.get(n.id);
    if (cached !== void 0) return cached;
    const k = visibleChildren(n);
    const co = calloutOf(n);
    const e = (co ? co.h + CALLOUT_GAP : 0) + sizeOf(n).h + (stemOf(n) ?? 0) + k.reduce((sum, c) => sum + opts.gapSibling + treeExtent(c), 0) + padTotal(k);
    extents.set(n.id, e);
    return e;
  }
  function layoutTreeRight(parent, list) {
    if (!list.length) return;
    const p = placed.get(parent.id);
    let y = p.y + p.h + (p.stem ?? 0) + opts.gapSibling;
    const x = p.x + TREE_INDENT;
    const { before, after } = boxPads(list);
    recordRuns(parent, list, "tree");
    const tr = topicRuns(list, before.map(() => 0), after.map(() => 0), false);
    let runTop = 0;
    list.forEach((c, i) => {
      if (tr.some((r3) => r3.first === i)) runTop = y;
      y += before[i];
      const s = sizeOf(c);
      const co = calloutOf(c);
      const top = co ? y + co.h + CALLOUT_GAP : y;
      if (co) addCallout(c, { x, y, w: co.w, h: co.h }, "up");
      placed.set(c.id, { node: c, x, y: top, w: s.w, h: s.h, side: "tree", stem: stemOf(c) });
      const no = noteOf(c);
      if (no) addNote(c, { x, y: top + s.h + NOTE_GAP, w: no.w, h: no.h });
      layoutTreeRight(c, visibleChildren(c));
      y += treeExtent(c) + after[i];
      const end = tr.find((r3) => r3.last === i);
      if (end) topicCenter.set(end.start.id, (runTop + y) / 2);
      y += opts.gapSibling;
    });
  }
  const boxes = [];
  const union = (a, b) => {
    if (!a) return b;
    if (!b) return a;
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  };
  const subtree = /* @__PURE__ */ new Map();
  function boundsOf(n) {
    const p = placed.get(n.id);
    if (!p) return null;
    let b = union(union({ x: p.x, y: p.y, w: p.w, h: p.h }, calloutRects.get(n.id) ?? null), noteRects.get(n.id) ?? null);
    for (const c of visibleChildren(n)) {
      const cb = boundsOf(c);
      subtree.set(c.id, cb);
      b = union(b, cb);
    }
    for (const run of runs.get(n.id) ?? []) {
      let inner = null;
      for (const m of run.members) inner = union(inner, subtree.get(m.id) ?? null);
      if (!inner) continue;
      const top = boxTop(run.start);
      const box = {
        start: run.start,
        members: run.members,
        side: run.side,
        x: inner.x - BOX_PAD,
        y: inner.y - top,
        w: inner.w + 2 * BOX_PAD,
        h: inner.h + top + BOX_PAD
      };
      boxes.push(box);
      for (const m of run.members) boxBounds.set(m.id, box);
      b = union(b, box);
    }
    for (const run of summaryRuns.get(n.id) ?? []) {
      let inner = null;
      for (const m of run.members) inner = union(inner, union(subtree.get(m.id) ?? null, boxBounds.get(m.id) ?? null));
      if (!inner) continue;
      const first = !labelled.has(run.start.id);
      labelled.add(run.start.id);
      const sub = first ? topicLayout(run.start, run.side === "down") : null;
      if (sub) {
        const s2 = placeSummary(run, inner, null);
        s2.topic = run.start.summary.topic;
        summaries.push(s2);
        b = union(union(b, s2.brace), placeTopic(run, s2.brace, inner, sub));
        continue;
      }
      const ls = first ? measureSummary?.(run.start) ?? { w: 0, h: 0 } : null;
      const s = placeSummary(run, inner, ls);
      summaries.push(s);
      b = union(union(b, s.brace), s.label);
    }
    return b;
  }
  const boxBounds = /* @__PURE__ */ new Map();
  const summaries = [];
  const labelled = /* @__PURE__ */ new Set();
  function placeTopic(run, brace, inner, sub) {
    const sb = sub.bounds;
    const side = run.side;
    const mirror = side === "left";
    let dx;
    let dy;
    if (side === "down") {
      const cx = topicCenter.get(run.start.id) ?? inner.x + inner.w / 2;
      dx = cx - (sb.x + sb.w / 2);
      dy = brace.y + brace.h + SUMMARY_LABEL_GAP - sb.y;
    } else {
      const cy = topicCenter.get(run.start.id) ?? inner.y + inner.h / 2;
      dy = cy - (sb.y + sb.h / 2);
      dx = mirror ? brace.x - SUMMARY_LABEL_GAP + sb.x : brace.x + brace.w + SUMMARY_LABEL_GAP - sb.x;
    }
    const mx = (x, w) => (mirror ? -(x + w) : x) + dx;
    const flip = (s) => mirror && s === "right" ? "left" : s;
    for (const p of sub.placed.values()) placed.set(p.node.id, { ...p, x: mx(p.x, p.w), y: p.y + dy, side: flip(p.side) });
    for (const x of sub.boxes) boxes.push({ ...x, x: mx(x.x, x.w), y: x.y + dy, side: flip(x.side) });
    for (const c of sub.callouts) callouts.push({ ...c, x: mx(c.x, c.w), y: c.y + dy });
    for (const n of sub.notes) notes.push({ ...n, x: mx(n.x, n.w), y: n.y + dy });
    for (const x of sub.summaries) {
      summaries.push({
        ...x,
        side: flip(x.side),
        brace: { ...x.brace, x: mx(x.brace.x, x.brace.w), y: x.brace.y + dy },
        label: x.label && { ...x.label, x: mx(x.label.x, x.label.w), y: x.label.y + dy }
      });
    }
    return { x: mx(sb.x, sb.w), y: sb.y + dy, w: sb.w, h: sb.h };
  }
  function placeSummary(run, inner, ls) {
    const base = { start: run.start, members: run.members, side: run.side };
    if (run.side === "down") {
      const brace2 = { x: inner.x, y: inner.y + inner.h + SUMMARY_GAP, w: inner.w, h: BRACE_W };
      const label2 = ls && { x: inner.x + inner.w / 2 - ls.w / 2, y: brace2.y + BRACE_W + SUMMARY_LABEL_GAP, w: ls.w, h: ls.h };
      return { ...base, brace: brace2, label: label2 };
    }
    const cy = inner.y + inner.h / 2;
    if (run.side === "left") {
      const brace2 = { x: inner.x - SUMMARY_GAP - BRACE_W, y: inner.y, w: BRACE_W, h: inner.h };
      const label2 = ls && { x: brace2.x - SUMMARY_LABEL_GAP - ls.w, y: cy - ls.h / 2, w: ls.w, h: ls.h };
      return { ...base, brace: brace2, label: label2 };
    }
    const brace = { x: inner.x + inner.w + SUMMARY_GAP, y: inner.y, w: BRACE_W, h: inner.h };
    const label = ls && { x: brace.x + BRACE_W + SUMMARY_LABEL_GAP, y: cy - ls.h / 2, w: ls.w, h: ls.h };
    return { ...base, brace, label };
  }
  const rootCo = calloutOf(root);
  if (rootCo) {
    if (opts.structure === "org-down") {
      addCallout(root, { x: rs.w / 2 + CALLOUT_GAP, y: -rs.h / 2, w: rootCo.w, h: rootCo.h }, "right");
    } else if (opts.structure === "tree-right") {
      addCallout(root, { x: -rs.w / 2, y: -rs.h / 2 - CALLOUT_GAP - rootCo.h, w: rootCo.w, h: rootCo.h }, "up");
    }
  }
  const rootNo = noteOf(root);
  if (rootNo && vertical) {
    const nx = opts.structure === "org-down" ? -rootNo.w / 2 : -rs.w / 2;
    addNote(root, { x: nx, y: rs.h / 2 + noteLift(root) + NOTE_GAP, w: rootNo.w, h: rootNo.h });
  }
  let all = boundsOf(root) ?? { x: 0, y: 0, w: 0, h: 0 };
  if (rootCo && opts.structure !== "org-down" && opts.structure !== "tree-right") {
    const wide = rootCo.w > rs.w && all.y < -rs.h / 2 - CALLOUT_GAP;
    const bottom = wide ? all.y : -rs.h / 2;
    const rect = { x: -rootCo.w / 2, y: bottom - CALLOUT_GAP - rootCo.h, w: rootCo.w, h: rootCo.h };
    addCallout(root, rect, "up");
    all = union(all, rect);
  }
  if (rootNo && !vertical) {
    const nx = opts.structure === "mindmap" ? -rootNo.w / 2 : -rs.w / 2;
    const far = rootNo.w > rs.w && all.y + all.h > rs.h / 2 + NOTE_GAP;
    const top = (far ? all.y + all.h : rs.h / 2) + NOTE_GAP;
    const rect = { x: nx, y: top, w: rootNo.w, h: rootNo.h };
    addNote(root, rect, far);
    all = union(all, rect);
  }
  return { placed, boxes, summaries, callouts, notes, bounds: all };
}
function layoutMap(root, measure, opts, measureSummary, measureCallout, measureNote) {
  const floats = root.parent ? [] : visibleChildren(root).filter((c) => c.float);
  if (!floats.length) return layoutTree(root, measure, opts, measureSummary, void 0, measureCallout, measureNote);
  const main = layoutTree(root, measure, opts, measureSummary, new Set(floats), measureCallout, measureNote);
  const floating = new Set(floats);
  const structure = opts.structure === "org-down" || opts.structure === "tree-right" ? opts.structure : "logic-right";
  let bounds = main.bounds;
  for (const f of floats) {
    const sub = layoutTree(f, measure, { ...opts, structure, gapRoot: opts.gapLevel, gapMain: opts.gapSibling }, measureSummary, void 0, measureCallout, measureNote);
    const mirror = opts.structure === "mindmap" && f.float.x < 0;
    const dx = f.float.x;
    const dy = f.float.y;
    const mx = (x2, w) => (mirror ? -(x2 + w) : x2) + dx;
    const flip = (side) => mirror && side === "right" ? "left" : side;
    for (const p of sub.placed.values()) main.placed.set(p.node.id, { ...p, x: mx(p.x, p.w), y: p.y + dy, side: flip(p.side) });
    for (const b2 of sub.boxes) main.boxes.push({ ...b2, x: mx(b2.x, b2.w), y: b2.y + dy, side: flip(b2.side) });
    for (const c of sub.callouts) main.callouts.push({ ...c, x: mx(c.x, c.w), y: c.y + dy });
    for (const c of sub.notes) main.notes.push({ ...c, x: mx(c.x, c.w), y: c.y + dy });
    for (const s of sub.summaries) {
      main.summaries.push({
        ...s,
        side: flip(s.side),
        brace: { ...s.brace, x: mx(s.brace.x, s.brace.w), y: s.brace.y + dy },
        label: s.label && { ...s.label, x: mx(s.label.x, s.label.w), y: s.label.y + dy }
      });
    }
    const b = sub.bounds;
    const fb = { x: mx(b.x, b.w), y: b.y + dy, w: b.w, h: b.h };
    const x = Math.min(bounds.x, fb.x);
    const y = Math.min(bounds.y, fb.y);
    bounds = { x, y, w: Math.max(bounds.x + bounds.w, fb.x + fb.w) - x, h: Math.max(bounds.y + bounds.h, fb.y + fb.h) - y };
  }
  return { ...main, bounds, floating };
}
function edgeGeometry(parent, child) {
  switch (child.side) {
    case "right":
      return { parent, child, x1: parent.x + parent.w, y1: parent.y + parent.h / 2, x2: child.x, y2: child.y + child.h / 2 };
    case "left":
      return { parent, child, x1: parent.x, y1: parent.y + parent.h / 2, x2: child.x + child.w, y2: child.y + child.h / 2 };
    case "down":
      return { parent, child, x1: parent.x + parent.w / 2, y1: parent.y + parent.h + (parent.stem ?? 0), x2: child.x + child.w / 2, y2: child.y };
    case "tree":
      return {
        parent,
        child,
        x1: parent.x + Math.min(TREE_INDENT / 2, parent.w / 2),
        y1: parent.y + parent.h + (parent.stem ?? 0),
        x2: child.x,
        y2: child.y + child.h / 2
      };
  }
}
function edgePath(e, style, radius = 8) {
  if (e.child.side === "tree") return treePath(e, radius);
  if (style === "straight") return `M${r(e.x1)},${r(e.y1)} L${r(e.x2)},${r(e.y2)}`;
  if (e.child.side === "down") return style === "curve" ? curvePathVertical(e) : elbowPathVertical(e, radius);
  return style === "curve" ? curvePath(e) : elbowPath(e, radius);
}
function curvePath(e) {
  const dx = (e.x2 - e.x1) * 0.5;
  return `M${r(e.x1)},${r(e.y1)} C${r(e.x1 + dx)},${r(e.y1)} ${r(e.x2 - dx)},${r(e.y2)} ${r(e.x2)},${r(e.y2)}`;
}
function curvePathVertical(e) {
  const dy = (e.y2 - e.y1) * 0.5;
  return `M${r(e.x1)},${r(e.y1)} C${r(e.x1)},${r(e.y1 + dy)} ${r(e.x2)},${r(e.y2 - dy)} ${r(e.x2)},${r(e.y2)}`;
}
function elbowPath(e, radius = 8) {
  const dir = e.x2 >= e.x1 ? 1 : -1;
  const midX = e.x1 + (e.x2 - e.x1) * 0.5;
  const dy = e.y2 - e.y1;
  if (Math.abs(dy) < 1) return `M${r(e.x1)},${r(e.y1)} L${r(e.x2)},${r(e.y2)}`;
  const rad = Math.min(radius, Math.abs(dy) / 2, Math.abs(e.x2 - e.x1) / 4);
  const sy = dy > 0 ? 1 : -1;
  return [
    `M${r(e.x1)},${r(e.y1)}`,
    `L${r(midX - dir * rad)},${r(e.y1)}`,
    `Q${r(midX)},${r(e.y1)} ${r(midX)},${r(e.y1 + sy * rad)}`,
    `L${r(midX)},${r(e.y2 - sy * rad)}`,
    `Q${r(midX)},${r(e.y2)} ${r(midX + dir * rad)},${r(e.y2)}`,
    `L${r(e.x2)},${r(e.y2)}`
  ].join(" ");
}
function elbowPathVertical(e, radius = 8) {
  const dx = e.x2 - e.x1;
  const midY = e.y1 + (e.y2 - e.y1) * 0.5;
  if (Math.abs(dx) < 1) return `M${r(e.x1)},${r(e.y1)} L${r(e.x2)},${r(e.y2)}`;
  const rad = Math.min(radius, Math.abs(dx) / 2, Math.abs(e.y2 - e.y1) / 4);
  const sx = dx > 0 ? 1 : -1;
  return [
    `M${r(e.x1)},${r(e.y1)}`,
    `L${r(e.x1)},${r(midY - rad)}`,
    `Q${r(e.x1)},${r(midY)} ${r(e.x1 + sx * rad)},${r(midY)}`,
    `L${r(e.x2 - sx * rad)},${r(midY)}`,
    `Q${r(e.x2)},${r(midY)} ${r(e.x2)},${r(midY + rad)}`,
    `L${r(e.x2)},${r(e.y2)}`
  ].join(" ");
}
function treePath(e, radius = 8) {
  const rad = Math.min(radius, Math.max(0, e.y2 - e.y1) / 2, Math.max(0, e.x2 - e.x1) / 2);
  return [`M${r(e.x1)},${r(e.y1)}`, `L${r(e.x1)},${r(e.y2 - rad)}`, `Q${r(e.x1)},${r(e.y2)} ${r(e.x1 + rad)},${r(e.y2)}`, `L${r(e.x2)},${r(e.y2)}`].join(" ");
}
function r(n) {
  return String(Math.round(n * 100) / 100);
}
var REL_GAP = 4;
var ARROW_LEN = 9;
var ARROW_HALF = 4.5;
function defaultRelOffset(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x: 0, y: -60 };
  let nx = -dy / len;
  let ny = dx / len;
  if (ny > 0 || ny === 0 && nx > 0) {
    nx = -nx;
    ny = -ny;
  }
  const amount = Math.min(80, len * 0.25);
  return { x: nx * amount, y: ny * amount };
}
function rectExit(r3, toward) {
  const cx = r3.x + r3.w / 2;
  const cy = r3.y + r3.h / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return { x: cx, y: cy - r3.h / 2 - REL_GAP };
  const hw = r3.w / 2 + REL_GAP;
  const hh = r3.h / 2 + REL_GAP;
  const s = Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity);
  return { x: cx + dx * s, y: cy + dy * s };
}
var r2 = (n) => Math.round(n * 100) / 100;
function relGeometry(a, b, c) {
  const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const off = c ?? defaultRelOffset(ca, cb);
  const top = { x: (ca.x + cb.x) / 2 + off.x, y: (ca.y + cb.y) / 2 + off.y };
  const s = rectExit(a, top);
  const e = rectExit(b, top);
  const q = { x: 2 * top.x - (s.x + e.x) / 2, y: 2 * top.y - (s.y + e.y) / 2 };
  let ux = e.x - q.x;
  let uy = e.y - q.y;
  let ul = Math.hypot(ux, uy);
  if (ul < 1e-6) {
    ux = e.x - s.x;
    uy = e.y - s.y;
    ul = Math.hypot(ux, uy) || 1;
  }
  ux /= ul;
  uy /= ul;
  const base = { x: e.x - ux * ARROW_LEN, y: e.y - uy * ARROW_LEN };
  const end = { x: e.x - ux * (ARROW_LEN - 1), y: e.y - uy * (ARROW_LEN - 1) };
  const d = `M${r2(s.x)},${r2(s.y)} Q${r2(q.x)},${r2(q.y)} ${r2(end.x)},${r2(end.y)}`;
  const arrow = `M${r2(e.x)},${r2(e.y)} L${r2(base.x - uy * ARROW_HALF)},${r2(base.y + ux * ARROW_HALF)} L${r2(base.x + uy * ARROW_HALF)},${r2(base.y - ux * ARROW_HALF)} Z`;
  return { d, arrow, top, c: off };
}

// src/history.ts
var History = class {
  constructor(limit = 200) {
    this.limit = limit;
    this.past = [];
    this.future = [];
  }
  push(state) {
    this.past.push(state);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }
  undo(current2) {
    const prev = this.past.pop();
    if (prev === void 0) return null;
    this.future.push(current2);
    return prev;
  }
  redo(current2) {
    const next = this.future.pop();
    if (next === void 0) return null;
    this.past.push(current2);
    return next;
  }
  reset() {
    this.past = [];
    this.future = [];
  }
};

// src/inline-editor.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
var import_commands = require("@codemirror/commands");

// src/inline.ts
var ANSWER_MARKER = "\u{1F648}";
var MARKER_GROUPS = [
  { get name() {
    return t("marker.priority");
  }, emojis: ["1\uFE0F\u20E3", "2\uFE0F\u20E3", "3\uFE0F\u20E3", "4\uFE0F\u20E3", "5\uFE0F\u20E3"], exclusive: true },
  { get name() {
    return t("marker.progress");
  }, emojis: ["\u23F3", "\u2705", "\u274C"], exclusive: true },
  { get name() {
    return t("marker.flags");
  }, emojis: ["\u{1F6A9}", "\u{1F7E7}", "\u{1F7E8}", "\u{1F7E9}", "\u{1F7E6}", "\u{1F7EA}"], exclusive: false },
  { get name() {
    return t("marker.symbols");
  }, emojis: ["\u2B50", "\u2757", "\u2753", "\u{1F4A1}", "\u26A0\uFE0F", "\u{1F525}", "\u2764\uFE0F", "\u{1F4CC}"], exclusive: false },
  { get name() {
    return t("marker.recite");
  }, emojis: [ANSWER_MARKER], exclusive: false }
];
var BUILTIN_GROUPS = MARKER_GROUPS.length;
var ALL_MARKERS = MARKER_GROUPS.flatMap((g) => g.emojis);
function parseCustomMarkers(input) {
  const Segmenter = Intl.Segmenter;
  const parts = Segmenter ? [...new Segmenter(void 0, { granularity: "grapheme" }).segment(input)].map((x) => x.segment) : input.split(/\s+/);
  const out = [];
  for (const segment of parts) {
    if (/^[\s,，、]+$/.test(segment)) continue;
    const emoji = /\p{Extended_Pictographic}|\u20e3/u.test(segment);
    const symbol = /^[\p{S}\p{P}]+$/u.test(segment) && ![...segment].some((ch) => ch.charCodeAt(0) < 128);
    if ((emoji || symbol) && !out.includes(segment)) out.push(segment);
  }
  return out;
}
function setCustomMarkers(emojis, exclusive) {
  MARKER_GROUPS.splice(BUILTIN_GROUPS);
  const builtin = new Set(MARKER_GROUPS.flatMap((g) => g.emojis));
  const list = emojis.filter((e) => !builtin.has(e));
  if (list.length) MARKER_GROUPS.push({ get name() {
    return t("marker.custom");
  }, emojis: list, exclusive });
  ALL_MARKERS = MARKER_GROUPS.flatMap((g) => g.emojis);
}
function splitMarkers(text) {
  const markers = [];
  let rest = text;
  for (; ; ) {
    const hit = ALL_MARKERS.find((m) => rest.startsWith(m));
    if (!hit) break;
    markers.push(hit);
    rest = rest.slice(hit.length).replace(/^\s+/, "");
  }
  return { markers, rest };
}
function toggleMarker(text, emoji) {
  const { markers, rest } = splitMarkers(text);
  const group = MARKER_GROUPS.find((g) => g.emojis.includes(emoji));
  let next;
  if (markers.includes(emoji)) next = markers.filter((m) => m !== emoji);
  else if (group?.exclusive) next = [...markers.filter((m) => !group.emojis.includes(m)), emoji];
  else next = [...markers, emoji];
  next.sort((a, b) => ALL_MARKERS.indexOf(a) - ALL_MARKERS.indexOf(b));
  return [...next, rest].filter(Boolean).join(" ");
}
function isAnswer(text) {
  return splitMarkers(text).markers.includes(ANSWER_MARKER);
}
var TASK_RE = /^\[( |x|X)\]\s+/;
function toggleTask(text, mode = "check") {
  const { markers, rest } = splitMarkers(text);
  const m = TASK_RE.exec(rest);
  let body;
  if (!m) body = `[ ] ${rest}`;
  else if (mode === "add-remove") body = rest.slice(m[0].length);
  else body = `${m[1] === " " ? "[x]" : "[ ]"} ${rest.slice(m[0].length)}`;
  return [...markers, body].join(" ");
}
function taskState(text) {
  const m = TASK_RE.exec(splitMarkers(text).rest);
  return m ? m[1] === " " ? "todo" : "done" : null;
}
var WIKILINK_ONLY = /^\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*$/;
function wikilinkOf(text) {
  const m = WIKILINK_ONLY.exec(text);
  return m ? { target: m[1].trim(), alias: m[2]?.trim() } : null;
}
var URL_STOP = String.raw`\s<>\]"'\x60。，、；：！？…「」『』【】〈〉《》（）“”‘’`;
var BARE_URL = String.raw`(https?:\/\/[^${URL_STOP}]*[^${URL_STOP},.;:!?])`;
var IFRAME = String.raw`<iframe\s([^>]*?)\/?>(?:\s*<\/iframe>)?`;
var TOKEN_RE = new RegExp(
  String.raw`!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]` + String.raw`|!\[([^\]]*)\]\(([^)\s]+)\)` + // $公式$ 和 $$公式$$ 共用一个分组；$$ 的按 \displaystyle 排（节点里不另起一块，只是大一号）
  String.raw`|\$\$?(?!\s)([^$\n]+?)(?<!\s)\$\$?(?!\d)` + String.raw`|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]` + String.raw`|\[([^\]]+)\]\(([^)\s]+)\)` + String.raw`|\*\*(.+?)\*\*|__(.+?)__` + String.raw`|\x60([^\x60]+)\x60` + String.raw`|~~(.+?)~~|==(.+?)==` + String.raw`|(?<![\w*])\*([^*\s][^*]*?)\*(?![\w*])` + String.raw`|(?<![\w_])_([^_\s][^_]*?)_(?![\w_])` + String.raw`|(?<![\w#&])#([\p{L}\p{N}_\/-]*[\p{L}_\/-][\p{L}\p{N}_\/-]*)` + `|${BARE_URL}|${IFRAME}` + // 反斜杠转义：\<td\>、\*、\[ 之类只显示后面那个标点。反斜杠在被转义的符号前面，
  // 最左优先保证它先于以那个符号开头的标记被匹配到
  String.raw`|\\([!-/:-@[-\x60{-~])` + // 局部颜色：<span style="color:…">文字</span>、<mark style="background:…">文字</mark>，里面还能有别的格式
  `|${COLOR_OPEN_SRC}(.+?)</span>|${BG_OPEN_SRC}(.+?)</mark>` + // 不带颜色的 <mark>文字</mark>：和 ==高亮== 一样
  String.raw`|<mark>(.+?)</mark>`,
  "gu"
);
var BR_RE = /<br\s*\/?>/i;
function renderInline(el, text, opts = {}) {
  el.textContent = "";
  const segments = text.split(BR_RE);
  segments.forEach((seg, i) => {
    if (i > 0) el.appendChild(createEl("br"));
    renderSegment(el, seg, opts);
  });
}
function renderSegment(el, text, opts, nested = false) {
  let rest = text;
  if (!nested && el.childElementCount === 0) {
    const { markers, rest: afterMarkers } = splitMarkers(rest);
    if (markers.length) {
      const span = createSpan();
      span.className = "mm-markers";
      span.textContent = markers.join(" ");
      el.appendChild(span);
      rest = afterMarkers;
    }
  }
  const task = nested ? null : /^\[( |x|X)\]\s+/.exec(rest);
  if (task) {
    const box = createSpan();
    box.className = "mm-task" + (task[1] === " " ? "" : " is-done");
    box.title = t("inline.toggleTask");
    box.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    box.addEventListener("click", (ev) => {
      ev.stopPropagation();
      opts.onTaskToggle?.(ev);
    });
    el.appendChild(box);
    rest = rest.slice(task[0].length);
  }
  let last = 0;
  for (const m of rest.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) el.appendChild(document.createTextNode(rest.slice(last, idx)));
    last = idx + m[0].length;
    if (m[1] !== void 0) {
      el.appendChild(image(m[1], m[2], m[1], opts));
    } else if (m[3] !== void 0) {
      const [alt, param] = splitAltParam(m[3]);
      el.appendChild(image(m[4], param, alt, opts));
    } else if (m[5] !== void 0) {
      el.appendChild(math(m[0].startsWith("$$") && m[0].endsWith("$$") ? `\\displaystyle ${m[5]}` : m[5], opts));
    } else if (m[6] !== void 0) {
      el.appendChild(link(m[7] ?? m[6], m[6], true, opts));
    } else if (m[8] !== void 0) {
      el.appendChild(link(m[8], m[9], false, opts));
    } else if (m[10] !== void 0 || m[11] !== void 0) {
      el.appendChild(nest("strong", m[10] ?? m[11], opts));
    } else if (m[12] !== void 0) {
      el.appendChild(wrap("code", m[12]));
    } else if (m[13] !== void 0) {
      el.appendChild(nest("del", m[13], opts));
    } else if (m[14] !== void 0) {
      const hc = highlightColor(m[14]);
      const e = nest("mark", hc ? m[14].slice(hc.length) : m[14], opts);
      if (hc) e.dataset.highlight = hc.color;
      el.appendChild(e);
    } else if (m[25] !== void 0) {
      el.appendChild(nest("mark", m[25], opts));
    } else if (m[15] !== void 0 || m[16] !== void 0) {
      el.appendChild(nest("em", m[15] ?? m[16], opts));
    } else if (m[17] !== void 0) {
      el.appendChild(tag(m[17], opts));
    } else if (m[18] !== void 0) {
      el.appendChild(link(m[18], m[18], false, opts));
    } else if (m[19] !== void 0) {
      el.appendChild(frame(m[19], m[0], opts));
    } else if (m[20] !== void 0) {
      el.appendChild(document.createTextNode(m[20]));
    } else if (m[21] !== void 0 || m[23] !== void 0) {
      const e = createEl(m[21] !== void 0 ? "span" : "mark");
      if (m[21] !== void 0) e.style.color = m[21];
      else e.style.background = m[23];
      e.classList.add(m[21] !== void 0 ? "mm-color" : "mm-bg");
      renderSegment(e, m[22] ?? m[24], opts, true);
      el.appendChild(e);
    }
  }
  if (last < rest.length) el.appendChild(document.createTextNode(rest.slice(last)));
}
function math(tex, opts) {
  const rendered = opts.renderMath?.(tex);
  if (rendered) {
    rendered.classList.add("mm-math");
    return rendered;
  }
  const code = wrap("code", `$${tex}$`);
  code.className = "mm-math-fallback";
  return code;
}
var IMAGE_MIN_WIDTH = 40;
var IMAGE_MAX_WIDTH = 800;
function splitAltParam(alt) {
  const i = alt.lastIndexOf("|");
  return i >= 0 ? [alt.slice(0, i), alt.slice(i + 1)] : [alt, void 0];
}
var IMG_WIKI_RE = /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
var IMG_MD_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/;
function setImageWidth(text, width) {
  const w = width === null ? null : Math.max(1, Math.round(width));
  const wiki = IMG_WIKI_RE.exec(text);
  const md = IMG_MD_RE.exec(text);
  const first = wiki && md ? wiki.index <= md.index ? "wiki" : "md" : wiki ? "wiki" : md ? "md" : null;
  if (first === "wiki" && wiki) {
    const segs = (wiki[2] ?? "").split("|");
    if (segs.length && /^\d+$/.test(segs[segs.length - 1].trim())) segs.pop();
    const keep = segs.join("|") || void 0;
    const parts = [wiki[1], ...keep ? [keep] : [], ...w !== null ? [String(w)] : []];
    return text.slice(0, wiki.index) + `![[${parts.join("|")}]]` + text.slice(wiki.index + wiki[0].length);
  }
  if (first === "md" && md) {
    const [alt, param] = splitAltParam(md[1]);
    const keepAlt = param !== void 0 && !/^\d+$/.test(param.trim()) ? md[1] : alt;
    const newAlt = w !== null ? `${keepAlt}|${w}` : keepAlt;
    return text.slice(0, md.index) + `![${newAlt}](${md[2]})` + text.slice(md.index + md[0].length);
  }
  return text;
}
function setFrameSize(text, size) {
  const m = FRAME_TAG_RE.exec(text);
  if (!m) return text;
  const w = size ? Math.max(FRAME_MIN, Math.min(FRAME_MAX, Math.round(size.w))) : FRAME_DEFAULT_W;
  const h = size ? Math.max(FRAME_MIN, Math.min(FRAME_MAX, Math.round(size.h))) : FRAME_DEFAULT_H;
  let attrs = m[1].replace(/\s*(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/gi, "");
  attrs = `width="${w}" height="${h}"${attrs.startsWith(" ") ? "" : " "}${attrs}`.trimEnd();
  return text.slice(0, m.index) + `<iframe ${attrs}>${m[2] ?? ""}` + text.slice(m.index + m[0].length);
}
var FRAME_TAG_RE = /<iframe\s([^>]*?)\/?>(\s*<\/iframe>)?/i;
var FRAME_MIN = 80;
var FRAME_MAX = 1200;
var FRAME_DEFAULT_W = 560;
var FRAME_DEFAULT_H = 315;
var ATTR_RE = /([A-Za-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
function parseAttrs(raw) {
  const out = /* @__PURE__ */ new Map();
  for (let m = ATTR_RE.exec(raw); m; m = ATTR_RE.exec(raw)) {
    out.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? "");
  }
  ATTR_RE.lastIndex = 0;
  return out;
}
function frameSize(v, fallback) {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(FRAME_MIN, Math.min(FRAME_MAX, n));
}
function noAutoplay(src) {
  if (/[?&]autoplay=/i.test(src)) return src;
  return src + (src.includes("?") ? "&" : "?") + "autoplay=0";
}
function frame(attrsRaw, original, opts) {
  const attrs = parseAttrs(attrsRaw);
  const src = attrs.get("src") ?? "";
  if (!/^https?:\/\//i.test(src)) return wrap("span", original);
  const w = frameSize(attrs.get("width"), FRAME_DEFAULT_W);
  const h = frameSize(attrs.get("height"), FRAME_DEFAULT_H);
  const finalSrc = noAutoplay(src);
  const existing = opts.reuseFrame?.(finalSrc);
  const f = existing ?? createEl("iframe");
  f.className = "mm-frame";
  f.setCssStyles({ width: "", height: "" });
  f.width = String(w);
  f.height = String(h);
  const title = attrs.get("title");
  if (title) f.title = title;
  if (attrs.has("allowfullscreen")) f.allowFullscreen = true;
  if (attrs.has("allow")) f.allow = attrs.get("allow");
  if (!existing) f.src = finalSrc;
  const box = createSpan();
  box.className = "mm-frame-box";
  const shield = createSpan();
  shield.className = "mm-frame-shield";
  const activate = createEl("button");
  activate.type = "button";
  activate.className = "mm-frame-activate";
  activate.textContent = t("inline.activate");
  shield.append(activate);
  box.append(f, shield);
  return box;
}
function image(link2, param, alt, opts) {
  if (isPdfCrop(link2)) return pdfCrop(link2, param, opts);
  const src = opts.resolveImage ? opts.resolveImage(link2) : /^https?:\/\//.test(link2) ? link2 : null;
  if (!src) return wrap("span", alt || link2);
  const img = createEl("img");
  img.className = "mm-img";
  img.src = src;
  img.alt = alt;
  img.draggable = false;
  const width = param && /^\d+$/.test(param.trim()) ? Number(param) : null;
  if (width) {
    img.style.width = `${Math.max(IMAGE_MIN_WIDTH, Math.min(IMAGE_MAX_WIDTH, width))}px`;
    img.classList.add("has-size");
  }
  img.addEventListener("load", () => opts.onImageLoad?.());
  img.addEventListener("error", () => {
    img.replaceWith(wrap("span", alt || link2));
    opts.onImageLoad?.();
  });
  return img;
}
function isPdfCrop(link2) {
  return /\.pdf#/i.test(link2) && /[#&]rect=/i.test(link2);
}
function pdfCrop(target, param, opts) {
  const parts = (param ?? "").split("|");
  const last = parts[parts.length - 1].trim();
  const width = /^\d+$/.test(last) ? Number(last) : null;
  const label = parts.filter((p, i) => p.trim() && !(i === parts.length - 1 && width !== null)).join("|");
  const box = createSpan();
  box.className = "mm-pdf-crop";
  const ok = opts.renderPdfCrop?.(target, box, (img) => {
    img.classList.add("mm-img");
    img.draggable = false;
    if (width) {
      img.style.width = `${Math.max(IMAGE_MIN_WIDTH, Math.min(IMAGE_MAX_WIDTH, width))}px`;
      img.classList.add("has-size");
    }
    opts.onImageLoad?.();
  });
  if (ok) {
    const jump = createEl("button", { cls: "mm-pdf-jump" });
    jump.type = "button";
    jump.textContent = "\u2197";
    jump.setAttribute("aria-label", t("canvas.jumpToPdf"));
    jump.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    jump.addEventListener("dblclick", (ev) => ev.stopPropagation());
    jump.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      opts.onLink?.(target, true, ev);
    });
    box.append(jump);
    return box;
  }
  const file = target.split("#")[0].split("/").pop() ?? target;
  const page = /[#&]page=(\d+)/.exec(target)?.[1];
  return link(label || (page ? `${file}, p.${page}` : file), target.replace(/&rect=[^&]*/i, ""), true, opts);
}
function tag(name, opts) {
  const a = createEl("a");
  a.className = "tag mm-tag";
  a.textContent = `#${name}`;
  a.href = "#";
  a.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  a.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    opts.onTag?.(`#${name}`, ev);
  });
  return a;
}
function nest(tag2, text, opts) {
  const e = createEl(tag2);
  renderSegment(e, text, opts, true);
  return e;
}
function wrap(tag2, text) {
  const e = createEl(tag2);
  e.textContent = text;
  return e;
}
function link(label, href, internal, opts) {
  const a = createEl("a");
  a.textContent = label;
  a.className = internal ? "internal-link mm-link" : "external-link mm-link";
  a.setAttribute("data-href", href);
  a.href = internal ? "#" : href;
  if (!internal) {
    a.target = "_blank";
    a.rel = "noopener";
  }
  a.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    opts.onLink?.(href, internal, ev);
  });
  if (internal && opts.onHover) a.addEventListener("mouseover", (ev) => opts.onHover?.(href, ev, a));
  return a;
}
function toEditableText(text) {
  return text.replace(/<br\s*\/?>/gi, "\n");
}
function fromEditableText(text) {
  return text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean).join("<br>");
}
function plainText(text) {
  return text.replace(/<br\s*\/?>/gi, " ").replace(/<\/?(?:span|mark)\b[^>]*>/gi, "").replace(/!\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1").replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(
    /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|~~(.+?)~~|==(.+?)==/g,
    (_, a, b, c, d, e) => a ?? b ?? c ?? d ?? (e !== void 0 ? e.slice(highlightColor(e)?.length ?? 0) : "")
  ).replace(/\\([!-/:-@[-`{-~])/g, "$1");
}

// src/live-preview.ts
var GROUPS = [
  { group: 10, kind: "strong", close: 2, nested: true },
  { group: 11, kind: "strong", close: 2, nested: true },
  { group: 12, kind: "code", close: 1, nested: false },
  { group: 13, kind: "del", close: 2, nested: true },
  { group: 14, kind: "mark", close: 2, nested: true },
  { group: 15, kind: "em", close: 1, nested: true },
  { group: 16, kind: "em", close: 1, nested: true },
  { group: 22, kind: "color", close: "</span>".length, nested: true, colorGroup: 21, html: true },
  { group: 24, kind: "bg", close: "</mark>".length, nested: true, colorGroup: 23, html: true },
  { group: 25, kind: "mark", close: "</mark>".length, nested: true, html: true }
];
function formatSpans(text) {
  const out = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    scan(line, offset, out);
    offset += line.length + 1;
  }
  return out;
}
function scan(text, offset, out) {
  for (const m of text.matchAll(TOKEN_RE)) {
    const g = GROUPS.find((x) => m[x.group] !== void 0);
    if (!g) continue;
    const hc = g.group === 14 ? highlightColor(m[g.group]) : null;
    const inner = hc ? m[g.group].slice(hc.length) : m[g.group];
    const from = offset + (m.index ?? 0);
    const to = from + m[0].length;
    const innerTo = to - g.close;
    const innerFrom = innerTo - inner.length;
    out.push({
      kind: g.kind,
      from,
      to,
      innerFrom,
      innerTo,
      ...g.colorGroup ? { color: m[g.colorGroup] } : {},
      ...hc ? { highlight: hc.color } : {},
      ...g.html ? { html: true } : {}
    });
    if (g.nested) scan(inner, innerFrom, out);
  }
}
function revealed(span, ranges) {
  if (span.html) return false;
  const inside = (p) => p >= span.from && p <= span.to;
  return ranges.some((r3) => r3.from === r3.to ? inside(r3.from) : !(r3.from <= span.from && r3.to >= span.to) && (inside(r3.from) || inside(r3.to)));
}
function guardHiddenMarks(text, hidden, edits, backward, prevBreak, nextBreak) {
  const marks = (s) => [
    [s.from, s.innerFrom],
    [s.innerTo, s.to]
  ];
  const hits = (a, b) => hidden.some((s) => marks(s).some(([x, y]) => y > x && a < y && x < b && !(a <= s.from && b >= s.to)));
  const empties = (e) => !e.insert && hidden.some((s) => s.innerTo > s.innerFrom && e.from <= s.innerFrom && e.to >= s.innerTo && !(e.from <= s.from && e.to >= s.to));
  const needs = (e) => e.to > e.from && (hits(e.from, e.to) || empties(e));
  if (!edits.some(needs)) return null;
  const covered = (pieces, a, b) => {
    let p = a;
    for (const [x, y] of pieces) if (x <= p && y > p) p = y;
    return p >= b;
  };
  const merge = (pieces) => {
    pieces.sort((x, y) => x[0] - y[0]);
    const out2 = [];
    for (const [a, b] of pieces) {
      const last = out2[out2.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else if (b > a) out2.push([a, b]);
    }
    return out2;
  };
  const out = [];
  for (const e of edits) {
    if (!needs(e)) {
      out.push(e);
      continue;
    }
    const keep = hidden.filter((s) => !(e.from <= s.from && e.to >= s.to)).flatMap(marks);
    let pieces = [[e.from, e.to]];
    for (const [x, y] of keep) {
      if (y <= x) continue;
      pieces = pieces.flatMap(
        ([a, b]) => b <= x || a >= y ? [[a, b]] : [
          [a, x],
          [y, b]
        ].filter(([p, q]) => q > p)
      );
    }
    if (!pieces.length && !e.insert && backward !== null) {
      const all = hidden.flatMap(marks).filter(([x, y]) => y > x);
      if (backward) {
        let p = e.from;
        for (let m = all.find(([, y]) => y === p); m; m = all.find(([, y]) => y === p)) p = m[0];
        if (p > 0) pieces = [[prevBreak(p), p]];
      } else {
        let p = e.to;
        for (let m = all.find(([x]) => x === p); m; m = all.find(([x]) => x === p)) p = m[1];
        if (p < text.length) pieces = [[p, nextBreak(p)]];
      }
    }
    for (let grew = !e.insert; grew; ) {
      grew = false;
      pieces = merge(pieces);
      for (const s of hidden) {
        if (covered(pieces, s.from, s.to)) continue;
        if (s.innerTo > s.innerFrom && covered(pieces, s.innerFrom, s.innerTo)) {
          pieces.push([s.from, s.to]);
          grew = true;
        }
      }
    }
    pieces = merge(pieces);
    if (!pieces.length) {
      if (e.insert) out.push({ from: e.from, to: e.from, insert: e.insert });
      continue;
    }
    pieces.forEach(([a, b], i) => out.push({ from: a, to: b, insert: i === 0 ? e.insert : "" }));
  }
  return out;
}

// src/inline-editor.ts
var hideAll = import_state.Facet.define({ combine: (v) => v.some(Boolean) });
function hiddenSpans(state) {
  const all = state.facet(hideAll);
  return formatSpans(state.doc.toString()).filter((s) => all || !revealed(s, state.selection.ranges));
}
var keepMarksPaired = import_state.EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged || !(tr.isUserEvent("delete") || tr.isUserEvent("input.type") || tr.isUserEvent("input.paste"))) return tr;
  const st = tr.startState;
  if (st.selection.ranges.length > 1) return tr;
  const hidden = hiddenSpans(st);
  if (!hidden.length) return tr;
  const edits = [];
  tr.changes.iterChanges((from, to, _a, _b, ins) => edits.push({ from, to, insert: ins.toString() }));
  const text = st.doc.toString();
  const backward = tr.isUserEvent("delete.backward") ? true : tr.isUserEvent("delete.forward") ? false : null;
  const fixed = guardHiddenMarks(
    text,
    hidden,
    edits,
    backward,
    (p) => (0, import_state.findClusterBreak)(text, p, false),
    (p) => (0, import_state.findClusterBreak)(text, p, true)
  );
  if (!fixed) return tr;
  if (!fixed.length) return [];
  const changes = st.changes(fixed);
  const first = fixed[0];
  return {
    changes,
    selection: import_state.EditorSelection.cursor(changes.mapPos(first.from, -1) + first.insert.length),
    userEvent: tr.annotation(import_state.Transaction.userEvent),
    scrollIntoView: tr.scrollIntoView
  };
});
var HIDE = import_view.Decoration.replace({});
var SYNTAX = import_view.Decoration.mark({ class: "mm-ed-syntax" });
var KIND_MARKS = {
  strong: import_view.Decoration.mark({ class: "mm-ed-strong" }),
  em: import_view.Decoration.mark({ class: "mm-ed-em" }),
  mark: import_view.Decoration.mark({ class: "mm-ed-mark" }),
  del: import_view.Decoration.mark({ class: "mm-ed-del" }),
  code: import_view.Decoration.mark({ class: "mm-ed-code" })
};
function contentMark(span) {
  if (span.kind === "color") return import_view.Decoration.mark({ attributes: { style: `color: ${span.color}` } });
  if (span.highlight) return import_view.Decoration.mark({ class: "mm-ed-mark", attributes: { "data-highlight": span.highlight } });
  if (span.kind === "bg") return import_view.Decoration.mark({ class: "mm-ed-mark", attributes: { style: `background: ${span.color}` } });
  return KIND_MARKS[span.kind];
}
function build(state) {
  const deco = [];
  const atomic = [];
  const all = state.facet(hideAll);
  for (const span of formatSpans(state.doc.toString())) {
    deco.push(contentMark(span).range(span.innerFrom, span.innerTo));
    if (!all && revealed(span, state.selection.ranges)) {
      deco.push(SYNTAX.range(span.from, span.innerFrom), SYNTAX.range(span.innerTo, span.to));
    } else {
      const marks = [HIDE.range(span.from, span.innerFrom), HIDE.range(span.innerTo, span.to)];
      deco.push(...marks);
      atomic.push(...marks);
    }
  }
  return { deco: import_view.Decoration.set(deco, true), atomic: import_view.Decoration.set(atomic, true) };
}
var livePreview = import_view.ViewPlugin.fromClass(
  class {
    constructor(view) {
      ({ deco: this.deco, atomic: this.atomic } = build(view.state));
    }
    update(update) {
      if (update.docChanged || update.selectionSet) ({ deco: this.deco, atomic: this.atomic } = build(update.state));
    }
  },
  {
    decorations: (v) => v.deco,
    provide: (plugin) => import_view.EditorView.atomicRanges.of((view) => view.plugin(plugin)?.atomic ?? import_view.Decoration.none)
  }
);
var InlineEditor = class {
  constructor(host, opts) {
    this.host = host;
    this.destroyed = false;
    const { text } = opts;
    this.linkTitle = opts.linkTitle;
    const later = (fn) => fn && queueMicrotask(() => !this.destroyed && fn());
    host.replaceChildren();
    host.classList.add("mm-has-editor");
    this.view = new import_view.EditorView({
      parent: host,
      // 独立窗口里的画布：编辑器要挂在那个窗口的 document 上
      root: host.ownerDocument,
      state: import_state.EditorState.create({
        doc: text,
        selection: opts.selectAll ? import_state.EditorSelection.single(0, text.length) : import_state.EditorSelection.cursor(text.length),
        extensions: [
          // 宿主的按键（回车提交、Esc、Tab、链接补全的上下键……）排在编辑器自己的按键前面
          import_state.Prec.highest(
            import_view.EditorView.domEventHandlers({
              keydown: (ev) => !!opts.onKey?.(ev),
              paste: (ev) => {
                if (opts.onPaste?.(ev) || this.pasteLink(ev)) {
                  ev.preventDefault();
                  return true;
                }
                return false;
              }
            })
          ),
          import_view.EditorView.inputHandler.of((_view, from, to, insert) => !!opts.onInput?.(from, to, insert)),
          (0, import_commands.history)(),
          // 回车归宿主（提交）；能换行的用 Shift+Enter
          import_view.keymap.of([...opts.multiline ? [{ key: "Shift-Enter", run: import_commands.insertNewline }] : [], ...import_commands.historyKeymap, ...import_commands.defaultKeymap.filter((b) => b.key !== "Enter")]),
          import_view.EditorView.lineWrapping,
          livePreview,
          hideAll.of(!!opts.hideSyntax),
          keepMarksPaired,
          ...opts.placeholder ? [(0, import_view.placeholder)(opts.placeholder)] : [],
          import_view.EditorView.updateListener.of((update) => {
            if (update.docChanged) later(opts.onChange);
            if (update.docChanged || update.selectionSet) later(opts.onSelect);
          }),
          import_view.EditorView.domEventHandlers({
            // 组字中途不处理（Windows 输入法打「【」也走组字，中途把【【换成 [[ 会被输入法再补一个【），结束时补一次
            compositionend: () => {
              later(opts.onChange);
              return false;
            },
            blur: () => {
              queueMicrotask(() => {
                const doc = host.ownerDocument;
                if (this.destroyed) return;
                if (!doc.hasFocus() || !host.contains(doc.activeElement)) opts.onBlur?.();
              });
              return false;
            }
          })
        ]
      })
    });
    this.view.focus();
  }
  get text() {
    return this.view.state.doc.toString();
  }
  /** 粘贴网址或本地路径：选中了文字就包成链接；没选中、能抓标题的先照常粘上，标题到了再换。处理了返回 true */
  pasteLink(ev) {
    const clip = ev.clipboardData?.getData("text/plain") ?? "";
    const view = this.view;
    const { from, to } = view.state.selection.main;
    if (from !== to) {
      const link2 = pastedLink(view.state.sliceDoc(from, to), clip);
      if (!link2) return false;
      view.dispatch({ changes: { from, to, insert: link2 }, selection: { anchor: from + link2.length }, userEvent: "input.paste" });
      return true;
    }
    if (!isWebUrl(clip)) return false;
    const url = clip.trim();
    const pending = this.linkTitle?.(url);
    if (!pending) return false;
    view.dispatch({ changes: { from, insert: url }, selection: { anchor: from + url.length }, userEvent: "input.paste" });
    void pending.then((title) => {
      if (!title || this.destroyed) return;
      const doc = this.view.state.doc.toString();
      const at = doc.slice(from, from + url.length) === url ? from : doc.indexOf(url);
      if (at < 0 || at !== from && doc.indexOf(url, at + 1) >= 0) return;
      const link2 = `[${title}](${linkDestination(url) ?? url})`;
      const sel = this.view.state.selection.main;
      const end = at + url.length;
      const shift = (p) => p >= end ? p + link2.length - url.length : p;
      this.view.dispatch({
        changes: { from: at, to: end, insert: link2 },
        selection: { anchor: shift(sel.anchor), head: shift(sel.head) },
        userEvent: "input.paste"
      });
    });
    return true;
  }
  /** 拿去保存的文字：颜色标签编辑时藏着，把彩色字整个删掉会留下看不见的空标签，这里去掉 */
  get savedText() {
    return dropEmptyColors(this.text);
  }
  /** 主选区 */
  get selection() {
    const { from, to } = this.view.state.selection.main;
    return { from, to };
  }
  /**
   * 主选区去掉两头藏起来的标记符：用户看见选中了哪几个字，就是哪几个字。
   * 从末尾往回选很容易带上看不见的 </span> 或 **，拿去上格式会把标签弄交错
   */
  get visibleSelection() {
    let { from, to } = this.selection;
    const hidden = this.view.plugin(livePreview)?.atomic;
    if (from === to || !hidden) return { from, to };
    for (let moved = true; moved && from < to; ) {
      moved = false;
      hidden.between(from, to, (a, b) => {
        if (a === from && b <= to) {
          from = b;
          moved = true;
          return false;
        }
        return void 0;
      });
    }
    for (let moved = true; moved && from < to; ) {
      moved = false;
      hidden.between(from, to, (a, b) => {
        if (b === to && a >= from) {
          to = a;
          moved = true;
          return false;
        }
        return void 0;
      });
    }
    return { from, to };
  }
  get composing() {
    return this.view.composing;
  }
  select(from, to = from) {
    this.view.dispatch({ selection: import_state.EditorSelection.single(from, to) });
  }
  /** 把 [from, to) 换成 insert，换完选中 [selFrom, selTo)；进撤销历史，⌘Z 能撤回 */
  replace(from, to, insert, selFrom, selTo = selFrom) {
    this.view.dispatch({
      changes: { from, to, insert },
      selection: import_state.EditorSelection.single(selFrom, selTo),
      userEvent: "input",
      scrollIntoView: false
    });
  }
  /**
   * 整段换成 next，换完选中 [selFrom, selTo)。只替换前后不同的那一段：撤销粒度对，没动到的装饰也不用重建
   */
  setText(next, selFrom, selTo = selFrom) {
    const cur = this.text;
    let start = 0;
    while (start < cur.length && start < next.length && cur[start] === next[start]) start++;
    let end = 0;
    while (end < cur.length - start && end < next.length - start && cur[cur.length - 1 - end] === next[next.length - 1 - end]) end++;
    this.replace(start, cur.length - end, next.slice(start, next.length - end), selFrom, selTo);
  }
  /** 某个位置在屏幕上的矩形（跟着光标弹补全列表、格式栏用） */
  coordsAt(pos) {
    return this.view.coordsAtPos(pos);
  }
  /** 选中文字在屏幕上的范围；没选或编辑框没焦点时为 null */
  selectionRect() {
    const { from, to, empty: empty2 } = this.view.state.selection.main;
    if (empty2 || !this.view.hasFocus) return null;
    const a = this.view.coordsAtPos(from, 1);
    const b = this.view.coordsAtPos(to, -1);
    if (!a || !b) return null;
    const left = Math.min(a.left, b.left);
    const right = Math.max(a.right, b.right);
    return { left, right, top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom), width: right - left };
  }
  focus() {
    this.view.focus();
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.view.destroy();
    this.host.classList.remove("mm-has-editor");
  }
};

// src/custom-theme.ts
var CUSTOM_PREFIX = "custom-";
var PREVIEW_ID = "custom-preview";
var SPACING_LAYOUT = {
  compact: { gapRoot: 72, gapLevel: 26, gapSibling: 8, gapMain: 26 },
  normal: { gapRoot: 96, gapLevel: 36, gapSibling: 12, gapMain: 40 },
  loose: { gapRoot: 120, gapLevel: 50, gapSibling: 18, gapMain: 56 }
};
var registry = [];
var preview = null;
function setCustomThemes(list) {
  registry = list;
}
function getCustomThemes() {
  return registry;
}
function setPreviewTheme(theme) {
  preview = theme ? { ...theme, id: PREVIEW_ID } : null;
}
function getCustomTheme(id) {
  if (id === PREVIEW_ID) return preview ?? void 0;
  return registry.find((t3) => t3.id === id);
}
function normalizeCustomTheme(theme) {
  const tiers = theme.tiers.map((t3) => {
    const { width: legacy, ...rest } = t3;
    return {
      ...rest,
      maxWidth: rest.maxWidth ?? legacy ?? null,
      align: rest.align ?? !!legacy
    };
  });
  return { ...theme, tiers };
}
function alignedTiers(themeId) {
  const th = getCustomTheme(themeId);
  if (!th || !th.tiers.some((t3) => t3.align)) return null;
  return th.tiers.map((t3) => t3.align);
}
function newCustomThemeId() {
  return CUSTOM_PREFIX + Math.random().toString(36).slice(2, 8);
}
function parseColor(c) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, (x) => x + x) : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c.trim());
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}
function toHex(c) {
  const v = parseColor(c);
  return v ? "#" + v.map((x) => x.toString(16).padStart(2, "0")).join("") : c;
}
function rgbToHsl([r3, g, b]) {
  r3 /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r3, g, b);
  const min = Math.min(r3, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r3 ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r3) / d + 2 : (r3 - g) / d + 4;
  return [h * 60, s, l];
}
function hsl(h, s, l) {
  return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}
function darkVariant(c, role) {
  const v = parseColor(c);
  if (!v) return c;
  const [h, s, l] = rgbToHsl(v);
  if (role === "fill") return l > 0.55 ? hsl(h, s * 0.45, 0.16 + (1 - l) * 0.35) : c;
  if (role === "text") return l < 0.5 ? hsl(h, Math.min(s, 0.25), 0.88) : c;
  return l < 0.45 ? hsl(h, s * 0.7, 0.68) : c;
}
function tierRules(sel, t3, depth, theme, dark) {
  const col = (c, role) => dark ? darkVariant(c, role) : c;
  const node = `${sel} .gg-mm-node[data-depth="${depth}"]`;
  const out = [];
  if (!dark) {
    const border = t3.borderStyle === "none" || t3.underline ? "none" : `${t3.borderWidth}px ${t3.borderStyle} ${t3.borderColor}`;
    out.push(
      `${node} { font-size: calc(${t3.fontSize}px * var(--mm-font-scale, 1)); font-weight: ${t3.bold ? 600 : 400}; font-style: ${t3.italic ? "italic" : "normal"}; }`,
      `${node}:not(.is-underline) { border-radius: ${t3.radius}px; border: ${border}; }`
    );
    if (t3.maxWidth) out.push(`${node}:not(.has-width) { max-width: ${t3.maxWidth}px; }`);
  } else if (t3.borderStyle !== "none" && !t3.underline) {
    out.push(`${node}:not(.is-underline) { border-color: ${col(t3.borderColor, "stroke")}; }`);
  }
  const branchFill = theme.branchColors && depth === 1;
  if (!branchFill) {
    out.push(`${node}:not(.has-color):not(.is-underline) { background: ${t3.fill ? col(t3.fill, "fill") : "transparent"}; color: ${col(t3.color, "text")}; }`);
  }
  out.push(`${node}.is-underline:not(.has-color) { color: ${col(t3.color, "text")}; }`);
  if (depth > 0) out.push(`${sel} .mm-edge[data-depth="${depth}"] { stroke: ${col(t3.lineColor, "stroke")}; stroke-width: ${t3.lineWidth}px; }`);
  return out.join("\n");
}
function customThemeCss(themes) {
  const parts = [];
  for (const th of themes) {
    const sel = `.gg-mm-root[data-custom="${th.id}"]`;
    th.tiers.forEach((t3, depth) => {
      parts.push(tierRules(sel, t3, depth, th, false));
      parts.push(tierRules(`.theme-dark ${sel}`, t3, depth, th, true));
    });
  }
  return parts.join("\n");
}
function tierOf(relDepth) {
  return Math.min(Math.max(relDepth, 0), 3);
}

// src/theme.ts
var EDGE_STYLES = ["curve", "elbow", "straight"];
function isEdgeStyle(s) {
  return EDGE_STYLES.includes(s);
}
function edgeFromFrontmatter(get) {
  const shape = get("mindmap-edge");
  const dash = get("mindmap-edge-dash");
  const corner = get("mindmap-edge-corner");
  return {
    shape: isEdgeStyle(shape) ? shape : void 0,
    dashed: dash === "true" ? true : dash === "false" ? false : void 0,
    sharp: corner === "sharp" ? true : corner === "round" ? false : void 0
  };
}
function isUnderlineAt(theme, rel) {
  if (theme.underlineTiers) return !!theme.underlineTiers[tierOf(rel)];
  return theme.underlineFromDepth !== null && rel >= theme.underlineFromDepth;
}
var THEMES = {
  snow: {
    name: "snow",
    rootEdge: "curve",
    edge: "elbow",
    branchColors: false,
    underlineFromDepth: null,
    layout: {}
  },
  rainbow: {
    name: "rainbow",
    rootEdge: "curve",
    edge: "curve",
    branchColors: true,
    underlineFromDepth: 2,
    layout: { gapLevel: 44, gapSibling: 10, gapMain: 32 }
  },
  business: {
    name: "business",
    rootEdge: "elbow",
    edge: "elbow",
    branchColors: false,
    underlineFromDepth: null,
    layout: { gapLevel: 40, gapSibling: 14, gapMain: 36 }
  },
  warm: {
    name: "warm",
    rootEdge: "curve",
    edge: "curve",
    branchColors: false,
    underlineFromDepth: null,
    layout: { gapLevel: 40, gapSibling: 14 }
  },
  mono: {
    name: "mono",
    rootEdge: "elbow",
    edge: "elbow",
    branchColors: false,
    underlineFromDepth: null,
    layout: { gapLevel: 34, gapSibling: 10, gapMain: 30 }
  },
  line: {
    name: "line",
    rootEdge: "elbow",
    edge: "elbow",
    branchColors: false,
    underlineFromDepth: null,
    layout: { gapLevel: 30, gapSibling: 14, gapMain: 18 }
  },
  forest: {
    name: "forest",
    rootEdge: "curve",
    edge: "curve",
    branchColors: true,
    underlineFromDepth: null,
    layout: { gapLevel: 40, gapSibling: 12 }
  }
};
var THEME_LIST = Object.values(THEMES);
function resolveTheme(id) {
  if (isThemeName(id)) return THEMES[id];
  const c = getCustomTheme(id);
  if (!c) return THEMES.snow;
  return {
    name: c.base,
    rootEdge: c.edge,
    edge: c.edge,
    branchColors: c.branchColors,
    underlineFromDepth: null,
    underlineTiers: c.tiers.map((x) => x.underline),
    sharp: c.sharp,
    dashed: c.dashed,
    layout: SPACING_LAYOUT[c.spacing]
  };
}
function baseThemeOf(id) {
  if (isThemeName(id)) return id;
  return getCustomTheme(id)?.base ?? "snow";
}
function isThemeId(v) {
  return isThemeName(v) || typeof v === "string" && v.startsWith(CUSTOM_PREFIX) && !!getCustomTheme(v);
}
function themeIds() {
  return [...THEME_LIST.map((th) => th.name), ...getCustomThemes().map((c) => c.id)];
}
function themeShortLabel(name) {
  if (!isThemeName(name)) return getCustomTheme(name)?.name ?? t("theme.custom.missing");
  return t(`theme.${name}`);
}
function themeLabel(name) {
  if (!isThemeName(name)) return t("theme.label", { name: themeShortLabel(name), desc: t("theme.custom.desc") });
  return t("theme.label", { name: themeShortLabel(name), desc: t(`theme.${name}.desc`) });
}
function isThemeName(v) {
  return typeof v === "string" && v in THEMES;
}
var BRANCH_COLOR_COUNT = 6;

// src/table/core/table.ts
var CELL_COLORS = ["gray", "red", "orange", "yellow", "green", "blue", "purple"];
var CALCS = ["sum", "avg", "count", "max", "min"];
var TABLE_STYLES = ["default", "zebra", "minimal", "academic"];
var TABLE_DENSITIES = ["comfortable", "compact"];
var META_PREFIX = "gogoga-table:";
var META_RE = /^\s*<!--\s*gogoga-table:\s*(\{.*\})\s*-->\s*$/;
var DELIM_CELL_RE = /^\s*:?-+:?\s*$/;
var BR_RE2 = /<br\s*\/?>/gi;
function colName(c) {
  let s = "";
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
}
function cellRef(r3, c) {
  return colName(c) + (r3 + 1);
}
function parseRef(ref) {
  const m = /^([A-Z]+)([1-9]\d*)$/.exec(ref);
  if (!m) return null;
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return { r: Number(m[2]) - 1, c: c - 1 };
}
function parseRange(s) {
  const [a, b] = s.split(":");
  const p = a ? parseRef(a) : null;
  const q = b ? parseRef(b) : null;
  if (!p || !q) return null;
  const r3 = { r1: Math.min(p.r, q.r), c1: Math.min(p.c, q.c), r2: Math.max(p.r, q.r), c2: Math.max(p.c, q.c) };
  return r3.r1 === r3.r2 && r3.c1 === r3.c2 ? null : r3;
}
function rangeRef(r3) {
  return `${cellRef(r3.r1, r3.c1)}:${cellRef(r3.r2, r3.c2)}`;
}
function splitRow(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const out = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}
function isDelimiterRow(line) {
  if (!line.includes("-")) return false;
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((c) => DELIM_CELL_RE.test(c));
}
function alignOf(cell) {
  const c = cell.trim();
  const l = c.startsWith(":");
  const r3 = c.endsWith(":");
  return l && r3 ? "center" : r3 ? "right" : l ? "left" : null;
}
function parseMetaLine(line) {
  const m = META_RE.exec(line);
  if (!m) return null;
  try {
    const v = JSON.parse(m[1]);
    return v && typeof v === "object" && !Array.isArray(v) ? sanitizeMeta(v) : null;
  } catch {
    return null;
  }
}
function sanitizeMeta(raw) {
  const meta = { ...raw };
  if (raw.w !== void 0) {
    if (Array.isArray(raw.w)) meta.w = raw.w.map((x) => typeof x === "number" && isFinite(x) && x > 0 ? Math.round(x) : null);
    else delete meta.w;
  }
  if (raw.headerCol !== void 0 && raw.headerCol !== true) delete meta.headerCol;
  if (raw.calc !== void 0) {
    const calc = Array.isArray(raw.calc) ? raw.calc.map((x) => CALCS.includes(x) ? x : null) : [];
    if (calc.some(Boolean)) meta.calc = calc;
    else delete meta.calc;
  }
  if (raw.opts !== void 0) {
    const opts = Array.isArray(raw.opts) ? raw.opts.map((o) => {
      if (!o || typeof o !== "object" || Array.isArray(o)) return null;
      const m = {};
      for (const [k, v] of Object.entries(o)) if (CELL_COLORS.includes(v)) m[k] = v;
      return m;
    }) : [];
    if (opts.some(Boolean)) meta.opts = opts;
    else delete meta.opts;
  }
  if (raw.fg !== void 0) {
    const fg = {};
    if (raw.fg && typeof raw.fg === "object" && !Array.isArray(raw.fg)) {
      for (const [k, v] of Object.entries(raw.fg)) {
        if (parseRef(k) && CELL_COLORS.includes(v)) fg[k] = v;
      }
    }
    if (Object.keys(fg).length) meta.fg = fg;
    else delete meta.fg;
  }
  if (raw.bg !== void 0) {
    const bg = {};
    if (raw.bg && typeof raw.bg === "object" && !Array.isArray(raw.bg)) {
      for (const [k, v] of Object.entries(raw.bg)) {
        if (parseRef(k) && CELL_COLORS.includes(v)) bg[k] = v;
      }
    }
    if (Object.keys(bg).length) meta.bg = bg;
    else delete meta.bg;
  }
  if (raw.style !== void 0 && !TABLE_STYLES.includes(raw.style)) delete meta.style;
  if (raw.density !== void 0 && !TABLE_DENSITIES.includes(raw.density)) delete meta.density;
  if (raw.merge !== void 0) {
    const merge = Array.isArray(raw.merge) ? raw.merge.filter((m) => typeof m === "string" && parseRange(m) !== null) : [];
    if (merge.length) meta.merge = merge;
    else delete meta.merge;
  }
  return meta;
}
function cellFromSource(s) {
  return s.replace(BR_RE2, "\n");
}
function cellToSource(s) {
  return s.replace(/\r\n?/g, "\n").trim().replace(/\n/g, "<br>").replace(/\|/g, "\\|");
}
function parseTable(lines, meta = null) {
  if (lines.length < 2 || !isDelimiterRow(lines[1])) return null;
  const header = splitRow(lines[0]);
  const delim = splitRow(lines[1]);
  if (header.length !== delim.length) return null;
  const rows = [header, ...lines.slice(2).map(splitRow)];
  const width = Math.max(...rows.map((r3) => r3.length));
  const cells = rows.map((r3) => Array.from({ length: width }, (_, i) => cellFromSource(r3[i] ?? "")));
  const align = Array.from({ length: width }, (_, i) => i < delim.length ? alignOf(delim[i]) : null);
  const all = [lines[0], lines[1], ...lines.slice(2)];
  return {
    cells,
    align,
    meta: meta ?? {},
    style: { outerPipes: lines[0].trim().startsWith("|"), padded: looksPadded(all) }
  };
}
function looksPadded(lines) {
  if (lines.length < 3) return false;
  const w = displayWidth(lines[0].trimEnd());
  return w > 0 && lines.every((l) => displayWidth(l.trimEnd()) === w);
}
function displayWidth(s) {
  let w = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 32 || cp >= 768 && cp <= 879 || cp === 8205 || cp >= 65024 && cp <= 65039) continue;
    w += isWide(cp) ? 2 : 1;
  }
  return w;
}
function isWide(cp) {
  return cp >= 4352 && cp <= 4447 || cp >= 11904 && cp <= 12350 || cp >= 12353 && cp <= 13311 || cp >= 13312 && cp <= 19903 || cp >= 19968 && cp <= 40959 || cp >= 40960 && cp <= 42191 || cp >= 44032 && cp <= 55203 || cp >= 63744 && cp <= 64255 || cp >= 65072 && cp <= 65103 || cp >= 65280 && cp <= 65376 || cp >= 65504 && cp <= 65510 || cp >= 127744 && cp <= 128591 || cp >= 129280 && cp <= 129535 || cp >= 131072 && cp <= 262141;
}
function delimCell(a, width) {
  if (!width) return a === "center" ? ":---:" : a === "right" ? "---:" : a === "left" ? ":---" : "---";
  const n = Math.max(3, width);
  if (a === "center") return ":" + "-".repeat(Math.max(1, n - 2)) + ":";
  if (a === "right") return "-".repeat(Math.max(2, n - 1)) + ":";
  if (a === "left") return ":" + "-".repeat(Math.max(2, n - 1));
  return "-".repeat(n);
}
function metaToWrite(meta, cols) {
  const out = { ...meta };
  if (out.w) {
    const w = out.w.slice(0, cols);
    if (w.some((x) => x != null)) {
      while (w.length && w[w.length - 1] == null) w.pop();
      out.w = w;
    } else delete out.w;
  }
  if (out.bg && !Object.keys(out.bg).length) delete out.bg;
  if (out.fg && !Object.keys(out.fg).length) delete out.fg;
  for (const key of ["calc", "opts"]) {
    const a = out[key];
    if (!a) continue;
    const b = a.slice(0, cols);
    if (b.some(Boolean)) {
      while (b.length && !b[b.length - 1]) b.pop();
      out[key] = b;
    } else delete out[key];
  }
  if (out.merge && !out.merge.length) delete out.merge;
  for (const k of Object.keys(out)) if (out[k] === void 0) delete out[k];
  return Object.keys(out).length ? out : null;
}
function metaLine(meta) {
  return `<!-- ${META_PREFIX} ${JSON.stringify(meta).replace(/\|/g, "\\u007c")} -->`;
}
function serializeTable(t3) {
  const cols = t3.align.length;
  const src = t3.cells.map((row) => row.map(cellToSource));
  const widths2 = Array.from({ length: cols }, (_, c) => t3.style.padded ? Math.max(3, ...src.map((r3) => displayWidth(r3[c]))) : 0);
  const pad = (s, c) => {
    if (!t3.style.padded) return s;
    const extra = widths2[c] - displayWidth(s);
    if (extra <= 0) return s;
    const a = t3.align[c];
    if (a === "right") return " ".repeat(extra) + s;
    if (a === "center") return " ".repeat(Math.floor(extra / 2)) + s + " ".repeat(Math.ceil(extra / 2));
    return s + " ".repeat(extra);
  };
  const line = (cells) => {
    const inner = cells.map((s) => ` ${s} `).join("|");
    return t3.style.outerPipes ? `|${inner}|` : inner.trim() === "" ? inner : inner.replace(/^ /, "").replace(/ $/, "");
  };
  const out = [];
  out.push(line(src[0].map(pad)));
  out.push(line(t3.align.map((a, c) => delimCell(a, widths2[c]))));
  for (const row of src.slice(1)) out.push(line(row.map(pad)));
  const meta = metaToWrite(t3.meta, cols);
  if (meta) out.push(metaLine(meta));
  return out;
}
function emptyTable(rows, cols) {
  return {
    cells: Array.from({ length: Math.max(2, rows) }, () => Array.from({ length: Math.max(1, cols) }, () => "")),
    align: Array.from({ length: Math.max(1, cols) }, () => null),
    meta: {},
    style: { outerPipes: true, padded: false }
  };
}
function serializeBlock(t3, tail) {
  const lines = serializeTable(t3);
  const hasMeta = lines.length > 0 && lines[lines.length - 1].startsWith(`<!-- ${META_PREFIX}`);
  const table = hasMeta ? lines.slice(0, -1) : lines;
  const out = [...table, ...tail];
  if (hasMeta) {
    const blockId = tail.length > 0 && /^\^[A-Za-z0-9-]+\s*$/.test(tail[0]);
    if (blockId && out[out.length - 1].trim() !== "") out.push("");
    out.push(lines[lines.length - 1]);
  }
  return out;
}

// src/table/core/fill.ts
var LISTS = [
  ["\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D", "\u5468\u65E5"],
  ["\u661F\u671F\u4E00", "\u661F\u671F\u4E8C", "\u661F\u671F\u4E09", "\u661F\u671F\u56DB", "\u661F\u671F\u4E94", "\u661F\u671F\u516D", "\u661F\u671F\u65E5"],
  ["\u4E00\u6708", "\u4E8C\u6708", "\u4E09\u6708", "\u56DB\u6708", "\u4E94\u6708", "\u516D\u6708", "\u4E03\u6708", "\u516B\u6708", "\u4E5D\u6708", "\u5341\u6708", "\u5341\u4E00\u6708", "\u5341\u4E8C\u6708"],
  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ["\u7532", "\u4E59", "\u4E19", "\u4E01", "\u620A", "\u5DF1", "\u5E9A", "\u8F9B", "\u58EC", "\u7678"],
  ["\u5B50", "\u4E11", "\u5BC5", "\u536F", "\u8FB0", "\u5DF3", "\u5348", "\u672A", "\u7533", "\u9149", "\u620C", "\u4EA5"],
  ["\u6625", "\u590F", "\u79CB", "\u51AC"]
];
var NUM_RE = /^-?\d+(?:\.\d+)?$/;
var DATE_RE = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/;
var TAIL_NUM_RE = /^(.*?)(\d+)(\D*)$/;
function decimals(s) {
  const i = s.indexOf(".");
  return i < 0 ? 0 : s.length - i - 1;
}
function fmtNum(v, places) {
  return places ? v.toFixed(places) : String(Math.round(v));
}
function parseDate(s) {
  const m = DATE_RE.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[3]);
  const d = Number(m[4]);
  const t3 = Date.UTC(y, mo - 1, d);
  const back = new Date(t3);
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return { t: t3, sep: m[2], pad: m[3].length === 2 };
}
function fmtDate(t3, sep, pad) {
  const d = new Date(t3);
  const p = (n) => pad ? String(n).padStart(2, "0") : String(n);
  return `${d.getUTCFullYear()}${sep}${p(d.getUTCMonth() + 1)}${sep}${p(d.getUTCDate())}`;
}
function fillSeries(source, count, backward = false, copy = false) {
  const src = source.map((s) => s.trim());
  const n = src.length;
  if (!n || count <= 0) return [];
  const out = [];
  const at = (k) => backward ? -k : n - 1 + k;
  if (copy) {
    for (let k = 1; k <= count; k++) {
      const i = at(k);
      out.push(source[(i % n + n) % n]);
    }
    return out;
  }
  if (src.every((s) => NUM_RE.test(s))) {
    const vals = src.map(Number);
    const step = n === 1 ? 1 : (vals[n - 1] - vals[0]) / (n - 1);
    const places = Math.max(...src.map(decimals), decimals(String(step)) > 6 ? 6 : decimals(String(step)));
    for (let k = 1; k <= count; k++) out.push(fmtNum(vals[0] + step * at(k), places));
    return out;
  }
  const dates = src.map(parseDate);
  if (dates.every((d) => d)) {
    const ds = dates;
    const day = 864e5;
    const step = n === 1 ? day : (ds[n - 1].t - ds[0].t) / (n - 1);
    for (let k = 1; k <= count; k++) out.push(fmtDate(ds[0].t + step * at(k), ds[0].sep, ds[0].pad));
    return out;
  }
  for (const list of LISTS) {
    const idx = src.map((s) => list.indexOf(s));
    if (idx.every((i) => i >= 0)) {
      const step = n === 1 ? 1 : (idx[n - 1] - idx[0]) / (n - 1);
      if (Number.isInteger(step) && idx.every((v, i) => v === idx[0] + step * i)) {
        const len = list.length;
        for (let k = 1; k <= count; k++) out.push(list[((idx[0] + step * at(k)) % len + len) % len]);
        return out;
      }
    }
  }
  const parts = src.map((s) => TAIL_NUM_RE.exec(s));
  if (parts.every((m) => m) && parts.every((m) => m[1] === parts[0][1] && m[3] === parts[0][3])) {
    const ms = parts;
    const nums = ms.map((m) => Number(m[2]));
    const step = n === 1 ? 1 : (nums[n - 1] - nums[0]) / (n - 1);
    if (Number.isInteger(step) && nums.every((v, i) => v === nums[0] + step * i)) {
      const width = ms[0][2].length;
      const zeroPad = ms[0][2].startsWith("0") && width > 1;
      for (let k = 1; k <= count; k++) {
        const v = nums[0] + step * at(k);
        const body = v < 0 ? String(v) : zeroPad ? String(v).padStart(width, "0") : String(v);
        out.push(ms[0][1] + body + ms[0][3]);
      }
      return out;
    }
  }
  for (let k = 1; k <= count; k++) {
    const i = at(k);
    out.push(source[(i % n + n) % n]);
  }
  return out;
}

// src/table/core/ops.ts
function cloneTable(t3) {
  return {
    cells: t3.cells.map((r3) => r3.slice()),
    align: t3.align.slice(),
    meta: cloneMeta(t3.meta),
    style: { ...t3.style }
  };
}
function cloneMeta(m) {
  const out = { ...m };
  if (m.w) out.w = m.w.slice();
  if (m.bg) out.bg = { ...m.bg };
  if (m.fg) out.fg = { ...m.fg };
  if (m.calc) out.calc = m.calc.slice();
  if (m.opts) out.opts = m.opts.map((o) => o ? { ...o } : null);
  if (m.merge) out.merge = m.merge.slice();
  return out;
}
var rowCount = (t3) => t3.cells.length;
var colCount = (t3) => t3.align.length;
function remapCells(meta, map) {
  for (const key of ["bg", "fg"]) {
    const src = meta[key];
    if (!src) continue;
    const next = {};
    for (const [k, v] of Object.entries(src)) {
      const p = parseRef(k);
      const to = p && map(p.r, p.c);
      if (to) next[cellRef(to[0], to[1])] = v;
    }
    meta[key] = next;
  }
}
function remapMerges(meta, fr, fc, grow) {
  if (!meta.merge) return;
  const out = [];
  const span = (a, b, f) => {
    const v = [];
    for (let i = a; i <= b; i++) {
      const x = f(i);
      if (x !== null) v.push(x);
    }
    if (!v.length) return null;
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    if (!grow && hi - lo + 1 !== v.length) return null;
    return [lo, hi];
  };
  for (const m of meta.merge) {
    const r3 = parseRange(m);
    if (!r3) continue;
    const rows = span(r3.r1, r3.r2, fr);
    const cols = span(r3.c1, r3.c2, fc);
    if (!rows || !cols || rows[0] === rows[1] && cols[0] === cols[1]) continue;
    out.push(rangeRef({ r1: rows[0], r2: rows[1], c1: cols[0], c2: cols[1] }));
  }
  meta.merge = out;
}
var COL_KEYS = ["w", "calc", "opts"];
function spliceCols(meta, n, op) {
  for (const key of COL_KEYS) {
    const src = meta[key];
    if (!src) continue;
    const a = src.slice(0, n);
    while (a.length < n) a.push(null);
    op(a);
    meta[key] = a;
  }
}
function widths(meta, n) {
  const w = (meta.w ?? []).slice(0, n);
  while (w.length < n) w.push(null);
  return w;
}
function setCell(t3, r3, c, text) {
  if (t3.cells[r3]?.[c] === void 0 || t3.cells[r3][c] === text) return t3;
  const n = cloneTable(t3);
  n.cells[r3][c] = text;
  return n;
}
function insertRow(t3, at) {
  let i = Math.max(1, Math.min(at, rowCount(t3)));
  if (hasTotal(t3) && i === rowCount(t3)) i = rowCount(t3) - 1;
  const n = cloneTable(t3);
  n.cells.splice(i, 0, Array.from({ length: colCount(t3) }, () => ""));
  remapCells(n.meta, (r3, c) => [r3 >= i ? r3 + 1 : r3, c]);
  remapMerges(n.meta, (r3) => r3 >= i ? r3 + 1 : r3, (c) => c, true);
  return n;
}
function deleteRow(t3, r3) {
  if (r3 < 1 || r3 >= rowCount(t3) || rowCount(t3) <= 2) return t3;
  const n = cloneTable(t3);
  if (hasTotal(t3) && r3 === rowCount(t3) - 1) delete n.meta.calc;
  n.cells.splice(r3, 1);
  remapCells(n.meta, (rr, c) => rr === r3 ? null : [rr > r3 ? rr - 1 : rr, c]);
  remapMerges(n.meta, (rr) => rr === r3 ? null : rr > r3 ? rr - 1 : rr, (c) => c, false);
  return n;
}
function insertCol(t3, at) {
  const i = Math.max(0, Math.min(at, colCount(t3)));
  const n = cloneTable(t3);
  for (const row of n.cells) row.splice(i, 0, "");
  n.align.splice(i, 0, null);
  spliceCols(n.meta, colCount(t3), (a) => a.splice(i, 0, null));
  remapCells(n.meta, (r3, c) => [r3, c >= i ? c + 1 : c]);
  remapMerges(n.meta, (r3) => r3, (c) => c >= i ? c + 1 : c, true);
  return n;
}
function deleteCol(t3, c) {
  if (c < 0 || c >= colCount(t3) || colCount(t3) <= 1) return t3;
  const n = cloneTable(t3);
  for (const row of n.cells) row.splice(c, 1);
  n.align.splice(c, 1);
  spliceCols(n.meta, colCount(t3), (a) => a.splice(c, 1));
  remapCells(n.meta, (r3, cc) => cc === c ? null : [r3, cc > c ? cc - 1 : cc]);
  remapMerges(n.meta, (r3) => r3, (cc) => cc === c ? null : cc > c ? cc - 1 : cc, false);
  return n;
}
function moveRow(t3, from, to) {
  const last = rowCount(t3) - 1 - (hasTotal(t3) ? 1 : 0);
  if (from < 1 || from > last) return t3;
  const dest = Math.max(1, Math.min(to, last));
  if (dest === from) return t3;
  const n = cloneTable(t3);
  const [row] = n.cells.splice(from, 1);
  n.cells.splice(dest, 0, row);
  remapCells(n.meta, (r3, c) => [movedIndex(r3, from, dest), c]);
  remapMerges(n.meta, (r3) => movedIndex(r3, from, dest), (c) => c, false);
  return n;
}
function moveCol(t3, from, to) {
  const last = colCount(t3) - 1;
  if (from < 0 || from > last) return t3;
  const dest = Math.max(0, Math.min(to, last));
  if (dest === from) return t3;
  const n = cloneTable(t3);
  for (const row of n.cells) row.splice(dest, 0, ...row.splice(from, 1));
  n.align.splice(dest, 0, ...n.align.splice(from, 1));
  spliceCols(n.meta, colCount(t3), (a) => a.splice(dest, 0, ...a.splice(from, 1)));
  remapCells(n.meta, (r3, c) => [r3, movedIndex(c, from, dest)]);
  remapMerges(n.meta, (r3) => r3, (c) => movedIndex(c, from, dest), false);
  return n;
}
function movedIndex(i, from, to) {
  if (i === from) return to;
  if (from < to && i > from && i <= to) return i - 1;
  if (from > to && i >= to && i < from) return i + 1;
  return i;
}
function setAlign(t3, c, a) {
  if (c < 0 || c >= colCount(t3) || t3.align[c] === a) return t3;
  const n = cloneTable(t3);
  n.align[c] = a;
  return n;
}
function setWidth(t3, c, w) {
  if (c < 0 || c >= colCount(t3)) return t3;
  const n = cloneTable(t3);
  const ws = widths(n.meta, colCount(t3));
  ws[c] = w == null ? null : Math.max(40, Math.min(2e3, Math.round(w)));
  n.meta.w = ws;
  return n;
}
function setBg(t3, cells, color) {
  const n = cloneTable(t3);
  const bg = { ...n.meta.bg ?? {} };
  for (const { r: r3, c } of cells) {
    if (r3 < 0 || r3 >= rowCount(t3) || c < 0 || c >= colCount(t3)) continue;
    const k = cellRef(r3, c);
    if (color) bg[k] = color;
    else delete bg[k];
  }
  n.meta.bg = bg;
  return n;
}
function setFg(t3, cells, color) {
  const n = cloneTable(t3);
  const fg = { ...n.meta.fg ?? {} };
  for (const { r: r3, c } of cells) {
    if (r3 < 0 || r3 >= rowCount(t3) || c < 0 || c >= colCount(t3)) continue;
    const k = cellRef(r3, c);
    if (color) fg[k] = color;
    else delete fg[k];
  }
  n.meta.fg = fg;
  return n;
}
function fgOf(t3, r3, c) {
  return t3.meta.fg?.[cellRef(r3, c)] ?? null;
}
function setWidths(t3, ws) {
  const n = cloneTable(t3);
  n.meta.w = Array.from({ length: colCount(t3) }, (_, c) => ws[c] ? Math.max(40, Math.min(2e3, Math.round(ws[c]))) : null);
  return n;
}
function bgOf(t3, r3, c) {
  return t3.meta.bg?.[cellRef(r3, c)] ?? null;
}
function widthOf(t3, c) {
  return t3.meta.w?.[c] ?? null;
}
function merges(t3) {
  return (t3.meta.merge ?? []).map(parseRange).filter((r3) => r3 !== null && r3.r2 < rowCount(t3) && r3.c2 < colCount(t3));
}
function mergeAt(t3, r3, c) {
  return merges(t3).find((m) => r3 >= m.r1 && r3 <= m.r2 && c >= m.c1 && c <= m.c2) ?? null;
}
var overlaps = (a, b) => a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
function mergeCells(t3, rect) {
  let r3 = { ...rect };
  for (let grew = true; grew; ) {
    grew = false;
    for (const m of merges(t3)) {
      if (overlaps(m, r3) && (m.r1 < r3.r1 || m.c1 < r3.c1 || m.r2 > r3.r2 || m.c2 > r3.c2)) {
        r3 = { r1: Math.min(r3.r1, m.r1), c1: Math.min(r3.c1, m.c1), r2: Math.max(r3.r2, m.r2), c2: Math.max(r3.c2, m.c2) };
        grew = true;
      }
    }
  }
  r3 = { r1: Math.max(0, r3.r1), c1: Math.max(0, r3.c1), r2: Math.min(rowCount(t3) - 1, r3.r2), c2: Math.min(colCount(t3) - 1, r3.c2) };
  if (r3.r1 === r3.r2 && r3.c1 === r3.c2) return t3;
  const n = cloneTable(t3);
  n.meta.merge = [...merges(t3).filter((m) => !overlaps(m, r3)).map(rangeRef), rangeRef(r3)];
  return n;
}
function isCovered(t3, r3, c) {
  const m = mergeAt(t3, r3, c);
  return !!m && (m.r1 !== r3 || m.c1 !== c);
}
function unmergeAt(t3, r3, c) {
  const m = mergeAt(t3, r3, c);
  if (!m) return t3;
  const n = cloneTable(t3);
  n.meta.merge = merges(t3).filter((x) => x !== m && rangeRef(x) !== rangeRef(m)).map(rangeRef);
  return n;
}
function clearCells(t3, cells) {
  if (!cells.some(({ r: r3, c }) => t3.cells[r3]?.[c])) return t3;
  const n = cloneTable(t3);
  for (const { r: r3, c } of cells) if (n.cells[r3]?.[c] !== void 0) n.cells[r3][c] = "";
  return n;
}
function pasteGrid(t3, r3, c, grid) {
  if (!grid.length) return t3;
  let n = cloneTable(t3);
  const width = Math.max(...grid.map((row) => row.length));
  const total = () => hasTotal(n) && r3 < rowCount(n) - 1 ? 1 : 0;
  while (rowCount(n) - total() < r3 + grid.length) n = insertRow(n, rowCount(n));
  while (colCount(n) < c + width) n = insertCol(n, colCount(n));
  grid.forEach((row, i) => row.forEach((v, j) => n.cells[r3 + i][c + j] = v));
  return n;
}
function fillRange(t3, src, dir, count, copy = false) {
  let n = cloneTable(t3);
  const vertical = dir === "down" || dir === "up";
  let cnt = count;
  if (dir === "up") cnt = Math.min(count, src.r1 - (src.r1 > 0 ? 1 : 0));
  if (dir === "left") cnt = Math.min(count, src.c1);
  if (cnt <= 0) return { table: t3, filled: src };
  const total = () => hasTotal(n) && src.r2 < rowCount(n) - 1 ? 1 : 0;
  if (dir === "down") while (rowCount(n) - total() < src.r2 + 1 + cnt) n = insertRow(n, rowCount(n));
  if (dir === "right") while (colCount(n) < src.c2 + 1 + cnt) n = insertCol(n, colCount(n));
  if (vertical) {
    for (let c = src.c1; c <= src.c2; c++) {
      const source = [];
      for (let r3 = src.r1; r3 <= src.r2; r3++) source.push(n.cells[r3][c]);
      const vals = fillSeries(source, cnt, dir === "up", copy);
      vals.forEach((v, k) => n.cells[dir === "down" ? src.r2 + 1 + k : src.r1 - 1 - k][c] = v);
    }
  } else {
    for (let r3 = src.r1; r3 <= src.r2; r3++) {
      const source = n.cells[r3].slice(src.c1, src.c2 + 1);
      const vals = fillSeries(source, cnt, dir === "left", copy);
      vals.forEach((v, k) => n.cells[r3][dir === "right" ? src.c2 + 1 + k : src.c1 - 1 - k] = v);
    }
  }
  const filled = dir === "down" ? { ...src, r2: src.r2 + cnt } : dir === "up" ? { ...src, r1: src.r1 - cnt } : dir === "right" ? { ...src, c2: src.c2 + cnt } : { ...src, c1: src.c1 - cnt };
  return { table: n, filled };
}
function setTableLook(t3, look) {
  const n = cloneTable(t3);
  if (look.headerCol !== void 0) {
    if (look.headerCol) n.meta.headerCol = true;
    else delete n.meta.headerCol;
  }
  if (look.style !== void 0) {
    if (look.style) n.meta.style = look.style;
    else delete n.meta.style;
  }
  if (look.density !== void 0) {
    if (look.density) n.meta.density = look.density;
    else delete n.meta.density;
  }
  return n;
}
function alignAll(t3, a) {
  const n = cloneTable(t3);
  n.align = n.align.map(() => a);
  return n;
}
function clearAllBg(t3) {
  const has = (m) => !!m && Object.keys(m).length > 0;
  if (!has(t3.meta.bg) && !has(t3.meta.fg)) return t3;
  const n = cloneTable(t3);
  delete n.meta.bg;
  delete n.meta.fg;
  return n;
}
function autoWidthAll(t3) {
  if (!t3.meta.w?.some((x) => x != null)) return t3;
  const n = cloneTable(t3);
  delete n.meta.w;
  return n;
}
function mergedText(t3, m) {
  const seen = [];
  for (let r3 = m.r1; r3 <= m.r2; r3++)
    for (let c = m.c1; c <= m.c2; c++) {
      const v = t3.cells[r3]?.[c] ?? "";
      if (v.trim() && !seen.includes(v)) seen.push(v);
    }
  return seen.join("\n");
}
function shownText(t3, r3, c) {
  const m = mergeAt(t3, r3, c);
  return m ? mergedText(t3, m) : t3.cells[r3]?.[c] ?? "";
}
function editCell(t3, r3, c, text) {
  const m = mergeAt(t3, r3, c);
  if (!m) return setCell(t3, r3, c, text);
  if (text === mergedText(t3, m)) return t3;
  const n = cloneTable(t3);
  for (let i = m.r1; i <= m.r2; i++) for (let j = m.c1; j <= m.c2; j++) n.cells[i][j] = "";
  n.cells[m.r1][m.c1] = text;
  return n;
}
var NUM_LIKE = /^[-+]?[¥$€£]?\s*[\d,]*\.?\d+\s*%?$/;
var DATE_LIKE = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/;
function compareCells(a, b) {
  const ea = !a.trim();
  const eb = !b.trim();
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  const na = NUM_LIKE.test(a.trim());
  const nb = NUM_LIKE.test(b.trim());
  if (na && nb) return parseFloat(a.replace(/[^\d.+-]/g, "")) - parseFloat(b.replace(/[^\d.+-]/g, ""));
  const da = DATE_LIKE.exec(a.trim());
  const db = DATE_LIKE.exec(b.trim());
  if (da && db) return Date.UTC(+da[1], +da[2] - 1, +da[3]) - Date.UTC(+db[1], +db[2] - 1, +db[3]);
  return a.localeCompare(b, "zh-Hans-CN", { numeric: true, sensitivity: "base" });
}
function canSortRows(t3) {
  return !merges(t3).some((m) => m.r2 > m.r1 && m.r2 >= 1);
}
function sortRows(t3, c, desc, lastFixed = false) {
  if (!canSortRows(t3)) return t3;
  const last = rowCount(t3) - (lastFixed ? 1 : 0);
  const idx = Array.from({ length: Math.max(0, last - 1) }, (_, i) => i + 1);
  const sorted = [...idx].sort((x, y) => {
    const d = compareCells(t3.cells[x][c], t3.cells[y][c]);
    const empty2 = !t3.cells[x][c].trim() || !t3.cells[y][c].trim();
    return (desc && !empty2 ? -d : d) || x - y;
  });
  if (sorted.every((v, i) => v === idx[i])) return t3;
  const n = cloneTable(t3);
  const pos = /* @__PURE__ */ new Map();
  sorted.forEach((from, i) => {
    n.cells[i + 1] = t3.cells[from].slice();
    pos.set(from, i + 1);
  });
  remapCells(n.meta, (r3, cc) => [pos.get(r3) ?? r3, cc]);
  return n;
}
function duplicateRow(t3, r3) {
  if (r3 < 1 || r3 >= rowCount(t3)) return t3;
  const n = insertRow(t3, r3 + 1);
  n.cells[r3 + 1] = t3.cells[r3].slice();
  for (const key of ["bg", "fg"]) {
    const m = { ...n.meta[key] ?? {} };
    for (let c = 0; c < colCount(t3); c++) {
      const v = t3.meta[key]?.[cellRef(r3, c)];
      if (v) m[cellRef(r3 + 1, c)] = v;
    }
    n.meta[key] = m;
  }
  return n;
}
function duplicateCol(t3, c) {
  if (c < 0 || c >= colCount(t3)) return t3;
  let n = insertCol(t3, c + 1);
  for (let r3 = 0; r3 < rowCount(t3); r3++) n.cells[r3][c + 1] = t3.cells[r3][c];
  n.align[c + 1] = t3.align[c];
  const w = widthOf(t3, c);
  if (w) n = setWidth(n, c + 1, w);
  for (const key of ["bg", "fg"]) {
    const m = { ...n.meta[key] ?? {} };
    for (let r3 = 0; r3 < rowCount(t3); r3++) {
      const v = t3.meta[key]?.[cellRef(r3, c)];
      if (v) m[cellRef(r3, c + 1)] = v;
    }
    n.meta[key] = m;
  }
  return n;
}
function insertRows(t3, at, k) {
  let n = t3;
  for (let i = 0; i < k; i++) n = insertRow(n, at);
  return n;
}
function insertCols(t3, at, k) {
  let n = t3;
  for (let i = 0; i < k; i++) n = insertCol(n, at);
  return n;
}
var CHECK_RE = /^\[( |x|X)\](?=\s|$)/;
function toggleCheck(t3, r3, c) {
  const v = t3.cells[r3]?.[c];
  const m = v === void 0 ? null : CHECK_RE.exec(v);
  if (!m) return t3;
  return setCell(t3, r3, c, (m[1] === " " ? "[x]" : "[ ]") + v.slice(3));
}
function hasTotal(t3) {
  return !!t3.meta.calc?.some(Boolean);
}
function parseNum(s) {
  const raw = s.trim().replace(/^(\*\*|__|\*|_|==|~~|`)(.*)\1$/, "$2").replace(/[,，\s]/g, "").replace(/^[+]/, "").replace(/^[¥$€£]/, "");
  const pct = raw.endsWith("%");
  const body = pct ? raw.slice(0, -1) : raw;
  if (!/^-?\d+(\.\d+)?$/.test(body)) return null;
  const i = body.indexOf(".");
  return { v: Number(body), places: i < 0 ? 0 : body.length - i - 1, pct };
}
function fmt(v, places, pct) {
  const p = Math.min(4, places);
  return (Number.isInteger(v) && p === 0 ? String(v) : v.toFixed(p)) + (pct ? "%" : "");
}
function calcColumn(t3, c, how) {
  const last = rowCount(t3) - 1;
  const cells = t3.cells.slice(1, last).map((r3) => r3[c] ?? "");
  if (how === "count") return String(cells.filter((x) => x.trim()).length);
  const nums = cells.map(parseNum).filter((x) => !!x);
  if (!nums.length) return "";
  const places = Math.max(...nums.map((x) => x.places));
  const pct = nums.every((x) => x.pct);
  const vals = nums.map((x) => x.v);
  if (how === "sum") return fmt(vals.reduce((a, b) => a + b, 0), places, pct);
  if (how === "avg") {
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return fmt(avg, Number.isInteger(avg) ? places : Math.max(places, 2), pct);
  }
  return fmt(how === "max" ? Math.max(...vals) : Math.min(...vals), places, pct);
}
function setCalc(t3, c, how, label = "\u5408\u8BA1") {
  let n = cloneTable(t3);
  if (how && !hasTotal(t3)) {
    n.cells.push(Array.from({ length: colCount(t3) }, () => ""));
    if (c !== 0) n.cells[rowCount(n) - 1][0] = label;
  }
  const calc = Array.from({ length: colCount(n) }, (_, i) => n.meta.calc?.[i] ?? null);
  calc[c] = how;
  n.meta.calc = calc;
  if (!calc.some(Boolean)) delete n.meta.calc;
  n = computeTotals(n);
  return n;
}
function computeTotals(t3) {
  if (!hasTotal(t3)) return t3;
  const last = rowCount(t3) - 1;
  let n = null;
  t3.meta.calc?.forEach((how, c) => {
    if (!how || c >= colCount(t3)) return;
    const v = calcColumn(t3, c, how);
    if (t3.cells[last][c] !== v) {
      n ?? (n = cloneTable(t3));
      n.cells[last][c] = v;
    }
  });
  return n ?? t3;
}
var OPT_COLORS = ["blue", "green", "orange", "purple", "red", "yellow", "gray"];
function optionValues(t3, c) {
  const end = rowCount(t3) - (hasTotal(t3) ? 1 : 0);
  const out = [];
  for (let r3 = 1; r3 < end; r3++) {
    const v = (t3.cells[r3]?.[c] ?? "").trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}
function setOptionsCol(t3, c, on) {
  const n = cloneTable(t3);
  const opts = Array.from({ length: colCount(n) }, (_, i) => n.meta.opts?.[i] ?? null);
  opts[c] = on ? {} : null;
  n.meta.opts = opts;
  if (!opts.some(Boolean)) delete n.meta.opts;
  return syncOptions(n);
}
function syncOptions(t3) {
  if (!t3.meta.opts?.some(Boolean)) return t3;
  let n = null;
  t3.meta.opts.forEach((m, c) => {
    if (!m || c >= colCount(t3)) return;
    for (const v of optionValues(t3, c)) {
      const cur = (n ?? t3).meta.opts?.[c] ?? {};
      if (cur[v]) continue;
      const used = new Set(Object.values(cur));
      const color = OPT_COLORS.find((x) => !used.has(x)) ?? OPT_COLORS[Object.keys(cur).length % OPT_COLORS.length];
      n ?? (n = cloneTable(t3));
      const opts = n.meta.opts;
      opts[c] = { ...opts[c] ?? {}, [v]: color };
    }
  });
  return n ?? t3;
}
function setOptionColor(t3, c, value, color) {
  if (!t3.meta.opts?.[c]) return t3;
  const n = cloneTable(t3);
  n.meta.opts[c] = { ...n.meta.opts[c], [value.trim()]: color };
  return n;
}
function normalize(t3) {
  return computeTotals(syncOptions(t3));
}

// src/table/core/clipboard.ts
function tsvCell(s) {
  return /[\t\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toTSV(grid) {
  return grid.map((row) => row.map(tsvCell).join("	")).join("\n");
}
function fromTSV(text) {
  const s = text.replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [];
  let cell = "";
  let i = 0;
  let quoted = false;
  let atStart = true;
  while (i < s.length) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && atStart) {
      quoted = true;
      atStart = false;
      i++;
      continue;
    }
    if (ch === "	") {
      row.push(cell);
      cell = "";
      atStart = true;
      i++;
      continue;
    }
    if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      atStart = true;
      i++;
      continue;
    }
    cell += ch;
    atStart = false;
    i++;
  }
  row.push(cell);
  rows.push(row);
  while (rows.length > 1 && rows[rows.length - 1].every((c) => c === "")) rows.pop();
  return rows;
}
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function toHTML(grid, headerRow) {
  const rows = grid.map((row, i) => {
    const tag2 = headerRow && i === 0 ? "th" : "td";
    return `<tr>${row.map((c) => `<${tag2}>${esc(c).replace(/\n/g, "<br>")}</${tag2}>`).join("")}</tr>`;
  });
  return `<table>${rows.join("")}</table>`;
}

// src/table/editor/editor.ts
function sameTable(a, b) {
  return JSON.stringify([a.cells, a.align, a.meta]) === JSON.stringify([b.cells, b.align, b.meta]);
}
var lastActive = null;
function markActive(e) {
  lastActive = e;
}
var TableEditor = class {
  constructor(parent, table, host) {
    this.host = host;
    this.sel = null;
    /** 多格选区的另一头（拖选、Shift）；null 是只选了一格 */
    this.anchor = null;
    /** 选区是点行 / 列手柄选的整行 / 整列：不因为碰到合并格往外扩 */
    this.lineSel = false;
    this.editing = false;
    /** 编辑时宿主送来的新表：等这一格改完再换上 */
    this.pending = null;
    this.hover = null;
    this.popover = null;
    /** 编辑时的补全列表（[[ 链接、# 标签） */
    this.suggest = null;
    this.resize = null;
    this.destroyed = false;
    /** 上一次长按开菜单的时间（安卓随后还会来一次右键事件，忽略掉） */
    this.longPressAt = -Infinity;
    this.cleanups = [];
    this.outer = null;
    this.table = table;
    const doc = parent.ownerDocument;
    this.root = doc.createElement("div");
    this.root.className = "ggt";
    this.scroller = this.root.appendChild(doc.createElement("div"));
    this.scroller.className = "ggt-scroll";
    this.tableEl = this.scroller.appendChild(doc.createElement("table"));
    this.tableEl.className = "ggt-table";
    this.rangeBox = this.scroller.appendChild(doc.createElement("div"));
    this.rangeBox.className = "ggt-range-box";
    this.fillPreview = this.scroller.appendChild(doc.createElement("div"));
    this.fillPreview.className = "ggt-fill-preview";
    this.fillHandle = this.scroller.appendChild(doc.createElement("div"));
    this.fillHandle.className = "ggt-fill";
    this.fillHandle.setAttribute("aria-label", t2("fill"));
    this.input = doc.createElement("textarea");
    this.input.className = "ggt-input";
    this.input.rows = 1;
    this.input.spellcheck = false;
    this.input.setAttribute("autocapitalize", "off");
    this.resizeBar = this.root.appendChild(doc.createElement("div"));
    this.resizeBar.className = "ggt-resize";
    this.resizeBar.setAttribute("aria-label", t2("resize"));
    this.rowHandle = this.handle("ggt-row-handle", t2("rowMenu"), "grip-vertical");
    this.cornerBtn = this.root.appendChild(doc.createElement("button"));
    this.cornerBtn.setAttribute("type", "button");
    this.cornerBtn.className = "ggt-corner";
    this.cornerBtn.tabIndex = -1;
    this.cornerBtn.setAttribute("aria-label", t2("tableMenu"));
    if (this.host.setIcon) this.host.setIcon(this.cornerBtn, "table-2");
    else this.cornerBtn.textContent = "\u25A6";
    this.colHandle = this.handle("ggt-col-handle", t2("colMenu"), "grip-horizontal");
    this.addButton("ggt-add-col", t2("addCol"), () => this.apply(insertCol(this.table, colCount(this.table)), { r: this.sel?.r ?? 0, c: colCount(this.table) }));
    this.addButton("ggt-add-row", t2("addRow"), () => this.apply(insertRow(this.table, rowCount(this.table)), { r: rowCount(this.table), c: this.sel?.c ?? 0 }));
    this.root.classList.toggle("is-readonly", !!host.readonly);
    parent.appendChild(this.root);
    this.bind();
    this.render();
    this.watchScroll();
  }
  // ---------- 对外 ----------
  /** 宿主那边的表变了（比如撤销、别处改了文件） */
  update(table) {
    if (sameTable(table, this.table)) {
      this.table = table;
      return;
    }
    if (this.editing) {
      this.pending = table;
      return;
    }
    this.table = table;
    this.render();
  }
  getTable() {
    return this.table;
  }
  select(r3, c) {
    this.setSel({ r: r3, c }, true);
  }
  /**
   * 正在编辑的这一格按输入框里现在的文字算出来的表，不结束编辑；没在编辑或没改返回 null。
   * 宿主自动保存前用（脑图视图存盘前要带上正在输入的文字）
   */
  draft() {
    if (!this.editing || !this.sel) return null;
    const text = this.input.value.replace(/\r\n?/g, "\n").replace(/^\s+|\s+$/g, "");
    const edited = editCell(this.table, this.sel.r, this.sel.c, text);
    return edited === this.table ? null : normalize(edited);
  }
  /** 结束编辑并把输入的内容交给宿主（宿主关掉、换文档、切只读之前调） */
  flush() {
    if (this.editing) this.commit();
  }
  isEditing() {
    return this.editing;
  }
  hasSelection() {
    return !this.destroyed && !!this.sel && this.root.isConnected;
  }
  /** 命令：作用在选中的格子（或选区）上。做不了返回 false */
  runCommand(id) {
    const p = this.sel;
    if (!p || this.host.readonly) return false;
    if (this.editing) this.commit();
    const tb = this.table;
    const r3 = this.rangeRect() ?? { r1: p.r, c1: p.c, r2: p.r, c2: p.c };
    const rows = r3.r2 - r3.r1 + 1;
    const cols = r3.c2 - r3.c1 + 1;
    switch (id) {
      case "insert-row-above":
        if (r3.r1 === 0) return false;
        this.apply(insertRows(tb, r3.r1, rows), { r: r3.r1, c: p.c });
        return true;
      case "insert-row-below":
        this.apply(insertRows(tb, r3.r2 + 1, rows), { r: r3.r2 + 1, c: p.c });
        return true;
      case "insert-col-left":
        this.apply(insertCols(tb, r3.c1, cols), { r: p.r, c: r3.c1 });
        return true;
      case "insert-col-right":
        this.apply(insertCols(tb, r3.c2 + 1, cols), { r: p.r, c: r3.c2 + 1 });
        return true;
      case "duplicate-row":
        if (p.r === 0) return false;
        this.apply(duplicateRow(tb, p.r), { r: p.r + 1, c: p.c });
        return true;
      case "duplicate-col":
        this.apply(duplicateCol(tb, p.c), { r: p.r, c: p.c + 1 });
        return true;
      case "delete-row": {
        if (r3.r1 === 0 || rowCount(tb) - rows < 2) return false;
        let n = tb;
        for (let i = r3.r2; i >= r3.r1; i--) n = deleteRow(n, i);
        this.apply(n, { r: Math.min(r3.r1, rowCount(n) - 1), c: p.c });
        return true;
      }
      case "delete-col": {
        if (colCount(tb) - cols < 1) return false;
        let n = tb;
        for (let i = r3.c2; i >= r3.c1; i--) n = deleteCol(n, i);
        this.apply(n, { r: p.r, c: Math.min(r3.c1, colCount(n) - 1) });
        return true;
      }
      case "sort-asc":
      case "sort-desc":
        if (!canSortRows(tb)) return false;
        this.apply(sortRows(tb, p.c, id === "sort-desc", this.hasTotalRow()), p);
        return true;
      case "merge-cells":
        if (!this.isMulti()) return false;
        this.apply(mergeCells(tb, r3), { r: r3.r1, c: r3.c1 });
        return true;
      case "unmerge-cells":
        if (!mergeAt(tb, p.r, p.c)) return false;
        this.apply(unmergeAt(tb, p.r, p.c), p);
        return true;
      case "clear-cells":
        this.applyKeepRange(clearCells(tb, this.rangeCells()));
        return true;
      case "align-left":
      case "align-center":
      case "align-right": {
        const a = id.slice(6);
        let n = tb;
        for (let c = r3.c1; c <= r3.c2; c++) n = setAlign(n, c, a);
        this.applyKeepRange(n);
        return true;
      }
      case "select-row":
        this.anchor = { r: p.r, c: 0 };
        this.sel = { r: p.r, c: colCount(tb) - 1 };
        this.lineSel = true;
        this.markSel();
        return true;
      case "select-col":
        this.anchor = { r: 0, c: p.c };
        this.sel = { r: rowCount(tb) - 1, c: p.c };
        this.lineSel = true;
        this.markSel();
        return true;
      case "toggle-checkbox": {
        const v = tb.cells[p.r][p.c];
        this.apply(setCell(tb, p.r, p.c, CHECK_RE.test(v) ? v.replace(CHECK_RE, "").trimStart() : `[ ] ${v}`.trimEnd()), p);
        return true;
      }
    }
    return false;
  }
  destroy() {
    if (lastActive === this) lastActive = null;
    this.destroyed = true;
    this.closePopover();
    this.closeSuggest();
    for (const f of this.cleanups) f();
    this.root.remove();
  }
  // ---------- 表头吸顶、横向滚动阴影 ----------
  /** 往上找会滚动的容器（编辑器、阅读视图），表头在表格滚出它顶端时贴着顶端 */
  watchScroll() {
    const win = this.root.ownerDocument.defaultView ?? window;
    const update = () => {
      if (this.destroyed) return;
      const sc2 = this.scroller;
      this.root.classList.toggle("can-left", sc2.scrollLeft > 1);
      this.root.classList.toggle("can-right", sc2.scrollLeft + sc2.clientWidth < sc2.scrollWidth - 1);
      this.stickHeader();
      this.placeHandles();
    };
    const onScroll = () => win.requestAnimationFrame(update);
    this.on(this.scroller, "scroll", onScroll, { passive: true });
    win.requestAnimationFrame(() => {
      for (let el = this.root.parentElement; el; el = el.parentElement) {
        const oy = win.getComputedStyle(el).overflowY;
        if (oy === "auto" || oy === "scroll") {
          this.outer = el;
          el.addEventListener("scroll", onScroll, { passive: true });
          this.cleanups.push(() => el.removeEventListener("scroll", onScroll));
          break;
        }
      }
      update();
    });
    const ro = new win.ResizeObserver(onScroll);
    ro.observe(this.scroller);
    this.cleanups.push(() => ro.disconnect());
  }
  /**
   * 编辑器被整体缩放了多少（脑图画布用 transform: scale 缩放，getBoundingClientRect 量到的是屏幕像素）。
   * 屏幕上量出来的距离要除以它，才是写进 style 的 CSS 像素
   */
  scale() {
    const w = this.root.offsetWidth;
    if (!w) return 1;
    const k = this.root.getBoundingClientRect().width / w;
    return k > 0 && Number.isFinite(k) ? k : 1;
  }
  stickHeader() {
    const head = this.tableEl.tHead;
    if (!head) return;
    const outer = this.outer;
    let offset = 0;
    if (outer) {
      const top = outer.getBoundingClientRect().top;
      const t3 = this.tableEl.getBoundingClientRect();
      const h = head.getBoundingClientRect().height;
      if (t3.top < top && t3.bottom - h > top) offset = Math.min(top - t3.top, t3.height - h * 2);
    }
    const stuck = offset > 0;
    this.root.classList.toggle("is-stuck", stuck);
    if (stuck) head.setAttribute("style", `transform: translateY(${Math.round(offset / this.scale())}px)`);
    else head.removeAttribute("style");
  }
  /** 样式、行距：这张表自己定了就用它的，否则用宿主给的默认（data-def-*） */
  applyLook() {
    const d = this.root.dataset;
    d.preset = this.table.meta.style ?? d.defPreset ?? "default";
    d.density = this.table.meta.density ?? d.defDensity ?? "comfortable";
  }
  // ---------- 渲染 ----------
  render() {
    const doc = this.root.ownerDocument;
    const hadFocus = doc.activeElement === this.input;
    const tb = this.table;
    const rows = rowCount(tb);
    const cols = colCount(tb);
    if (this.sel) this.sel = this.canon({ r: Math.min(this.sel.r, rows - 1), c: Math.min(this.sel.c, cols - 1) });
    if (this.anchor) this.anchor = { r: Math.min(this.anchor.r, rows - 1), c: Math.min(this.anchor.c, cols - 1) };
    const ms = merges(tb);
    this.applyLook();
    this.tableEl.replaceChildren();
    const colgroup = this.tableEl.appendChild(doc.createElement("colgroup"));
    for (let c = 0; c < cols; c++) {
      const col = colgroup.appendChild(doc.createElement("col"));
      const w = widthOf(tb, c);
      if (w) col.style.width = `${w}px`;
    }
    const thead = this.tableEl.appendChild(doc.createElement("thead"));
    const tbody = this.tableEl.appendChild(doc.createElement("tbody"));
    for (let r3 = 0; r3 < rows; r3++) {
      const tr = (r3 === 0 ? thead : tbody).appendChild(doc.createElement("tr"));
      for (let c = 0; c < cols; c++) {
        const m = ms.find((x) => r3 >= x.r1 && r3 <= x.r2 && c >= x.c1 && c <= x.c2);
        if (m && (m.r1 !== r3 || m.c1 !== c)) continue;
        const cell = tr.appendChild(doc.createElement(r3 === 0 ? "th" : "td"));
        cell.className = "ggt-cell";
        if (m) {
          cell.colSpan = m.c2 - m.c1 + 1;
          cell.rowSpan = m.r2 - m.r1 + 1;
          cell.classList.add("is-merged");
        }
        cell.dataset.r = String(r3);
        cell.dataset.c = String(c);
        const a = tb.align[c];
        if (a) cell.dataset.align = a;
        const bg = bgOf(tb, r3, c);
        if (bg) cell.dataset.bg = bg;
        const fg = fgOf(tb, r3, c);
        if (fg) cell.dataset.fg = fg;
        if (tb.meta.headerCol && c === 0 && r3 > 0) cell.classList.add("is-head-col");
        if (!m && !widthOf(tb, c)) cell.classList.add("is-auto-width");
        const content = cell.appendChild(doc.createElement("div"));
        content.className = "ggt-content";
        if (r3 === rows - 1 && r3 > 0 && hasTotal(tb)) cell.classList.add("is-total-row");
        this.fillCell(content, r3, c, m ? mergedText(tb, m) : tb.cells[r3][c]);
      }
    }
    this.markSel();
    if (hadFocus && this.sel) this.input.focus({ preventScroll: true });
    this.stickHeader();
    if (!this.resize) this.resizeBar.classList.remove("is-shown", "is-active");
  }
  /** 状态列的数据格画成彩色标签，别的照常 */
  fillCell(el, r3, c, md) {
    const opts = this.table.meta.opts?.[c];
    const isData = r3 > 0 && !(hasTotal(this.table) && r3 === rowCount(this.table) - 1);
    if (opts && isData && md.trim()) {
      el.replaceChildren();
      el.classList.remove("is-empty");
      const pill = el.appendChild(el.ownerDocument.createElement("span"));
      pill.className = "ggt-pill";
      pill.dataset.c = opts[md.trim()] ?? "gray";
      pill.textContent = md.trim();
      return;
    }
    this.fill(el, md);
  }
  fill(el, md) {
    el.replaceChildren();
    if (!md.trim()) {
      el.classList.add("is-empty");
      return;
    }
    el.classList.remove("is-empty");
    el.classList.toggle("is-plain", !this.host.renderMarkdown);
    const check = CHECK_RE.exec(md);
    if (check) {
      const box = el.appendChild(el.ownerDocument.createElement("input"));
      box.type = "checkbox";
      box.className = "ggt-check task-list-item-checkbox";
      box.checked = check[1] !== " ";
      box.tabIndex = -1;
      const rest = md.slice(3).trim();
      if (!rest) return;
      const span = el.appendChild(el.ownerDocument.createElement("span"));
      span.className = "ggt-check-text";
      if (this.host.renderMarkdown) this.host.renderMarkdown(span, rest);
      else span.textContent = rest;
      return;
    }
    if (this.host.renderMarkdown) this.host.renderMarkdown(el, md);
    else el.textContent = md;
  }
  /** 格子元素；落在合并区域里的取左上角那格 */
  cellEl(p) {
    const q = this.canon(p);
    return this.tableEl.querySelector(`.ggt-cell[data-r="${q.r}"][data-c="${q.c}"]`);
  }
  /** 落在合并区域里的位置换成左上角 */
  canon(p) {
    const m = mergeAt(this.table, p.r, p.c);
    return m ? { r: m.r1, c: m.c1 } : p;
  }
  /** 选区矩形（碰到的合并区域整块算进来）；没选中是 null */
  rangeRect() {
    if (!this.sel) return null;
    const a = this.anchor ?? this.sel;
    let r3 = { r1: Math.min(a.r, this.sel.r), c1: Math.min(a.c, this.sel.c), r2: Math.max(a.r, this.sel.r), c2: Math.max(a.c, this.sel.c) };
    if (this.lineSel && this.anchor) return r3;
    for (let grew = true; grew; ) {
      grew = false;
      for (const m of merges(this.table)) {
        const hit = m.r1 <= r3.r2 && r3.r1 <= m.r2 && m.c1 <= r3.c2 && r3.c1 <= m.c2;
        if (hit && (m.r1 < r3.r1 || m.c1 < r3.c1 || m.r2 > r3.r2 || m.c2 > r3.c2)) {
          r3 = { r1: Math.min(r3.r1, m.r1), c1: Math.min(r3.c1, m.c1), r2: Math.max(r3.r2, m.r2), c2: Math.max(r3.c2, m.c2) };
          grew = true;
        }
      }
    }
    return r3;
  }
  /** 选了不止一格（一整块合并的格子算一格） */
  isMulti() {
    const r3 = this.rangeRect();
    if (!r3 || r3.r1 === r3.r2 && r3.c1 === r3.c2) return false;
    const m = mergeAt(this.table, r3.r1, r3.c1);
    return !(m && m.r1 === r3.r1 && m.c1 === r3.c1 && m.r2 === r3.r2 && m.c2 === r3.c2);
  }
  /** 选区里的所有格子（含被合并盖住的） */
  rangeCells() {
    const r3 = this.rangeRect();
    if (!r3) return [];
    const out = [];
    for (let i = r3.r1; i <= r3.r2; i++) for (let j = r3.c1; j <= r3.c2; j++) out.push({ r: i, c: j });
    return out;
  }
  /** 选区（或选中的一格）在滚动容器里的位置 */
  selBox() {
    const r3 = this.rangeRect();
    if (!r3) return null;
    const top = this.lineBox(r3.r1, true);
    const bottom = this.lineBox(r3.r2, true);
    const left = this.lineBox(r3.c1, false);
    const right = this.lineBox(r3.c2, false);
    if (bottom.b > top.a && right.b > left.a) {
      const base2 = this.scroller.getBoundingClientRect();
      const k2 = this.scale();
      return { x: (left.a - base2.left) / k2 + this.scroller.scrollLeft, y: (top.a - base2.top) / k2 + this.scroller.scrollTop, w: (right.b - left.a) / k2, h: (bottom.b - top.a) / k2 };
    }
    let box = null;
    for (const el of Array.from(this.tableEl.querySelectorAll(".ggt-cell"))) {
      const er = Number(el.dataset.r);
      const ec = Number(el.dataset.c);
      if (er < r3.r1 || er > r3.r2 || ec < r3.c1 || ec > r3.c2) continue;
      const b = el.getBoundingClientRect();
      box = box ? { l: Math.min(box.l, b.left), t: Math.min(box.t, b.top), r: Math.max(box.r, b.right), b: Math.max(box.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
    }
    if (!box) return null;
    const base = this.scroller.getBoundingClientRect();
    const k = this.scale();
    return { x: (box.l - base.left) / k + this.scroller.scrollLeft, y: (box.t - base.top) / k + this.scroller.scrollTop, w: (box.r - box.l) / k, h: (box.b - box.t) / k };
  }
  /** 填充柄放在选区右下角；没选中、在编辑、只读时不显示 */
  placeFill() {
    const box = !this.editing && !this.host.readonly ? this.selBox() : null;
    this.fillHandle.classList.toggle("is-shown", !!box);
    if (box) this.fillHandle.setAttribute("style", `left:${box.x + box.w - 4}px;top:${box.y + box.h - 4}px`);
  }
  markSel() {
    for (const el of Array.from(this.tableEl.querySelectorAll(".is-selected, .is-sel-head, .is-in-range"))) el.classList.remove("is-selected", "is-sel-head", "is-in-range");
    this.root.classList.toggle("has-range", this.isMulti());
    this.rangeBox.classList.remove("is-shown");
    if (this.isMulti()) {
      const r3 = this.rangeRect();
      if (r3) {
        let box = null;
        for (const el of Array.from(this.tableEl.querySelectorAll(".ggt-cell"))) {
          const er = Number(el.dataset.r);
          const ec = Number(el.dataset.c);
          if (er < r3.r1 || er > r3.r2 || ec < r3.c1 || ec > r3.c2) continue;
          el.classList.add("is-in-range");
          const b = el.getBoundingClientRect();
          box = box ? { l: Math.min(box.l, b.left), t: Math.min(box.t, b.top), r: Math.max(box.r, b.right), b: Math.max(box.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
        }
        const sb = this.selBox();
        if (box && sb) {
          this.rangeBox.setAttribute("style", `left:${sb.x}px;top:${sb.y}px;width:${sb.w}px;height:${sb.h}px`);
          this.rangeBox.classList.add("is-shown");
        }
      }
    }
    const cell = this.sel && this.cellEl(this.sel);
    if (!cell || !this.sel) {
      this.input.remove();
      this.placeHandles();
      return;
    }
    cell.classList.add("is-selected");
    if (this.sel.r > 0) this.cellEl({ r: 0, c: this.sel.c })?.classList.add("is-sel-head");
    this.placeFill();
    if (this.input.parentElement !== cell) cell.appendChild(this.input);
    this.placeHandles();
  }
  // ---------- 选中、编辑 ----------
  /** extend：保留选区的另一头（Shift、拖选），否则只选这一格 */
  setSel(p, focus, extend = false) {
    if (this.editing) this.commit();
    this.lineSel = false;
    if (extend && this.sel && p) this.anchor = this.anchor ?? this.sel;
    else this.anchor = null;
    this.sel = p && this.canon(p);
    if (p) markActive(this);
    if (this.anchor && this.sel && this.anchor.r === this.sel.r && this.anchor.c === this.sel.c) this.anchor = null;
    this.markSel();
    if (p && focus && !this.host.readonly) {
      this.input.value = "";
      this.input.focus({ preventScroll: true });
      this.cellEl(p)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      this.host.onFocus?.();
    }
  }
  /** 进入编辑：keep 为 true 在原内容上改，否则从输入框里已经打进去的字开始 */
  startEdit(keep) {
    if (!this.sel || this.host.readonly) return;
    const cell = this.cellEl(this.sel);
    if (!cell) return;
    if (this.anchor) {
      this.anchor = null;
      this.markSel();
    }
    this.editing = true;
    cell.classList.add("is-editing");
    this.fillHandle.classList.remove("is-shown");
    if (keep) {
      this.input.value = shownText(this.table, this.sel.r, this.sel.c);
      const end = this.input.value.length;
      this.input.setSelectionRange(end, end);
    }
    if (this.root.ownerDocument.activeElement !== this.input) this.input.focus({ preventScroll: true });
    this.autosize();
    this.updateSuggest();
    this.host.onFocus?.();
  }
  /**
   * 编辑框跟着内容长高：格子里的内容区换成编辑框里的原文（看不见），编辑框盖在上面，
   * 格子按这段原文的高度排版，不用量高度、设内联样式
   */
  autosize() {
    const content = this.sel && this.cellEl(this.sel)?.querySelector(".ggt-content");
    if (!content) return;
    content.classList.remove("is-empty");
    content.textContent = this.input.value + "\u200B";
  }
  /** 编辑结束：内容区换回渲染好的样子 */
  restoreContent(p) {
    const content = this.cellEl(p)?.querySelector(".ggt-content");
    if (content) this.fillCell(content, p.r, p.c, shownText(this.table, p.r, p.c));
  }
  /** 编辑完：内容变了就交给宿主 */
  commit() {
    this.closeSuggest();
    if (!this.editing || !this.sel) return;
    const p = this.sel;
    this.editing = false;
    this.cellEl(p)?.classList.remove("is-editing");
    const text = this.input.value.replace(/\r\n?/g, "\n");
    this.input.value = "";
    const edited = editCell(this.table, p.r, p.c, text.replace(/^\s+|\s+$/g, ""));
    const next = edited === this.table ? edited : normalize(edited);
    const pending = this.pending;
    this.pending = null;
    if (next !== this.table) {
      const prev = this.table;
      this.table = next;
      if (hasTotal(next) || next.meta.opts?.some(Boolean)) this.render();
      else this.restoreContent(p);
      this.host.onChange(next, prev);
    } else if (pending) {
      this.table = pending;
      this.render();
    } else this.restoreContent(p);
  }
  cancel() {
    this.closeSuggest();
    if (!this.editing || !this.sel) return;
    this.editing = false;
    this.cellEl(this.sel)?.classList.remove("is-editing");
    this.input.value = "";
    if (this.pending) {
      this.table = this.pending;
      this.pending = null;
      this.render();
    } else this.restoreContent(this.sel);
  }
  /** 换一张表，选区原样留着（批量设底色、对齐之后可以接着操作） */
  applyKeepRange(next) {
    const anchor = this.anchor;
    this.apply(next, this.sel ?? void 0);
    if (anchor) {
      this.anchor = anchor;
      this.markSel();
    }
  }
  /** 换一张表并交给宿主，选中挪到 sel */
  apply(nextRaw, sel) {
    if (this.editing) this.commit();
    const next = nextRaw === this.table ? nextRaw : normalize(nextRaw);
    if (next === this.table) return;
    const prev = this.table;
    this.table = next;
    if (sel) this.sel = sel;
    this.render();
    this.host.onChange(next, prev);
    if (sel) this.setSel(this.sel, true);
  }
  /** 方向键、Tab、Enter 走格；extend 是 Shift+方向键扩大选区。从合并的格子出发时从它的边上走出去 */
  move(dr, dc, wrap2 = false, extend = false) {
    if (!this.sel) return;
    const rows = rowCount(this.table);
    const cols = colCount(this.table);
    const m = mergeAt(this.table, this.sel.r, this.sel.c);
    let { r: r3, c } = this.sel;
    if (m) {
      if (dr > 0) r3 = m.r2;
      if (dc > 0) c = m.c2;
    }
    if (extend) {
      const nr = Math.max(0, Math.min(rows - 1, r3 + dr));
      const nc = Math.max(0, Math.min(cols - 1, c + dc));
      this.setSel({ r: nr, c: nc }, true, true);
      return;
    }
    c += dc;
    if (wrap2 && c >= cols) {
      c = 0;
      r3++;
    } else if (wrap2 && c < 0) {
      c = cols - 1;
      r3--;
    }
    r3 += dr;
    if (r3 < 0) {
      this.setSel(null, false);
      this.host.onLeave?.("above");
      return;
    }
    if (r3 >= rows) {
      if (wrap2) {
        this.apply(insertRow(this.table, rows), { r: rows, c: 0 });
        return;
      }
      this.setSel(null, false);
      this.host.onLeave?.("below");
      return;
    }
    this.setSel({ r: r3, c: Math.max(0, Math.min(cols - 1, c)) }, true);
  }
  // ---------- 事件 ----------
  on(el, type, fn, opts) {
    el.addEventListener(type, fn, opts);
    this.cleanups.push(() => el.removeEventListener(type, fn, opts));
  }
  bind() {
    const doc = this.root.ownerDocument;
    this.on(this.tableEl, "pointerdown", (ev) => {
      const target = ev.target;
      if (target === this.input) return;
      const cell = target.closest(".ggt-cell");
      if (!cell || this.host.readonly) return;
      if (target.closest("a, .tag, input[type=checkbox]")) return;
      const p = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };
      if (ev.pointerType === "touch") return this.touchStart(ev, p);
      ev.preventDefault();
      if (ev.button !== 0) return;
      if (ev.shiftKey && this.sel) {
        this.setSel(p, true, true);
        return;
      }
      const same = this.sel && this.sel.r === p.r && this.sel.c === p.c;
      if (!same || !this.editing) this.setSel(p, true);
      this.dragSelect(ev);
    });
    this.on(this.tableEl, "click", (ev) => {
      const box = ev.target.closest("input.ggt-check");
      const cell = box?.closest(".ggt-cell");
      if (!box || !cell) return;
      ev.preventDefault();
      if (this.host.readonly) return;
      const p = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };
      this.apply(toggleCheck(this.table, p.r, p.c), p);
    });
    this.on(this.tableEl, "dblclick", (ev) => {
      const target = ev.target;
      if (target.closest(".ggt-cell") && !this.editing) this.startEdit(true);
    });
    this.on(this.tableEl, "contextmenu", (ev) => {
      const cell = ev.target.closest(".ggt-cell");
      if (!cell || this.host.readonly || this.editing && ev.target === this.input) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (performance.now() - this.longPressAt < 1e3) return;
      const p = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };
      const r3 = this.rangeRect();
      const inRange = this.isMulti() && r3 && p.r >= r3.r1 && p.r <= r3.r2 && p.c >= r3.c1 && p.c <= r3.c2;
      if (!inRange) this.setSel(p, true);
      else this.input.focus({ preventScroll: true });
      this.openMenu(this.cellMenu(inRange && this.sel ? this.sel : p), ev.clientX, ev.clientY);
    });
    this.on(this.resizeBar, "pointerdown", (ev) => this.startResize(ev, this.resizeBar));
    this.on(this.fillHandle, "pointerdown", (ev) => this.fillDrag(ev));
    this.on(this.root, "ggt-restyle", () => this.applyLook());
    this.on(this.cornerBtn, "pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    this.on(this.cornerBtn, "click", (ev) => {
      ev.preventDefault();
      if (this.host.readonly) return;
      if (this.editing) this.commit();
      const rect = this.cornerBtn.getBoundingClientRect();
      this.openMenu(this.tableMenu(), rect.left, rect.bottom + 4);
    });
    this.on(this.resizeBar, "dblclick", (ev) => {
      ev.preventDefault();
      const c = Number(this.resizeBar.dataset.c);
      if (!Number.isNaN(c)) this.apply(setWidth(this.table, c, null));
    });
    this.on(this.root, "pointermove", (ev) => {
      if (!this.resize && ev.pointerType !== "touch" && !this.host.readonly) this.placeResizeBar(ev.clientX, ev.clientY);
      if (this.resize || ev.pointerType === "touch" || this.root.classList.contains("is-dragging")) return;
      const cell = ev.target.closest(".ggt-cell");
      if (!cell || !this.tableEl.contains(cell)) return;
      const p = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };
      if (!this.hover || this.hover.r !== p.r || this.hover.c !== p.c) {
        this.hover = p;
        this.placeHandles();
      }
    });
    this.on(this.root, "pointerleave", () => {
      if (!this.resize) this.resizeBar.classList.remove("is-shown");
      if (this.popover) return;
      this.hover = null;
      this.placeHandles();
    });
    this.on(this.scroller, "scroll", () => this.placeHandles(), { passive: true });
    this.on(this.input, "keydown", (ev) => this.onKey(ev));
    this.on(this.input, "copy", (ev) => this.onCopy(ev, false));
    this.on(this.input, "cut", (ev) => this.onCopy(ev, true));
    this.on(this.input, "paste", (ev) => this.onPaste(ev));
    this.on(this.input, "input", () => {
      if (!this.editing) this.startEdit(false);
      else this.autosize();
      this.updateSuggest();
    });
    this.on(this.input, "compositionstart", () => {
      if (!this.editing) this.startEdit(false);
    });
    this.on(this.input, "blur", () => {
      window.setTimeout(() => {
        if (this.destroyed || doc.activeElement === this.input) return;
        if (this.popover && this.popover.contains(doc.activeElement)) return;
        if (this.editing) this.commit();
      }, 0);
    });
    this.on(doc, "pointerdown", (ev) => {
      const target = ev.target;
      if (this.popover && !this.popover.contains(target)) this.closePopover();
      if (this.sel && !this.root.contains(target) && !(this.popover && this.popover.contains(target))) {
        if (this.editing) this.commit();
        this.sel = null;
        this.markSel();
      }
    }, { capture: true });
  }
  onKey(ev) {
    if (ev.isComposing || ev.keyCode === 229) return;
    const mod = ev.metaKey || ev.ctrlKey;
    if (this.editing) {
      if (this.suggest && this.onSuggestKey(ev)) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (this.formatKey(ev)) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.key === "Enter" && !ev.shiftKey && !ev.altKey && !mod) {
        ev.preventDefault();
        this.commit();
        this.move(1, 0);
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        this.commit();
        this.move(0, ev.shiftKey ? -1 : 1, true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        this.cancel();
      }
      ev.stopPropagation();
      return;
    }
    const key = ev.key;
    const stop = () => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    if (mod && key.toLowerCase() === "z") {
      stop();
      if (ev.shiftKey) this.host.redo?.();
      else this.host.undo?.();
      return;
    }
    if (mod && key.toLowerCase() === "y") {
      stop();
      this.host.redo?.();
      return;
    }
    if (mod || ev.altKey) {
      ev.stopPropagation();
      return;
    }
    switch (key) {
      case "ArrowUp":
        stop();
        return this.move(-1, 0, false, ev.shiftKey);
      case "ArrowDown":
        stop();
        return this.move(1, 0, false, ev.shiftKey);
      case "ArrowLeft":
        stop();
        return this.move(0, -1, false, ev.shiftKey);
      case "ArrowRight":
        stop();
        return this.move(0, 1, false, ev.shiftKey);
      case "Tab":
        stop();
        return this.move(0, ev.shiftKey ? -1 : 1, true);
      case " ":
        if (this.sel && CHECK_RE.test(this.table.cells[this.sel.r][this.sel.c])) {
          stop();
          this.apply(toggleCheck(this.table, this.sel.r, this.sel.c), this.sel);
          return;
        }
        break;
      case "Enter":
      case "F2":
        stop();
        return this.startEdit(true);
      case "Backspace":
      case "Delete":
        stop();
        if (this.sel) {
          const keep = this.anchor;
          this.apply(clearCells(this.table, this.rangeCells()), this.sel);
          if (keep) {
            this.anchor = keep;
            this.markSel();
          }
        }
        return;
      case "Escape":
        stop();
        if (this.popover) {
          this.closePopover();
          return;
        }
        if (this.isMulti() && this.sel) {
          this.setSel(this.sel, true);
          return;
        }
        this.setSel(null, false);
        this.host.onLeave?.("escape");
        return;
    }
    ev.stopPropagation();
  }
  /** 按住拖过几个格子：选中一片 */
  dragSelect(ev) {
    const doc = this.root.ownerDocument;
    const move = (e) => {
      if (!(e.buttons & 1)) return up();
      if (this.editing) return;
      const el = doc.elementFromPoint(e.clientX, e.clientY)?.closest(".ggt-cell");
      if (!el || !this.tableEl.contains(el)) return;
      const p = { r: Number(el.dataset.r), c: Number(el.dataset.c) };
      if (this.sel && (p.r !== this.sel.r || p.c !== this.sel.c)) this.setSel(p, true, true);
    };
    const up = () => {
      doc.removeEventListener("pointermove", move, true);
      doc.removeEventListener("pointerup", up, true);
      doc.removeEventListener("pointercancel", up, true);
    };
    doc.addEventListener("pointermove", move, true);
    doc.addEventListener("pointerup", up, true);
    doc.addEventListener("pointercancel", up, true);
  }
  // ---------- 编辑时的格式和补全 ----------
  /**
   * 加粗 ⌘B、斜体 ⌘I、删除线 ⌘⇧X、高亮 ⌘⇧H、链接 ⌘K。编辑中改选中的字；只选中格子时给整格加 / 去掉。
   * 处理了返回 true（Obsidian 那边的快捷键作用域也调这里，免得它改到正文）
   */
  formatKey(ev) {
    const mod = ev.metaKey || ev.ctrlKey;
    if (!mod || ev.altKey || !this.sel || this.host.readonly) return false;
    const k = ev.key.toLowerCase();
    const mark = !ev.shiftKey && k === "b" ? "**" : !ev.shiftKey && k === "i" ? "*" : ev.shiftKey && k === "x" ? "~~" : ev.shiftKey && k === "h" ? "==" : null;
    const link2 = !ev.shiftKey && k === "k";
    if (!mark && !link2) return false;
    if (this.editing) {
      if (mark) this.wrapSelection(mark);
      else this.insertLink();
      return true;
    }
    if (!mark) return true;
    const cells = (this.rangeCells().length ? this.rangeCells() : [this.sel]).filter((p) => !isCovered(this.table, p.r, p.c) && this.table.cells[p.r][p.c].trim());
    const wrapped = (v) => v.length >= mark.length * 2 && v.startsWith(mark) && v.endsWith(mark);
    const all = cells.length > 0 && cells.every((p) => wrapped(this.table.cells[p.r][p.c].trim()));
    let next = this.table;
    for (const p of cells) {
      const v = this.table.cells[p.r][p.c].trim();
      next = setCell(next, p.r, p.c, all ? v.slice(mark.length, -mark.length) : `${mark}${v}${mark}`);
    }
    this.applyKeepRange(next);
    return true;
  }
  /** 选中的文字两边加上 / 去掉标记（** * ~~ ==）；没选文字时插一对，光标放中间 */
  wrapSelection(mark) {
    const el = this.input;
    const { selectionStart: a, selectionEnd: b, value: v } = el;
    const before = v.slice(0, a);
    const after = v.slice(b);
    if (before.endsWith(mark) && after.startsWith(mark)) {
      el.value = before.slice(0, -mark.length) + v.slice(a, b) + after.slice(mark.length);
      el.setSelectionRange(a - mark.length, b - mark.length);
    } else {
      el.value = before + mark + v.slice(a, b) + mark + after;
      el.setSelectionRange(a + mark.length, b + mark.length);
    }
    this.autosize();
  }
  /** ⌘K：选中的文字变成 [文字]()，光标放进括号里填网址 */
  insertLink() {
    const el = this.input;
    const { selectionStart: a, selectionEnd: b, value: v } = el;
    const text = v.slice(a, b);
    el.value = `${v.slice(0, a)}[${text}]()${v.slice(b)}`;
    const pos = a + text.length + 3;
    el.setSelectionRange(pos, pos);
    this.autosize();
  }
  /** 看光标前面是不是在输 [[ 链接或 # 标签，是就弹出补全 */
  updateSuggest() {
    if (!this.editing) return this.closeSuggest();
    const el = this.input;
    const before = el.value.slice(0, el.selectionStart);
    const link2 = /\[\[([^[\]|#^\n]*)$/.exec(before);
    const tag2 = /(?:^|\s)#([^\s#[\]|,.;:!?，。；：！？]*)$/.exec(before);
    let kind = null;
    let query = "";
    let start = 0;
    if (link2 && this.host.suggestLinks) {
      kind = "link";
      query = link2[1];
      start = before.length - link2[1].length;
    } else if (tag2 && this.host.suggestTags) {
      kind = "tag";
      query = tag2[1];
      start = before.length - tag2[1].length;
    }
    const opts = this.sel && this.sel.r > 0 ? this.table.meta.opts?.[this.sel.c] : null;
    if (!kind && opts) {
      kind = "option";
      query = el.value.trim();
      start = 0;
    }
    const items = kind === "link" ? this.host.suggestLinks?.(query) ?? [] : kind === "tag" ? this.host.suggestTags?.(query) ?? [] : kind === "option" && opts ? (
      // 还是原来的值（刚开始编辑）或空着：列出全部；打了字就按字过滤
      !query || opts[query] ? Object.keys(opts) : Object.keys(opts).filter((x) => x.toLowerCase().includes(query.toLowerCase()))
    ) : [];
    if (!kind || !items.length) return this.closeSuggest();
    const doc = this.root.ownerDocument;
    const box = this.suggest?.el ?? doc.body.appendChild(doc.createElement("div"));
    box.className = "ggt-suggest";
    box.replaceChildren();
    items.forEach((it, i) => {
      const row = box.appendChild(doc.createElement("div"));
      row.className = "ggt-suggest-item" + (i === 0 ? " is-active" : "");
      row.textContent = kind === "tag" ? `#${it}` : it;
      row.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (this.suggest) this.suggest.index = i;
        this.acceptSuggest();
      });
    });
    const cell = this.sel && this.cellEl(this.sel);
    const r3 = (cell ?? this.input).getBoundingClientRect();
    box.setAttribute("style", `left:${Math.round(r3.left)}px;top:${Math.round(r3.bottom + 4)}px`);
    this.suggest = { kind, start, items, index: 0, el: box };
  }
  /** 补全列表开着时的按键：上下选、Enter / Tab 确认、Esc 关掉。处理了返回 true */
  onSuggestKey(ev) {
    const sg = this.suggest;
    if (!sg) return false;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      sg.index = (sg.index + (ev.key === "ArrowDown" ? 1 : -1) + sg.items.length) % sg.items.length;
      Array.from(sg.el.children).forEach((c, i) => c.classList.toggle("is-active", i === sg.index));
      return true;
    }
    if (ev.key === "Enter" || ev.key === "Tab") {
      this.acceptSuggest();
      return true;
    }
    if (ev.key === "Escape") {
      this.closeSuggest();
      return true;
    }
    return false;
  }
  acceptSuggest() {
    const sg = this.suggest;
    if (!sg) return;
    const el = this.input;
    const v = el.value;
    const caret = el.selectionStart;
    const pick = sg.items[sg.index];
    let insert = pick;
    let rest = v.slice(caret);
    if (sg.kind === "option") {
      el.value = pick;
      el.setSelectionRange(pick.length, pick.length);
      this.closeSuggest();
      this.autosize();
      return;
    }
    if (sg.kind === "link") {
      if (rest.startsWith("]]")) rest = rest.slice(2);
      insert = `${pick}]]`;
    } else insert = `${pick} `;
    el.value = v.slice(0, sg.start) + insert + rest;
    const pos = sg.start + insert.length;
    el.setSelectionRange(pos, pos);
    this.closeSuggest();
    this.autosize();
  }
  closeSuggest() {
    this.suggest?.el.remove();
    this.suggest = null;
  }
  // ---------- 下拉填充 ----------
  /** 按住填充柄往下 / 上 / 左 / 右拖：虚线框出要填的地方，松开按规律填上，拖出表格就加行加列 */
  fillDrag(ev) {
    const src = this.rangeRect();
    if (!src || this.host.readonly) return;
    ev.preventDefault();
    ev.stopPropagation();
    const handle = this.fillHandle;
    try {
      handle.setPointerCapture(ev.pointerId);
    } catch {
    }
    this.root.classList.add("is-filling");
    const state = { plan: null, copy: ev.altKey };
    const rows = Array.from({ length: rowCount(this.table) }, (_, r3) => this.lineBox(r3, true));
    const cols = Array.from({ length: colCount(this.table) }, (_, c) => this.lineBox(c, false));
    const indexAt = (v, lines) => {
      for (let i = 0; i < lines.length; i++) if (v < lines[i].b) return i;
      const last = lines[lines.length - 1];
      return lines.length - 1 + Math.ceil((v - last.b) / Math.max(20, last.b - last.a));
    };
    const move = (e) => {
      state.copy = e.altKey;
      this.root.classList.toggle("is-fill-copy", e.altKey);
      const r3 = indexAt(e.clientY, rows);
      const c = indexAt(e.clientX, cols);
      const down = r3 - src.r2;
      const up2 = src.r1 - r3;
      const right = c - src.c2;
      const left = src.c1 - c;
      const best = Math.max(down, up2, right, left);
      state.plan = best <= 0 ? null : best === down ? { dir: "down", count: down } : best === right ? { dir: "right", count: right } : best === up2 ? { dir: "up", count: up2 } : { dir: "left", count: left };
      this.showFillPreview(src, state.plan, rows, cols);
    };
    const up = (e) => {
      if (e && e.type === "pointerup") state.copy = e.altKey;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      this.root.classList.remove("is-filling", "is-fill-copy");
      this.fillPreview.classList.remove("is-shown");
      const p = state.plan;
      if (!p) return;
      const { table, filled } = fillRange(this.table, src, p.dir, p.count, state.copy);
      if (table === this.table) return;
      this.apply(table, { r: filled.r2, c: filled.c2 });
      this.anchor = { r: filled.r1, c: filled.c1 };
      this.markSel();
    };
    const cancel = () => {
      state.plan = null;
      up();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", cancel);
  }
  /** 第 i 行（或列）在屏幕上的起止 */
  lineBox(i, row) {
    if (row) {
      const tr = this.tableEl.rows[i];
      const b2 = tr?.getBoundingClientRect();
      return b2 ? { a: b2.top, b: b2.bottom } : { a: 0, b: 0 };
    }
    const b = this.tableEl.querySelectorAll("col")[i]?.getBoundingClientRect();
    return b ? { a: b.left, b: b.right } : { a: 0, b: 0 };
  }
  showFillPreview(src, plan, rows, cols) {
    const pv = this.fillPreview;
    if (!plan) {
      pv.classList.remove("is-shown");
      return;
    }
    const ext = (lines, i) => {
      if (i < lines.length && i >= 0) return lines[i];
      const last = lines[lines.length - 1];
      const size = Math.max(20, last.b - last.a);
      const k2 = i - (lines.length - 1);
      return { a: last.b + (k2 - 1) * size, b: last.b + k2 * size };
    };
    const r1 = plan.dir === "up" ? src.r1 - plan.count : plan.dir === "down" ? src.r2 + 1 : src.r1;
    const r22 = plan.dir === "down" ? src.r2 + plan.count : plan.dir === "up" ? src.r1 - 1 : src.r2;
    const c1 = plan.dir === "left" ? src.c1 - plan.count : plan.dir === "right" ? src.c2 + 1 : src.c1;
    const c2 = plan.dir === "right" ? src.c2 + plan.count : plan.dir === "left" ? src.c1 - 1 : src.c2;
    const top = ext(rows, Math.max(0, r1)).a;
    const bottom = ext(rows, r22).b;
    const left = ext(cols, Math.max(0, c1)).a;
    const right = ext(cols, c2).b;
    const base = this.scroller.getBoundingClientRect();
    const k = this.scale();
    pv.setAttribute("style", `left:${(left - base.left) / k + this.scroller.scrollLeft}px;top:${(top - base.top) / k + this.scroller.scrollTop}px;width:${(right - left) / k}px;height:${(bottom - top) / k}px`);
    pv.classList.add("is-shown");
  }
  // ---------- 复制粘贴 ----------
  /** 选区里的内容（被合并盖住的格子是空的） */
  rangeGrid() {
    const r3 = this.rangeRect();
    if (!r3) return [];
    const grid = [];
    for (let i = r3.r1; i <= r3.r2; i++) {
      const row = [];
      for (let j = r3.c1; j <= r3.c2; j++) row.push(isCovered(this.table, i, j) ? "" : shownText(this.table, i, j));
      grid.push(row);
    }
    return grid;
  }
  onCopy(ev, cut) {
    if (this.editing || !this.sel || !ev.clipboardData) return;
    ev.preventDefault();
    const grid = this.rangeGrid();
    const r3 = this.rangeRect();
    ev.clipboardData.setData("text/plain", toTSV(grid));
    ev.clipboardData.setData("text/html", r3 ? this.styledHTML(r3) : toHTML(grid, false));
    if (cut && !this.host.readonly) this.applyKeepRange(clearCells(this.table, this.rangeCells()));
  }
  /**
   * 带样式的 HTML：格子实际显示的底色、文字颜色、加粗、对齐、列宽、合并都写成内联样式，
   * 粘到 Word、飞书、邮件里保留样子。标上 data-ggt，粘回我们自己的表格时用纯文本（Markdown 原文）
   */
  styledHTML(rect) {
    const tb = this.table;
    const esc2 = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const win = this.root.ownerDocument.defaultView ?? window;
    const cols = Array.from(this.tableEl.querySelectorAll("col"));
    let html = '<table data-ggt="1" style="border-collapse:collapse">';
    html += "<colgroup>";
    const k = this.scale();
    for (let c = rect.c1; c <= rect.c2; c++) html += `<col style="width:${Math.round((cols[c]?.getBoundingClientRect().width ?? 80 * k) / k)}px">`;
    html += "</colgroup>";
    for (let r3 = rect.r1; r3 <= rect.r2; r3++) {
      html += "<tr>";
      for (let c = rect.c1; c <= rect.c2; c++) {
        const m = mergeAt(tb, r3, c);
        if (m && (m.r1 !== r3 || m.c1 !== c) && m.r1 >= rect.r1 && m.c1 >= rect.c1) continue;
        const el = this.cellEl({ r: r3, c });
        const cs = el ? win.getComputedStyle(el) : null;
        const styles = ["border:1px solid #d9d9d9", "padding:6px 10px", "vertical-align:top"];
        const a = tb.align[c];
        if (a) styles.push(`text-align:${a}`);
        if (cs) {
          if (cs.backgroundColor && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(cs.backgroundColor)) styles.push(`background-color:${cs.backgroundColor}`);
          if (fgOf(tb, r3, c)) styles.push(`color:${cs.color}`);
          if (Number(cs.fontWeight) >= 600) styles.push("font-weight:600");
        }
        let span = "";
        if (m && m.r1 === r3 && m.c1 === c) {
          const cs2 = Math.min(m.c2, rect.c2) - c + 1;
          const rs2 = Math.min(m.r2, rect.r2) - r3 + 1;
          if (cs2 > 1) span += ` colspan="${cs2}"`;
          if (rs2 > 1) span += ` rowspan="${rs2}"`;
        }
        let inner = esc2(shownText(tb, r3, c)).replace(/\n/g, "<br>");
        const content = el?.querySelector(".ggt-content");
        if (content && el && !el.classList.contains("is-editing")) {
          const clone = content.cloneNode(true);
          clone.querySelectorAll("input.ggt-check").forEach((b) => b.replaceWith(b.checked ? "\u2611 " : "\u2610 "));
          clone.querySelectorAll(".ggt-pill").forEach((pill, i) => {
            const orig = content.querySelectorAll(".ggt-pill")[i];
            const ps = orig ? win.getComputedStyle(orig) : null;
            if (ps) pill.setAttribute("style", `background:${ps.backgroundColor};color:${ps.color};padding:0 8px;border-radius:10px`);
          });
          clone.querySelectorAll("textarea").forEach((x) => x.remove());
          clone.querySelectorAll(":scope > p").forEach((para, i) => {
            if (i > 0) para.before(clone.ownerDocument.createElement("br"));
            para.replaceWith(...Array.from(para.childNodes));
          });
          inner = clone.innerHTML;
        }
        const tag2 = r3 === 0 ? "th" : "td";
        html += `<${tag2}${span} style="${styles.join(";")}">${inner}</${tag2}>`;
      }
      html += "</tr>";
    }
    return html + "</table>";
  }
  onPaste(ev) {
    if (this.editing || !this.sel || this.host.readonly || !ev.clipboardData) return;
    const grid = gridFromClipboard(ev.clipboardData, this.root.ownerDocument);
    if (!grid) return;
    ev.preventDefault();
    const r3 = this.rangeRect() ?? { r1: this.sel.r, c1: this.sel.c, r2: this.sel.r, c2: this.sel.c };
    if (grid.length === 1 && grid[0].length === 1 && this.isMulti()) {
      let next2 = this.table;
      for (const p of this.rangeCells()) {
        const m = mergeAt(next2, p.r, p.c);
        if (!m || m.r1 === p.r && m.c1 === p.c) next2 = setCell(next2, p.r, p.c, grid[0][0]);
      }
      this.applyKeepRange(next2);
      return;
    }
    const next = pasteGrid(this.table, r3.r1, r3.c1, grid);
    this.anchor = null;
    this.apply(next, { r: r3.r1, c: r3.c1 });
    if (grid.length > 1 || grid[0].length > 1) this.setSel({ r: r3.r1 + grid.length - 1, c: r3.c1 + Math.max(...grid.map((x) => x.length)) - 1 }, true, true);
  }
  // ---------- 触屏 ----------
  /**
   * 手指按在格子上：轻点是选中并进入编辑（键盘弹出来），按住不动半秒是菜单，滑动是滚动（什么都不做）。
   * 不在按下时 preventDefault，滚动照常
   */
  touchStart(ev, p) {
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    let moved = false;
    let pressed = false;
    const timer = window.setTimeout(() => {
      if (moved) return;
      pressed = true;
      this.longPressAt = performance.now();
      this.setSel(p, false);
      this.openMenu(this.cellMenu(p), x0, y0);
    }, 500);
    const move = (e) => {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) {
        moved = true;
        window.clearTimeout(timer);
      }
    };
    const end = (e) => {
      window.clearTimeout(timer);
      this.tableEl.removeEventListener("pointermove", move);
      this.tableEl.removeEventListener("pointerup", end);
      this.tableEl.removeEventListener("pointercancel", end);
      if (moved || pressed || e.type === "pointercancel") return;
      const same = this.sel && this.sel.r === p.r && this.sel.c === p.c;
      if (same && this.editing) return;
      this.setSel(p, true);
      this.startEdit(true);
    };
    this.tableEl.addEventListener("pointermove", move);
    this.tableEl.addEventListener("pointerup", end);
    this.tableEl.addEventListener("pointercancel", end);
  }
  // ---------- 列宽 ----------
  /** 指针离哪条列边线（每列的右边）不到 4 像素，就把调列宽的线放到那里；不在附近就藏起来 */
  placeResizeBar(x, y) {
    const bar = this.resizeBar;
    const t3 = this.tableEl.getBoundingClientRect();
    let hit = -1;
    let at = 0;
    const fb = this.fillHandle.classList.contains("is-shown") ? this.fillHandle.getBoundingClientRect() : null;
    const onFill = !!fb && x >= fb.left - 4 && x <= fb.right + 4 && y >= fb.top - 4 && y <= fb.bottom + 4;
    if (!onFill && y >= t3.top && y <= t3.bottom && !this.root.classList.contains("is-dragging")) {
      const under = Array.from(this.tableEl.querySelectorAll(".ggt-cell")).find((el) => {
        const b = el.getBoundingClientRect();
        return x >= b.left - 4 && x <= b.right + 4 && y >= b.top && y <= b.bottom && el.colSpan > 1;
      });
      const c1 = under ? Number(under.dataset.c) : -1;
      const c2 = under ? c1 + under.colSpan - 1 : -1;
      const cols = Array.from(this.tableEl.querySelectorAll("col"));
      cols.forEach((col, c) => {
        if (c >= c1 && c < c2) return;
        const right = col.getBoundingClientRect().right;
        if (hit < 0 && Math.abs(x - right) <= 4) {
          hit = c;
          at = right;
        }
      });
    }
    if (hit < 0) {
      bar.classList.remove("is-shown");
      return;
    }
    const base = this.root.getBoundingClientRect();
    bar.dataset.c = String(hit);
    const k = this.scale();
    bar.setAttribute("style", `left:${(at - base.left) / k - 4}px;top:${(t3.top - base.top) / k}px;height:${t3.height / k}px`);
    bar.classList.add("is-shown");
  }
  startResize(ev, handle) {
    if (this.host.readonly) return;
    ev.preventDefault();
    ev.stopPropagation();
    const c = Number(handle.dataset.c);
    const col = this.tableEl.querySelectorAll("col")[c];
    if (!col || Number.isNaN(c)) return;
    const k = this.scale();
    this.resize = { c, startX: ev.clientX, startW: col.getBoundingClientRect().width / k, col };
    const startLeft = parseFloat(handle.style.left) || 0;
    handle.classList.add("is-active");
    this.root.classList.add("is-resizing");
    try {
      handle.setPointerCapture(ev.pointerId);
    } catch {
    }
    const move = (e) => {
      const r3 = this.resize;
      if (!r3) return;
      const w = Math.max(40, Math.round(r3.startW + (e.clientX - r3.startX) / k));
      r3.col.style.width = `${w}px`;
      const tr = this.tableEl.getBoundingClientRect();
      const base = this.root.getBoundingClientRect();
      handle.setAttribute("style", `left:${startLeft + (w - r3.startW)}px;top:${(tr.top - base.top) / k}px;height:${tr.height / k}px`);
      this.placeHandles();
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      handle.classList.remove("is-active");
      this.root.classList.remove("is-resizing");
      const r3 = this.resize;
      this.resize = null;
      if (!r3) return;
      const w = parseFloat(r3.col.style.width);
      if (Math.abs(w - r3.startW) >= 1) this.apply(setWidth(this.table, r3.c, w));
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }
  // ---------- 手柄、加号 ----------
  handle(cls, label, icon2) {
    const doc = this.root.ownerDocument;
    const el = this.root.appendChild(doc.createElement("button"));
    el.type = "button";
    el.className = `ggt-handle ${cls}`;
    el.setAttribute("aria-label", label);
    el.tabIndex = -1;
    if (this.host.setIcon) this.host.setIcon(el, icon2);
    else el.textContent = cls.includes("row") ? "\u22EE" : "\u22EF";
    const row = cls.includes("row");
    el.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.button !== 0 || el.dataset.r === void 0) return;
      const p = { r: Number(el.dataset.r), c: Number(el.dataset.c) };
      this.handleDrag(ev, el, row, p);
    });
    el.addEventListener("click", (ev) => ev.preventDefault());
    return el;
  }
  /** 按住行 / 列手柄：拖出去超过几像素就是拖动换位置，否则松开时打开菜单 */
  handleDrag(ev, handle, row, p) {
    if (this.editing) this.commit();
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    const from = row ? p.r : p.c;
    let dragging = false;
    let target = null;
    const doc = this.root.ownerDocument;
    const line = doc.createElement("div");
    line.className = "ggt-drop-line" + (row ? " is-row" : " is-col");
    try {
      handle.setPointerCapture(ev.pointerId);
    } catch {
    }
    const marked = () => Array.from(this.tableEl.querySelectorAll(row ? `.ggt-cell[data-r="${from}"]` : `.ggt-cell[data-c="${from}"]`));
    const slotAt = (x, y) => {
      const cells = row ? Array.from({ length: rowCount(this.table) - 1 }, (_, i) => this.cellEl({ r: i + 1, c: 0 })) : Array.from({ length: colCount(this.table) }, (_, c) => this.cellEl({ r: 0, c }));
      const rects = cells.map((c) => c?.getBoundingClientRect()).filter((r3) => !!r3);
      let slot = rects.length;
      for (let i = 0; i < rects.length; i++) {
        const mid = row ? rects[i].top + rects[i].height / 2 : rects[i].left + rects[i].width / 2;
        if ((row ? y : x) < mid) {
          slot = i;
          break;
        }
      }
      const edge = slot < rects.length ? row ? rects[slot].top : rects[slot].left : row ? rects[rects.length - 1].bottom : rects[rects.length - 1].right;
      const fromIdx = row ? from - 1 : from;
      const dest = slot > fromIdx ? slot - 1 : slot;
      return { index: row ? dest + 1 : dest, at: edge };
    };
    const fixed = row && from === 0;
    const move = (e) => {
      if (fixed) return;
      if (!dragging) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        dragging = true;
        this.root.classList.add("is-dragging");
        for (const c of marked()) c.classList.add("is-drag-source");
        this.root.appendChild(line);
      }
      const { index, at } = slotAt(e.clientX, e.clientY);
      target = index;
      const base = this.root.getBoundingClientRect();
      const t3 = this.tableEl.getBoundingClientRect();
      const k = this.scale();
      if (row) line.setAttribute("style", `top:${(at - base.top) / k - 1}px;left:${(t3.left - base.left) / k}px;width:${t3.width / k}px`);
      else line.setAttribute("style", `left:${(at - base.left) / k - 1}px;top:${(t3.top - base.top) / k}px;height:${t3.height / k}px`);
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      line.remove();
      this.root.classList.remove("is-dragging");
      for (const c of marked()) c.classList.remove("is-drag-source");
      if (!dragging) {
        if (this.editing) this.commit();
        this.anchor = row ? { r: p.r, c: 0 } : { r: 0, c: p.c };
        this.sel = row ? { r: p.r, c: colCount(this.table) - 1 } : { r: rowCount(this.table) - 1, c: p.c };
        this.lineSel = true;
        this.markSel();
        this.input.focus({ preventScroll: true });
        const rect = handle.getBoundingClientRect();
        this.openMenu(row ? this.rowMenu(p) : this.colMenu(p), rect.left, rect.bottom + 4);
        return;
      }
      if (target === null || target === from) return;
      if (row) this.apply(moveRow(this.table, from, target), { r: target, c: p.c });
      else this.apply(moveCol(this.table, from, target), { r: p.r, c: target });
    };
    const cancel = () => {
      dragging = false;
      target = null;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      line.remove();
      this.root.classList.remove("is-dragging");
      for (const c of marked()) c.classList.remove("is-drag-source");
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", cancel);
  }
  addButton(cls, label, run) {
    const doc = this.root.ownerDocument;
    const el = this.root.appendChild(doc.createElement("button"));
    el.type = "button";
    el.className = `ggt-add ${cls}`;
    el.setAttribute("aria-label", label);
    el.tabIndex = -1;
    if (this.host.setIcon) this.host.setIcon(el, "plus");
    else el.textContent = "+";
    el.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (!this.host.readonly) run();
    });
    return el;
  }
  /** 行手柄放在悬停（或选中）那一行的左边框上，列手柄放在那一列的上边框上 */
  /** 滚动区域在屏幕上看得见的那一块（表格横向 / 纵向滚动时，手柄不能跟着跑到外面去） */
  visibleBox() {
    const sc2 = this.scroller;
    const r3 = sc2.getBoundingClientRect();
    const k = this.scale();
    const left = r3.left + sc2.clientLeft * k;
    const top = r3.top + sc2.clientTop * k;
    return { left, top, right: left + sc2.clientWidth * k, bottom: top + sc2.clientHeight * k };
  }
  placeHandles() {
    const vis = this.visibleBox();
    {
      const base2 = this.root.getBoundingClientRect();
      const tr = this.tableEl.getBoundingClientRect();
      const k2 = this.scale();
      const x = Math.max(tr.left, vis.left);
      const y = Math.max(tr.top, vis.top);
      this.cornerBtn.setAttribute("style", `left:${(x - base2.left) / k2}px;top:${(y - base2.top) / k2}px`);
    }
    const p = this.hover ?? this.sel;
    const show = !!p && !this.host.readonly && !this.resize;
    this.rowHandle.classList.toggle("is-shown", show);
    this.colHandle.classList.toggle("is-shown", show);
    if (!show || !p) return;
    const base = this.root.getBoundingClientRect();
    const cell = this.cellEl(p);
    const first = this.cellEl({ r: p.r, c: 0 });
    const head = this.cellEl({ r: 0, c: p.c });
    if (!cell || !first || !head) return;
    const fr = first.getBoundingClientRect();
    const hr = head.getBoundingClientRect();
    const k = this.scale();
    const rowMid = fr.top + fr.height / 2;
    const colMid = hr.left + hr.width / 2;
    if (rowMid < vis.top || rowMid > vis.bottom) this.rowHandle.classList.remove("is-shown");
    if (colMid < vis.left || colMid > vis.right) this.colHandle.classList.remove("is-shown");
    this.rowHandle.style.top = `${(rowMid - base.top) / k}px`;
    this.rowHandle.style.left = `${(Math.max(fr.left, vis.left) - base.left) / k}px`;
    this.rowHandle.dataset.r = String(p.r);
    this.rowHandle.classList.toggle("is-fixed", p.r === 0);
    this.rowHandle.dataset.c = String(p.c);
    this.colHandle.style.left = `${(colMid - base.left) / k}px`;
    this.colHandle.style.top = `${(Math.max(hr.top, vis.top) - base.top) / k}px`;
    this.colHandle.dataset.r = String(p.r);
    this.colHandle.dataset.c = String(p.c);
  }
  // ---------- 菜单 ----------
  /** 整张表的菜单（左上角按钮） */
  tableMenu() {
    const tb = this.table;
    const keep = (next) => this.applyKeepRange(next);
    const look = (style) => ({
      title: style ? t2(`style_${style}`) : t2("followSettings"),
      checked: (tb.meta.style ?? null) === style,
      run: () => keep(setTableLook(this.table, { style }))
    });
    const dens = (density) => ({
      title: density ? t2(`density_${density}`) : t2("followSettings"),
      checked: (tb.meta.density ?? null) === density,
      run: () => keep(setTableLook(this.table, { density }))
    });
    const align = (a, title, icon2) => ({
      title,
      icon: icon2,
      checked: tb.align.every((x) => (x ?? "left") === a),
      run: () => keep(alignAll(this.table, a))
    });
    return [
      { title: t2("tableStyle") },
      look(null),
      ...TABLE_STYLES.map((x) => look(x)),
      { separator: true },
      { title: t2("rowSpacing") },
      dens(null),
      ...TABLE_DENSITIES.map((x) => dens(x)),
      { separator: true },
      align("left", t2("alignAllLeft"), "align-left"),
      align("center", t2("alignAllCenter"), "align-center"),
      align("right", t2("alignAllRight"), "align-right"),
      { separator: true },
      { title: t2("headerColumn"), icon: "panel-left", checked: !!tb.meta.headerCol, run: () => keep(setTableLook(this.table, { headerCol: !this.table.meta.headerCol })) },
      { separator: true },
      { title: t2("distributeCols"), icon: "columns-3", run: () => keep(setWidths(this.table, this.colWidths().map((_, _i, all) => all.reduce((a, b) => a + b, 0) / all.length))) },
      { title: t2("fitWidth"), icon: "move-horizontal", run: () => keep(setWidths(this.table, this.fitWidths())) },
      { title: t2("autoWidthAll"), icon: "move-horizontal", disabled: !tb.meta.w?.some((x) => x != null), run: () => keep(autoWidthAll(this.table)) },
      { title: t2("clearAllBg"), icon: "paintbrush", disabled: !Object.keys(tb.meta.bg ?? {}).length && !Object.keys(tb.meta.fg ?? {}).length, run: () => keep(clearAllBg(this.table)) }
    ];
  }
  /** 每列现在实际的宽度 */
  colWidths() {
    const k = this.scale();
    return Array.from(this.tableEl.querySelectorAll("col")).map((c) => c.getBoundingClientRect().width / k);
  }
  /** 撑满页面：按现在各列的比例放大 / 缩小到正文的可用宽度 */
  fitWidths() {
    const ws = this.colWidths();
    const sum = ws.reduce((a, b) => a + b, 0) || 1;
    const host = this.root.parentElement;
    const avail = (host?.clientWidth ?? sum) - 4;
    return ws.map((w) => w / sum * avail);
  }
  rowMenu(p) {
    const tb = this.table;
    const head = p.r === 0;
    return [
      ...this.insertRowItems(p),
      { title: t2("duplicateRow"), icon: "copy-plus", disabled: head, run: () => this.apply(duplicateRow(tb, p.r), { r: p.r + 1, c: p.c }) },
      { separator: true },
      { title: t2("moveRowUp"), icon: "arrow-up", disabled: p.r <= 1, run: () => this.apply(moveRow(tb, p.r, p.r - 1), { r: p.r - 1, c: p.c }) },
      { title: t2("moveRowDown"), icon: "arrow-down", disabled: head || p.r >= rowCount(tb) - 1, run: () => this.apply(moveRow(tb, p.r, p.r + 1), { r: p.r + 1, c: p.c }) },
      { separator: true },
      ...this.colorItems(Array.from({ length: colCount(tb) }, (_, c) => ({ r: p.r, c }))),
      { separator: true },
      { title: t2("deleteRow"), icon: "trash-2", danger: true, disabled: head || rowCount(tb) <= 2, run: () => this.apply(deleteRow(tb, p.r), { r: Math.min(p.r, rowCount(tb) - 2), c: p.c }) }
    ];
  }
  colMenu(p) {
    const tb = this.table;
    return [
      ...this.insertColItems(p),
      { title: t2("duplicateCol"), icon: "copy-plus", run: () => this.apply(duplicateCol(tb, p.c), { r: p.r, c: p.c + 1 }) },
      { separator: true },
      ...this.calcItems(p.c),
      { title: tb.meta.opts?.[p.c] ? t2("statusOff") : t2("statusOn"), icon: "tags", run: () => this.apply(setOptionsCol(tb, p.c, !tb.meta.opts?.[p.c]), p) },
      { separator: true },
      { title: t2("sortAsc"), icon: "arrow-down-a-z", disabled: !canSortRows(tb), run: () => this.apply(sortRows(tb, p.c, false, this.hasTotalRow()), p) },
      { title: t2("sortDesc"), icon: "arrow-up-z-a", disabled: !canSortRows(tb), run: () => this.apply(sortRows(tb, p.c, true, this.hasTotalRow()), p) },
      { separator: true },
      { title: t2("moveColLeft"), icon: "arrow-left", disabled: p.c === 0, run: () => this.apply(moveCol(tb, p.c, p.c - 1), { r: p.r, c: p.c - 1 }) },
      { title: t2("moveColRight"), icon: "arrow-right", disabled: p.c >= colCount(tb) - 1, run: () => this.apply(moveCol(tb, p.c, p.c + 1), { r: p.r, c: p.c + 1 }) },
      { separator: true },
      ...this.alignItems(p.c),
      { title: t2("autoWidth"), icon: "move-horizontal", disabled: widthOf(tb, p.c) == null, run: () => this.apply(setWidth(tb, p.c, null), p) },
      { separator: true },
      ...this.colorItems(Array.from({ length: rowCount(tb) }, (_, r3) => ({ r: r3, c: p.c }))),
      { separator: true },
      { title: t2("deleteCol"), icon: "trash-2", danger: true, disabled: colCount(tb) <= 1, run: () => this.apply(deleteCol(tb, p.c), { r: p.r, c: Math.min(p.c, colCount(tb) - 2) }) }
    ];
  }
  cellMenu(p) {
    const tb = this.table;
    const multi = this.isMulti();
    const rect = this.rangeRect();
    const merged = mergeAt(tb, p.r, p.c);
    const mergeItems = [];
    if (multi && rect) mergeItems.push({ title: t2("mergeCells"), icon: "combine", run: () => this.apply(mergeCells(tb, rect), { r: rect.r1, c: rect.c1 }) });
    if (merged) mergeItems.push({ title: t2("unmergeCells"), icon: "split", run: () => this.apply(unmergeAt(tb, p.r, p.c), { r: merged.r1, c: merged.c1 }) });
    const cells = multi ? this.rangeCells() : [p];
    const cols = multi && rect ? Array.from({ length: rect.c2 - rect.c1 + 1 }, (_, i) => rect.c1 + i) : [p.c];
    return [
      ...this.insertRowItems(p, merged?.r2),
      ...this.insertColItems(p, merged?.c2),
      { separator: true },
      ...mergeItems,
      ...mergeItems.length ? [{ separator: true }] : [],
      ...this.alignItems(cols),
      { separator: true },
      ...this.statusColorItems(p),
      ...this.colorItems(cells),
      { separator: true },
      { title: CHECK_RE.test(tb.cells[p.r][p.c]) ? t2("removeCheckbox") : t2("addCheckbox"), icon: "square-check", disabled: multi, run: () => this.apply(setCell(tb, p.r, p.c, CHECK_RE.test(tb.cells[p.r][p.c]) ? tb.cells[p.r][p.c].replace(CHECK_RE, "").trimStart() : `[ ] ${tb.cells[p.r][p.c]}`.trimEnd()), p) },
      { title: t2("clearCell"), icon: "eraser", disabled: !cells.some((c) => tb.cells[c.r][c.c]), run: () => this.apply(clearCells(tb, cells), this.sel ?? p) },
      { title: t2("deleteRow"), icon: "trash-2", danger: true, disabled: p.r === 0 || rowCount(tb) <= 2 || multi, run: () => this.apply(deleteRow(tb, p.r), { r: Math.min(p.r, rowCount(tb) - 2), c: p.c }) },
      { title: t2("deleteCol"), icon: "trash-2", danger: true, disabled: colCount(tb) <= 1 || multi, run: () => this.apply(deleteCol(tb, p.c), { r: p.r, c: Math.min(p.c, colCount(tb) - 2) }) }
    ];
  }
  /** 插入行：选区跨了几行就一次插几行 */
  insertRowItems(p, below = p.r) {
    const tb = this.table;
    const r3 = this.rangeRect();
    const k = this.isMulti() && r3 ? r3.r2 - r3.r1 + 1 : 1;
    const top = this.isMulti() && r3 ? r3.r1 : p.r;
    const bottom = this.isMulti() && r3 ? r3.r2 : below;
    const n = (key) => t2(key).replace("{n}", String(k));
    return [
      { title: n(k > 1 ? "insertRowsAbove" : "insertRowAbove"), icon: "arrow-up-to-line", disabled: top === 0, run: () => this.apply(insertRows(tb, top, k), { r: top, c: p.c }) },
      { title: n(k > 1 ? "insertRowsBelow" : "insertRowBelow"), icon: "arrow-down-to-line", run: () => this.apply(insertRows(tb, bottom + 1, k), { r: bottom + 1, c: p.c }) }
    ];
  }
  /** 插入列：选区跨了几列就一次插几列 */
  insertColItems(p, right = p.c) {
    const tb = this.table;
    const r3 = this.rangeRect();
    const k = this.isMulti() && r3 ? r3.c2 - r3.c1 + 1 : 1;
    const left = this.isMulti() && r3 ? r3.c1 : p.c;
    const rr = this.isMulti() && r3 ? r3.c2 : right;
    const n = (key) => t2(key).replace("{n}", String(k));
    return [
      { title: n(k > 1 ? "insertColsLeft" : "insertColLeft"), icon: "arrow-left-to-line", run: () => this.apply(insertCols(tb, left, k), { r: p.r, c: left }) },
      { title: n(k > 1 ? "insertColsRight" : "insertColRight"), icon: "arrow-right-to-line", run: () => this.apply(insertCols(tb, rr + 1, k), { r: p.r, c: rr + 1 }) }
    ];
  }
  /** 状态列的格子：改这个状态的颜色（整列同一个状态一起变） */
  statusColorItems(p) {
    const v = this.table.cells[p.r][p.c].trim();
    const opts = this.table.meta.opts?.[p.c];
    if (!opts || !v || p.r === 0) return [];
    return [
      { title: t2("statusColor").replace("{v}", v) },
      ...CELL_COLORS.map((color) => ({ swatch: color, title: t2(color), checked: opts[v] === color, run: () => this.applyKeepRange(setOptionColor(this.table, p.c, v, color)) })),
      { separator: true }
    ];
  }
  /** 合计：这一列怎么算（求和、平均……），勾着的是现在的 */
  calcItems(c) {
    const cur = this.table.meta.calc?.[c] ?? null;
    const item = (how) => ({
      title: how ? t2(`calc_${how}`) : t2("calc_none"),
      checked: cur === how,
      disabled: !how && !cur,
      run: () => this.apply(setCalc(this.table, c, how, t2("totalLabel")), this.sel ?? void 0)
    });
    return [{ title: t2("calcTitle") }, ...CALCS.map((x) => item(x)), item(null), { separator: true }];
  }
  /** 有没有合计行 */
  hasTotalRow() {
    return hasTotal(this.table);
  }
  /** 对齐（一列或选区里的几列） */
  alignItems(c) {
    const cols = Array.isArray(c) ? c : [c];
    const cur = new Set(cols.map((x) => this.table.align[x] ?? "left"));
    const one = cur.size === 1 ? [...cur][0] : null;
    const keep = () => ({ sel: this.sel, anchor: this.anchor });
    const item = (a, title, icon2) => ({
      title,
      icon: icon2,
      checked: one === a,
      run: () => {
        const k = keep();
        let next = this.table;
        for (const x of cols) next = setAlign(next, x, a);
        this.apply(next, k.sel ?? void 0);
        if (k.anchor) {
          this.anchor = k.anchor;
          this.markSel();
        }
      }
    });
    return [item("left", t2("alignLeft"), "align-left"), item("center", t2("alignCenter"), "align-center"), item("right", t2("alignRight"), "align-right")];
  }
  /** 底色：一排色块，标题是「底色」 */
  colorItems(cells) {
    const current2 = new Set(cells.map((p) => bgOf(this.table, p.r, p.c) ?? "none"));
    const one = current2.size === 1 ? [...current2][0] : null;
    const fgs = new Set(cells.map((p) => fgOf(this.table, p.r, p.c) ?? "none"));
    const oneFg = fgs.size === 1 ? [...fgs][0] : null;
    return [
      { title: t2("color") },
      { swatch: "none", title: t2("noColor"), checked: one === "none", run: () => this.applyKeepRange(setBg(this.table, cells, null)) },
      ...CELL_COLORS.map((color) => ({ swatch: color, title: t2(color), checked: one === color, run: () => this.applyKeepRange(setBg(this.table, cells, color)) })),
      { title: t2("textColor") },
      { swatch: "none", textSwatch: true, title: t2("defaultText"), checked: oneFg === "none", run: () => this.applyKeepRange(setFg(this.table, cells, null)) },
      ...CELL_COLORS.map((color) => ({ swatch: color, textSwatch: true, title: t2(color), checked: oneFg === color, run: () => this.applyKeepRange(setFg(this.table, cells, color)) }))
    ];
  }
  /** 自己画的弹出菜单：样式统一，色块能排成一行，手机上也好点 */
  openMenu(items, x, y) {
    this.closePopover();
    const doc = this.root.ownerDocument;
    const pop = doc.body.appendChild(doc.createElement("div"));
    pop.className = "ggt-menu";
    pop.setAttribute("role", "menu");
    let swatches = null;
    for (const item of items) {
      if (item.separator) {
        swatches = null;
        if (pop.lastElementChild && !pop.lastElementChild.classList.contains("ggt-menu-sep")) pop.appendChild(doc.createElement("div")).className = "ggt-menu-sep";
        continue;
      }
      if (item.swatch) {
        if (!swatches) {
          swatches = pop.appendChild(doc.createElement("div"));
          swatches.className = "ggt-menu-swatches";
        }
        const b2 = swatches.appendChild(doc.createElement("button"));
        b2.type = "button";
        b2.className = "ggt-swatch" + (item.checked ? " is-checked" : "") + (item.textSwatch ? " is-text" : "");
        if (item.textSwatch) {
          b2.dataset.fg = item.swatch;
          b2.textContent = "A";
        } else b2.dataset.bg = item.swatch;
        b2.setAttribute("aria-label", item.title ?? "");
        b2.title = item.title ?? "";
        b2.addEventListener("click", () => {
          this.closePopover();
          item.run?.();
        });
        continue;
      }
      if (!item.run) {
        swatches = null;
        const label = pop.appendChild(doc.createElement("div"));
        label.className = "ggt-menu-label";
        label.textContent = item.title ?? "";
        continue;
      }
      const b = pop.appendChild(doc.createElement("button"));
      b.type = "button";
      b.className = "ggt-menu-item" + (item.danger ? " is-danger" : "") + (item.checked ? " is-checked" : "");
      b.disabled = !!item.disabled;
      b.setAttribute("role", "menuitem");
      const ic = b.appendChild(doc.createElement("span"));
      ic.className = "ggt-menu-icon";
      if (item.icon && this.host.setIcon) this.host.setIcon(ic, item.icon);
      b.appendChild(doc.createElement("span")).textContent = item.title ?? "";
      if (item.checked) {
        const ck = b.appendChild(doc.createElement("span"));
        ck.className = "ggt-menu-check";
        if (this.host.setIcon) this.host.setIcon(ck, "check");
        else ck.textContent = "\u2713";
      }
      b.addEventListener("click", () => {
        this.closePopover();
        item.run?.();
      });
    }
    if (pop.lastElementChild?.classList.contains("ggt-menu-sep")) pop.lastElementChild.remove();
    const vw = doc.documentElement.clientWidth;
    const vh = doc.documentElement.clientHeight;
    const r3 = pop.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(x, vw - r3.width - 8))}px`;
    pop.style.top = `${Math.max(8, y + r3.height > vh - 8 ? Math.max(8, y - r3.height) : y)}px`;
    pop.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        this.closePopover();
        this.input.focus({ preventScroll: true });
      }
    });
    this.popover = pop;
  }
  closePopover() {
    this.popover?.remove();
    this.popover = null;
  }
};
function htmlCellText(el) {
  const parts = [];
  const walk2 = (n) => {
    if (n.nodeType === 3) parts.push(n.textContent ?? "");
    else if (n.nodeName === "BR") parts.push("\n");
    else {
      const block = /^(P|DIV|LI)$/.test(n.nodeName) && parts.length && !parts[parts.length - 1].endsWith("\n");
      if (block) parts.push("\n");
      n.childNodes.forEach(walk2);
    }
  };
  walk2(el);
  return parts.join("").replace(/\u00a0/g, " ").trim();
}
function gridFromClipboard(data, doc) {
  const html = data.getData("text/html");
  if (html && /data-ggt="1"/.test(html) && data.getData("text/plain")) return fromTSV(data.getData("text/plain"));
  if (html && /<table/i.test(html)) {
    const parsed = new (doc.defaultView ?? window).DOMParser().parseFromString(html, "text/html");
    const table = parsed.querySelector("table");
    if (table) {
      const grid = Array.from(table.querySelectorAll("tr")).map((tr) => Array.from(tr.querySelectorAll("td, th")).map(htmlCellText));
      if (grid.length && grid.some((r3) => r3.length)) return grid;
    }
  }
  const text = data.getData("text/plain");
  if (!text) return null;
  const lines = text.replace(/\r\n?/g, "\n").trim().split("\n");
  if (lines.length >= 2 && lines[0].includes("|") && isDelimiterRow(lines[1])) {
    const t3 = parseTable(lines);
    if (t3) return t3.cells;
  }
  return fromTSV(text);
}

// src/table/core/find.ts
var TBLFM_RE = /^<!--\s*TBLFM:.*-->\s*$/;
var BLOCK_ID_RE = /^\^[A-Za-z0-9-]+\s*$/;
var FENCE_RE = /^[ \t]*(`{3,}|~{3,})/;
var LIST_RE = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
function indentOf2(line) {
  return /^[ \t]*/.exec(line)[0];
}
function indentWidth(ws) {
  let w = 0;
  for (const ch of ws) w += ch === "	" ? 4 : 1;
  return w;
}
function strip(line, indent) {
  if (line === void 0 || !line.startsWith(indent)) return null;
  const rest = line.slice(indent.length);
  return /^\s/.test(rest) ? null : rest;
}
function ownerOf(lines, i, indent) {
  const w = indentWidth(indent);
  for (let j = i - 1; j >= 0; j--) {
    const l = lines[j];
    if (!l.trim()) continue;
    if (indentWidth(indentOf2(l)) < w) return LIST_RE.test(l) ? j : null;
  }
  return null;
}
function rowLike(line) {
  if (!line.trim() || !line.includes("|")) return false;
  if (/^\s/.test(line) || line.startsWith(">") || line.startsWith("<!--")) return false;
  return true;
}
function blockBoundary(line) {
  const t3 = line.trim();
  return t3 === "" || /^#{1,6}\s/.test(t3) || t3.startsWith("<!--") && t3.endsWith("-->");
}
function findTables(lines) {
  const out = [];
  let i = 0;
  if (lines[0]?.trim() === "---") {
    const close = lines.findIndex((l, j) => j > 0 && (l.trim() === "---" || l.trim() === "..."));
    if (close > 0) i = close + 1;
  }
  let fence = null;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const f = FENCE_RE.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.trim() === f[1].trim()) fence = null;
      continue;
    }
    if (f) {
      fence = f[1];
      continue;
    }
    const indent = indentOf2(line);
    const head = line.slice(indent.length);
    const delim = strip(lines[i + 1], indent);
    if (!rowLike(head) || delim === null || !isDelimiterRow(delim)) continue;
    if (splitRow(head).length !== splitRow(delim).length) continue;
    let owner = null;
    if (indent) {
      owner = ownerOf(lines, i, indent);
      if (owner === null || indentWidth(indent) <= indentWidth(indentOf2(lines[owner]))) continue;
      if (i - 1 !== owner && lines[i - 1].trim() !== "") continue;
    } else if (i > 0 && !blockBoundary(lines[i - 1])) {
      continue;
    }
    let end = i + 2;
    for (; ; ) {
      const row = strip(lines[end], indent);
      if (row === null || !rowLike(row)) break;
      end++;
    }
    const tail = [];
    let k = end;
    const at = (n) => strip(lines[n], indent);
    if (k < lines.length && BLOCK_ID_RE.test(at(k) ?? "")) {
      tail.push(at(k++));
      if (k < lines.length && lines[k].trim() === "") {
        tail.push("");
        k++;
      }
    } else {
      while (k < lines.length && TBLFM_RE.test(at(k) ?? "")) tail.push(at(k++));
    }
    const blockIdNoBlank = tail.length === 1 && BLOCK_ID_RE.test(tail[0]);
    const metaText = k < lines.length ? at(k) : null;
    const meta = !blockIdNoBlank && metaText !== null ? parseMetaLine(metaText) : null;
    const metaLine2 = meta ? k : null;
    const stop = meta ? k + 1 : k;
    out.push({ start: i, end, metaLine: metaLine2, meta, stop, tail, indent, owner });
    i = stop - 1;
  }
  return out;
}
function blockRows(lines, b) {
  return lines.slice(b.start, b.end).map((l) => l.slice(b.indent.length));
}
function writeBlock(t3, b) {
  return serializeBlock(t3, b.tail).map((l) => l === "" ? l : b.indent + l);
}
function blockTable(lines, b) {
  return parseTable(blockRows(lines, b), b.meta);
}

// src/markdown.ts
var COLOR_NAMES = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink", "gray"];
var HEADING_RE = /^(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
var LIST_RE2 = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
var FENCE_RE2 = /^[ \t]{0,3}(`{3,}|~{3,})/;
var MARKER_RE = /[ \t]*%%[ \t]*((?:[^%]|%(?!%))*?)[ \t]*%%[ \t]*$/;
var BLOCK_ID_RE2 = /[ \t]+\^([A-Za-z0-9-]+)[ \t]*$/;
function splitBlockId(text) {
  const m = BLOCK_ID_RE2.exec(text);
  if (!m) return { text };
  return { text: text.slice(0, m.index).trimEnd(), blockId: m[1] };
}
function newBlockId() {
  return Math.random().toString(36).slice(2, 8);
}
var HEX_RE = /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
function parseNodeColors(input) {
  const out = [];
  for (const raw of input.split(/[,，\s]+/)) {
    const t3 = raw.trim().toLowerCase();
    const c = COLOR_NAMES.includes(t3) ? t3 : HEX_RE.test(t3) && t3.startsWith("#") ? t3 : null;
    if (c && !out.includes(c)) out.push(c);
  }
  return out.length ? out : [...COLOR_NAMES];
}
var DEFAULT_STYLE = {
  indent: "	",
  bullet: "-",
  blankBeforeList: false,
  blankBeforeHeading: true,
  maxHeadingLevel: 3
};
var REL_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
var MARKER_TOKEN_RE = /(box|summary|callout)(?:=(\d+))?(?:[ \t]*"((?:[^"%]|%(?!%))*)")?(?=\s|$)|rel=([A-Za-z0-9_-]{1,32})(?:[ \t]*"((?:[^"%]|%(?!%))*)")?(?=\s|$)|\S+/g;
function markerText(s) {
  return s.replace(/"/g, "").replace(/%{2,}/g, "%").replace(/[\r\n]+/g, " ").trim();
}
function calloutToMarker(s) {
  let open = false;
  return s.replace(/"/g, () => {
    open = !open;
    return open ? "\u201C" : "\u201D";
  }).replace(/%{2,}/g, "%").split(/\r?\n/).map((l) => l.trim()).join("<br>").replace(/^(<br>)+|(<br>)+$/g, "").trim();
}
function calloutFromMarker(s) {
  return s.replace(/<br\s*\/?>/gi, "\n").trim();
}
function splitMarker(text) {
  const m = MARKER_RE.exec(text);
  const marker = { folded: false };
  if (!m) return { text: text.trimEnd(), marker };
  const tokens = [...m[1].matchAll(MARKER_TOKEN_RE)];
  if (tokens.length === 0) return { text: text.trimEnd(), marker };
  let sw;
  let isFloat = false;
  let fx;
  let fy;
  for (const tok of tokens) {
    const t3 = tok[0];
    const lower = t3.toLowerCase();
    if (tok[4] !== void 0) {
      (marker.rels ?? (marker.rels = [])).push({ to: tok[4], label: tok[5]?.trim() ?? "" });
    } else if (/^c=-?\d{1,6},-?\d{1,6}$/.test(lower) && marker.rels?.length) {
      const [x, y] = lower.slice(2).split(",").map(Number);
      marker.rels[marker.rels.length - 1].c = { x, y };
    } else if (/^id=/.test(lower) && REL_ID_RE.test(t3.slice(3))) {
      marker.anchor = t3.slice(3);
    } else if (tok[1] === "box") {
      marker.box = { span: Math.max(1, Number(tok[2] ?? 1)), title: tok[3]?.trim() ?? "" };
    } else if (tok[1] === "summary") {
      marker.summary = { span: Math.max(1, Number(tok[2] ?? 1)), text: tok[3]?.trim() ?? "" };
    } else if (tok[1] === "callout") {
      if (tok[2] !== void 0) return { text: text.trimEnd(), marker: { folded: false } };
      const c = calloutFromMarker(tok[3] ?? "");
      if (c) marker.callout = c;
    } else if (/^cc=/.test(lower) && (COLOR_NAMES.includes(lower.slice(3)) || HEX_RE.test(lower.slice(3)))) {
      const c = lower.slice(3);
      marker.calloutColor = c.startsWith("#") || COLOR_NAMES.includes(c) ? c : `#${c}`;
    } else if (/^summary-topic=\d{1,3}$/.test(lower)) {
      marker.summaryTopic = Math.max(1, Number(lower.slice(14)));
    } else if (/^sw=\d{1,6}$/.test(lower)) {
      sw = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, Number(lower.slice(3))));
    } else if (/^w=\d{1,6}$/.test(lower)) {
      marker.width = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, Number(lower.slice(2))));
    } else if (lower === "left" || lower === "right") {
      marker.side = lower;
    } else if (lower === "float") {
      isFloat = true;
    } else if (/^[xy]=-?\d{1,6}$/.test(lower)) {
      if (lower[0] === "x") fx = Number(lower.slice(2));
      else fy = Number(lower.slice(2));
    } else if (lower === "fold") marker.folded = true;
    else if (lower === "hide") marker.hidden = true;
    else if (lower === "table") marker.table = true;
    else if (COLOR_NAMES.includes(lower)) marker.color = lower;
    else if (HEX_RE.test(t3)) marker.color = lower.startsWith("#") ? lower : `#${lower}`;
    else return { text: text.trimEnd(), marker: { folded: false } };
  }
  if (sw && marker.summary) marker.summary.width = sw;
  if (!marker.callout) delete marker.calloutColor;
  if (!isFloat && (fx !== void 0 || fy !== void 0)) return { text: text.trimEnd(), marker: { folded: false } };
  if (isFloat) marker.float = { x: fx ?? 0, y: fy ?? 0 };
  return { text: text.slice(0, m.index).trimEnd(), marker };
}
function mergeMarker(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (v !== void 0 && k !== "folded") out[k] = v;
  out.folded = a.folded || b.folded;
  return out;
}
var spanOf = (g) => g.raw && g.raw.visible === g.span ? g.raw.span : g.span;
function formatMarker(node, noTopic = false) {
  const parts = [];
  if (node.color) parts.push(node.color.startsWith("#") ? node.color.slice(1) : node.color);
  if (node.folded) parts.push("fold");
  if (node.hidden) parts.push("hide");
  if (node.table) parts.push("table");
  if (node.width) parts.push(`w=${Math.round(node.width)}`);
  if (node.side) parts.push(node.side);
  if (node.box) {
    const title = node.box.title.replace(/["%]/g, "").trim();
    const span = spanOf(node.box);
    parts.push(`box${span > 1 ? `=${span}` : ""}${title ? ` "${title}"` : ""}`);
  }
  const topicSpan = noTopic ? void 0 : node.topicOf?.summary?.topic === node ? spanOf(node.topicOf.summary) : node.topicSpan;
  if (topicSpan !== void 0) parts.push(`summary-topic=${topicSpan}`);
  if (node.summary && !node.summary.topic) {
    const text = markerText(node.summary.text);
    const span = spanOf(node.summary);
    parts.push(`summary${span > 1 ? `=${span}` : ""}${text ? ` "${text}"` : ""}`);
    if (node.summary.width) parts.push(`sw=${Math.round(node.summary.width)}`);
  }
  if (node.float) parts.push(`float x=${Math.round(node.float.x)} y=${Math.round(node.float.y)}`);
  const callout = node.callout ? calloutToMarker(node.callout) : "";
  if (callout) parts.push(`callout "${callout}"`);
  if (callout && node.calloutColor) parts.push(`cc=${node.calloutColor.startsWith("#") ? node.calloutColor.slice(1) : node.calloutColor}`);
  if (node.anchor) parts.push(`id=${node.anchor}`);
  for (const r3 of node.rels ?? []) {
    const label = markerText(r3.label);
    parts.push(`rel=${r3.to}${label ? ` "${label}"` : ""}`);
    if (r3.c) parts.push(`c=${Math.round(r3.c.x)},${Math.round(r3.c.y)}`);
  }
  return parts.length ? ` %%${parts.join(" ")}%%` : "";
}
function indentWidth2(ws) {
  let w = 0;
  for (const ch of ws) w += ch === "	" ? 4 : 1;
  return w;
}
function leadingWs(line) {
  return /^[ \t]*/.exec(line)[0];
}
function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start++;
  while (end > start && lines[end - 1].trim() === "") end--;
  return lines.slice(start, end);
}
function dedent(lines) {
  let min = Infinity;
  for (const l of lines) {
    if (l.trim() === "") continue;
    min = Math.min(min, leadingWs(l).length);
  }
  if (!isFinite(min) || min === 0) return lines;
  return lines.map((l) => l.trim() === "" ? "" : l.slice(min));
}
function joinNote(lines) {
  return trimBlankLines(lines).join("\n");
}
function tokenize(lines) {
  const out = [];
  let fence = null;
  for (const raw of lines) {
    const f = FENCE_RE2.exec(raw);
    if (fence) {
      if (f && f[1][0] === fence.char && f[1].length >= fence.len && raw.trim() === f[1]) fence = null;
      out.push({ t: "line", raw });
      continue;
    }
    if (f) {
      fence = { char: f[1][0], len: f[1].length };
      out.push({ t: "line", raw });
      continue;
    }
    const h = HEADING_RE.exec(raw);
    if (h) {
      out.push({ t: "heading", level: h[1].length, text: h[2] ?? "" });
      continue;
    }
    const l = LIST_RE2.exec(raw);
    if (l) {
      out.push({ t: "list", ws: l[1], bullet: l[2], text: l[3], raw });
      continue;
    }
    out.push({ t: "line", raw });
  }
  return out;
}
var NOTE_CALLOUT = "> [!note]";
function noteNeedsEscape(note, inList = true, listsOk = false) {
  if (!note) return false;
  const tokens = tokenize(note.split("\n"));
  return tokens.some((t3, i) => {
    if (t3.t === "heading") return true;
    if (t3.t !== "list" || listsOk) return false;
    if (inList || !cannotInterrupt(t3, tokens[i - 1])) return true;
    tokens[i] = { t: "line", raw: t3.raw };
    return false;
  });
}
function cannotInterrupt(tok, prev) {
  const afterText = prev?.t === "line" && prev.raw.trim() !== "" && !FENCE_RE2.test(prev.raw);
  return afterText && (/^\d/.test(tok.bullet) && parseInt(tok.bullet, 10) !== 1 || tok.text.trim() === "");
}
function isEscapedNote(note) {
  const lines = note.split("\n");
  return lines[0]?.trim() === NOTE_CALLOUT && lines.slice(1).every((l) => l === "" || l.startsWith(">"));
}
function escapeNote(plain) {
  return [NOTE_CALLOUT, ...plain.split("\n").map((l) => l === "" ? ">" : `> ${l}`)].join("\n");
}
function unescapeNote(note) {
  if (!isEscapedNote(note)) return note;
  return note.split("\n").slice(1).map((l) => l.replace(/^> ?/, "")).join("\n");
}
function normalizeNote(plain, inList = true, listsOk = false) {
  return noteNeedsEscape(plain, inList, listsOk) ? escapeNote(plain) : plain;
}
function subtreeToList(node, indent = "	", plain = false) {
  const lines = [];
  const walk2 = (n, depth) => {
    lines.push(`${indent.repeat(depth)}- ${n.text}${plain ? "" : formatMarker(n, depth === 0 && isSummaryTopic(n))}`.trimEnd());
    if (n.note) {
      const note = normalizeNote(n.note);
      for (const l of note.split("\n")) lines.push(l === "" ? "" : `${indent.repeat(depth + 1)}${l}`);
      if (isEscapedNote(note)) lines.push("");
    }
    for (const c of withTopics(n.children)) walk2(c, depth + 1);
  };
  walk2(node, 0);
  return lines.join("\n") + "\n";
}
function parseClipboard(text) {
  const trimmed = text.replace(/\r/g, "").trim();
  if (!trimmed) return [];
  const quoted = parseQuoteBlocks(trimmed);
  if (quoted) return quoted;
  const doc = parseMarkdown(trimmed, { fallbackTitle: "" });
  if (doc.rootFromHeading) {
    doc.root.parent = null;
    return [doc.root];
  }
  const nodes = [];
  if (doc.root.note) {
    for (const line of doc.root.note.split("\n")) {
      const t3 = line.trim();
      if (t3) nodes.push(createNode({ parent: null, text: t3, kind: "list" }));
    }
  }
  for (const c of doc.root.children) {
    c.parent = null;
    nodes.push(c);
  }
  return nodes;
}
var PDF_SELECTION_RE = /\[\[([^\]|]+\.pdf#[^\]|]*selection=[^\]|]*)(?:\|([^\]]*))?\]\]/i;
var PDF_CROP_RE = /!\[\[[^\]|]+\.pdf#[^\]|]*rect=[^\]]*\]\]/i;
function parseQuoteBlocks(text) {
  const lines = text.split("\n");
  if (!lines.every((l) => !l.trim() || /^ {0,3}>/.test(l))) return null;
  const blocks = [];
  let cur = null;
  for (const l of lines) {
    if (!l.trim()) {
      cur = null;
      continue;
    }
    if (!cur) blocks.push(cur = []);
    cur.push(l.replace(/^ {0,3}> ?/, ""));
  }
  const nodes = [];
  for (const block of blocks) {
    const body = block.join("\n");
    const crop = PDF_CROP_RE.exec(body);
    const sel = PDF_SELECTION_RE.exec(body);
    if (crop && !sel) {
      nodes.push(createNode({ parent: null, text: crop[0], kind: "list" }));
      continue;
    }
    if (sel) {
      const rest2 = body.replace(sel[0], "").replace(/\[![^\]]*\][+-]?/, "").split("\n").map((l) => l.replace(/^(?: {0,3}> ?)+/, "").trim()).join(" ").replace(/\(\s*\)|\[\s*\]/g, "").replace(/\s+/g, " ").trim();
      const label = (rest2 || sel[2] || sel[1]).replace(/\|/g, "/").replace(/\]/g, ")").replace(/\[/g, "(");
      nodes.push(createNode({ parent: null, text: `[[${sel[1]}|${label}]]`, kind: "list" }));
      continue;
    }
    const inner = block.map((l) => l.replace(/^(?: {0,3}> ?)+/, ""));
    const head = /^\[!([^\]]*)\][+-]?\s*(.*)$/.exec(inner[0].trim());
    let title;
    let rest;
    if (head) {
      title = head[2].trim() || head[1].split("|")[0].trim();
      rest = inner.slice(1);
    } else {
      const first = inner.findIndex((l) => l.trim());
      if (first < 0) continue;
      title = inner[first].trim();
      rest = inner.slice(first + 1);
    }
    const note = rest.join("\n").trim();
    if (!title && !note) continue;
    nodes.push(createNode({ parent: null, text: title || note.split("\n")[0], kind: "list", note: note && title ? normalizeNote(note) : "" }));
  }
  return nodes.length ? nodes : null;
}
var BLOCK_TAGS = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var INTERRUPT_RE = new RegExp(
  [
    `^ {0,3}<(?:script|pre|style|textarea)(?:\\s|>|$)`,
    `^ {0,3}<(?:!--|\\?|![A-Za-z]|!\\[CDATA\\[)`,
    `^ {0,3}</?(?:${BLOCK_TAGS})(?:\\s|/?>|$)`,
    "^ {0,3}(?:```|~~~)",
    "^ {0,3}>",
    "^ {0,3}([-*_])(?:[ \\t]*\\1){2,}[ \\t]*$"
  ].join("|"),
  "i"
);
function interruptsParagraph(line) {
  return INTERRUPT_RE.test(line);
}
function headingTexts(src) {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  let start = 0;
  if (lines[0] === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^---[ \t]*$/.test(l));
    if (end > 0) start = end + 1;
  }
  return tokenize(lines.slice(start)).flatMap((t3) => t3.t === "heading" ? [t3.text.replace(/[ \t]+#+[ \t]*$/, "").trim()] : []);
}
function strippedMarkerRenames(before, after) {
  const old = headingTexts(before);
  const now = new Set(headingTexts(after));
  const out = /* @__PURE__ */ new Map();
  for (const h of old) {
    if (!h.includes("%%") || now.has(h)) continue;
    const clean = h.replace(/[ \t]*%%(?:[^%]|%(?!%))*?%%[ \t]*$/, "").trim();
    if (clean && clean !== h && now.has(clean)) out.set(h, clean);
  }
  return out;
}
function parseMarkdown(src, opts = {}) {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  let frontmatter = "";
  let start = 0;
  if (lines[0] === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^---[ \t]*$/.test(l));
    if (end > 0) {
      frontmatter = lines.slice(0, end + 1).join("\n");
      start = end + 1;
    }
  }
  const tokens = tokenize(lines.slice(start));
  const root = createNode({ parent: null, kind: "heading", level: 0, text: opts.fallbackTitle ?? "" });
  const h1Count = tokens.filter((t3) => t3.t === "heading" && t3.level === 1).length;
  const firstHeading = tokens.find((t3) => t3.t === "heading");
  const rootFromHeading = (opts.rootFromH1 ?? true) && h1Count === 1 && firstHeading?.t === "heading" && firstHeading.level === 1;
  const preamble = [];
  const headingStack = [root];
  let listStack = [];
  const noteBuf = /* @__PURE__ */ new Map();
  const tailBuf = /* @__PURE__ */ new Map();
  const leadBuf = /* @__PURE__ */ new Map();
  let target = { node: root, buf: noteBuf };
  let seenRoot = false;
  let prevWasBlank = true;
  let lastListItem = null;
  const push = (t3, line) => {
    const arr = t3.buf.get(t3.node) ?? [];
    arr.push(line);
    t3.buf.set(t3.node, arr);
  };
  const indents = [];
  const bullets = [];
  let blankBeforeList = null;
  let prevTokenWasHeading = false;
  let blankSinceHeading = false;
  let afterNode = false;
  let blankSinceNode = false;
  let headingGaps = 0;
  let headingTight = 0;
  for (let ti = 0; ti < tokens.length; ti++) {
    let tok = tokens[ti];
    if (tok.t === "list" && !listStack.length && cannotInterrupt(tok, tokens[ti - 1])) {
      tok = tokens[ti] = { t: "line", raw: tok.raw };
    }
    if (tok.t === "list" && opts.headingsOnly) tok = tokens[ti] = { t: "line", raw: tok.raw };
    const lineNo = start + ti;
    if (tok.t === "heading") {
      if (afterNode) {
        if (blankSinceNode) headingGaps++;
        else headingTight++;
      }
      const split = splitMarker(tok.text);
      const { text } = split;
      let { marker } = split;
      const next = tokens[ti + 1];
      if (next?.t === "line" && next.raw.trim() !== "") {
        const own = splitMarker(next.raw.trim());
        if (own.text === "") {
          marker = mergeMarker(marker, own.marker);
          ti++;
        }
      }
      if (!seenRoot && rootFromHeading) {
        seenRoot = true;
        root.text = text;
        root.color = marker.color;
        root.folded = marker.folded;
        root.box = marker.box;
        root.summary = marker.summary;
        root.width = marker.width;
        root.float = marker.float;
        root.hidden = marker.hidden;
        root.table = marker.table;
        root.callout = marker.callout;
        root.calloutColor = marker.calloutColor;
        root.anchor = marker.anchor;
        root.rels = marker.rels;
        root.level = 1;
        root.kind = "heading";
        opts.lines?.set(root, lineNo);
        const pre = noteBuf.get(root) ?? [];
        preamble.push(...pre);
        noteBuf.delete(root);
        target = { node: root, buf: noteBuf };
        afterNode = false;
      } else {
        while (headingStack.length > 1 && headingStack[headingStack.length - 1].level >= tok.level) headingStack.pop();
        const parent = headingStack[headingStack.length - 1];
        const node = createNode({ parent, kind: "heading", level: tok.level, text, color: marker.color, folded: marker.folded, box: marker.box, summary: marker.summary, width: marker.width, side: marker.side, float: marker.float, callout: marker.callout, calloutColor: marker.calloutColor, hidden: marker.hidden, table: marker.table, anchor: marker.anchor, rels: marker.rels, topicSpan: marker.summaryTopic });
        parent.children.push(node);
        headingStack.push(node);
        opts.lines?.set(node, lineNo);
        target = { node, buf: noteBuf };
        afterNode = true;
      }
      listStack = [];
      lastListItem = null;
      prevWasBlank = false;
      prevTokenWasHeading = true;
      blankSinceHeading = false;
      blankSinceNode = false;
      continue;
    }
    if (tok.t === "list") {
      const indent = indentWidth2(tok.ws);
      while (listStack.length && listStack[listStack.length - 1].indent >= indent) listStack.pop();
      const parent = listStack.length ? listStack[listStack.length - 1].node : headingStack[headingStack.length - 1];
      const { text: withoutId, blockId } = splitBlockId(tok.text);
      const { text, marker } = splitMarker(withoutId);
      const node = createNode({ parent, kind: "list", level: 0, text, color: marker.color, folded: marker.folded, box: marker.box, summary: marker.summary, width: marker.width, side: marker.side, float: marker.float, callout: marker.callout, calloutColor: marker.calloutColor, hidden: marker.hidden, table: marker.table, anchor: marker.anchor, rels: marker.rels, topicSpan: marker.summaryTopic, bullet: tok.bullet, blockId });
      if (/\S {2,}$/.test(tok.text)) node.hardBreak = true;
      const pending = tailBuf.get(parent);
      if (pending?.some((l) => l.trim() !== "")) {
        leadBuf.set(node, pending);
        tailBuf.delete(parent);
      }
      parent.children.push(node);
      listStack.push({ indent, node });
      opts.lines?.set(node, lineNo);
      target = { node, buf: noteBuf };
      lastListItem = node;
      if (tok.ws) indents.push(tok.ws);
      bullets.push(tok.bullet);
      if (prevTokenWasHeading && blankBeforeList === null) blankBeforeList = blankSinceHeading;
      prevWasBlank = false;
      prevTokenWasHeading = false;
      afterNode = true;
      blankSinceNode = false;
      continue;
    }
    const raw = tok.raw;
    const blank = raw.trim() === "";
    if (blank) {
      push(target, "");
      prevWasBlank = true;
      if (prevTokenWasHeading) blankSinceHeading = true;
      if (afterNode) blankSinceNode = true;
      continue;
    }
    prevTokenWasHeading = false;
    afterNode = false;
    if (listStack.length) {
      const indent = indentWidth2(leadingWs(raw));
      if (!prevWasBlank && lastListItem && !interruptsParagraph(raw)) {
        push({ node: lastListItem, buf: noteBuf }, raw);
      } else {
        while (listStack.length && listStack[listStack.length - 1].indent >= indent) listStack.pop();
        if (listStack.length) {
          const item = listStack[listStack.length - 1].node;
          lastListItem = item;
          target = { node: item, buf: item.children.length ? tailBuf : noteBuf };
          push(target, raw);
        } else {
          lastListItem = null;
          target = { node: headingStack[headingStack.length - 1], buf: tailBuf };
          push(target, raw);
        }
      }
    } else {
      push(target, raw);
    }
    prevWasBlank = false;
  }
  const finalize = (node) => {
    const n = noteBuf.get(node);
    if (n) node.note = joinNote(node.kind === "list" ? dedent(trimBlankLines(n)) : n);
    const plain = (lines2, inList) => joinNote(inList ? dedent(trimBlankLines(lines2)) : lines2);
    const t3 = tailBuf.get(node);
    if (t3) node.tail = plain(t3, node.kind === "list");
    const l = leadBuf.get(node);
    if (l) node.lead = plain(l, node.parent?.kind === "list");
    for (const c of node.children) finalize(c);
  };
  finalize(root);
  if (!rootFromHeading) {
    const minLevel = root.children.reduce((m, c) => c.kind === "heading" ? Math.min(m, c.level) : m, 7);
    root.level = minLevel === 7 ? 1 : minLevel - 1;
  }
  attachSummaryTopics(root);
  fixTopics(root);
  if (!opts.showHidden) stripHidden(root, (n) => opts.lines?.delete(n));
  const style = {
    ...DEFAULT_STYLE,
    ...opts.style,
    indent: detectIndent(indents) ?? opts.style?.indent ?? DEFAULT_STYLE.indent,
    bullet: mostCommon(bullets.filter((b) => /^[-*+]$/.test(b))) ?? opts.style?.bullet ?? DEFAULT_STYLE.bullet,
    blankBeforeList: blankBeforeList ?? opts.style?.blankBeforeList ?? DEFAULT_STYLE.blankBeforeList,
    // 一样多（或没有可比的）时保持插件原来的写法：空一行
    blankBeforeHeading: headingGaps + headingTight ? headingGaps >= headingTight : opts.style?.blankBeforeHeading ?? DEFAULT_STYLE.blankBeforeHeading,
    headingsOnly: opts.headingsOnly || void 0
  };
  return { root, frontmatter, preamble: joinNote(preamble), rootFromHeading, style };
}
function detectIndent(samples) {
  if (!samples.length) return null;
  if (samples.some((s) => s.includes("	"))) return "	";
  const min = Math.min(...samples.map((s) => s.length));
  return " ".repeat(Math.max(1, min));
}
function mostCommon(items) {
  if (!items.length) return null;
  const counts = /* @__PURE__ */ new Map();
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
function serializeMarkdown(doc) {
  normalizeBoxes(doc.root);
  fixTopics(doc.root);
  normalizeKinds(doc);
  const out = [];
  const ensureBlank = () => {
    if (out.length && out[out.length - 1] !== "") out.push("");
  };
  const pushBlock = (text) => {
    if (!text) return;
    out.push(...text.split("\n"));
  };
  if (doc.frontmatter) out.push(...doc.frontmatter.split("\n"));
  if (doc.preamble) {
    ensureBlank();
    pushBlock(doc.preamble);
  }
  const { style } = doc;
  let lastNode = null;
  let nodeEnd = -1;
  const emitHeading = (node, level) => {
    const tight = !style.blankBeforeHeading && out.length === nodeEnd && lastNode !== doc.root;
    if (!tight) ensureBlank();
    out.push(`${"#".repeat(level)} ${node.text}`.trimEnd());
    const marker = formatMarker(node).trim();
    if (marker) out.push(marker);
    lastNode = node;
    nodeEnd = out.length;
    if (node.note) {
      ensureBlank();
      pushBlock(normalizeNote(node.note, false, style.headingsOnly));
    }
    const kids = fileChildren(node);
    const headingKids = kids.filter((c) => c.kind === "heading" && level < 6);
    const listKids = kids.filter((c) => !headingKids.includes(c));
    if (listKids.length) {
      if (node.note || style.blankBeforeList) ensureBlank();
      for (const c of listKids) emitList(c, 0);
    }
    if (node.tail) {
      ensureBlank();
      pushBlock(normalizeNote(node.tail, false, style.headingsOnly));
    }
    for (const c of headingKids) emitHeading(c, level + 1);
  };
  const emitBlock = (text, depth) => {
    ensureBlank();
    for (const l of normalizeNote(text, depth > 0).split("\n")) out.push(l === "" ? "" : `${style.indent.repeat(depth)}${l}`);
    ensureBlank();
  };
  const emitList = (node, depth) => {
    if (node.lead) emitBlock(node.lead, depth);
    const bullet = node.bullet || style.bullet;
    const blockId = node.blockId ? ` ^${node.blockId}` : "";
    out.push(`${style.indent.repeat(depth)}${bullet} ${node.text}${formatMarker(node)}${blockId}`.trimEnd() + (node.hardBreak ? "  " : ""));
    lastNode = node;
    nodeEnd = out.length;
    if (node.note) {
      const note = normalizeNote(node.note);
      for (const l of note.split("\n")) out.push(l === "" ? "" : `${style.indent.repeat(depth + 1)}${l}`);
      if (isEscapedNote(note)) out.push("");
    }
    for (const c of fileChildren(node)) emitList(c, depth + 1);
    if (node.tail) emitBlock(node.tail, depth + 1);
  };
  const root = doc.root;
  if (doc.rootFromHeading) {
    emitHeading(root, 1);
  } else {
    if (root.note) {
      ensureBlank();
      pushBlock(normalizeNote(root.note, false, style.headingsOnly));
    }
    const level = Math.max(1, root.level + 1);
    const rootKids = fileChildren(root);
    const headingKids = rootKids.filter((c) => c.kind === "heading");
    const listKids = rootKids.filter((c) => c.kind !== "heading");
    if (listKids.length) {
      if (root.note) ensureBlank();
      for (const c of listKids) emitList(c, 0);
    }
    if (root.tail) {
      ensureBlank();
      pushBlock(normalizeNote(root.tail, false, style.headingsOnly));
    }
    for (const c of headingKids) emitHeading(c, Math.min(level, 6));
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n") + "\n";
}
function normalizeKinds(doc) {
  const fix = (node, parentLevel, parentIsHeading) => {
    if (node.kind === "heading") {
      if (!parentIsHeading || parentLevel >= 6) node.kind = "list";
      else node.level = parentLevel + 1;
    }
    for (const c of fileChildren(node)) fix(c, node.level, node.kind === "heading");
  };
  const rootLevel = doc.rootFromHeading ? 1 : doc.root.level;
  doc.root.level = rootLevel;
  for (const c of fileChildren(doc.root)) fix(c, rootLevel, true);
}
function convertLevelKind(node, kind, style) {
  const parent = node.parent;
  if (!parent) return false;
  if (kind === "heading") {
    if (parent.kind !== "heading" || parent.level + 1 > 6) return false;
    for (const c of parent.children) {
      c.kind = "heading";
      c.level = parent.level + 1;
    }
  } else {
    for (const c of parent.children) c.kind = "list";
  }
  return true;
}
function frontmatterValue(frontmatter, key) {
  const re = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:[ \\t]*(.*?)[ \\t]*$`, "m");
  const m = re.exec(frontmatter);
  return m ? m[1].replace(/^["']|["']$/g, "") : null;
}
function setFrontmatterValue(frontmatter, key, value) {
  const lines = frontmatter ? frontmatter.split("\n") : ["---", "---"];
  const body = lines.slice(1, -1).filter((l) => !new RegExp(`^${key}:`).test(l));
  if (value !== null) body.push(`${key}: ${value}`);
  if (body.length === 0) return "";
  return ["---", ...body, "---"].join("\n");
}
function fillTemplate(template, title, format) {
  return template.replace(/\{\{\s*(title|date|time)\s*(?::([^}]*))?\}\}/gi, (_, key, pattern) => {
    const k = key.toLowerCase();
    if (k === "title") return title;
    return format(pattern?.trim() || (k === "date" ? "YYYY-MM-DD" : "HH:mm"));
  });
}
function withFrontmatter(content, values, keep = []) {
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(content);
  let fm = m ? m[0].replace(/\r?\n$/, "").replace(/\r\n/g, "\n") : "";
  const rest = m ? content.slice(m[0].length) : content;
  for (const [key, value] of values) {
    if (keep.includes(key) && frontmatterValue(fm, key) !== null) continue;
    fm = setFrontmatterValue(fm, key, value);
  }
  return `${fm}
${m ? "" : "\n"}${rest}`;
}
function lineOfPath(src, path, rule = {}) {
  const lines = /* @__PURE__ */ new Map();
  const doc = parseMarkdown(src, { lines, ...rule });
  const node = findByPath(doc.root, path);
  if (!node) return null;
  const line = lines.get(node);
  if (line !== void 0) return line;
  if (node === doc.root) return doc.frontmatter ? doc.frontmatter.split("\n").length : 0;
  return null;
}
function pathAtLine(src, line, rule = {}) {
  const lines = /* @__PURE__ */ new Map();
  parseMarkdown(src, { lines, ...rule });
  let best = null;
  let bestLine = -1;
  for (const [node, l] of lines) {
    if (l <= line && l > bestLine) {
      best = node;
      bestLine = l;
    }
  }
  return best ? pathOf(best) : null;
}
function foldPlan(src, rule = {}) {
  const lines = /* @__PURE__ */ new Map();
  parseMarkdown(src, { lines, ...rule });
  const text = src.split("\n");
  const sorted = [...lines.entries()].sort((a, b) => a[1] - b[1]);
  const folds = [];
  const paths = [];
  for (const [node, from] of sorted) {
    if (!node.folded || !node.parent || !node.children.length) continue;
    const next = sorted.find(([n, l]) => l > from && n !== node && !isAncestor(node, n));
    let to = (next ? next[1] : text.length) - 1;
    while (to > from && !text[to].trim()) to--;
    if (to <= from) continue;
    folds.push({ from, to });
    paths.push(pathOf(node));
  }
  const lineOf = /* @__PURE__ */ new Map();
  for (const [node, l] of sorted) lineOf.set(pathOf(node), l);
  return { nodeLines: new Set(lines.values()), lineOf, folds, paths };
}
var SPLIT_KEEP_RE = /!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\([^)]*\)|`[^`]*`|\$\$?[^$]*\$\$?|<[^>]+>|https?:\/\/\S+/g;
function splitByPunctuation(text) {
  const keep = [];
  for (const m of text.matchAll(SPLIT_KEEP_RE)) keep.push([m.index, m.index + m[0].length]);
  const parts = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const span = keep.find(([a, b]) => i >= a && i < b);
    if (span) {
      i = span[1] - 1;
      continue;
    }
    const c = text[i];
    const comma = c === "," && !(/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? ""));
    if ("\uFF0C\u3001\uFF1B;".includes(c) || comma) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  const out = parts.map((p) => p.trim().replace(/[。．]+$/, "").trim()).filter(Boolean);
  return out.length >= 2 ? out : null;
}

// src/node-table.ts
function noteTable(note) {
  if (!note || !note.includes("|")) return null;
  const lines = unescapeNote(note).split("\n");
  for (const b of findTables(lines)) {
    const table = blockTable(lines, b);
    if (table) return { table, lines, start: b.start, stop: b.stop, tail: b.tail, indent: b.indent };
  }
  return null;
}
function tidy(lines) {
  const out = [];
  for (const l of lines) {
    if (l.trim() === "" && (out.length === 0 || out[out.length - 1].trim() === "")) continue;
    out.push(l);
  }
  while (out.length && out[out.length - 1].trim() === "") out.pop();
  return out.join("\n");
}
function withTable(note, table, inList) {
  const nt = noteTable(note);
  if (!nt) return note;
  const lines = [...nt.lines.slice(0, nt.start), ...writeBlock(table, nt), ...nt.lines.slice(nt.stop)];
  return normalizeNote(lines.join("\n"), inList);
}
function withoutTable(note, inList) {
  const nt = noteTable(note);
  if (!nt) return note;
  return normalizeNote(tidy([...nt.lines.slice(0, nt.start), ...nt.lines.slice(nt.stop)]), inList);
}
function noteRest(note) {
  const nt = noteTable(note);
  if (!nt) return unescapeNote(note);
  return tidy([...nt.lines.slice(0, nt.start), ...nt.lines.slice(nt.stop)]);
}
function addTable(note, inList, rows = 3, cols = 3) {
  const table = emptyTable(rows, cols);
  const block = serializeBlock(table, []);
  const rest = unescapeNote(note);
  return normalizeNote(rest.trim() ? [...block, "", rest].join("\n") : block.join("\n"), inList);
}
function tableSource(table) {
  return serializeBlock(table, []).join("\n");
}
function noteOnlyTable(note) {
  const nt = noteTable(note);
  if (!nt) return note;
  return nt.lines.slice(nt.start, nt.stop).join("\n");
}

// src/canvas.ts
function flattenMenu(entries) {
  const out = [];
  for (const e of entries) {
    if (!e.submenu) {
      out.push(e);
      continue;
    }
    if (e.disabled) continue;
    if (out.length && !out[out.length - 1].separator) out.push({ separator: true });
    out.push(...flattenMenu(e.submenu).filter((x, i, arr) => !(x.separator && (i === 0 || i === arr.length - 1))));
    out.push({ separator: true });
  }
  return out.filter((x, i, arr) => !(x.separator && arr[i - 1]?.separator));
}
var TOOLBAR_POSITION_LABELS = [
  { id: "bottom", get label() {
    return t("toolbarPos.bottom");
  } },
  { id: "top", get label() {
    return t("toolbarPos.top");
  } },
  { id: "left", get label() {
    return t("toolbarPos.left");
  } },
  { id: "right", get label() {
    return t("toolbarPos.right");
  } }
];
var LINK_SUGGEST_MAX = 50;
var NAME_COLLATOR = new Intl.Collator("zh-Hans-u-co-pinyin", { numeric: true, sensitivity: "base" });
var MIN_ZOOM = 0.2;
var MAX_ZOOM = 3;
var FIT_PADDING = 48;
function highlightFormat(kind, color) {
  const hl = kind === "bg" ? highlightOf(color) : null;
  return hl ? { kind: "highlight", color: hl } : { kind, color };
}
var DRAG_THRESHOLD = 4;
var spacingScale = 1;
var liveCanvases = /* @__PURE__ */ new Set();
function setSpacingScale(scale) {
  spacingScale = scale;
}
function redrawAllCanvases() {
  for (const c of liveCanvases) c.redrawAll();
}
function noteKey(node) {
  const parts = [];
  for (let n = node; n.parent; n = n.parent) {
    const same = n.parent.children.filter((c) => c.text === n.text);
    const i = same.indexOf(n);
    parts.push(i > 0 ? `${n.text}${i}` : n.text);
  }
  return parts.reverse().join("");
}
var NOTE_CARD_MIN = { w: 80, h: 40 };
function syncNotesExpandedAll() {
  for (const c of liveCanvases) c.syncNotesExpanded();
}
var ICONS = {
  lock: '<svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock: '<svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.3"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  fit: '<svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
  center: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  logic: '<svg viewBox="0 0 24 24"><path d="M3 12h6M9 12v-6h6M9 12v6h6M9 12h6"/></svg>',
  palette: '<svg viewBox="0 0 24 24"><path d="M12 21a9 9 0 1 1 0-18c4.97 0 9 3.58 9 8 0 2.21-1.79 4-4 4h-1.5a1.5 1.5 0 0 0-1.06 2.56A1.5 1.5 0 0 1 12 21Z"/><circle cx="7.5" cy="12" r="1"/><circle cx="9.5" cy="8" r="1"/><circle cx="14.5" cy="7.5" r="1"/><circle cx="17.5" cy="11" r="1"/></svg>',
  structure: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="17" width="6" height="4" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M12 7v4M6 17v-3h12v3"/></svg>',
  mindmap: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M15 12h6M9 12H3M14.5 9.5l4-4M14.5 14.5l4 4M9.5 9.5l-4-4M9.5 14.5l-4 4"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  highlighter: '<svg viewBox="0 0 24 24"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>',
  eraser: '<svg viewBox="0 0 24 24"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
  // 虚线框里一只眼睛：把藏起来的节点显示出来
  hiddenNodes: '<svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M6 12s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z"/><circle cx="12" cy="12" r="1.5"/></svg>',
  recite: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7c2.1 0 3.8.7 5.2 1.7M22 12s-3.5 7-10 7c-2.1 0-3.8-.7-5.2-1.7M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></svg>',
  layers: '<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5M3 17l9 5 9-5"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="m18 15-6-6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  outline: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  child: '<svg viewBox="0 0 24 24"><path d="M4 6h6M4 12h4M12 12h8M16 8v8"/></svg>',
  sibling: '<svg viewBox="0 0 24 24"><path d="M4 7h8M4 12h8M4 17h8M18 10v4M16 12h4"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 15-6.7L21 13"/></svg>',
  marker: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.3l6-.8z"/></svg>',
  focus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4M21 15v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4"/></svg>',
  paste: '<svg viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  open: '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>',
  none: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/></svg>',
  edge: '<svg viewBox="0 0 24 24"><circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18c6 0 4-12 10-12" stroke-dasharray="0"/></svg>',
  callout: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1"/></svg>'
};
function isApple() {
  const cls = document.body.classList;
  return cls.contains("mod-macos") || cls.contains("is-ios");
}
function sc(...keys) {
  const map = isApple() ? { Mod: "\u2318", Shift: "\u21E7", Alt: "\u2325", Enter: "\u21B5" } : { Mod: "Ctrl+", Shift: "Shift+", Alt: "Alt+", Enter: "Enter" };
  return keys.map((k) => map[k] ?? k).join("");
}
var COLOR_LABEL_KEYS = {
  red: "color.red",
  orange: "color.orange",
  yellow: "color.yellow",
  green: "color.green",
  teal: "color.teal",
  blue: "color.blue",
  purple: "color.purple",
  pink: "color.pink",
  gray: "color.gray"
};
function colorLabel(color) {
  const key = COLOR_LABEL_KEYS[color];
  return key ? t(key) : color;
}
var lastCopy = null;
function icon(name) {
  const span = createSpan({ cls: "mm-icon" });
  const markup = ICONS[name].replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
  span.append(new DOMParser().parseFromString(markup, "image/svg+xml").documentElement);
  return span;
}
function round2(n) {
  return Math.round(n * 100) / 100;
}
function contrastText(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r3 = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r3 + 0.7152 * g + 0.0722 * b;
  return lum > 0.55 ? "#1f1f1f" : "#ffffff";
}
function findSubpathNode(root, subpath) {
  const sub = subpath.replace(/^#/, "");
  if (!sub) return null;
  const norm = (s) => plainText(s).replace(/\s+/g, " ").trim().toLowerCase();
  let target = null;
  if (sub.startsWith("^")) {
    const id = sub.slice(1);
    walkMap(root, (n) => {
      if (!target && n.blockId === id) target = n;
    });
    return target;
  }
  const parts = sub.split("#").map(norm).filter(Boolean);
  const last = parts[parts.length - 1];
  walkMap(root, (n) => {
    if (target || norm(n.text) !== last) return;
    let p = n.parent;
    for (let i = parts.length - 2; i >= 0 && p; i--) {
      while (p && norm(p.text) !== parts[i]) p = p.parent;
      if (!p) return;
      p = p.parent;
    }
    target = n;
  });
  return target;
}
var MindMapCanvas = class _MindMapCanvas {
  constructor(container, opts) {
    this.toolbarPos = "bottom";
    /** 记住每个按钮的提示文案；节点上的图标会随渲染反复重建，用 WeakMap 免得越积越多 */
    this.tips = /* @__PURE__ */ new WeakMap();
    /** 工具栏按钮单独留一份引用，换位置时要重新按新方向应用 */
    this.toolbarTips = [];
    this.positionMenu = null;
    this.structureButton = null;
    this.structureSep = null;
    this.structureMenu = null;
    this.themeButton = null;
    this.themeMenu = null;
    this.edgeButton = null;
    /** 拖节点 / 拖宽度时贴近画布边缘自动平移；tick 在每帧平移后重算拖拽状态 */
    this.autoScroll = null;
    this.linkSuggest = null;
    this.edgeMenu = null;
    this.editToggle = null;
    this.nodebar = null;
    this.doc = null;
    this.layout = null;
    this.els = /* @__PURE__ */ new Map();
    this.sizes = /* @__PURE__ */ new Map();
    this.recite = false;
    this.reciteButton = null;
    /** 背诵模式下已揭晓答案的题目 */
    this.revealedQuestions = /* @__PURE__ */ new Set();
    /** 背诵模式下点开了的答案节点 */
    this.revealedAnswers = /* @__PURE__ */ new Set();
    this.reciteDown = null;
    /** 撤掉同层对齐之前量到的宽高；对齐在它的基础上算 */
    this.naturalSizes = /* @__PURE__ */ new Map();
    /** 被同层对齐写过 style.width 的节点 */
    this.alignedEls = /* @__PURE__ */ new Set();
    /** 节点内容的签名，用来判断能否原样复用元素 */
    this.elSigs = /* @__PURE__ */ new WeakMap();
    /** 只跟「节点里画什么」有关的签名；它没变就别动 DOM 子节点（iframe 重新插入会重新加载） */
    this.elContent = /* @__PURE__ */ new WeakMap();
    /** 每个节点当前活着的 iframe，按 id 存，重渲染时复用同一个元素 */
    this.frames = /* @__PURE__ */ new Map();
    /** 挡板已经放开的那个节点；跨域 iframe 里点了哪儿看不见，默认全挡住免得误跳转 */
    this.liveFrame = null;
    /** 上次写进去的位置，避免重复写同样的值 */
    this.lastPos = /* @__PURE__ */ new WeakMap();
    /** 连线 path 的复用池 */
    this.edgePaths = [];
    this.boxRects = [];
    this.boxTitles = /* @__PURE__ */ new Map();
    this.boxTitleStart = /* @__PURE__ */ new WeakMap();
    this.editingBox = null;
    this.summaryPaths = [];
    /** 外框 / 概要两端的范围手柄（池子按序号复用） */
    this.rangeHandles = [];
    this.rangeHandleInfo = /* @__PURE__ */ new WeakMap();
    /** 鼠标停在哪个概要文字上：它的范围手柄跟着显示 */
    this.hoverGroup = null;
    this.summaryLabels = /* @__PURE__ */ new Map();
    this.summaryStart = /* @__PURE__ */ new WeakMap();
    this.editingSummary = null;
    this.calloutTails = [];
    this.calloutEls = /* @__PURE__ */ new Map();
    this.calloutNode = /* @__PURE__ */ new WeakMap();
    this.editingCallout = null;
    /** 整体隐藏标注时排版当它们不存在；点节点上的小图标临时浮出一条看（不重新排版） */
    this.calloutsHidden = false;
    this.peekCallout = null;
    this.calloutButton = null;
    this.hiddenButton = null;
    this.noteLinks = [];
    this.noteEls = /* @__PURE__ */ new Map();
    this.noteNode = /* @__PURE__ */ new WeakMap();
    this.notesExpanded = false;
    /** 每条展开备注单独的状态，按节点 id 记（改名、挪动时跟着节点走）；写出时换算成文字路径 */
    this.cardState = /* @__PURE__ */ new Map();
    /** 上次读到 / 交出去的文字路径版本：重新解析出新的树时，靠它把状态认回到节点上 */
    this.cardKeys = {};
    /** 这次操作里因为挪动被升成标题的列表节点，notify 时提示一次 */
    this.promoted = [];
    /** 只把标题当节点时，新建出了六级以下的节点（写回会变成备注）：提示过一次就不再提 */
    this.warnedDeep = false;
    this.notesButton = null;
    /** 备注里的图片、公式晚到会把卡片撑大，尺寸一变就重新排版 */
    this.noteRo = null;
    /** 节点框里的表格（%%table%%）：按节点 id 记着编辑器和它显示的那张表的 Markdown */
    this.tableEds = /* @__PURE__ */ new Map();
    /** 正在拖右下角改大小的那条备注：松手前还没记进 cardState，重新布局时按它来，不然会被改回旧尺寸、一闪一闪 */
    this.cardDrag = null;
    this.tx = 0;
    this.ty = 0;
    this.k = 1;
    this.hasView = false;
    /**
     * 恢复的视口：画面中心对着的内容坐标，以及按它摆好后的平移量。窗格大小还在变（侧边栏展开、代码块重新渲染）时
     * 每次都把这个点放回中心；平移量被别处改过（用户拖动、缩放、定位）就作废
     */
    this.viewAnchor = null;
    /** 聚焦 / 退出聚焦后重新适应画布，不走「打开脑图时」的设置 */
    this.refitOnly = false;
    this.needsRender = false;
    this.selected = /* @__PURE__ */ new Set();
    this.primary = null;
    this.editing = null;
    this.editingIsNew = false;
    this.pointers = /* @__PURE__ */ new Map();
    this.pan = null;
    /** 框选模式下右键按住拖动平移：macOS 按下就发 contextmenu，先存着，松开没拖动才弹菜单 */
    this.pendingMenu = null;
    /** Windows 上 contextmenu 在松开之后才来；刚拖完平移的那一下不弹菜单 */
    this.suppressMenuUntil = 0;
    this.pinch = null;
    this.pendingDrag = null;
    this.lastTap = null;
    /** 这次按下是不是落在播放器挡板上；双击挡板是「激活播放器」，不是「编辑文字」 */
    this.downOnShield = false;
    /** 按下时落在图片上：双击 / 连点两下就看大图，不进编辑 */
    this.downOnImage = null;
    this.lightbox = null;
    this.keysHandled = /* @__PURE__ */ new WeakSet();
    this.pendingSelectPath = null;
    /** 触屏：按住节点不动一段时间才进入拖拽，期间手指移动视为平移 */
    this.touchPress = null;
    this.search = null;
    this.foldMenu = null;
    this.linkMenu = null;
    this.linking = false;
    this.focusRoot = null;
    this.crumbs = null;
    this.markerPicker = null;
    this.markerPickerCleanup = null;
    this.dropHover = null;
    this.imgHandle = null;
    this.widthHandle = null;
    this.widthHandleNode = null;
    /** 鼠标正指着的节点（悬停调宽度用） */
    this.hoverNode = null;
    this.widthResize = null;
    this.imgResize = null;
    this.clipboardText = "";
    /** movers：一起拖的节点（多选时是选区里最外层的那些，按文档顺序），node 是按住的那个 */
    this.drag = null;
    this.marquee = null;
    this.popover = null;
    this.popoverSave = null;
    /** 备注编辑中：把文本框内容同步到节点上，返回是否有变化 */
    this.popoverApply = null;
    this.notifyTimer = null;
    this.ro = null;
    this.retryTimer = null;
    this.retries = 0;
    this.disposers = [];
    this.formatBar = null;
    /** 正在编辑的节点文字的编辑框（CodeMirror），和 editing 同生同灭 */
    this.nodeEditor = null;
    this.pendingReveal = null;
    this.locked = false;
    this.lockButton = null;
    this.reflowTimer = null;
    // ---------- 关联线 ----------
    /**
     * 每条关联线的元素（看得见的线、加宽的透明点击区、箭头、线上的文字），按「起点节点 id:序号」复用。
     * 线在连线层里（压在节点下面），文字在节点层里，导出时跟着一起走
     */
    this.relEls = /* @__PURE__ */ new Map();
    this.relOf = /* @__PURE__ */ new WeakMap();
    /** 单击选中的那条线：高亮、出现拖弯曲的手柄，Delete 删掉 */
    this.activeRel = null;
    this.editingRel = null;
    /** 正在连线：从这个节点出发，等着点终点 */
    this.relFrom = null;
    this.relDraft = null;
    this.rangeDragging = null;
    /** 正在拖的东西来自备注弹窗 */
    this.dragFromPopover = false;
    /** 单击概要文字 / 外框里的空白处选中的那个外框或概要（起始节点）；点别处、选中节点就取消 */
    this.activeGroup = null;
    this.hoverTimer = 0;
    this.settleTimer = null;
    // ---------- 工具栏 ----------
    this.outsideCleanups = /* @__PURE__ */ new Set();
    /** 交给行内编辑框：粘贴网页地址时抓标题 */
    this.linkTitle = (url) => this.opts.host?.linkTitle?.(url) ?? null;
    this.hideSyntax = () => !!this.opts.hideSyntax?.();
    this.panAnim = null;
    this.tapCenter = null;
    this.contextMenu = null;
    /** 正在进行的这次滑动归谁：节点表格 / 备注卡片的滚动区，null 是画布 */
    this.wheelLatch = null;
    this.opts = { ...opts };
    this.el = container;
    this.el.classList.add("gg-mm-root");
    liveCanvases.add(this);
    this.el.tabIndex = 0;
    this.applyThemeAttrs();
    this.el.dataset.structure = opts.structure;
    this.el.classList.toggle("is-editable", opts.editable);
    this.el.classList.toggle("is-embedded", !!opts.embedded);
    this.el.dataset.ignoreSwipe = "true";
    this.toolbarPos = opts.toolbarPosition ?? "bottom";
    this.el.dataset.toolbar = this.toolbarPos;
    this.viewport = createDiv();
    this.viewport.className = "mm-viewport";
    this.svg = createSvg("svg");
    this.svg.setAttribute("class", "mm-edges");
    this.applyThemeAttrs();
    this.boxLayer = createSvg("g");
    this.boxLayer.setAttribute("class", "mm-boxes");
    this.svg.append(this.boxLayer);
    this.summaryLayer = createSvg("g");
    this.summaryLayer.setAttribute("class", "mm-summaries");
    this.svg.append(this.summaryLayer);
    this.calloutLayer = createSvg("g");
    this.calloutLayer.setAttribute("class", "mm-callout-tails");
    this.svg.append(this.calloutLayer);
    this.calloutsHidden = opts.calloutsHidden?.() ?? false;
    this.noteLayer = createSvg("g");
    this.noteLayer.setAttribute("class", "mm-note-links");
    this.svg.append(this.noteLayer);
    this.relLayer = createSvg("g");
    this.relLayer.setAttribute("class", "mm-rels");
    this.svg.append(this.relLayer);
    this.notesExpanded = opts.notesExpanded?.() ?? false;
    this.nodesEl = createDiv();
    this.nodesEl.className = "mm-nodes";
    this.overlay = createDiv();
    this.overlay.className = "mm-overlay";
    this.viewport.append(this.svg, this.nodesEl, this.overlay);
    this.el.append(this.viewport);
    this.buildToolbar();
    this.bindEvents();
    this.el.addEventListener(
      "pointerdown",
      (ev) => {
        if (!this.peekCallout || this.editingCallout) return;
        if (ev.target.closest?.(".mm-callout, .mm-callout-icon")) return;
        this.peekCallout = null;
        if (this.doc && this.els.size) this.reflow();
      },
      true
    );
    if (typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => {
        const w = this.el.clientWidth;
        if (w) this.el.classList.toggle("is-narrow", w < 480);
        if (this.viewAnchor) {
          this.applyViewAnchor();
          this.applyTransform();
        }
        if (this.needsRender) {
          this.render();
          return;
        }
        if (!this.hasView && this.initialFit()) this.hasView = true;
        this.updateBottomInset();
        this.positionNodebar();
      });
      this.ro.observe(this.el);
      this.noteRo = new ResizeObserver(() => this.scheduleReflow());
    }
  }
  // ---------- 公共 API ----------
  setDoc(doc) {
    this.flush();
    const paths = [...this.selected].map(pathOf);
    const primaryPath = this.primary ? pathOf(this.primary) : null;
    const focusPath = this.focusRoot ? pathOf(this.focusRoot) : null;
    this.doc = doc;
    this.resolveNoteCards();
    this.focusRoot = focusPath !== null ? findByPath(doc.root, focusPath) : null;
    if (this.focusRoot === doc.root) this.focusRoot = null;
    this.editing = null;
    this.selected = new Set(paths.map((p) => findByPath(doc.root, p)).filter((n) => !!n));
    this.primary = primaryPath !== null ? findByPath(doc.root, primaryPath) : null;
    if (this.primary && !this.selected.has(this.primary)) this.primary = null;
    this.render();
    if (this.search) this.runSearch(this.search.input.value, false);
  }
  getDoc() {
    return this.doc;
  }
  setStructure(structure) {
    if (this.opts.structure === structure) return;
    this.opts.structure = structure;
    this.el.dataset.structure = structure;
    if (this.structureButton) this.tip(this.structureButton, this.structureTipText(), "toolbar");
    this.render();
  }
  /** 根元素上的主题属性：data-theme 用内置主题（自定义主题取它的基础），自定义的另挂 data-custom */
  applyThemeAttrs() {
    const id = this.opts.theme;
    this.el.dataset.theme = baseThemeOf(id);
    if (isThemeName(id)) delete this.el.dataset.custom;
    else this.el.dataset.custom = id;
    const th = resolveTheme(id);
    this.el.dataset.branchColors = th.branchColors ? "true" : "false";
    this.svg?.classList.toggle("is-dashed", this.opts.edge?.dashed ?? !!th.dashed);
  }
  getTheme() {
    return this.opts.theme;
  }
  setTheme(theme) {
    this.opts.theme = theme;
    this.applyThemeAttrs();
    if (this.themeButton) this.tip(this.themeButton, this.themeTipText(), "toolbar");
    this.render();
  }
  setEdge(edge) {
    this.opts.edge = { ...edge };
    this.svg.classList.toggle("is-dashed", edge.dashed ?? !!resolveTheme(this.opts.theme).dashed);
    if (this.edgeButton) this.tip(this.edgeButton, this.edgeTipText(), "toolbar");
    if (this.doc) this.reflow();
  }
  edgeTipText() {
    const shape = this.opts.edge?.shape;
    return t("canvas.edgeTip", { name: shape ? t(`edge.${shape}`) : t("edge.theme") });
  }
  toggleEdgeMenu(anchor) {
    if (this.edgeMenu) {
      this.closeEdgeMenu();
      return;
    }
    const cur = this.opts.edge ?? {};
    const th = resolveTheme(this.opts.theme);
    const dashed = cur.dashed ?? !!th.dashed;
    const sharp = cur.sharp ?? !!th.sharp;
    const pick = (next) => {
      this.setEdge(next);
      this.opts.onEdgeChange?.(next);
    };
    const shapes = [void 0, "curve", "elbow", "straight"];
    this.edgeMenu = this.buildMenu(
      [
        ...shapes.map((shape) => ({
          label: shape ? t(`edge.${shape}`) : t("edge.theme"),
          active: cur.shape === shape,
          run: () => pick({ ...cur, shape })
        })),
        { label: t("edge.dashed"), active: dashed, run: () => pick({ ...cur, dashed: !dashed }) },
        { label: t("edge.rounded"), active: !sharp, run: () => pick({ ...cur, sharp: !sharp }) }
      ],
      anchor,
      () => this.closeEdgeMenu()
    );
  }
  closeEdgeMenu() {
    this.edgeMenu?.remove();
    this.edgeMenu = null;
  }
  themeTipText() {
    return t("canvas.themeTip", { name: themeShortLabel(this.opts.theme) });
  }
  toggleThemeMenu(anchor) {
    if (this.themeMenu) {
      this.closeThemeMenu();
      return;
    }
    this.themeMenu = this.buildMenu(
      themeIds().map((id) => ({
        label: themeLabel(id),
        active: id === this.opts.theme,
        run: () => {
          this.setTheme(id);
          this.opts.onThemeChange?.(id);
        }
      })),
      anchor,
      () => this.closeThemeMenu()
    );
  }
  closeThemeMenu() {
    this.themeMenu?.remove();
    this.themeMenu = null;
  }
  getBounds() {
    return this.layout?.bounds ?? null;
  }
  /** 导出用：节点层与连线层 */
  get layers() {
    return { nodes: this.nodesEl, edges: this.svg };
  }
  getSelection() {
    return [...this.selected];
  }
  getSelectedPath() {
    return this.primary ? pathOf(this.primary) : null;
  }
  selectPath(path) {
    if (!this.doc || path === null) return;
    const node = findByPath(this.doc.root, path);
    if (!node) return;
    if (this.els.has(node.id)) this.select(node);
    else this.pendingSelectPath = path;
  }
  /**
   * 选中路径对应的节点并移到画布中间（从 Markdown 切回来时用）。节点藏在折叠里就退到
   * 最近的可见祖先，不去改折叠状态（那会改文件）。还没渲染就等首次渲染再做
   */
  revealPath(path) {
    if (!this.doc) {
      this.pendingReveal = path;
      return;
    }
    let node = findByPath(this.doc.root, path);
    if (!node) return;
    for (let a = node.parent; a; a = a.parent) if (a.folded) node = a;
    if (!this.layout?.placed.get(node.id)) {
      this.pendingReveal = path;
      return;
    }
    this.select(node);
    if (this.k < 0.8) this.k = 1;
    this.centerOn(node);
    this.hasView = true;
  }
  /**
   * 点了指向这张图里某个节点的链接（[[笔记#^abc]]、[[笔记#标题]]）：折叠着的上级展开，
   * 聚焦着别的分支就退出聚焦，然后选中、居中、闪一下。找不到这个节点返回 false
   */
  revealSubpath(subpath) {
    const node = this.doc && findSubpathNode(this.doc.root, subpath);
    if (!node) return false;
    if (this.focusRoot && node !== this.focusRoot && !isAncestor(this.focusRoot, node)) this.exitFocus(false);
    let unfolded = false;
    for (let p = node.parent; p; p = p.parent) {
      if (p.folded) {
        p.folded = false;
        unfolded = true;
      }
    }
    if (unfolded) {
      this.render();
      if (this.opts.editable) this.notify();
    }
    this.revealPath(pathOf(node));
    this.flashNode(node);
    return true;
  }
  /**
   * 跟随 Markdown 光标：选中节点，看不见时才挪画面。折叠着的：expand 时展开上级（和点链接跳过来一样，
   * 展开会写进笔记），否则选最近的可见祖先
   */
  followPath(path, expand = false) {
    if (!this.doc || this.editing || this.editingCallout) return;
    let node = findByPath(this.doc.root, path);
    if (!node) return;
    if (expand && this.opts.editable) {
      let unfolded = false;
      for (let a = node.parent; a; a = a.parent) {
        if (a.folded) {
          a.folded = false;
          unfolded = true;
        }
      }
      if (unfolded) {
        this.render();
        this.notify();
      }
    }
    for (let a = node.parent; a; a = a.parent) if (a.folded) node = a;
    if (!this.layout?.placed.get(node.id)) return;
    this.select(node);
    this.ensureVisible(node);
    this.flashNode(node);
  }
  /** 联动跳过来的节点外面闪一圈，看得出是哪个；只是动画，不改 class，重画节点也不留痕迹 */
  flashNode(node) {
    const el = this.els.get(node.id);
    if (!el?.animate) return;
    const color = el.win.getComputedStyle(el).getPropertyValue("--mm-selection").trim() || "#155dff";
    el.animate([{ boxShadow: `0 0 0 6px ${color}` }, { boxShadow: `0 0 0 2px ${color}`, offset: 0.6 }, { boxShadow: "0 0 0 0 transparent" }], { duration: 1200, easing: "ease-out" });
  }
  /** 节点 DOM 全部重建（内容签名没变也重建），用在标记定义这类影响渲染、但不在签名里的设置变了之后 */
  redrawAll() {
    this.elSigs = /* @__PURE__ */ new WeakMap();
    this.elContent = /* @__PURE__ */ new WeakMap();
    this.render();
  }
  getViewState() {
    const cw = this.el.clientWidth;
    const ch = this.el.clientHeight;
    return cw && ch ? { tx: this.tx, ty: this.ty, k: this.k, cw, ch } : { tx: this.tx, ty: this.ty, k: this.k };
  }
  /** 恢复视口；之后首次渲染不再自动适应画布 */
  setViewState(state) {
    this.tx = state.tx;
    this.ty = state.ty;
    this.k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.k));
    this.hasView = true;
    this.viewAnchor = state.cw && state.ch ? { cx: (state.cw / 2 - this.tx) / this.k, cy: (state.ch / 2 - this.ty) / this.k, tx: this.tx, ty: this.ty } : null;
    this.applyViewAnchor();
    this.applyTransform();
  }
  /**
   * 视口是在别的大小的窗格里记下的（宽窗格里记的，拿到侧边栏里恢复），或者画布大小还在变：
   * 让原来在画面中间的内容还在中间。大小没量出来（侧边栏正在展开）就等 ResizeObserver 再来
   */
  applyViewAnchor() {
    const a = this.viewAnchor;
    if (!a) return;
    if (this.tx !== a.tx || this.ty !== a.ty) {
      this.viewAnchor = null;
      return;
    }
    const cw = this.el.clientWidth;
    const ch = this.el.clientHeight;
    if (!cw || !ch) return;
    a.tx = this.tx = cw / 2 - a.cx * this.k;
    a.ty = this.ty = ch / 2 - a.cy * this.k;
  }
  isEditable() {
    return this.opts.editable;
  }
  setToolbarPosition(pos) {
    this.toolbarPos = pos;
    this.el.dataset.toolbar = pos;
    if (this.toolbar) this.toolbar.dataset.pos = pos;
    for (const el of this.toolbarTips) this.applyTip(el);
  }
  structureTipText() {
    const label = STRUCTURES.find((s) => s.id === this.opts.structure)?.label ?? this.opts.structure;
    return t("canvas.structureTip", { name: label });
  }
  isLocked() {
    return this.locked;
  }
  /** 锁定编辑：只改能不能编辑，不改文件；锁着的时候折叠也只是看，不写回 */
  setLocked(locked) {
    if (this.locked === locked) return;
    this.locked = locked;
    this.setEditable(!locked);
    this.el.classList.toggle("is-locked", locked);
    this.updateLockButton();
  }
  updateLockButton() {
    const b = this.lockButton;
    if (!b) return;
    b.dataset.tool = this.locked ? "lock" : "unlock";
    b.replaceChildren(icon(this.locked ? "lock" : "unlock"));
    b.classList.toggle("is-active", this.locked);
    this.tip(b, this.locked ? t("canvas.unlockEditing") : t("canvas.lockEditing"), "toolbar");
  }
  setEditable(editable) {
    if (this.opts.editable === editable) return;
    if (!editable) this.flush();
    this.opts.editable = editable;
    this.el.classList.toggle("is-editable", editable);
    this.structureButton?.classList.toggle("is-hidden", !editable);
    this.themeButton?.classList.toggle("is-hidden", !editable);
    this.edgeButton?.classList.toggle("is-hidden", !editable);
    this.structureSep?.classList.toggle("is-hidden", !editable);
    if (this.editToggle) {
      this.editToggle.replaceChildren(icon(editable ? "check" : "pencil"));
      this.tip(this.editToggle, editable ? t("canvas.doneEditing") : t("canvas.editEmbedded"), "toolbar");
      this.editToggle.classList.toggle("is-active", editable);
    }
    if (!editable) this.select(null);
    if (this.doc && this.tableEds.size) {
      this.render();
      this.reflow();
    }
    this.positionNodebar();
    this.opts.onEditableChange?.(editable);
  }
  /**
   * 把进行中的编辑（标签、备注）同步到树上并通知，但不关闭编辑界面。
   * 视图自动保存前调用，保证写盘内容包含正在输入的文字。
   */
  /** 画布上正在改文字或备注：这时外面来的内容先不要覆盖 */
  isBusy() {
    return !!this.editing || !!this.popoverApply || [...this.tableEds.values()].some((e) => e.ed.isEditing());
  }
  syncPending() {
    let changed = false;
    if (this.editing && this.nodeEditor) {
      const text = fromEditableText(this.nodeEditor.savedText);
      if (text && text !== this.editing.text) {
        this.editing.text = text;
        changed = true;
      }
    }
    if (this.popoverApply && this.popoverApply()) changed = true;
    for (const e of this.tableEds.values()) {
      const draft = e.ed.draft();
      if (!draft) continue;
      const note = withTable(e.node.note, draft, e.node.kind === "list");
      if (note !== e.node.note) {
        e.node.note = note;
        changed = true;
      }
    }
    if (changed) this.notify();
    return changed;
  }
  /** 结束所有进行中的编辑并落到树上；视图卸载或换文档前调用 */
  flush() {
    if (this.editing) this.commitEdit(false, false);
    if (this.popover) this.closePopover();
    for (const e of [...this.tableEds.values()]) e.ed.flush();
  }
  focus() {
    this.el.focus({ preventScroll: true });
  }
  destroy() {
    liveCanvases.delete(this);
    this.nodeEditor?.destroy();
    this.ro?.disconnect();
    this.noteRo?.disconnect();
    for (const id of [...this.tableEds.keys()]) this.dropTable(id);
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer);
    if (this.notifyTimer !== null) window.clearTimeout(this.notifyTimer);
    if (this.reflowTimer !== null) window.clearTimeout(this.reflowTimer);
    if (this.settleTimer !== null) window.clearTimeout(this.settleTimer);
    this.cancelTapCenter();
    this.stopPanAnim();
    if (this.touchPress) window.clearTimeout(this.touchPress.timer);
    for (const d of this.disposers) d();
    this.el.replaceChildren();
    this.el.classList.remove("gg-mm-root");
    this.crumbs = null;
    this.structureMenu = null;
    this.themeMenu = null;
    this.themeButton = null;
    this.edgeMenu = null;
    this.edgeButton = null;
    this.lightbox?.remove();
    this.lightbox = null;
    this.markerPicker = null;
    this.markerPickerCleanup = null;
    this.edgePaths = [];
    for (const c of [...this.outsideCleanups]) c();
    this.toolbarTips = [];
  }
  /** 返回是否真的适应了：容器还没量出尺寸时会失败，调用方得再试一次 */
  /** 第一次显示时的视口：按设置适应画布或回到中心；容器还没尺寸时返回 false，等下次再来 */
  initialFit() {
    if (this.refitOnly || this.opts.initialView?.() !== "center") {
      const ok = this.fit();
      if (ok) this.refitOnly = false;
      return ok;
    }
    if (!this.el.clientWidth || !this.el.clientHeight) return false;
    this.center();
    return true;
  }
  fit() {
    if (!this.layout) return false;
    return this.fitBounds(this.layout.bounds);
  }
  /** maxK：整图适应时最大 100%，缩放到分支时允许放大 */
  fitBounds(bounds, maxK = 1) {
    const cw = this.el.clientWidth;
    const ch = this.el.clientHeight;
    if (!cw || !ch) return false;
    const bar = this.toolbarInsets();
    const pad = (inset) => inset ? Math.max(FIT_PADDING, inset + 12) : FIT_PADDING;
    const [top, right, bottom, left] = [pad(bar.top), pad(bar.right), pad(bar.bottom), pad(bar.left)];
    let k = Math.min(maxK, (cw - left - right) / bounds.w, (ch - top - bottom) / bounds.h);
    if (k > 0.96 && k < 1.04) k = 1;
    this.k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, k));
    this.tx = (left + cw - right) / 2 - (bounds.x + bounds.w / 2) * this.k;
    this.ty = (top + ch - bottom) / 2 - (bounds.y + bounds.h / 2) * this.k;
    this.applyTransform();
    return true;
  }
  /**
   * 工具栏从画布各边往里占了多少像素（没显示、嵌入时设成自动隐藏的都算 0）。
   * 适应画布时让开这一块；嵌入的预览框算高度时也要加上
   */
  toolbarInsets() {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    const bar = this.toolbar;
    if (!bar?.isConnected) return none;
    if (this.opts.embedded && this.el.doc.body.hasClass("gg-mm-embed-toolbar-autohide")) return none;
    const b = bar.getBoundingClientRect();
    if (!b.width || !b.height) return none;
    const e = this.el.getBoundingClientRect();
    const clip = (v) => Math.max(0, Math.round(v));
    switch (bar.dataset.pos) {
      case "top":
        return { ...none, top: clip(b.bottom - e.top) };
      case "left":
        return { ...none, left: clip(b.right - e.left) };
      case "right":
        return { ...none, right: clip(e.right - b.left) };
      default:
        return { ...none, bottom: clip(e.bottom - b.top) };
    }
  }
  /** 根节点居中，缩放归 100% */
  center() {
    this.k = 1;
    this.tx = this.el.clientWidth / 2;
    this.ty = this.el.clientHeight / 2;
    this.applyTransform();
  }
  zoomBy(factor, sx, sy) {
    const cx = sx ?? this.el.clientWidth / 2;
    const cy = sy ?? this.el.clientHeight / 2;
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.k * factor));
    const ratio = next / this.k;
    this.tx = cx - (cx - this.tx) * ratio;
    this.ty = cy - (cy - this.ty) * ratio;
    this.k = next;
    this.applyTransform();
  }
  // ---------- 渲染 ----------
  render() {
    if (!this.doc) return;
    if (!this.el.clientWidth && !this.el.clientHeight) {
      this.needsRender = true;
      return;
    }
    if (getComputedStyle(this.viewport).position !== "absolute") {
      this.scheduleRetry();
      return;
    }
    this.needsRender = false;
    this.closePopover();
    this.editing = null;
    this.rebuild();
    this.updateCalloutButton();
    this.updateNotesButton();
    this.updateHiddenButton();
    if (this.recite) this.applyRecite();
    this.reflow();
    if (!this.hasView && this.initialFit()) this.hasView = true;
    if (this.pendingSelectPath !== null) {
      const path = this.pendingSelectPath;
      this.pendingSelectPath = null;
      this.selectPath(path);
    }
    if (this.pendingReveal !== null && this.layout) {
      const path = this.pendingReveal;
      this.pendingReveal = null;
      this.revealPath(path);
    }
    this.updateBottomInset();
    this.positionNodebar();
    this.opts.onRender?.();
  }
  scheduleRetry() {
    this.needsRender = true;
    if (this.retryTimer !== null || this.retries > 50) return;
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      this.retries += 1;
      if (this.needsRender) this.render();
    }, 100);
  }
  /**
   * 重建可见节点的 DOM。大图上重新创建全部元素会让浏览器重算几千个节点的样式和布局
   * （3000 节点约 190ms），所以按节点 id 复用：内容签名没变的元素原样留着，只增删改差异部分。
   */
  rebuild() {
    const doc = this.doc;
    fixTopics(doc.root);
    const theme = resolveTheme(this.opts.theme);
    const branchOf = /* @__PURE__ */ new Map();
    doc.root.children.forEach((c, i) => walkMap(c, (n) => branchOf.set(n.id, i % BRANCH_COLOR_COUNT)));
    for (const t3 of topicsOf(doc.root)) {
      const b = t3.topicOf && branchOf.get(t3.topicOf.id);
      if (b !== void 0) walkMap(t3, (n) => branchOf.set(n.id, b));
    }
    const base = this.focusRoot ?? doc.root;
    const prev = this.els;
    const next = /* @__PURE__ */ new Map();
    const visit = (node) => {
      const rel = node.depth - base.depth;
      const branch = theme.branchColors ? branchOf.get(node.id) : void 0;
      const nt = node.table ? noteTable(node.note) : null;
      const tableSig = nt ? `T${this.opts.editable && !this.recite ? "e" : ""}` : "";
      const contentSig = [node.text, this.noteShown(node) ? "n" : "", tableSig, node.folded ? "f" : "", node.children.length, this.opts.theme, node.callout && this.calloutsHidden ? "c" : "", node.hidden ? "h" : ""].join("");
      const sig = [
        contentSig,
        node.color ?? "",
        node.width ?? "",
        isUnderlineAt(theme, rel) ? "u" : "",
        rel,
        branch ?? "",
        this.selected.has(node) ? "s" : "",
        this.search?.matches.has(node) ? this.search.list[this.search.index] === node ? "M" : "m" : ""
      ].join("");
      const reused = prev.get(node.id);
      if (reused && this.elSigs.get(reused) === sig) {
        next.set(node.id, reused);
        for (const c of visibleChildren(node)) visit(c);
        for (const t3 of visibleTopics(node)) visit(t3);
        return;
      }
      const el = reused ?? createDiv();
      const keepChildren = !!reused && this.elContent.get(reused) === contentSig;
      if (reused) {
        if (!keepChildren) {
          this.dropTable(node.id);
          el.replaceChildren();
        }
        el.removeAttribute("style");
        el.removeAttribute("data-color");
        el.removeAttribute("data-branch");
        this.lastPos.delete(el);
      }
      this.elSigs.set(el, sig);
      this.elContent.set(el, contentSig);
      el.className = "gg-mm-node";
      el.dataset.id = node.id;
      el.dataset.depth = String(Math.min(rel, 3));
      if (branch !== void 0) el.dataset.branch = String(branch);
      if (node.color) {
        if (COLOR_NAMES.includes(node.color)) {
          el.dataset.color = node.color;
        } else {
          el.style.setProperty("--mm-node-bg", node.color);
          el.style.setProperty("--mm-node-fg", contrastText(node.color));
          el.classList.add("has-custom-color");
        }
        el.classList.add("has-color");
      }
      if (node.width) {
        el.classList.add("has-width");
        el.style.width = `${node.width}px`;
      }
      if (node.hidden) el.classList.add("is-hidden-node");
      if (isUnderlineAt(theme, rel) && !node.color) {
        el.classList.add("is-underline");
      }
      if (this.selected.has(node)) el.classList.add("is-selected");
      if (this.search?.matches.has(node)) {
        el.classList.add("is-match");
        if (this.search.list[this.search.index] === node) el.classList.add("is-current-match");
      }
      if (!keepChildren) {
        const label = createDiv();
        label.className = "mm-label";
        renderInline(label, node.text || (node.depth === 0 ? t("canvas.centralTopic") : ""), {
          onLink: (href, internal, ev) => this.opts.host?.openLink?.(href, internal, ev),
          onHover: (href, ev, a) => this.opts.host?.hoverLink?.(ev, href, a),
          renderMath: this.opts.host?.renderMath,
          resolveImage: this.opts.host?.resolveImage,
          renderPdfCrop: this.opts.host?.renderPdfCrop,
          onImageLoad: () => this.scheduleReflow(),
          onTag: (tag2) => this.opts.host?.openTag?.(tag2),
          onTaskToggle: () => {
            if (!this.opts.editable || this.recite) return;
            node.text = toggleTask(node.text);
            this.render();
            this.notify();
          },
          reuseFrame: (src) => {
            const f = this.frames.get(node.id);
            return f && f.src === src ? f : null;
          }
        });
        const frame2 = label.querySelector("iframe");
        if (frame2) this.frames.set(node.id, frame2);
        else this.frames.delete(node.id);
        const shield = label.querySelector(".mm-frame-shield");
        if (shield) {
          this.tip(shield, t("canvas.frameShield"), "fixed", "top");
          const activate = shield.querySelector(".mm-frame-activate");
          if (activate) {
            activate.addEventListener("pointerdown", (ev) => ev.stopPropagation());
            activate.addEventListener("click", (ev) => {
              ev.stopPropagation();
              this.select(node);
              this.positionNodebar();
              this.setLiveFrame(node.id);
            });
          }
        }
        el.append(label);
        if (nt) this.mountTable(node, el, nt.table);
      } else if (nt) {
        this.syncTable(node, nt.table);
      }
      if (nt) el.classList.add("has-table");
      if (el.querySelector(".mm-label img")) el.classList.add("has-image");
      if (this.frames.has(node.id)) {
        el.classList.add("has-frame");
        if (this.liveFrame === node.id) el.classList.add("is-frame-live");
      }
      const link2 = wikilinkOf(node.text);
      if (link2) {
        el.classList.add("is-linked");
        el.dataset.link = link2.target;
      } else if (el.dataset.link) {
        delete el.dataset.link;
      }
      if (!keepChildren && this.noteShown(node)) {
        const n = icon("note");
        n.classList.add("mm-note-icon");
        this.tip(n, t("canvas.viewNote"));
        n.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        n.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (this.notesExpanded) this.toggleNoteCard(node);
          else this.toggleNotePopover(node);
        });
        el.append(n);
      }
      if (!keepChildren && node.callout && this.calloutsHidden) {
        const c = icon("callout");
        c.classList.add("mm-callout-icon");
        this.tip(c, t("canvas.viewCallout"));
        c.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        c.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.peekCallout = this.peekCallout === node ? null : node;
          this.reflow();
        });
        el.append(c);
      }
      if (!keepChildren && node.children.length) {
        const toggle = createEl("button");
        toggle.className = "mm-toggle" + (node.folded ? " is-folded" : "");
        toggle.type = "button";
        if (node.folded) toggle.textContent = String(node.children.length);
        else toggle.append(icon("minus"));
        this.tip(toggle, node.folded ? t("canvas.expandChildren", { count: node.children.length }) : t("canvas.collapseBranch"));
        toggle.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        toggle.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.toggleFold(node);
        });
        el.append(toggle);
      }
      if (!reused) this.nodesEl.append(el);
      next.set(node.id, el);
      for (const c of visibleChildren(node)) visit(c);
      for (const t3 of visibleTopics(node)) visit(t3);
    };
    visit(base);
    for (const [id, el] of prev) {
      if (next.has(id)) continue;
      this.dropTable(id);
      this.elSigs.delete(el);
      this.lastPos.delete(el);
      this.frames.delete(id);
      el.remove();
    }
    this.els = next;
    this.renderCrumbs();
    this.opts.host?.afterRender?.();
  }
  /** 图片陆续加载完时合并成一次重排 */
  scheduleReflow() {
    if (this.reflowTimer !== null) return;
    this.reflowTimer = window.setTimeout(() => {
      this.reflowTimer = null;
      if (this.doc && this.els.size) {
        this.reflow();
        this.updateImageHandle();
      }
    }, 30);
  }
  /**
   * 自定义主题的「同层对齐」：同一层（相对当前根的深度）里，没手动拖过宽度、不是图片节点的，
   * 统一成这一层最宽那个的自然宽度。只会变宽、不会变窄，所以换行不变，高度直接沿用
   */
  alignWidths(base) {
    const tiers = alignedTiers(this.opts.theme);
    if (!tiers) return;
    const byDepth = /* @__PURE__ */ new Map();
    walkMap(base, (n) => {
      const el = this.els.get(n.id);
      if (!el || el.classList.contains("has-width") || el.classList.contains("has-image")) return;
      const rel = n.depth - base.depth;
      if (!tiers[tierOf(rel)]) return;
      const list = byDepth.get(rel) ?? [];
      list.push({ el, id: n.id });
      byDepth.set(rel, list);
    });
    for (const list of byDepth.values()) {
      const max = Math.max(...list.map((x) => this.naturalSizes.get(x.id)?.w ?? 0));
      for (const { el, id } of list) {
        const size = this.naturalSizes.get(id);
        if (!size) continue;
        if (size.w < max) {
          el.setCssStyles({ width: `${max}px` });
          this.alignedEls.add(el);
          this.sizes.set(id, { w: max, h: size.h });
        } else if (this.alignedEls.delete(el)) {
          el.setCssStyles({ width: "" });
        }
      }
    }
  }
  /**
   * 测量 → 布局 → 定位 → 画线。编辑中输入文字时也会调用，所以不重建 DOM。
   * remeasure 传入某个节点时只重新测量它：打字只改变这一个节点的尺寸，
   * 读全部 3000 个节点的 offsetWidth 会触发整页强制布局（约 30ms）。
   */
  reflow(remeasure) {
    const doc = this.doc;
    const theme = resolveTheme(this.opts.theme);
    const base = this.focusRoot ?? doc.root;
    if (remeasure && this.naturalSizes.size === this.els.size) {
      const el = this.els.get(remeasure.id);
      if (el) {
        if (this.alignedEls.delete(el)) el.setCssStyles({ width: "" });
        this.naturalSizes.set(remeasure.id, { w: el.offsetWidth, h: el.offsetHeight });
      }
    } else {
      for (const el of this.alignedEls) el.setCssStyles({ width: "" });
      this.alignedEls.clear();
      this.naturalSizes.clear();
      for (const [id, el] of this.els) this.naturalSizes.set(id, { w: el.offsetWidth, h: el.offsetHeight });
    }
    this.sizes = new Map(this.naturalSizes);
    this.alignWidths(base);
    const raw = { ...DEFAULT_LAYOUT, ...theme.layout, structure: this.opts.structure };
    const sp = (v) => Math.round(v * spacingScale);
    const layoutOpts = { ...raw, gapRoot: sp(raw.gapRoot), gapLevel: sp(raw.gapLevel), gapSibling: sp(raw.gapSibling), gapMain: sp(raw.gapMain) };
    this.syncSummaryLabels(base);
    this.syncCallouts(base);
    this.syncNotes(base);
    this.layout = layoutMap(
      base,
      (n) => this.sizes.get(n.id) ?? { w: 40, h: 24 },
      layoutOpts,
      (start) => {
        const el = this.summaryLabels.get(start.id);
        return el ? { w: el.offsetWidth, h: el.offsetHeight } : { w: 0, h: 0 };
      },
      (n) => {
        if (this.calloutsHidden) return null;
        const el = this.calloutEls.get(n.id);
        return el ? { w: el.offsetWidth, h: el.offsetHeight } : null;
      },
      (n) => {
        const el = this.noteEls.get(n.id);
        return el ? { w: el.offsetWidth, h: el.offsetHeight } : null;
      }
    );
    for (const p of this.layout.placed.values()) {
      const el = this.els.get(p.node.id);
      if (!el) continue;
      const last = this.lastPos.get(el);
      if (!last || last.x !== p.x || last.y !== p.y) {
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
        this.lastPos.set(el, { x: p.x, y: p.y });
      }
      if (el.dataset.side !== p.side) el.dataset.side = p.side;
    }
    let edgeIndex = 0;
    const anchorBottom = (p) => isUnderlineAt(theme, p.node.depth - base.depth) && !p.node.color;
    for (const child of this.layout.placed.values()) {
      const parentNode = child.node.parent;
      if (!parentNode) continue;
      if (this.layout.floating?.has(child.node) || isSummaryTopic(child.node)) continue;
      const parent = this.layout.placed.get(parentNode.id);
      if (!parent) continue;
      const g = edgeGeometry(parent, child);
      if (child.side === "right" || child.side === "left") {
        if (anchorBottom(parent)) g.y1 = parent.y + parent.h;
        if (anchorBottom(child)) g.y2 = child.y + child.h;
      }
      const style = this.opts.edge?.shape ?? (parentNode === base ? theme.rootEdge : theme.edge);
      let path = this.edgePaths[edgeIndex];
      if (!path) {
        path = createSvg("path");
        path.setAttribute("class", "mm-edge");
        this.svg.append(path);
        this.edgePaths.push(path);
      }
      edgeIndex += 1;
      const tail = anchorBottom(child) ? ` L${round2(child.side === "left" ? child.x : child.x + child.w)},${round2(g.y2)}` : "";
      const d = edgePath(g, style, this.opts.edge?.sharp ?? theme.sharp ? 0 : 8) + tail;
      if (path.getAttribute("d") !== d) path.setAttribute("d", d);
      const depth = String(Math.min(child.node.depth - base.depth, 3));
      if (path.dataset.depth !== depth) path.dataset.depth = depth;
      const branch = this.els.get(child.node.id)?.dataset.branch;
      const stroke = branch !== void 0 ? `var(--mm-branch-${branch})` : "";
      if (path.style.stroke !== stroke) path.style.stroke = stroke;
      if (path.style.display) path.setCssStyles({ display: "" });
    }
    for (let i = edgeIndex; i < this.edgePaths.length; i++) {
      if (!this.edgePaths[i].style.display) this.edgePaths[i].setCssStyles({ display: "none" });
    }
    this.drawBoxes();
    this.drawSummaries();
    this.drawCallouts();
    this.drawNotes();
    this.drawRels();
    this.drawRangeHandles();
    this.updateZoomLabel();
    this.opts.onLayout?.(this.layout.bounds);
  }
  drawRels() {
    const layout = this.layout;
    const anchors = /* @__PURE__ */ new Map();
    walkMap(this.doc.root, (n) => {
      if (n.anchor && !anchors.has(n.anchor)) anchors.set(n.anchor, n);
    });
    const seen = /* @__PURE__ */ new Set();
    walkMap(this.doc.root, (src) => {
      src.rels?.forEach((rel, i) => {
        const dst = anchors.get(rel.to);
        const a = layout.placed.get(src.id);
        const b = dst && layout.placed.get(dst.id);
        if (!a || !b || dst === src) return;
        const key = `${src.id}:${i}`;
        seen.add(key);
        let r3 = this.relEls.get(key);
        if (!r3) {
          r3 = this.createRel();
          this.relEls.set(key, r3);
        }
        this.relOf.set(r3.hit, { src, rel });
        this.relOf.set(r3.label, { src, rel });
        const geo = relGeometry(a, b, rel.c);
        if (r3.line.getAttribute("d") !== geo.d) {
          r3.line.setAttribute("d", geo.d);
          r3.hit.setAttribute("d", geo.d);
          r3.arrow.setAttribute("d", geo.arrow);
        }
        const active = this.activeRel === rel;
        r3.g.classList.toggle("is-active", active);
        if (this.editingRel !== rel && r3.label.dataset.raw !== rel.label) {
          r3.label.dataset.raw = rel.label;
          renderInline(r3.label, rel.label, this.summaryInlineOptions());
        }
        r3.label.classList.toggle("is-empty", !rel.label && this.editingRel !== rel);
        r3.label.classList.toggle("is-active", active);
        r3.label.style.left = `${round2(geo.top.x)}px`;
        r3.label.style.top = `${round2(geo.top.y)}px`;
      });
    });
    for (const [key, r3] of this.relEls) {
      if (seen.has(key)) continue;
      r3.g.remove();
      r3.label.remove();
      this.relEls.delete(key);
    }
  }
  createRel() {
    const g = createSvg("g");
    g.setAttribute("class", "mm-rel");
    const line = createSvg("path");
    line.setAttribute("class", "mm-rel-line");
    const arrow = createSvg("path");
    arrow.setAttribute("class", "mm-rel-arrow");
    const hit = createSvg("path");
    hit.setAttribute("class", "mm-rel-hit");
    g.append(line, arrow, hit);
    this.relLayer.append(g);
    const label = createDiv({ cls: "mm-rel-label" });
    this.nodesEl.append(label);
    const info = (el) => this.relOf.get(el) ?? null;
    hit.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    hit.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const r3 = info(hit);
      if (r3) this.activateRel(r3.rel);
    });
    hit.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const r3 = info(hit);
      if (r3) this.editRelLabel(r3.rel);
    });
    hit.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const r3 = info(hit);
      if (!r3 || !this.opts.editable) return;
      this.activateRel(r3.rel);
      this.showContextMenu(this.relMenuEntries(r3.src, r3.rel), ev);
    });
    label.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      const r3 = info(label);
      if (!r3 || this.editingRel === r3.rel || ev.button !== 0) return;
      ev.preventDefault();
      this.dragRelCurve(r3.src, r3.rel, label, ev);
    });
    label.addEventListener("click", (ev) => ev.stopPropagation());
    label.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const r3 = info(label);
      if (r3) this.editRelLabel(r3.rel);
    });
    label.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const r3 = info(label);
      if (!r3 || !this.opts.editable || this.editingRel === r3.rel) return;
      this.activateRel(r3.rel);
      this.showContextMenu(this.relMenuEntries(r3.src, r3.rel), ev);
    });
    return { g, line, hit, arrow, label };
  }
  activateRel(rel) {
    if (rel) {
      this.select(null, "replace");
      this.activeGroup = null;
      this.syncRangeHandles();
    }
    if (this.activeRel === rel) return;
    this.activeRel = rel;
    if (this.layout) this.drawRels();
  }
  /** 拖线上的文字 / 手柄改弯曲：弧顶跟着鼠标走。没怎么动就当单击（选中） */
  dragRelCurve(src, rel, label, down) {
    const start = { x: down.clientX, y: down.clientY };
    const geo = this.relGeoOf(src, rel);
    if (!geo) return;
    const from = { ...geo.c };
    const before = rel.c && { ...rel.c };
    let moved = false;
    label.setPointerCapture(down.pointerId);
    const move = (e) => {
      const dx = (e.clientX - start.x) / this.k;
      const dy = (e.clientY - start.y) / this.k;
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 3) return;
      if (!this.opts.editable) return;
      moved = true;
      rel.c = { x: Math.round(from.x + dx), y: Math.round(from.y + dy) };
      this.drawRels();
    };
    const up = () => {
      label.removeEventListener("pointermove", move);
      label.removeEventListener("pointerup", up);
      label.removeEventListener("pointercancel", up);
      if (!moved) {
        this.activateRel(rel);
        return;
      }
      if (before?.x !== rel.c?.x || before?.y !== rel.c?.y) this.notify();
      this.activateRel(rel);
    };
    label.addEventListener("pointermove", move);
    label.addEventListener("pointerup", up);
    label.addEventListener("pointercancel", up);
  }
  relGeoOf(src, rel) {
    const dst = this.relTarget(rel);
    const a = this.layout?.placed.get(src.id);
    const b = dst && this.layout?.placed.get(dst.id);
    return a && b ? relGeometry(a, b, rel.c) : null;
  }
  relSource(rel) {
    let found = null;
    if (this.doc) walkMap(this.doc.root, (n) => {
      if (!found && n.rels?.includes(rel)) found = n;
    });
    return found;
  }
  relTarget(rel) {
    let found = null;
    if (this.doc) walkMap(this.doc.root, (n) => {
      if (!found && n.anchor === rel.to) found = n;
    });
    return found;
  }
  relMenuEntries(src, rel) {
    const dst = this.relTarget(rel);
    return [
      { title: t("menu.relGoSource"), icon: "locate", run: () => this.jumpToNode(src) },
      { title: t("menu.relGoTarget"), icon: "locate-fixed", disabled: !dst, run: () => dst && this.jumpToNode(dst) },
      { separator: true },
      { title: t("menu.editRelLabel"), icon: "pencil", run: () => this.editRelLabel(rel) },
      { title: t("menu.reverseRel"), icon: "arrow-left-right", run: () => this.reverseRel(src, rel) },
      { title: t("menu.resetRelCurve"), icon: "spline", disabled: !rel.c, run: () => this.resetRelCurve(rel) },
      { separator: true },
      { title: t("menu.deleteRel"), icon: "trash", run: () => this.deleteRel(src, rel) }
    ];
  }
  /** 选中节点并把它平滑移到画布中间（关联线的「跳到起点 / 终点」） */
  jumpToNode(node) {
    if (!this.els.has(node.id)) return;
    this.activateRel(null);
    this.select(node);
    this.centerOn(node, true);
  }
  /** 原地改线上的文字；Enter 完成，Esc 取消，清空就是没有文字（线还在） */
  editRelLabel(rel) {
    if (!this.opts.editable) return;
    const key = [...this.relEls].find(([, r3]) => this.relOf.get(r3.label)?.rel === rel)?.[0];
    const label = key ? this.relEls.get(key)?.label : null;
    if (!label) return;
    const before = rel.label;
    this.activateRel(rel);
    this.editingRel = rel;
    label.classList.remove("is-empty");
    label.classList.add("is-editing");
    delete label.dataset.raw;
    this.editInPlace(label, {
      text: before,
      selectAll: true,
      multiline: false,
      done: (commit, text) => {
        label.classList.remove("is-editing");
        this.editingRel = null;
        rel.label = commit ? markerText(text) : before;
        this.drawRels();
        if (rel.label !== before) this.notify();
        this.el.focus({ preventScroll: true });
      }
    });
  }
  /** 反过来：线挪到原来的终点上，指回原来的起点 */
  reverseRel(src, rel) {
    const dst = this.relTarget(rel);
    if (!this.opts.editable || !dst || !src.rels) return;
    src.anchor ?? (src.anchor = this.newRelId());
    src.rels = src.rels.filter((r3) => r3 !== rel);
    if (!src.rels.length) src.rels = void 0;
    const back = { to: src.anchor, label: rel.label, c: rel.c };
    (dst.rels ?? (dst.rels = [])).push(back);
    this.pruneRels();
    this.activeRel = back;
    this.render();
    this.notify();
  }
  resetRelCurve(rel) {
    if (!this.opts.editable || !rel.c) return;
    rel.c = void 0;
    this.render();
    this.notify();
  }
  deleteRel(src, rel) {
    if (!this.opts.editable || !src.rels) return;
    src.rels = src.rels.filter((r3) => r3 !== rel);
    if (!src.rels.length) src.rels = void 0;
    if (this.activeRel === rel) this.activeRel = null;
    this.pruneRels();
    this.render();
    this.notify();
  }
  /** 一个还没用过的标识（r1、r2……），id= 和 rel= 里出现过的都避开，包括隐藏的节点 */
  newRelId() {
    const used = /* @__PURE__ */ new Set();
    if (this.doc) walkAll(this.doc.root, (n) => {
      if (n.anchor) used.add(n.anchor);
      for (const r3 of n.rels ?? []) used.add(r3.to);
    });
    let i = 1;
    while (used.has(`r${i}`)) i++;
    return `r${i}`;
  }
  /**
   * 删掉节点或线以后收拾：指向已经不存在的节点的线去掉，没有线指过来的 id= 也去掉。
   * 隐藏的节点也算（它们的 id 和线还在笔记里）
   */
  pruneRels() {
    if (!this.doc) return;
    const anchors = /* @__PURE__ */ new Set();
    const targets = /* @__PURE__ */ new Set();
    walkAll(this.doc.root, (n) => {
      if (n.anchor) anchors.add(n.anchor);
    });
    walkAll(this.doc.root, (n) => {
      if (!n.rels) return;
      n.rels = n.rels.filter((r3) => anchors.has(r3.to));
      if (!n.rels.length) n.rels = void 0;
      for (const r3 of n.rels ?? []) targets.add(r3.to);
    });
    walkAll(this.doc.root, (n) => {
      if (n.anchor && !targets.has(n.anchor)) n.anchor = void 0;
    });
  }
  /** 粘贴进来的节点：id= 和图里已有的撞了就换一个，粘贴的这批内部的线跟着换 */
  remapPastedAnchors(nodes) {
    if (!this.doc) return;
    const used = /* @__PURE__ */ new Set();
    walkAll(this.doc.root, (n) => {
      if (n.anchor) used.add(n.anchor);
      for (const r3 of n.rels ?? []) used.add(r3.to);
    });
    const map = /* @__PURE__ */ new Map();
    for (const root of nodes) walkAll(root, (n) => {
      if (!n.anchor || !used.has(n.anchor)) return;
      let i = 1;
      while (used.has(`r${i}`)) i++;
      const id = `r${i}`;
      used.add(id);
      map.set(n.anchor, id);
      n.anchor = id;
    });
    for (const root of nodes) walkAll(root, (n) => {
      for (const r3 of n.rels ?? []) r3.to = map.get(r3.to) ?? r3.to;
    });
  }
  /** 开始连线：从这个节点拉出一条跟着鼠标的虚线，点一个节点连上，点空白处或 Esc 取消 */
  startRel(node) {
    if (!this.opts.editable || !this.layout?.placed.get(node.id)) return;
    this.cancelRel();
    this.relFrom = node;
    const path = createSvg("path");
    path.setAttribute("class", "mm-rel-draft");
    this.relLayer.append(path);
    const hint = this.el.createDiv({ cls: "mm-rel-hint", text: t("canvas.relHint") });
    this.el.classList.add("is-connecting");
    const toCanvas = (ev) => {
      const r3 = this.el.getBoundingClientRect();
      return { x: (ev.clientX - r3.left - this.tx) / this.k, y: (ev.clientY - r3.top - this.ty) / this.k };
    };
    const onMove = (ev) => {
      const a = this.relFrom && this.layout?.placed.get(this.relFrom.id);
      if (!a) return;
      const p = toCanvas(ev);
      const geo = relGeometry(a, { x: p.x, y: p.y, w: 0, h: 0 });
      path.setAttribute("d", geo.d);
    };
    const onDown = (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      const nodeEl = ev.target.closest?.(".gg-mm-node");
      const target = nodeEl ? this.nodeFromEl(nodeEl) : null;
      const from = this.relFrom;
      this.cancelRel();
      if (target && from && target !== from) this.addRel(from, target);
    };
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      ev.preventDefault();
      this.cancelRel();
    };
    this.el.addEventListener("pointermove", onMove);
    this.el.addEventListener("pointerdown", onDown, true);
    this.el.addEventListener("keydown", onKey, true);
    this.relDraft = {
      path,
      hint,
      off: () => {
        this.el.removeEventListener("pointermove", onMove);
        this.el.removeEventListener("pointerdown", onDown, true);
        this.el.removeEventListener("keydown", onKey, true);
      }
    };
    this.el.focus({ preventScroll: true });
  }
  cancelRel() {
    this.relFrom = null;
    if (!this.relDraft) return;
    this.relDraft.off();
    this.relDraft.path.remove();
    this.relDraft.hint.remove();
    this.relDraft = null;
    this.el.classList.remove("is-connecting");
  }
  addRel(from, to) {
    if (!this.opts.editable || from === to) return;
    to.anchor ?? (to.anchor = this.newRelId());
    const rel = { to: to.anchor, label: "" };
    (from.rels ?? (from.rels = [])).push(rel);
    this.select(null, "replace");
    this.activeRel = rel;
    this.render();
    this.notify();
  }
  /** 外框的 rect 和标题；layout.boxes 是由内向外，倒过来画让里层压在外层上面 */
  drawBoxes() {
    const boxes = [...this.layout.boxes].reverse();
    const titled = /* @__PURE__ */ new Set();
    boxes.forEach((b, i) => {
      let rect = this.boxRects[i];
      if (!rect) {
        rect = createSvg("rect");
        rect.setAttribute("class", "mm-box");
        rect.setAttribute("rx", "10");
        this.boxLayer.append(rect);
        this.boxRects.push(rect);
      }
      const attrs = { x: String(round2(b.x)), y: String(round2(b.y)), width: String(round2(b.w)), height: String(round2(b.h)) };
      for (const [k, v] of Object.entries(attrs)) if (rect.getAttribute(k) !== v) rect.setAttribute(k, v);
      const branch = this.els.get(b.start.id)?.dataset.branch;
      const color = branch !== void 0 ? `var(--mm-branch-${branch})` : "";
      if (rect.style.getPropertyValue("--mm-box-color") !== color) rect.style.setProperty("--mm-box-color", color);
      if (rect.style.display) rect.setCssStyles({ display: "" });
      if (rect.dataset.start !== b.start.id) rect.dataset.start = b.start.id;
      const title = b.start.box?.title ?? "";
      if (!title || titled.has(b.start.id)) return;
      titled.add(b.start.id);
      let el = this.boxTitles.get(b.start.id);
      if (!el) {
        el = this.createBoxTitle();
        this.boxTitles.set(b.start.id, el);
      }
      this.boxTitleStart.set(el, b.start);
      if (this.editingBox !== b.start && el.textContent !== title) el.textContent = title;
      el.style.left = `${round2(b.x + BOX_PAD)}px`;
      el.style.top = `${round2(b.y + 4)}px`;
      el.style.maxWidth = `${round2(Math.max(40, b.w - 2 * BOX_PAD))}px`;
      if (el.style.getPropertyValue("--mm-box-color") !== color) el.style.setProperty("--mm-box-color", color);
    });
    for (let i = boxes.length; i < this.boxRects.length; i++) {
      if (!this.boxRects[i].style.display) this.boxRects[i].setCssStyles({ display: "none" });
    }
    for (const [id, el] of this.boxTitles) {
      if (titled.has(id)) continue;
      el.remove();
      this.boxTitles.delete(id);
    }
  }
  createBoxTitle() {
    const el = createDiv();
    el.className = "mm-box-title";
    el.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const start = this.boxTitleStart.get(el);
      if (start && this.editingBox !== start) this.selectBoxMembers(start);
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const start = this.boxTitleStart.get(el);
      if (start && this.opts.editable) this.editBoxTitle(start);
    });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const start = this.boxTitleStart.get(el);
      if (!start || this.editingBox === start) return;
      this.showContextMenu(this.opts.editable ? this.boxMenuEntries(start) : [], ev);
    });
    this.nodesEl.append(el);
    return el;
  }
  /**
   * 指针下最里层的外框（起始节点）。外框画在不接收鼠标的连线层里，标题以外的地方
   * 只能按坐标判断；layout.boxes 由内向外，第一个命中的就是最里层
   */
  boxAt(clientX, clientY) {
    if (!this.layout) return null;
    const p = this.toWorld(clientX, clientY);
    const hit = this.layout.boxes.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    return hit?.start ?? null;
  }
  /** node 所在外框的起始节点 */
  boxOf(node) {
    if (!node.parent || this.isFloating(node)) return null;
    return boxGroups(this.groupSiblings(node.parent)).get(node.id) ?? null;
  }
  /** 算外框 / 概要分组用的兄弟列表：和布局一致，中心主题下的自由主题不算在内 */
  groupSiblings(parent) {
    const floating = this.layout?.floating;
    return floating?.size && !parent.parent ? parent.children.filter((c) => !floating.has(c)) : parent.children;
  }
  boxMembers(start) {
    const siblings = start.parent?.children ?? [start];
    const i = siblings.indexOf(start);
    return siblings.slice(i, i + Math.max(1, start.box?.span ?? 1));
  }
  selectBoxMembers(start) {
    const members = this.boxMembers(start);
    this.select(members[0]);
    for (const m of members.slice(1)) this.select(m, "add");
    this.positionNodebar();
  }
  boxMenuEntries(start) {
    return [
      { title: start.box?.title ? t("menu.editBoxTitle") : t("menu.addBoxTitle"), icon: "type", run: () => this.editBoxTitle(start) },
      ...this.rangeMenuEntries(start, "box"),
      { title: t("menu.removeBox"), icon: "square-dashed", run: () => this.removeBox(start) }
    ];
  }
  /** 外框 / 概要菜单里的「范围多括一个 / 少括一个」：都从末尾那一端改，拖两端的手柄可以随意改 */
  rangeMenuEntries(start, kind) {
    const [from, to] = groupRange(start, kind);
    const { hi } = groupLimits(start, kind);
    return [
      { title: t("menu.extendRange"), icon: "unfold-vertical", disabled: to >= hi, run: () => this.resizeGroup(start, kind, from, to + 1) },
      { title: t("menu.shrinkRange"), icon: "fold-vertical", disabled: to <= from, run: () => this.resizeGroup(start, kind, from, to - 1) }
    ];
  }
  resizeGroup(start, kind, from, to) {
    if (!this.opts.editable) return;
    setGroupRange(start, kind, from, to);
    this.render();
    this.notify();
  }
  // ---------- 外框 / 概要的范围手柄 ----------
  /**
   * 每个外框、概要在括住范围的两头各放一个小手柄，拖到哪个兄弟上范围就伸缩到哪。
   * 平时看不见：选中了里面的节点、或鼠标停在概要文字 / 手柄上时才显示
   */
  drawRangeHandles() {
    const layout = this.layout;
    let n = 0;
    const place = (kind, start, end, x, y, horizontal) => {
      let el = this.rangeHandles[n];
      if (!el) {
        el = this.createRangeHandle();
        this.rangeHandles.push(el);
      }
      n++;
      this.rangeHandleInfo.set(el, { kind, start, end });
      el.dataset.orient = horizontal ? "h" : "v";
      el.setCssStyles({ display: "", left: `${round2(x)}px`, top: `${round2(y)}px` });
    };
    if (this.opts.editable) {
      const groups = [];
      const add = (kind, start, rect, side, members) => {
        let g = groups.find((x) => x.kind === kind && x.start === start);
        if (!g) groups.push(g = { kind, start, segs: [] });
        g.segs.push({ rect, side, members });
      };
      for (const b of layout.boxes) add("box", b.start, b, b.side, b.members);
      for (const sm of layout.summaries) add("summary", sm.start, sm.brace, sm.side, sm.members);
      for (const g of groups) {
        const sibs = g.start.parent?.children ?? [];
        const [from, to] = groupRange(g.start, g.kind);
        const first = sibs[from];
        const last = sibs[to];
        const segStart = g.segs.find((x) => x.members.includes(first)) ?? g.segs[0];
        const segEnd = g.segs.find((x) => x.members.includes(last)) ?? g.segs[g.segs.length - 1];
        const ends = (seg) => {
          const { x, y, w, h } = seg.rect;
          const horizontal = seg.side === "down";
          const a = horizontal ? { x, y: y + h / 2 } : { x: x + w / 2, y };
          const b = horizontal ? { x: x + w, y: y + h / 2 } : { x: x + w / 2, y: y + h };
          return { a, b, horizontal };
        };
        const near = (node, e) => {
          const p = layout.placed.get(node.id);
          if (!p) return e.a;
          const cx = p.x + p.w / 2;
          const cy = p.y + p.h / 2;
          return Math.hypot(e.a.x - cx, e.a.y - cy) <= Math.hypot(e.b.x - cx, e.b.y - cy) ? e.a : e.b;
        };
        const es = ends(segStart);
        const pStart = near(first, es);
        let pEnd;
        const ee = ends(segEnd);
        if (segEnd === segStart) pEnd = pStart === es.a ? es.b : es.a;
        else pEnd = near(last, ee);
        place(g.kind, g.start, "start", pStart.x, pStart.y, es.horizontal);
        place(g.kind, g.start, "end", pEnd.x, pEnd.y, ee.horizontal);
      }
    }
    for (let i = n; i < this.rangeHandles.length; i++) {
      if (this.rangeHandles[i].style.display !== "none") this.rangeHandles[i].setCssStyles({ display: "none" });
    }
    this.syncRangeHandles();
  }
  /** 选中了外框 / 概要里的节点、或鼠标停在它的概要文字上，它的手柄才显示 */
  syncRangeHandles() {
    for (const el of this.rangeHandles) {
      const info = this.rangeHandleInfo.get(el);
      if (!info || el.style.display === "none") continue;
      const on = this.hoverGroup === info.start || this.rangeDragging === info.start || this.activeGroup === info.start;
      el.classList.toggle("is-active", on);
    }
    const active = this.rangeDragging ?? this.activeGroup;
    for (const [id, el] of this.summaryLabels) el.classList.toggle("is-active", active?.id === id);
    for (const rect of this.boxRects) rect.classList.toggle("is-active", !!active && rect.dataset.start === active.id && rect.style.display !== "none");
  }
  activateGroup(start) {
    if (start) this.select(null, "replace");
    this.activeGroup = start;
    this.activateRel(null);
    this.syncRangeHandles();
  }
  /** 离开时晚一点再藏：从概要文字挪到括号端点的手柄上要经过一段空白 */
  setHoverGroup(start) {
    window.clearTimeout(this.hoverTimer);
    if (start) {
      this.hoverGroup = start;
      this.syncRangeHandles();
      return;
    }
    this.hoverTimer = window.setTimeout(() => {
      this.hoverGroup = null;
      this.syncRangeHandles();
    }, 700);
  }
  createRangeHandle() {
    const el = createDiv();
    el.className = "mm-range-handle";
    el.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      if (ev.button !== 0) return;
      const info = this.rangeHandleInfo.get(el);
      if (info && this.opts.editable) this.dragGroupRange(info, el.dataset.orient === "h");
    });
    el.addEventListener("click", (ev) => ev.stopPropagation());
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    el.addEventListener("pointerenter", () => this.setHoverGroup(this.rangeHandleInfo.get(el)?.start ?? null));
    el.addEventListener("pointerleave", () => this.setHoverGroup(null));
    this.nodesEl.append(el);
    return el;
  }
  /**
   * 拖范围手柄：另一头不动，这一头跟着指针落到最近的兄弟（按整条分支的范围算）上。
   * 拖的时候实时重排，松手才写回；渲染会换掉手柄元素，所以监听挂在 document 上
   */
  dragGroupRange(info, horizontal) {
    if (this.editing) this.commitEdit();
    const kind = info.kind;
    let start = info.start;
    const sibs = start.parent?.children;
    if (!sibs) return;
    const [from0, to0] = groupRange(start, kind);
    const fixed = info.end === "start" ? to0 : from0;
    const { lo, hi } = groupLimits(start, kind);
    const doc = this.el.ownerDocument;
    let changed = false;
    this.rangeDragging = start;
    const dragCls = horizontal ? "is-range-dragging-h" : "is-range-dragging";
    this.el.classList.add(dragCls);
    const branchBounds = (node) => {
      let b = null;
      walkMap(node, (m) => {
        const p = this.layout?.placed.get(m.id);
        if (!p) return;
        if (!b) b = { x: p.x, y: p.y, w: p.w, h: p.h };
        else {
          const x = Math.min(b.x, p.x);
          const y = Math.min(b.y, p.y);
          b = { x, y, w: Math.max(b.x + b.w, p.x + p.w) - x, h: Math.max(b.y + b.h, p.y + p.h) - y };
        }
      });
      return b;
    };
    const move = (ev) => {
      const p = this.toWorld(ev.clientX, ev.clientY);
      let best = -1;
      let bestD = Infinity;
      for (let k = lo; k <= hi; k++) {
        const b2 = branchBounds(sibs[k]);
        if (!b2) continue;
        const dx = Math.max(b2.x - p.x, 0, p.x - (b2.x + b2.w));
        const dy = Math.max(b2.y - p.y, 0, p.y - (b2.y + b2.h));
        const d = Math.hypot(dx, dy);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      if (best < 0) return;
      const [a, b] = [Math.min(best, fixed), Math.max(best, fixed)];
      const [ca, cb] = groupRange(start, kind);
      if (a === ca && b === cb) return;
      start = setGroupRange(start, kind, a, b);
      this.rangeDragging = start;
      changed = true;
      this.render();
    };
    const up = () => {
      doc.removeEventListener("pointermove", move);
      doc.removeEventListener("pointerup", up);
      doc.removeEventListener("pointercancel", up);
      this.rangeDragging = null;
      this.activeGroup = start;
      this.el.classList.remove(dragCls);
      this.syncRangeHandles();
      if (changed) this.notify();
    };
    doc.addEventListener("pointermove", move);
    doc.addEventListener("pointerup", up);
    doc.addEventListener("pointercancel", up);
    this.syncRangeHandles();
  }
  /**
   * 给选中的节点加外框：同一父节点下相邻的合成一个，其余各自一个；已在外框里的跳过。
   * 外框连同分支一起框，祖先也选中了的节点不再单独加（框选整个分支时只出最外层一个框）
   */
  addBoxToSelected() {
    if (!this.opts.editable) return;
    const byParent = /* @__PURE__ */ new Map();
    const ancestorSelected = (n) => {
      for (let p = n.parent; p; p = p.parent) if (this.selected.has(p) && p.parent && !this.isFloating(p) && !isSummaryTopic(p)) return true;
      return false;
    };
    for (const n of this.selected) {
      if (!n.parent || this.boxOf(n) || this.isFloating(n) || isSummaryTopic(n) || ancestorSelected(n)) continue;
      const arr = byParent.get(n.parent) ?? [];
      arr.push(n.parent.children.indexOf(n));
      byParent.set(n.parent, arr);
    }
    if (!byParent.size) return;
    for (const [parent, idx] of byParent) {
      idx.sort((a, b) => a - b);
      for (let i = 0; i < idx.length; ) {
        let j = i;
        while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
        parent.children[idx[i]].box = { span: idx[j] - idx[i] + 1, title: "" };
        i = j + 1;
      }
    }
    this.render();
    this.notify();
  }
  /**
   * 浮动工具栏的外框按钮：还没外框就加；已经在外框里就弹出外框菜单（加 / 改标题、移除），
   * 不再一点就删，标题也就有了显眼的入口。⌘⇧B 仍是直接切换
   */
  boxButton(ev) {
    if (!this.opts.editable || !this.selected.size) return;
    const start = [...this.selected].map((n) => this.boxOf(n)).find((s) => !!s);
    if (!start) {
      this.addBoxToSelected();
      return;
    }
    this.showContextMenu(this.boxMenuEntries(start), ev);
  }
  /** 工具栏按钮 / ⌘⇧B：选中的节点有在外框里的就移除这些外框，否则加外框 */
  toggleBoxOnSelected() {
    if (!this.opts.editable || !this.selected.size) return;
    const starts = /* @__PURE__ */ new Set();
    for (const n of this.selected) {
      const s = this.boxOf(n);
      if (s) starts.add(s);
    }
    if (!starts.size) {
      this.addBoxToSelected();
      return;
    }
    for (const s of starts) s.box = void 0;
    this.render();
    this.notify();
  }
  removeBox(start) {
    if (!this.opts.editable || !start.box) return;
    start.box = void 0;
    this.render();
    this.notify();
  }
  // ---------- 概要 ----------
  /** 布局前先把要显示的概要文字建好（布局要量它的尺寸）；看不见的（父节点折叠了）删掉 */
  syncSummaryLabels(base) {
    const need = /* @__PURE__ */ new Set();
    const visit = (n) => {
      for (const c of visibleChildren(n)) {
        if (c.summary && !c.summary.topic) {
          need.add(c.id);
          let el = this.summaryLabels.get(c.id);
          if (!el) {
            el = this.createSummaryLabel();
            this.summaryLabels.set(c.id, el);
          }
          this.summaryStart.set(el, c);
          if (this.editingSummary !== c) {
            const raw = c.summary.text || t("canvas.summaryDefault");
            const textEl = el.querySelector(".mm-summary-text");
            if (el.dataset.raw !== raw) {
              el.dataset.raw = raw;
              renderInline(textEl, raw, this.summaryInlineOptions());
            }
            el.classList.toggle("is-empty", !c.summary.text);
          }
          const w = c.summary.width;
          el.classList.toggle("has-width", !!w);
          el.setCssStyles({ width: w ? `${w}px` : "" });
        }
        visit(c);
      }
      for (const t3 of visibleTopics(n)) visit(t3);
    };
    visit(base);
    for (const [id, el] of this.summaryLabels) {
      if (need.has(id)) continue;
      el.remove();
      this.summaryLabels.delete(id);
    }
  }
  /** 概要文字和节点文字用同一套行内 Markdown：链接能点、能悬停预览，公式、图片也照样渲染 */
  summaryInlineOptions() {
    return {
      onLink: (href, internal, ev) => this.opts.host?.openLink?.(href, internal, ev),
      onHover: (href, ev, a) => this.opts.host?.hoverLink?.(ev, href, a),
      renderMath: this.opts.host?.renderMath,
      resolveImage: this.opts.host?.resolveImage,
      renderPdfCrop: this.opts.host?.renderPdfCrop,
      onImageLoad: () => this.scheduleReflow(),
      onTag: (tag2) => this.opts.host?.openTag?.(tag2)
    };
  }
  createSummaryLabel() {
    const el = createDiv();
    el.className = "mm-summary";
    el.createSpan({ cls: "mm-summary-text" });
    const handle = el.createDiv({ cls: "mm-summary-handle" });
    handle.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      const start = this.summaryStart.get(el);
      if (start && this.opts.editable) this.dragSummaryWidth(start, el, handle, ev);
    });
    handle.addEventListener("click", (ev) => ev.stopPropagation());
    handle.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const start = this.summaryStart.get(el);
      if (!start?.summary?.width || !this.opts.editable) return;
      start.summary.width = void 0;
      this.render();
      this.notify();
    });
    el.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    el.addEventListener("pointerenter", () => this.setHoverGroup(this.summaryStart.get(el) ?? null));
    el.addEventListener("pointerleave", () => this.setHoverGroup(null));
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const start = this.summaryStart.get(el);
      if (start && this.opts.editable && this.editingSummary !== start) this.activateGroup(start);
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const start = this.summaryStart.get(el);
      if (start && this.opts.editable) this.editSummary(start);
    });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const start = this.summaryStart.get(el);
      if (!start || this.editingSummary === start || !this.opts.editable) return;
      this.showContextMenu(this.summaryMenuEntries(start), ev);
    });
    this.nodesEl.append(el);
    return el;
  }
  // ---------- 标注 ----------
  /** 布局前把要显示的标注气泡建好（布局要量它的尺寸）；隐藏时只建临时浮出的那一条 */
  syncCallouts(base) {
    const need = /* @__PURE__ */ new Set();
    const show = (n) => n.callout !== void 0 && (!this.calloutsHidden || this.peekCallout === n || this.editingCallout === n);
    const visit = (n) => {
      if (show(n)) {
        need.add(n.id);
        let el = this.calloutEls.get(n.id);
        if (!el) {
          el = this.createCallout();
          this.calloutEls.set(n.id, el);
        }
        this.calloutNode.set(el, n);
        if (this.editingCallout !== n) this.renderCalloutText(el, n.callout ?? "");
        el.classList.toggle("is-peek", this.calloutsHidden);
      }
      for (const c of visibleChildren(n)) visit(c);
      for (const t3 of visibleTopics(n)) visit(t3);
    };
    visit(base);
    for (const [id, el] of this.calloutEls) {
      if (need.has(id)) continue;
      el.remove();
      this.calloutEls.delete(id);
    }
  }
  /** 一行一个块，每行按行内 Markdown 渲染（链接、加粗、公式、标签） */
  renderCalloutText(el, text) {
    if (el.dataset.raw === text) return;
    el.dataset.raw = text;
    const box = el.querySelector(".mm-callout-text");
    box.empty();
    for (const line of text.split("\n")) renderInline(box.createDiv({ cls: "mm-callout-line" }), line || "\u200B", this.summaryInlineOptions());
  }
  createCallout() {
    const el = createDiv();
    el.className = "mm-callout";
    el.createDiv({ cls: "mm-callout-text" });
    el.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const n = this.calloutNode.get(el);
      if (!n || this.editingCallout === n) return;
      this.select(n);
      this.positionNodebar();
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const n = this.calloutNode.get(el);
      if (n && this.opts.editable) this.editCallout(n);
    });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const n = this.calloutNode.get(el);
      if (!n || this.editingCallout === n || !this.opts.editable) return;
      this.showContextMenu(
        [
          { title: t("menu.editCallout"), icon: "pencil", run: () => this.editCallout(n) },
          { title: t("menu.calloutColor"), icon: "palette", submenu: this.calloutColorEntries(n) },
          { title: t("menu.removeCallout"), icon: "x", run: () => this.removeCallout(n) }
        ],
        ev
      );
    });
    this.nodesEl.append(el);
    return el;
  }
  calloutColorEntries(node) {
    const entry = (color) => ({
      title: color ? colorLabel(color) : t("canvas.clearColor"),
      icon: color ? "circle" : "circle-off",
      checked: (node.calloutColor ?? null) === color,
      run: () => this.setCalloutColor(node, color)
    });
    return [entry(null), ...this.nodeColors().map(entry)];
  }
  setCalloutColor(node, color) {
    if (!this.opts.editable || node.callout === void 0 || (node.calloutColor ?? null) === color) return;
    node.calloutColor = color ?? void 0;
    this.render();
    this.notify();
  }
  /** 尖角：气泡边上一段短底边收到节点边上的一个点，填分支色 */
  static calloutTail(c, p) {
    const r3 = (v) => round2(v);
    if (c.dir === "right") {
      const y = c.y + Math.min(c.h, p.h) / 2;
      const bx = c.x + 1;
      return `M${r3(bx)},${r3(y - 5)} L${r3(bx)},${r3(y + 5)} L${r3(p.x + p.w + 2)},${r3(y)} Z`;
    }
    const lo = Math.max(c.x, p.x);
    const hi = Math.min(c.x + c.w, p.x + p.w);
    const x = hi > lo ? (lo + hi) / 2 : p.x + p.w / 2;
    const by = c.y + c.h - 1;
    const half = p.y - by > 30 ? 2 : 5;
    return `M${r3(x - half)},${r3(by)} L${r3(x + half)},${r3(by)} L${r3(x)},${r3(p.y - 2)} Z`;
  }
  drawCallouts() {
    const layout = this.layout;
    const list = [...layout.callouts];
    const peek = this.calloutsHidden ? this.editingCallout ?? this.peekCallout : null;
    if (peek) {
      const p = layout.placed.get(peek.id);
      const el = this.calloutEls.get(peek.id);
      if (p && el) list.push({ node: peek, x: p.x, y: p.y - CALLOUT_GAP - el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight, dir: "up" });
    }
    let i = 0;
    for (const c of list) {
      const el = this.calloutEls.get(c.node.id);
      const p = layout.placed.get(c.node.id);
      if (!el || !p) continue;
      const branch = this.els.get(c.node.id)?.dataset.branch;
      const fill = c.node.calloutColor;
      const fillVar = !fill ? "" : COLOR_NAMES.includes(fill) ? `var(--mm-c-${fill})` : fill;
      const color = fillVar || (branch !== void 0 ? `var(--mm-branch-${branch})` : "");
      if (el.style.getPropertyValue("--mm-callout-color") !== color) el.style.setProperty("--mm-callout-color", color);
      if (el.style.getPropertyValue("--mm-callout-bg") !== fillVar) {
        if (fillVar) el.style.setProperty("--mm-callout-bg", fillVar);
        else el.style.removeProperty("--mm-callout-bg");
      }
      const fg = !fill ? "" : fill.startsWith("#") ? contrastText(fill) : "var(--mm-c-fg)";
      if (el.style.getPropertyValue("--mm-callout-fg") !== fg) {
        if (fg) el.style.setProperty("--mm-callout-fg", fg);
        else el.style.removeProperty("--mm-callout-fg");
      }
      el.classList.toggle("has-color", !!fill);
      el.setCssStyles({ left: `${round2(c.x)}px`, top: `${round2(c.y)}px` });
      let tail = this.calloutTails[i];
      if (!tail) {
        tail = createSvg("path");
        tail.setAttribute("class", "mm-callout-tail");
        this.calloutLayer.append(tail);
        this.calloutTails.push(tail);
      }
      i++;
      const d = _MindMapCanvas.calloutTail(c, p);
      if (tail.getAttribute("d") !== d) tail.setAttribute("d", d);
      if (tail.style.getPropertyValue("--mm-callout-color") !== color) tail.style.setProperty("--mm-callout-color", color);
      tail.classList.toggle("is-peek", c.node === peek);
      tail.classList.toggle("is-answer-covered", el.classList.contains("is-answer-covered"));
      if (tail.style.display) tail.setCssStyles({ display: "" });
    }
    for (let j = i; j < this.calloutTails.length; j++) {
      if (!this.calloutTails[j].style.display) this.calloutTails[j].setCssStyles({ display: "none" });
    }
  }
  isCalloutsHidden() {
    return this.calloutsHidden;
  }
  /** 打开别的文件时由宿主按记住的状态设置；不回调、不重画（随后的 setDoc 会画） */
  setCalloutsHidden(hidden) {
    this.calloutsHidden = hidden;
    this.peekCallout = null;
  }
  toggleCallouts() {
    if (this.editingCallout) return;
    this.calloutsHidden = !this.calloutsHidden;
    this.peekCallout = null;
    this.opts.onCalloutsHiddenChange?.(this.calloutsHidden);
    this.render();
  }
  updateHiddenButton() {
    const b = this.hiddenButton;
    if (!b || !this.doc) return;
    if (!this.opts.onToggleHidden) {
      b.classList.add("is-hidden");
      return;
    }
    const shown = !!this.opts.showHidden?.();
    const any = countHidden(this.doc.root) > 0;
    b.classList.toggle("is-hidden", !any && !shown);
    b.classList.toggle("is-active", shown);
    this.tip(b, shown ? t("canvas.hideHidden") : t("canvas.showHidden"), "toolbar");
  }
  /** 右键「在脑图中隐藏」：打上 %%hide%%；没开「显示隐藏的节点」时直接从图里摘掉 */
  hideSelected() {
    if (!this.opts.editable || !this.doc) return;
    const targets = [...this.selected].filter((n) => n.parent && !n.hidden && !isSummaryTopic(n));
    if (!targets.length) return;
    const show = !!this.opts.showHidden?.();
    const next = targets[0].parent;
    for (const n of targets) {
      if (show) n.hidden = true;
      else hideNode(n);
    }
    if (!show) {
      this.select(next.children.find((c) => !targets.includes(c)) ?? next);
      this.opts.host?.notice?.(t("notice.nodesHidden", { count: targets.length }));
    }
    this.render();
    this.notify();
  }
  unhideSelected() {
    if (!this.opts.editable) return;
    const targets = [...this.selected].filter((n) => n.hidden);
    for (const n of targets) n.hidden = false;
    if (!targets.length) return;
    this.render();
    this.notify();
  }
  updateCalloutButton() {
    const b = this.calloutButton;
    if (!b || !this.doc) return;
    let any = false;
    walkMap(this.doc.root, (n) => {
      if (n.callout) any = true;
    });
    b.classList.toggle("is-hidden", !any);
    b.classList.toggle("is-active", any && !this.calloutsHidden);
    this.tip(b, this.calloutsHidden ? t("canvas.showCallouts") : t("canvas.hideCallouts"), "toolbar");
  }
  removeCallout(node) {
    if (!this.opts.editable || node.callout === void 0) return;
    node.callout = void 0;
    node.calloutColor = void 0;
    if (this.peekCallout === node) this.peekCallout = null;
    this.render();
    this.notify();
  }
  /** 原地编辑标注（没有就新加一条）：Enter 提交，Shift+Enter 换行，Esc 取消；清空提交等于删除 */
  editCallout(node) {
    if (!this.opts.editable || !this.doc) return;
    if (this.editing) this.commitEdit();
    const isNew = node.callout === void 0;
    const before = node.callout ?? "";
    if (isNew) node.callout = "";
    this.editingCallout = node;
    this.select(node);
    this.render();
    const box = this.calloutEls.get(node.id);
    const el = box?.querySelector(".mm-callout-text");
    if (!box || !el) {
      this.editingCallout = null;
      if (isNew) node.callout = void 0;
      return;
    }
    this.ensureVisible(node);
    delete box.dataset.raw;
    box.classList.add("is-editing");
    this.editInPlace(el, {
      text: before,
      // 改已有的：光标放末尾，接着写
      selectAll: false,
      multiline: true,
      placeholder: t("canvas.calloutPlaceholder"),
      // 文字变了气泡尺寸跟着变，周围的节点要重新让位
      onChange: () => this.reflow(),
      done: (commit, raw) => {
        const text = commit ? calloutFromMarker(calloutToMarker(raw)) : before;
        box.classList.remove("is-editing");
        this.editingCallout = null;
        node.callout = text || void 0;
        if (!node.callout) node.calloutColor = void 0;
        if (this.calloutsHidden && node.callout) this.peekCallout = node;
        this.render();
        if ((node.callout ?? "") !== before || isNew && node.callout) this.notify();
        this.el.focus({ preventScroll: true });
      }
    });
  }
  /** 大括号：right / tree 尖朝右，left 尖朝左，down 横着、尖朝下 */
  static bracePath(s) {
    const { x, y, w, h } = s.brace;
    const r3 = (v) => round2(v);
    if (s.side === "down") {
      const q2 = Math.min(h / 2, w / 4);
      const ym = y + h / 2;
      const mid2 = x + w / 2;
      return `M${r3(x)},${r3(y)} Q${r3(x)},${r3(ym)} ${r3(x + q2)},${r3(ym)} L${r3(mid2 - q2)},${r3(ym)} Q${r3(mid2)},${r3(ym)} ${r3(mid2)},${r3(y + h)} Q${r3(mid2)},${r3(ym)} ${r3(mid2 + q2)},${r3(ym)} L${r3(x + w - q2)},${r3(ym)} Q${r3(x + w)},${r3(ym)} ${r3(x + w)},${r3(y)}`;
    }
    const q = Math.min(w / 2, h / 4);
    const mid = y + h / 2;
    const xm = x + w / 2;
    const open = s.side === "left" ? x + w : x;
    const tip = s.side === "left" ? x : x + w;
    return `M${r3(open)},${r3(y)} Q${r3(xm)},${r3(y)} ${r3(xm)},${r3(y + q)} L${r3(xm)},${r3(mid - q)} Q${r3(xm)},${r3(mid)} ${r3(tip)},${r3(mid)} Q${r3(xm)},${r3(mid)} ${r3(xm)},${r3(mid + q)} L${r3(xm)},${r3(y + h - q)} Q${r3(xm)},${r3(y + h)} ${r3(open)},${r3(y + h)}`;
  }
  drawSummaries() {
    const list = this.layout.summaries;
    list.forEach((s, i) => {
      let path = this.summaryPaths[i];
      if (!path) {
        path = createSvg("path");
        path.setAttribute("class", "mm-summary-brace");
        this.summaryLayer.append(path);
        this.summaryPaths.push(path);
      }
      const d = _MindMapCanvas.bracePath(s);
      if (path.getAttribute("d") !== d) path.setAttribute("d", d);
      if (path.style.display) path.setCssStyles({ display: "" });
      if (!s.label) return;
      const el = this.summaryLabels.get(s.start.id);
      if (!el) return;
      if (el.dataset.side !== s.side) el.dataset.side = s.side;
      el.setCssStyles({ left: `${round2(s.label.x)}px`, top: `${round2(s.label.y)}px` });
    });
    for (let i = list.length; i < this.summaryPaths.length; i++) {
      if (!this.summaryPaths[i].style.display) this.summaryPaths[i].setCssStyles({ display: "none" });
    }
  }
  /** node 所在概要的起始节点 */
  summaryOf(node) {
    if (!node.parent || this.isFloating(node)) return null;
    return summaryGroups(this.groupSiblings(node.parent)).get(node.id) ?? null;
  }
  summaryMenuEntries(start) {
    const topic = start.summary?.topic;
    if (topic) {
      const plain = !topic.children.length && !topic.note && topic.callout === void 0 && !topic.rels?.length && !topic.anchor;
      return [
        { title: t("menu.editSummary"), icon: "type", run: () => this.editTopic(topic) },
        { title: t("menu.addSummaryTopic"), icon: "corner-down-right", run: () => this.addTopicChild(start) },
        ...this.rangeMenuEntries(start, "summary"),
        { title: t("menu.summaryToText"), icon: "text", disabled: !plain, run: () => this.topicToText(start) },
        { title: t("menu.removeSummary"), icon: "x", run: () => this.removeSummary(start) }
      ];
    }
    return [
      { title: t("menu.editSummary"), icon: "type", run: () => this.editSummary(start) },
      { title: t("menu.addSummaryTopic"), icon: "corner-down-right", run: () => this.addTopicChild(start) },
      ...this.rangeMenuEntries(start, "summary"),
      { title: t("menu.removeSummary"), icon: "x", run: () => this.removeSummary(start) }
    ];
  }
  editTopic(topic) {
    this.select(topic);
    this.startEdit(topic);
  }
  /**
   * 给概要加子主题（XMind 的概要主题）：普通概要先把文字变成一个节点（概要主题），再在它下面加一个子节点进入编辑。
   * 写回时概要主题是被括住的最后一个兄弟后面的一项，见 Summary.topic
   */
  addTopicChild(start) {
    if (!this.opts.editable || !this.doc || !start.summary) return;
    if (this.editing) this.commitEdit();
    let topic = start.summary.topic;
    if (!topic) {
      topic = createNode({ parent: start.parent, text: start.summary.text || t("canvas.summaryDefault") });
      start.summary = { span: start.summary.span, raw: start.summary.raw, text: "", topic };
      fixTopics(this.doc.root);
    }
    if (topic.folded) topic.folded = false;
    const child = addChild(topic, this.doc.style, "");
    this.activateGroup(null);
    this.select(child);
    this.render();
    this.startEdit(child, true);
    this.followSelection(child);
  }
  /** 概要主题只剩一行字时转回普通概要（文字写进标记） */
  topicToText(start) {
    const g = start.summary;
    const topic = g?.topic;
    if (!this.opts.editable || !g || !topic || topic.children.length) return;
    start.summary = { span: g.span, raw: g.raw, text: markerText(topic.text), width: topic.width };
    topic.topicOf = void 0;
    topic.parent = null;
    this.select(null);
    this.render();
    this.notify();
  }
  /** 给选中的节点加概要：同一父节点下相邻的合成一个；已在概要里的跳过。加完直接进入编辑文字 */
  addSummaryToSelected() {
    if (!this.opts.editable) return;
    const byParent = /* @__PURE__ */ new Map();
    for (const n of this.selected) {
      if (!n.parent || this.summaryOf(n) || this.isFloating(n) || isSummaryTopic(n)) continue;
      const arr = byParent.get(n.parent) ?? [];
      arr.push(n.parent.children.indexOf(n));
      byParent.set(n.parent, arr);
    }
    if (!byParent.size) return;
    let first = null;
    for (const [parent, idx] of byParent) {
      idx.sort((a, b) => a - b);
      for (let i = 0; i < idx.length; ) {
        let j = i;
        while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
        const start = parent.children[idx[i]];
        start.summary = { span: idx[j] - idx[i] + 1, text: "" };
        first ?? (first = start);
        i = j + 1;
      }
    }
    this.render();
    if (first) this.editSummary(first, true);
  }
  /** 命令：选中的有在概要里的就移除，否则加 */
  toggleSummaryOnSelected() {
    if (!this.opts.editable || !this.selected.size) return;
    const starts = /* @__PURE__ */ new Set();
    for (const n of this.selected) {
      const s = this.summaryOf(n);
      if (s) starts.add(s);
    }
    if (!starts.size) {
      this.addSummaryToSelected();
      return;
    }
    for (const s of starts) s.summary = void 0;
    this.render();
    this.notify();
  }
  removeSummary(start) {
    if (!this.opts.editable || !start.summary) return;
    const topic = start.summary.topic;
    start.summary = void 0;
    if (topic) {
      for (const n of [...this.selected]) if (n === topic || isAncestor(topic, n)) this.selected.delete(n);
      topic.topicOf = void 0;
      topic.parent = null;
      this.pruneRels();
    }
    this.render();
    this.notify();
  }
  /** 原地编辑概要文字。isNew：刚加上的，按 Esc 或清空就当没加 */
  editSummary(start, isNew = false) {
    if (!this.opts.editable || !start.summary) return;
    const before = start.summary.text;
    const label = this.summaryLabels.get(start.id);
    const el = label?.querySelector(".mm-summary-text");
    if (!label || !el) return;
    this.editingSummary = start;
    label.classList.remove("is-empty");
    delete label.dataset.raw;
    label.classList.add("is-editing");
    this.editInPlace(el, {
      // 新加的先给个默认字样并全选，打字直接替换
      text: before || t("canvas.summaryDefault"),
      selectAll: true,
      multiline: false,
      // 文字变长变短要重新排位置（括号不动，文字跟着尖走）
      onChange: () => this.reflow(),
      done: (commit, raw) => {
        label.classList.remove("is-editing");
        this.editingSummary = null;
        if (!start.summary) return;
        const text = commit ? markerText(raw) : before;
        if (!text && (commit || isNew)) start.summary = void 0;
        else start.summary.text = text;
        this.render();
        if (isNew || text !== before) this.notify();
        this.el.focus({ preventScroll: true });
      }
    });
  }
  /** 拖概要文字框外侧的竖条改宽度；朝外拖变宽。组织结构图里文字居中，两边一起长，所以按两倍算 */
  dragSummaryWidth(start, el, handle, down) {
    if (!start.summary) return;
    const side = el.dataset.side;
    const dir = side === "left" ? -1 : 1;
    const factor = side === "down" ? 2 : 1;
    const startW = el.offsetWidth;
    const before = start.summary.width;
    handle.setPointerCapture(down.pointerId);
    const move = (ev) => {
      if (!start.summary) return;
      const dx = (ev.clientX - down.clientX) / this.k * dir * factor;
      start.summary.width = Math.round(Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, startW + dx)));
      el.classList.add("has-width");
      el.setCssStyles({ width: `${start.summary.width}px` });
      this.reflow();
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      if (start.summary && start.summary.width !== before) this.notify();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }
  /** 原地编辑外框标题；没有标题时先给个默认字样并全选，清空即去掉标题 */
  editBoxTitle(start) {
    if (!this.opts.editable || !start.box) return;
    const before = start.box.title;
    if (!before) {
      start.box.title = t("canvas.boxTitleDefault");
      this.render();
    }
    const el = this.boxTitles.get(start.id);
    if (!el) return;
    this.editingBox = start;
    el.classList.add("is-editing");
    this.editInPlace(el, {
      text: start.box.title,
      selectAll: true,
      multiline: false,
      done: (commit, raw) => {
        el.classList.remove("is-editing");
        this.editingBox = null;
        if (!start.box) return;
        const text = commit ? raw.replace(/["%\r\n]/g, "").trim() : before;
        const changed = text !== before;
        start.box.title = text;
        el.textContent = text;
        this.render();
        if (changed) this.notify();
        this.el.focus({ preventScroll: true });
      }
    });
  }
  /**
   * 原地编辑一段文字（标注、概要、关联线文字、外框标题）：Enter 提交（能换行的用 Shift+Enter 换行），
   * Esc 取消，失焦提交。按键不往画布上冒，免得被当成节点操作
   */
  editInPlace(host, opts) {
    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const text = editor.savedText;
      editor.destroy();
      opts.done(commit, text);
    };
    const editor = new InlineEditor(host, {
      text: opts.text,
      selectAll: opts.selectAll,
      multiline: opts.multiline,
      placeholder: opts.placeholder,
      linkTitle: this.linkTitle,
      hideSyntax: this.hideSyntax(),
      onKey: (ev) => {
        ev.stopPropagation();
        if (ev.isComposing || ev.keyCode === 229) return false;
        if (ev.key === "Enter" && !(opts.multiline && ev.shiftKey)) {
          ev.preventDefault();
          finish(true);
          return true;
        }
        if (ev.key === "Escape") {
          ev.preventDefault();
          finish(false);
          return true;
        }
        return false;
      },
      onChange: opts.onChange,
      onBlur: () => finish(true)
    });
  }
  /**
   * 平移/缩放期间把画布提成独立合成层，拖起来才跟手。
   * 但合成层是按「提层那一刻」的比例栅格化的，一直挂着 will-change 的话，放大后看到的
   * 就是被 GPU 拉伸的位图 —— 文字发虚。所以手一停就摘掉，让浏览器按当前比例重新栅格化。
   */
  holdLayer() {
    if (this.viewport.style.willChange !== "transform") this.viewport.setCssStyles({ willChange: "transform" });
    if (this.settleTimer !== null) window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => {
      this.settleTimer = null;
      this.viewport.setCssStyles({ willChange: "" });
    }, 200);
  }
  applyTransform() {
    this.viewport.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.k})`;
    this.holdLayer();
    this.updateZoomLabel();
    this.positionNodebar();
    this.closePopover();
    this.opts.onViewChange?.(this.getViewState());
  }
  updateZoomLabel() {
    if (this.zoomLabel) this.zoomLabel.textContent = `${Math.round(this.k * 100)}%`;
  }
  screenRectOf(node) {
    const el = this.els.get(node.id);
    if (!el) return null;
    const r3 = el.getBoundingClientRect();
    const host = this.el.getBoundingClientRect();
    return new DOMRect(r3.left - host.left, r3.top - host.top, r3.width, r3.height);
  }
  toWorld(clientX, clientY) {
    const host = this.el.getBoundingClientRect();
    return { x: (clientX - host.left - this.tx) / this.k, y: (clientY - host.top - this.ty) / this.k };
  }
  /**
   * 点到 el 外面就关闭。不能用 once：点面板内部时监听器也会被消耗掉，
   * 之后就再也关不掉了（标记面板最初的 bug）。
   */
  dismissOnOutside(el, close) {
    const onDown = (ev) => {
      if (el.contains(ev.target)) return;
      cleanup();
      close();
    };
    const cleanup = () => {
      doc.removeEventListener("pointerdown", onDown, true);
      this.outsideCleanups.delete(cleanup);
    };
    const doc = this.el.doc;
    doc.addEventListener("pointerdown", onDown, true);
    this.outsideCleanups.add(cleanup);
    return cleanup;
  }
  /** 供外部面板（大纲）复用同一套提示 */
  tipFor(el, text, placement = "top") {
    this.tip(el, text, "fixed", placement);
  }
  /** 给按钮加提示。zone 为 toolbar 的会跟随工具栏位置改变弹出方向 */
  tip(el, text, zone = "fixed", placement) {
    this.tips.set(el, { text, zone, placement });
    if (zone === "toolbar" && !this.toolbarTips.includes(el)) this.toolbarTips.push(el);
    this.applyTip(el);
  }
  applyTip(el) {
    const t3 = this.tips.get(el);
    if (!t3) return;
    const placement = t3.zone === "toolbar" ? this.toolbarTipPlacement() : t3.placement ?? "top";
    if (this.opts.host?.setTooltip) {
      el.removeAttribute("title");
      this.opts.host.setTooltip(el, t3.text, placement);
    } else {
      el.title = t3.text;
    }
  }
  /** 工具栏贴着哪条边，提示就往画布里侧弹 */
  toolbarTipPlacement() {
    switch (this.toolbarPos) {
      case "top":
        return "bottom";
      case "left":
        return "right";
      case "right":
        return "left";
      default:
        return "top";
    }
  }
  buildToolbar() {
    const bar = createDiv();
    bar.className = "mm-toolbar";
    bar.dataset.pos = this.toolbarPos;
    this.toolbar = bar;
    if (this.opts.onToolbarPositionChange) {
      this.tip(bar, t("canvas.toolbarContextTip"), "toolbar");
      bar.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (this.positionMenu) return;
        const anchor = ev.target.closest(".mm-tool") ?? bar;
        this.positionMenu = this.buildMenu(
          TOOLBAR_POSITION_LABELS.map((p) => ({
            label: p.label,
            active: p.id === this.toolbarPos,
            run: () => {
              this.setToolbarPosition(p.id);
              this.opts.onToolbarPositionChange?.(p.id);
            }
          })),
          anchor,
          () => {
            this.positionMenu?.remove();
            this.positionMenu = null;
          }
        );
      });
    }
    const btn = (name, title, onClick) => {
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-tool";
      b.dataset.tool = name;
      this.tip(b, title, "toolbar");
      b.append(icon(name));
      b.addEventListener("pointerdown", (ev) => ev.stopPropagation());
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onClick();
      });
      bar.append(b);
      return b;
    };
    if (this.opts.onToggleOutline) {
      btn("outline", t("canvas.outline"), () => this.opts.onToggleOutline?.());
    }
    if (this.opts.onLockChange) {
      const onLock = this.opts.onLockChange;
      this.lockButton = btn(this.locked ? "lock" : "unlock", "", () => {
        this.setLocked(!this.locked);
        onLock(this.locked);
      });
      this.updateLockButton();
    }
    if (this.opts.onToggleOutline || this.opts.onLockChange) {
      const sep0 = createSpan();
      sep0.className = "mm-tool-sep";
      bar.append(sep0);
    }
    if (this.opts.embedded && this.opts.onOpenFile) {
      const open = this.opts.onOpenFile;
      btn("open", t("canvas.openEmbeddedFile"), () => open());
    } else if (this.opts.embedded) {
      this.editToggle = btn(
        this.opts.editable ? "check" : "pencil",
        this.opts.editable ? t("canvas.doneEditing") : t("canvas.editEmbedded"),
        () => this.setEditable(!this.opts.editable)
      );
      this.editToggle.classList.toggle("is-active", this.opts.editable);
    }
    if (this.opts.editable || this.opts.embedded) {
      const sb = btn("structure", "", () => this.toggleStructureMenu(sb));
      this.tip(sb, this.structureTipText(), "toolbar");
      sb.classList.toggle("is-hidden", !this.opts.editable);
      this.structureButton = sb;
      const tb = btn("palette", "", () => this.toggleThemeMenu(tb));
      this.tip(tb, this.themeTipText(), "toolbar");
      tb.classList.toggle("is-hidden", !this.opts.editable);
      this.themeButton = tb;
      const eb = btn("edge", "", () => this.toggleEdgeMenu(eb));
      this.tip(eb, this.edgeTipText(), "toolbar");
      eb.classList.toggle("is-hidden", !this.opts.editable);
      this.edgeButton = eb;
      const sep = createSpan();
      sep.className = "mm-tool-sep";
      sep.classList.toggle("is-hidden", !this.opts.editable);
      bar.append(sep);
      this.structureSep = sep;
    }
    btn("minus", t("canvas.zoomOut", { key: sc("Mod", "-") }), () => this.zoomBy(1 / 1.2));
    this.zoomLabel = createEl("button");
    this.zoomLabel.type = "button";
    this.zoomLabel.className = "mm-tool mm-zoom-label";
    this.zoomLabel.dataset.tool = "zoom";
    this.tip(this.zoomLabel, t("canvas.zoomLevel"), "toolbar");
    this.zoomLabel.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    this.zoomLabel.addEventListener("click", () => this.zoomBy(1 / this.k));
    bar.append(this.zoomLabel);
    btn("plus", t("canvas.zoomIn", { key: sc("Mod", "+") }), () => this.zoomBy(1.2));
    btn("fit", t("canvas.fit", { key: sc("Mod", "0") }), () => this.fit());
    btn("center", t("canvas.center"), () => this.center());
    const sep2 = createSpan();
    sep2.className = "mm-tool-sep";
    bar.append(sep2);
    if (this.opts.onUndo) {
      btn("undo", t("canvas.undo", { key: sc("Mod", "Z") }), () => this.opts.onUndo?.());
      btn("redo", t("canvas.redo", { key: sc("Mod", "Shift", "Z") }), () => this.opts.onRedo?.());
      const sep3 = createSpan();
      sep3.className = "mm-tool-sep";
      bar.append(sep3);
    }
    btn("search", t("canvas.search", { key: sc("Mod", "F") }), () => this.openSearch());
    this.calloutButton = btn("callout", t("canvas.toggleCallouts"), () => this.toggleCallouts());
    this.notesButton = btn("note", t("canvas.toggleNotes"), () => this.toggleNotes());
    this.hiddenButton = btn("hiddenNodes", t("canvas.showHidden"), () => this.opts.onToggleHidden?.());
    this.reciteButton = btn("recite", t("canvas.recite"), () => this.setRecite(!this.recite));
    this.reciteButton.classList.toggle("is-active", this.recite);
    const layers = btn("layers", t("canvas.foldLevels"), () => this.toggleFoldMenu(layers));
    this.el.append(bar);
    this.updateZoomLabel();
  }
  // ---------- 背诵模式 ----------
  /**
   * 背诵模式：只改显示，不写进文件。==高亮== 遮成横线，点一下揭开；子节点带 [x] / [ ] 的节点
   * 是选择题，选项一律显示成没勾的样子，点题目揭晓（[x] 变绿、[ ] 变淡），两个以上正确选项标「多选」；
   * 带答案标记的节点连同子树整个遮住，点一下揭开
   */
  isRecite() {
    return this.recite;
  }
  setRecite(on) {
    if (this.recite === on) return;
    this.recite = on;
    this.revealedQuestions.clear();
    this.revealedAnswers.clear();
    this.el.classList.toggle("is-recite", on);
    this.reciteButton?.classList.toggle("is-active", on);
    for (const m of this.el.querySelectorAll(".mm-label mark.is-revealed")) m.classList.remove("is-revealed");
    if (!on) for (const tag2 of this.el.querySelectorAll(".mm-quiz-tag")) tag2.remove();
    this.render();
  }
  /** 按当前的树给题目和选项挂上 class；只在背诵模式下有样式，关掉后留着也不影响 */
  applyRecite() {
    if (!this.doc) return;
    walkMap(this.doc.root, (q) => {
      const qEl = this.els.get(q.id);
      const options = q.children.map((c) => ({ c, state: taskState(c.text) })).filter((o) => o.state);
      if (qEl) {
        qEl.classList.toggle("is-question", options.length > 0);
        let tag2 = qEl.querySelector(":scope > .mm-quiz-tag");
        if (options.length) {
          tag2 ?? (tag2 = qEl.createSpan({ cls: "mm-quiz-tag" }));
          const multi = options.filter((o) => o.state === "done").length > 1;
          tag2.textContent = t(multi ? "canvas.multiChoice" : "canvas.singleChoice");
          tag2.classList.toggle("is-shown", this.revealedQuestions.has(q.id));
        } else tag2?.remove();
      }
      const shown = this.revealedQuestions.has(q.id);
      for (const { c, state } of options) {
        const el = this.els.get(c.id);
        if (!el) continue;
        el.classList.add("is-option");
        el.classList.toggle("is-correct", state === "done");
        el.classList.toggle("is-option-shown", shown);
      }
    });
    const cover = (n, covered) => {
      const answer = isAnswer(n.text);
      const option = !!n.parent && !!taskState(n.text) && !this.revealedQuestions.has(n.parent.id);
      const hide = covered || answer && !this.revealedAnswers.has(n.id);
      const el = this.els.get(n.id);
      if (el) {
        el.classList.toggle("is-answer", answer);
        el.classList.toggle("is-answer-covered", hide);
        if (answer && hide && !covered) el.dataset.answer = t("canvas.answerCovered");
        else delete el.dataset.answer;
      }
      this.calloutEls.get(n.id)?.classList.toggle("is-answer-covered", hide);
      this.noteEls.get(n.id)?.classList.toggle("is-answer-covered", hide);
      for (const c of n.children) cover(c, hide || option);
    };
    cover(this.doc.root, false);
  }
  /** 遮住这个节点的那个答案：往上找最外层没揭开的答案；没被遮住返回 null */
  coveringAnswer(node) {
    let hit = null;
    for (let n = node; n; n = n.parent) if (isAnswer(n.text) && !this.revealedAnswers.has(n.id)) hit = n;
    return hit;
  }
  /** 背诵模式下的单击：点到遮住的高亮就揭开 / 盖回；点到题目就揭晓 / 收起答案 */
  onReciteClick(ev) {
    if (!this.recite || this.editing) return;
    const down = this.reciteDown;
    if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > DRAG_THRESHOLD) return;
    const target = ev.target;
    const mark = target.closest(".mm-label mark");
    if (mark) {
      mark.classList.toggle("is-revealed");
      return;
    }
    const answerEl = target.closest(".gg-mm-node.is-answer, .gg-mm-node.is-answer-covered");
    const answer = answerEl ? this.nodeFromEl(answerEl) : null;
    if (answer) {
      const cover = this.coveringAnswer(answer);
      if (cover) {
        this.revealedAnswers.add(cover.id);
        this.applyRecite();
        if (this.layout) {
          this.drawCallouts();
          this.drawNotes();
        }
        return;
      }
      if (isAnswer(answer.text)) {
        this.revealedAnswers.delete(answer.id);
        this.applyRecite();
        if (this.layout) {
          this.drawCallouts();
          this.drawNotes();
        }
        return;
      }
    }
    const tagEl = target.closest(".mm-quiz-tag");
    const nodeEl = tagEl?.closest(".gg-mm-node.is-question");
    const q = nodeEl ? this.nodeFromEl(nodeEl) : null;
    if (!q) return;
    if (!this.revealedQuestions.delete(q.id)) this.revealedQuestions.add(q.id);
    this.applyRecite();
    if (this.layout) {
      this.drawCallouts();
      this.drawNotes();
    }
  }
  changeStructure(s) {
    this.setStructure(s);
    this.opts.onStructureChange?.(s);
  }
  toggleStructureMenu(anchor) {
    if (this.structureMenu) {
      this.closeStructureMenu();
      return;
    }
    const menu = this.buildMenu(
      STRUCTURES.map((s) => ({ label: s.label, active: s.id === this.opts.structure, run: () => this.changeStructure(s.id) })),
      anchor,
      () => this.closeStructureMenu()
    );
    this.structureMenu = menu;
  }
  closeStructureMenu() {
    this.structureMenu?.remove();
    this.structureMenu = null;
  }
  /** 工具栏上方的小菜单，点外面自动关闭 */
  buildMenu(items, anchor, close, point) {
    const menu = createDiv();
    menu.className = "mm-menu";
    menu.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    let cleanup = () => void 0;
    const closeAll = () => {
      const refocus = menu.contains(this.el.ownerDocument.activeElement);
      cleanup();
      close();
      if (refocus) this.el.focus({ preventScroll: true });
    };
    for (const it of items) {
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-menu-item" + (it.active ? " is-active" : "");
      b.textContent = it.label;
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeAll();
        it.run();
      });
      menu.append(b);
    }
    this.el.append(menu);
    const host = this.el.getBoundingClientRect();
    const clampX = (x) => Math.max(4, Math.min(x, host.width - menu.offsetWidth - 4));
    const clampY = (y) => Math.max(4, Math.min(y, host.height - menu.offsetHeight - 4));
    if (!anchor) {
      menu.style.left = `${clampX(point?.x ?? 0)}px`;
      menu.style.top = `${clampY(point?.y ?? 0)}px`;
    } else {
      const r3 = anchor.getBoundingClientRect();
      const pos = anchor.closest(".mm-toolbar") ? this.toolbarPos : "bottom";
      if (pos === "left" || pos === "right") {
        menu.style.left = `${clampX(pos === "left" ? r3.right - host.left + 8 : r3.left - host.left - menu.offsetWidth - 8)}px`;
        menu.style.top = `${clampY(r3.top - host.top + r3.height / 2 - menu.offsetHeight / 2)}px`;
      } else {
        menu.style.left = `${clampX(r3.left - host.left + r3.width / 2 - menu.offsetWidth / 2)}px`;
        menu.style.top = `${clampY(pos === "top" ? r3.bottom - host.top + 6 : r3.top - host.top - menu.offsetHeight - 6)}px`;
      }
    }
    cleanup = this.dismissOnOutside(menu, closeAll);
    return menu;
  }
  // ---------- 节点浮动工具栏 ----------
  buildNodebar() {
    const bar = createDiv();
    bar.className = "mm-nodebar";
    bar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    const colors = createDiv();
    colors.className = "mm-nodebar-group";
    const tools = createDiv();
    tools.className = "mm-nodebar-group";
    const swatch = (color) => {
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-swatch";
      this.tip(b, color ? t("canvas.colorTip", { color: colorLabel(color) }) : t("canvas.clearColor"));
      if (color) b.style.setProperty("--swatch", color.startsWith("#") ? color : `var(--mm-c-${color})`);
      else b.append(icon("none"));
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.applyColor(color);
      });
      colors.append(b);
    };
    swatch(null);
    for (const c of this.nodeColors()) swatch(c);
    const sep = createSpan();
    sep.className = "mm-tool-sep";
    bar.append(colors, sep, tools);
    const tool = (name, title, onClick) => {
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-tool";
      b.dataset.tool = name;
      this.tip(b, title);
      b.append(icon(name));
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onClick(ev);
      });
      tools.append(b);
    };
    tool("child", t("canvas.addChildTip", { key: "Tab" }), () => this.addChildToSelected());
    tool("sibling", t("canvas.addSiblingTip", { key: sc("Enter") }), () => this.addSiblingToSelected(false));
    tool("marker", t("canvas.markersTip"), () => this.toggleMarkerPicker());
    tool("note", t("canvas.noteTip"), () => {
      if (this.primary) this.toggleNotePopover(this.primary, true);
    });
    tool("box", t("canvas.boxTip", { key: sc("Mod", "Shift", "B") }), (ev) => this.boxButton(ev));
    if (this.opts.host?.pickNote) tool("link", t("canvas.linkTip", { key: sc("Mod", "K") }), () => void this.linkSelectedToNote());
    tool("copy", t("canvas.copyTip", { key: sc("Mod", "C") }), () => this.copySelection());
    tool("paste", t("canvas.pasteTip", { key: sc("Mod", "V") }), () => void this.pasteFromClipboard());
    tool("trash", t("canvas.deleteTip", { key: "Delete" }), () => this.deleteSelected());
    return bar;
  }
  /**
   * 手机版 Obsidian 底部有一条悬浮导航栏（.mobile-navbar），会盖住画布底部。
   * 量出它压住画布的高度，写进 --mm-bottom-inset，底部工具栏和搜索框据此抬高。
   */
  updateBottomInset() {
    const doc = this.el.ownerDocument;
    const bars = [...doc.querySelectorAll(".mobile-navbar, .mobile-toolbar")].filter((b) => b.offsetParent !== null);
    const r3 = this.el.getBoundingClientRect();
    let inset = 0;
    for (const b of bars) {
      const br = b.getBoundingClientRect();
      if (br.top < r3.bottom && br.bottom > r3.top && br.left < r3.right && br.right > r3.left) inset = Math.max(inset, r3.bottom - br.top);
    }
    const v = inset > 0 ? `${Math.round(inset + 8)}px` : "";
    if (this.el.style.getPropertyValue("--mm-bottom-inset") !== v) {
      if (v) this.el.style.setProperty("--mm-bottom-inset", v);
      else this.el.style.removeProperty("--mm-bottom-inset");
    }
  }
  positionNodebar() {
    this.updateImageHandle();
    const show = this.opts.editable && this.opts.showNodebar?.() !== false && this.primary && this.selected.size > 0 && !this.editing && !this.drag && !this.marquee && this.els.has(this.primary.id);
    if (!show) {
      this.nodebar?.remove();
      this.nodebar = null;
      return;
    }
    if (!this.nodebar) {
      this.nodebar = this.buildNodebar();
      this.el.append(this.nodebar);
    }
    const r3 = this.screenRectOf(this.primary);
    if (!r3) return;
    this.nodebar.classList.remove("is-hidden");
    this.nodebar.style.maxWidth = `${Math.max(160, this.el.clientWidth - 8)}px`;
    this.nodebar.classList.remove("is-wrapped");
    const [colors, tools] = this.nodebar.querySelectorAll(".mm-nodebar-group");
    this.nodebar.classList.toggle("is-wrapped", !!colors && !!tools && tools.offsetTop >= colors.offsetTop + colors.offsetHeight);
    const bw = this.nodebar.offsetWidth;
    const bh = this.nodebar.offsetHeight;
    const left = Math.max(4, Math.min(r3.x + r3.width / 2 - bw / 2, this.el.clientWidth - bw - 4));
    let above = r3.y;
    const bubble = this.calloutEls.get(this.primary.id);
    if (bubble && bubble.isConnected) {
      const b = bubble.getBoundingClientRect();
      const host = this.el.getBoundingClientRect();
      if (b.bottom - host.top <= r3.y + 1) above = Math.min(above, b.top - host.top);
    }
    let top = above - bh - 10;
    if (top < 4) {
      let below = r3.y + r3.height;
      const card = this.noteEls.get(this.primary.id);
      if (card && card.isConnected) {
        const c = card.getBoundingClientRect();
        const host = this.el.getBoundingClientRect();
        if (c.top - host.top >= below - 1) below = Math.max(below, c.bottom - host.top);
      }
      top = below + 10;
    }
    this.nodebar.style.left = `${left}px`;
    this.nodebar.style.top = `${top}px`;
    const hidden = r3.y + r3.height < 0 || r3.y > this.el.clientHeight || r3.x + r3.width < 0 || r3.x > this.el.clientWidth;
    this.nodebar.classList.toggle("is-hidden", hidden);
  }
  /** 设置里的节点颜色；没设过（或嵌入的图没传）就是内置的九种 */
  nodeColors() {
    return this.opts.nodeColors?.() ?? [...COLOR_NAMES];
  }
  applyColor(color) {
    if (!this.selected.size) return;
    for (const n of this.selected) n.color = color ?? void 0;
    this.render();
    this.notify();
  }
  // ---------- 事件 ----------
  /** 合成事件没有活动指针，setPointerCapture 会抛 NotFoundError；真实指针不受影响 */
  capture(ev) {
    try {
      this.el.setPointerCapture(ev.pointerId);
    } catch {
    }
  }
  on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this.disposers.push(() => target.removeEventListener(type, handler, options));
  }
  bindEvents() {
    const el = this.el;
    this.on(el, "pointerdown", (ev) => {
      if (this.opts.embedded) ev.stopPropagation();
      const target = ev.target;
      if (target.closest(".mm-toolbar, .mm-popover, .mm-nodebar")) return;
      this.downOnShield = !!target.closest(".mm-frame-shield");
      this.downOnImage = this.imageAt(target, ev.clientX, ev.clientY);
      const nodeEl = target.closest(".gg-mm-node");
      this.cancelTapCenter();
      this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: this.k };
        this.pan = null;
        this.pendingDrag = null;
        this.cancelTouchPress();
        return;
      }
      if (nodeEl) {
        const node = this.nodeFromEl(nodeEl);
        if (!node) return;
        if (this.editing === node) return;
        if (this.editing) this.commitEdit();
        this.closePopover();
        this.el.focus({ preventScroll: true });
        if (ev.shiftKey) this.select(node, "add");
        else if (ev.metaKey || ev.ctrlKey) this.select(node, "toggle");
        else if (!this.selected.has(node)) this.select(node, "replace");
        else {
          this.setPrimary(node);
          this.opts.onSelectionChange?.(this.primary, [...this.selected]);
        }
        if (ev.pointerType === "touch") {
          this.cancelTouchPress();
          const timer = window.setTimeout(() => {
            const tp = this.touchPress;
            this.touchPress = null;
            this.pan = null;
            if (tp && this.opts.editable && node.depth > 0) {
              this.startDrag(node, tp.ev);
              this.capture(tp.ev);
            }
          }, 400);
          this.touchPress = { node, timer, ev };
          this.pan = { x: ev.clientX, y: ev.clientY, tx: this.tx, ty: this.ty, moved: false, onNode: true };
        } else if (ev.button === 0 && !isSummaryTopic(node)) {
          this.pendingDrag = { node, x: ev.clientX, y: ev.clientY };
        }
        return;
      }
      const marqueeMode = ev.pointerType === "mouse" && !!this.opts.marqueeDrag?.();
      if (ev.button !== 0 && ev.button !== 1 && !(marqueeMode && ev.button === 2)) return;
      if (this.editing) this.commitEdit();
      this.closePopover();
      this.el.focus({ preventScroll: true });
      this.capture(ev);
      this.pendingMenu = null;
      if (ev.button === 0) this.activateGroup(null);
      if (ev.button === 0 && (ev.shiftKey || marqueeMode)) {
        this.startMarquee(ev, ev.shiftKey || ev.metaKey || ev.ctrlKey);
        return;
      }
      this.pan = { x: ev.clientX, y: ev.clientY, tx: this.tx, ty: this.ty, moved: false, button: ev.button };
    });
    this.on(el, "pointermove", (ev) => {
      if (this.pointers.has(ev.pointerId)) this.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this.pinch && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const rect = el.getBoundingClientRect();
        const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.pinch.k * dist / this.pinch.dist));
        this.zoomBy(next / this.k, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
        return;
      }
      if (this.marquee) {
        this.updateMarquee(ev);
        return;
      }
      if (this.drag) {
        this.updateDrag(ev);
        const at = { clientX: ev.clientX, clientY: ev.clientY };
        this.updateAutoScroll(ev.clientX, ev.clientY, () => this.updateDrag(at));
        return;
      }
      if (this.touchPress && this.pan && Math.hypot(ev.clientX - this.pan.x, ev.clientY - this.pan.y) >= DRAG_THRESHOLD) {
        this.cancelTouchPress();
      }
      if (this.pendingDrag) {
        if (Math.hypot(ev.clientX - this.pendingDrag.x, ev.clientY - this.pendingDrag.y) >= DRAG_THRESHOLD) {
          const node = this.pendingDrag.node;
          this.pendingDrag = null;
          if (this.opts.editable && node.depth > 0) {
            this.startDrag(node, ev);
            if (this.drag) this.capture(ev);
          }
        }
        return;
      }
      if (!this.pan) return;
      const dx = ev.clientX - this.pan.x;
      const dy = ev.clientY - this.pan.y;
      if (!this.pan.moved && Math.hypot(dx, dy) < 3) return;
      this.pan.moved = true;
      this.tx = this.pan.tx + dx;
      this.ty = this.pan.ty + dy;
      this.applyTransform();
    });
    const endPointer = (ev) => {
      this.pointers.delete(ev.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      if (this.marquee) {
        const tap = !this.marquee.moved && ev.type === "pointerup";
        this.endMarquee();
        if (tap && this.opts.editable && !this.selected.size) this.activateGroup(this.boxAt(ev.clientX, ev.clientY));
      }
      if (this.drag) this.endDrag(ev.type === "pointerup");
      const touched = this.touchPress?.node ?? null;
      this.cancelTouchPress();
      const tapped = this.pendingDrag?.node ?? touched;
      this.pendingDrag = null;
      if (tapped && ev.type === "pointerup") {
        const now = performance.now();
        if (this.lastTap && this.lastTap.node === tapped && now - this.lastTap.time < 400) {
          this.lastTap = null;
          if (this.downOnShield) this.setLiveFrame(tapped.id);
          else if (this.downOnImage) this.openLightbox(this.downOnImage);
          else this.editOnDoubleTap(tapped);
        } else {
          this.lastTap = { node: tapped, time: now };
          if (!ev.shiftKey && !ev.metaKey && !ev.ctrlKey && this.opts.centerOnSelect?.()) this.scheduleTapCenter(tapped);
        }
      } else if (ev.type === "pointerup") {
        this.lastTap = null;
      }
      if (this.pan) {
        const { moved, onNode, button } = this.pan;
        this.pan = null;
        if (button === 2) {
          const menu = this.pendingMenu;
          this.pendingMenu = null;
          if (moved) this.suppressMenuUntil = performance.now() + 500;
          else if (menu && ev.type === "pointerup") this.showBackgroundMenu(menu);
        } else if (!moved && !onNode) {
          this.select(null, "replace");
          this.activateGroup(this.opts.editable && ev.type === "pointerup" ? this.boxAt(ev.clientX, ev.clientY) : null);
        }
      }
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
    };
    this.on(el, "pointerup", endPointer);
    this.on(el, "pointercancel", endPointer);
    this.on(
      el,
      "wheel",
      (ev) => {
        if (ev.target.closest(".mm-popover, .mm-menu")) {
          if (this.opts.embedded) ev.stopPropagation();
          return;
        }
        const now = performance.now();
        const zoom = ev.ctrlKey || ev.metaKey;
        const latched = this.wheelLatch && now - this.wheelLatch.at < 220 ? this.wheelLatch : null;
        const scroller = zoom ? null : latched ? latched.target : this.wheelTargetAt(ev);
        this.wheelLatch = zoom ? null : { target: scroller, at: now };
        if (scroller?.isConnected) {
          ev.preventDefault();
          if (this.opts.embedded) ev.stopPropagation();
          const k = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 100 : 1;
          const dx = ev.shiftKey && !ev.deltaX ? ev.deltaY : ev.deltaX;
          const dy = ev.shiftKey && !ev.deltaX ? 0 : ev.deltaY;
          scroller.scrollLeft += dx * k;
          scroller.scrollTop += dy * k;
          return;
        }
        ev.preventDefault();
        if (this.opts.embedded) ev.stopPropagation();
        const scale = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 100 : 1;
        const rect = el.getBoundingClientRect();
        if (ev.ctrlKey || ev.metaKey) {
          const raw = ev.deltaY * scale;
          const notch = ev.deltaMode !== 0 || Math.abs(raw) >= 50;
          const d = notch ? Math.max(-100, Math.min(100, Math.sign(raw) * Math.max(Math.abs(raw), 100))) * 0.18 : raw;
          this.zoomBy(Math.exp(-d * 0.01), ev.clientX - rect.left, ev.clientY - rect.top);
        } else if (!ev.shiftKey && this.opts.wheelZoom?.()) {
          const d = Math.max(-100, Math.min(100, ev.deltaY * scale));
          this.zoomBy(Math.exp(-d * 18e-4), ev.clientX - rect.left, ev.clientY - rect.top);
        } else if (ev.shiftKey && !ev.deltaX) {
          this.tx -= ev.deltaY * scale;
          this.applyTransform();
        } else {
          this.tx -= ev.deltaX * scale;
          this.ty -= ev.deltaY * scale;
          this.applyTransform();
        }
      },
      { passive: false }
    );
    if (this.opts.embedded) {
      this.on(el, "mousedown", (ev) => {
        const field = ev.target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
        if (field && el.contains(field)) return;
        ev.preventDefault();
      });
      const releaseKeys = this.opts.host?.claimKeys?.(el, (ev) => this.onKeyDown(ev));
      if (releaseKeys) this.disposers.push(releaseKeys);
      this.on(
        this.el.doc,
        "pointerdown",
        (ev) => {
          const target = ev.target;
          if (el.contains(target) || target.closest?.(".mm-menu, .mm-popover, .menu, .modal-container, .suggestion-container, .popover")) return;
          if (!this.selected.size) return;
          window.setTimeout(() => {
            if (!el.isConnected || this.editing || !this.selected.size) return;
            this.select(null);
          });
        },
        { capture: true }
      );
    }
    this.on(el, "dblclick", (ev) => {
      if (this.opts.embedded) ev.stopPropagation();
      const nodeEl = ev.target.closest(".gg-mm-node");
      const node = nodeEl && this.nodeFromEl(nodeEl);
      if (!node) {
        const box = this.opts.editable && !ev.target.closest(".mm-toolbar, .mm-nodebar, .mm-popover, .mm-menu, .mm-box-title") ? this.boxAt(ev.clientX, ev.clientY) : null;
        if (box) {
          ev.preventDefault();
          this.editBoxTitle(box);
          return;
        }
        const blank = !ev.target.closest(".mm-toolbar, .mm-nodebar, .mm-popover, .mm-menu, .mm-box-title, .mm-summary, .mm-range-handle, .mm-crumbs, .gg-mm-search, .mm-outline");
        if (blank && this.canFloat()) {
          ev.preventDefault();
          this.createFloatAt(this.toWorld(ev.clientX, ev.clientY));
        }
        return;
      }
      ev.preventDefault();
      const img = this.imageAt(ev.target, ev.clientX, ev.clientY);
      if (ev.target.closest(".mm-frame-shield")) this.setLiveFrame(node.id);
      else if (img) this.openLightbox(img);
      else this.editOnDoubleTap(node);
    });
    this.on(el, "pointerover", (ev) => {
      if (ev.pointerType === "touch") return;
      const nodeEl = ev.buttons ? null : ev.target.closest(".gg-mm-node");
      this.setHoverNode(nodeEl ? this.nodeFromEl(nodeEl) : null);
    });
    this.on(el, "pointerleave", () => this.setHoverNode(null));
    this.on(el, "mouseover", (ev) => {
      const target = ev.target;
      if (target.closest("a.internal-link")) return;
      const nodeEl = target.closest(".gg-mm-node.is-linked");
      const linktext = nodeEl?.dataset.link;
      if (nodeEl && linktext) this.opts.host?.hoverLink?.(ev, linktext, nodeEl);
    });
    this.on(el, "keydown", (ev) => this.onKeyDown(ev));
    this.on(el, "pointerdown", (ev) => this.reciteDown = { x: ev.clientX, y: ev.clientY }, { capture: true });
    this.on(el, "click", (ev) => this.onReciteClick(ev));
    this.on(el, "contextmenu", (ev) => {
      const target = ev.target;
      if (target.closest(".mm-toolbar, .mm-popover, .mm-nodebar, .gg-mm-search, .mm-menu, .mm-crumbs")) return;
      ev.preventDefault();
      if (this.opts.embedded) ev.stopPropagation();
      const nodeEl = target.closest(".gg-mm-node");
      const node = nodeEl ? this.nodeFromEl(nodeEl) : null;
      if (node) {
        if (this.editing === node) return;
        if (this.editing) this.commitEdit();
        if (!this.selected.has(node)) this.select(node);
        else this.setPrimary(node);
        this.showContextMenu(this.nodeMenuEntries(node), ev);
        return;
      }
      if (this.pan?.button === 2) {
        this.pendingMenu = ev;
        return;
      }
      if (performance.now() < this.suppressMenuUntil) return;
      this.showBackgroundMenu(ev);
    });
    this.on(el, "dragover", (ev) => {
      if (!this.opts.editable) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
      const nodeEl = ev.target.closest(".gg-mm-node");
      if (this.dropHover !== nodeEl) {
        this.dropHover?.classList.remove("is-drop-target");
        this.dropHover = nodeEl;
        nodeEl?.classList.add("is-drop-target");
      }
    });
    this.on(el, "dragleave", (ev) => {
      if (ev.relatedTarget && el.contains(ev.relatedTarget)) return;
      this.dropHover?.classList.remove("is-drop-target");
      this.dropHover = null;
    });
    this.on(el, "drop", (ev) => {
      if (!this.opts.editable) return;
      ev.preventDefault();
      if (this.dragFromPopover) {
        this.dragFromPopover = false;
        this.dropHover?.classList.remove("is-drop-target");
        this.dropHover = null;
        return;
      }
      if (this.opts.embedded) ev.stopPropagation();
      const targetEl = this.dropHover ?? ev.target.closest(".gg-mm-node");
      this.dropHover?.classList.remove("is-drop-target");
      this.dropHover = null;
      const target = (targetEl && this.nodeFromEl(targetEl)) ?? this.primary ?? this.doc?.root ?? null;
      if (target) void this.handleDrop(ev, target);
    });
    const onPaste = (ev) => {
      if (!this.opts.editable || this.editing) return;
      const t3 = ev.target;
      if (t3.tagName === "TEXTAREA" || t3.tagName === "INPUT" || t3.isContentEditable) return;
      const files = [...ev.clipboardData?.files ?? []].filter((f) => f.type.startsWith("image/"));
      const text = ev.clipboardData?.getData("text/plain") ?? "";
      if (!files.length && !text.trim()) return;
      ev.preventDefault();
      if (this.opts.embedded) ev.stopPropagation();
      if (files.length) void this.insertImageFiles(files, this.primary ?? this.doc?.root ?? null);
      else this.pasteText(text);
    };
    this.on(el, "paste", onPaste);
    this.on(el.ownerDocument, "paste", (ev) => {
      if (el.contains(ev.target) || el.ownerDocument.activeElement !== el) return;
      onPaste(ev);
    });
  }
  onKeyDown(ev) {
    if (this.keysHandled.has(ev)) return;
    this.keysHandled.add(ev);
    if (this.opts.embedded) {
      this.handleKeyEmbedded(ev);
      return;
    }
    this.handleKey(ev);
    if (ev.defaultPrevented) ev.stopPropagation();
  }
  /** 嵌入模式：凡是我们处理了（preventDefault）的按键都不再冒泡给外层编辑器 */
  handleKeyEmbedded(ev) {
    this.handleKey(ev);
    if (ev.defaultPrevented || this.editing || ev.target.tagName === "TEXTAREA") ev.stopPropagation();
  }
  /** 双击节点：可编辑就进入编辑；只读的嵌入图先打开编辑开关 */
  /**
   * 指针下的节点图片。图片设了 pointer-events: none（免得浏览器原生拖图片和拖节点抢），
   * 事件目标永远是外面的 label，所以按坐标判断落没落在图片上
   */
  imageAt(target, x, y) {
    const nodeEl = target.closest(".gg-mm-node");
    if (!nodeEl) return null;
    for (const img of nodeEl.querySelectorAll("img.mm-img")) {
      const r3 = img.getBoundingClientRect();
      if (x >= r3.left && x <= r3.right && y >= r3.top && y <= r3.bottom) return img;
    }
    return null;
  }
  /** 全窗口看原图：暗底、按窗口大小居中，点任意处或 Esc 关 */
  openLightbox(img) {
    if (this.lightbox) return;
    const doc = this.el.ownerDocument;
    const box = doc.body.createDiv({ cls: "mm-lightbox" });
    box.createEl("img", { attr: { src: img.currentSrc || img.src, alt: img.alt } });
    const close = () => {
      box.remove();
      doc.removeEventListener("keydown", onKey, true);
      this.lightbox = null;
      this.el.focus({ preventScroll: true });
    };
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      close();
    };
    box.addEventListener("click", close);
    doc.addEventListener("keydown", onKey, true);
    this.lightbox = box;
  }
  editOnDoubleTap(node) {
    if (this.opts.onOpenFile) {
      this.opts.onOpenFile();
      return;
    }
    if (!this.opts.editable) {
      if (!this.opts.embedded) return;
      this.setEditable(true);
    }
    this.startEdit(node);
  }
  handleKey(ev) {
    const mod = ev.metaKey || ev.ctrlKey;
    const target = ev.target;
    if (target.closest(".gg-mm-search")) return;
    if (ev.isComposing || ev.keyCode === 229) return;
    if (!this.linkSuggest && target.tagName !== "TEXTAREA" && this.opts.ownsHotkey?.(ev)) return;
    if (target.tagName === "TEXTAREA") {
      if (ev.key === "Escape" || ev.key === "Enter" && mod) {
        ev.preventDefault();
        this.closePopover();
        this.el.focus({ preventScroll: true });
      }
      return;
    }
    if (this.editing && this.linkSuggest && !ev.isComposing) {
      const s = this.linkSuggest;
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        s.index = (s.index + (ev.key === "ArrowDown" ? 1 : -1) + s.items.length) % s.items.length;
        this.paintLinkSuggest();
        return;
      }
      if (ev.key === "Enter" || ev.key === "Tab") {
        ev.preventDefault();
        this.chooseLinkSuggest(s.index);
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        this.closeLinkSuggest();
        return;
      }
    }
    if (this.editing) {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        this.commitEdit();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        this.commitEdit(true);
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        this.commitEdit();
        this.addChildToSelected();
      } else if (mod && !ev.shiftKey && !ev.altKey && (ev.key.toLowerCase() === "b" || ev.key.toLowerCase() === "i")) {
        ev.preventDefault();
        this.formatText({ kind: ev.key.toLowerCase() === "b" ? "bold" : "italic" });
      }
      return;
    }
    if (mod && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      if (ev.shiftKey) this.opts.onRedo?.();
      else this.opts.onUndo?.();
      return;
    }
    if (mod && ev.key.toLowerCase() === "a") {
      ev.preventDefault();
      this.selectAll();
      return;
    }
    if (mod && ev.key.toLowerCase() === "f") {
      ev.preventDefault();
      this.openSearch();
      return;
    }
    if (mod && ev.key.toLowerCase() === "k") {
      if (this.opts.editable && this.opts.host?.pickNote && this.primary) {
        ev.preventDefault();
        void this.linkSelectedToNote();
      }
      return;
    }
    if (mod && ev.key.toLowerCase() === "c") {
      if (this.copySelection()) ev.preventDefault();
      return;
    }
    if (mod && ev.key.toLowerCase() === "x") {
      if (this.opts.editable && this.selected.size) {
        ev.preventDefault();
        this.cutSelection();
      }
      return;
    }
    if (mod && ev.key.toLowerCase() === "v") {
      return;
    }
    if (mod && ev.shiftKey && ev.key.toLowerCase() === "b") {
      if (this.opts.editable && this.selected.size) {
        ev.preventDefault();
        this.toggleBoxOnSelected();
      }
      return;
    }
    if (mod && (ev.key.toLowerCase() === "b" || ev.key.toLowerCase() === "i")) {
      if (this.opts.editable && this.selected.size) {
        ev.preventDefault();
        this.formatText({ kind: ev.key.toLowerCase() === "b" ? "bold" : "italic" });
      }
      return;
    }
    if (mod && (ev.key === "=" || ev.key === "+")) {
      ev.preventDefault();
      this.zoomBy(1.2);
      return;
    }
    if (mod && ev.key === "-") {
      ev.preventDefault();
      this.zoomBy(1 / 1.2);
      return;
    }
    if (mod && ev.shiftKey && (ev.key === "0" || ev.code === "Digit0")) {
      ev.preventDefault();
      if (this.primary) this.fitBranch(this.primary);
      return;
    }
    if (!mod && !ev.altKey && ev.shiftKey && ev.code === "Digit0") {
      ev.preventDefault();
      this.collapseBranch(this.primary);
      return;
    }
    if (!mod && !ev.altKey && (ev.code === "Equal" || ev.code === "Minus")) {
      ev.preventDefault();
      this.stepFoldLevel(this.primary, ev.code === "Equal" ? 1 : -1);
      return;
    }
    if (!mod && !ev.altKey && !ev.shiftKey && /^Digit[0-9]$/.test(ev.code)) {
      ev.preventDefault();
      const n = Number(ev.code.slice(5));
      this.setFoldLevel(n === 0 ? null : n, this.primary);
      return;
    }
    if (mod && ev.key === "0") {
      ev.preventDefault();
      this.fit();
      return;
    }
    if (ev.key === "Escape") {
      this.closePopover();
      this.closeMarkerPicker();
      if (!this.selected.size && this.focusRoot) {
        this.exitFocus();
        return;
      }
      this.select(null, "replace");
      this.activateGroup(null);
      return;
    }
    if (this.activeRel && !this.selected.size && this.opts.editable) {
      const src = this.doc && this.relSource(this.activeRel);
      if (src && (ev.key === "Delete" || ev.key === "Backspace")) {
        ev.preventDefault();
        this.deleteRel(src, this.activeRel);
        return;
      }
      if (src && (ev.key === "Enter" || ev.key === "F2" || ev.key === " ")) {
        ev.preventDefault();
        this.editRelLabel(this.activeRel);
        return;
      }
    }
    const sel = this.primary;
    if (!sel && ev.key === "Tab" && !ev.shiftKey && this.opts.editable && this.activeGroup?.summary && this.summaryLabels.get(this.activeGroup.id)?.classList.contains("is-active")) {
      ev.preventDefault();
      this.addTopicChild(this.activeGroup);
      return;
    }
    if (!sel) return;
    if (ev.altKey && this.opts.editable && ev.key.startsWith("Arrow")) {
      ev.preventDefault();
      this.moveSelection(ev.key === "ArrowUp" ? "up" : ev.key === "ArrowDown" ? "down" : ev.key === "ArrowLeft" ? "outdent" : "indent");
      this.ensureVisible(this.primary);
      return;
    }
    switch (ev.key) {
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown":
        ev.preventDefault();
        this.navigate(sel, ev.key);
        this.followSelection(this.primary);
        return;
      case " ":
      case "F2":
        if (!this.opts.editable) return;
        ev.preventDefault();
        this.startEdit(sel);
        return;
      case "Tab":
        if (!this.opts.editable) return;
        ev.preventDefault();
        this.addChildToSelected();
        return;
      case "Enter":
        if (!this.opts.editable) return;
        ev.preventDefault();
        if (!sel.parent) this.addChildToSelected();
        else this.addSiblingToSelected(ev.shiftKey);
        return;
      case "Delete":
      case "Backspace":
        if (!this.opts.editable) return;
        ev.preventDefault();
        if (mod) this.deleteOnlySelected();
        else this.deleteSelected();
        return;
      case "/":
        ev.preventDefault();
        if (sel.children.length) this.toggleFold(sel);
        return;
      default:
        return;
    }
  }
  // ---------- 选择与导航 ----------
  nodeFromEl(el) {
    const id = el.dataset.id;
    if (!id || !this.doc) return null;
    let found = null;
    walkMap(this.doc.root, (n) => {
      if (n.id === id) found = n;
    });
    return found;
  }
  select(node, mode = "replace") {
    if (node && this.focusRoot && node !== this.focusRoot && !isAncestor(this.focusRoot, node)) this.exitFocus(false);
    if (mode === "replace") {
      this.selected.clear();
      this.primary = null;
    }
    if (this.liveFrame && node?.id !== this.liveFrame) this.setLiveFrame(null);
    if (node) {
      if (mode === "toggle" && this.selected.has(node)) {
        this.selected.delete(node);
        if (this.primary === node) this.primary = [...this.selected].pop() ?? null;
      } else {
        this.selected.add(node);
        this.primary = node;
      }
    }
    this.syncSelectionClasses();
  }
  setPrimary(node) {
    this.primary = node;
    this.positionNodebar();
  }
  selectAll() {
    if (!this.doc) return;
    this.selected.clear();
    walkMap(this.doc.root, (n) => {
      if (n.depth > 0 && this.els.has(n.id)) this.selected.add(n);
    });
    this.primary = this.primary && this.selected.has(this.primary) ? this.primary : [...this.selected][0] ?? null;
    this.syncSelectionClasses();
  }
  syncSelectionClasses() {
    for (const [id, el] of this.els) {
      let node = null;
      for (const s of this.selected) if (s.id === id) node = s;
      el.classList.toggle("is-selected", node !== null);
    }
    if (this.selected.size) this.activeGroup = null;
    if (this.selected.size && this.activeRel) this.activateRel(null);
    this.syncRangeHandles();
    this.positionNodebar();
    this.opts.onSelectionChange?.(this.primary, [...this.selected]);
  }
  getPrimary() {
    return this.primary;
  }
  navigate(node, key) {
    if (!this.layout) return;
    const p = this.layout.placed.get(node.id);
    if (!p) return;
    const structure = this.opts.structure;
    const back = (n) => {
      if (isSummaryTopic(n)) this.select(n.topicOf);
      else if (n.parent && !this.isFloating(n)) this.select(n.parent);
    };
    const forward = (kids) => {
      if (kids.length) this.select(kids[Math.floor((kids.length - 1) / 2)]);
      else {
        const topic = this.summaryOf(node)?.summary?.topic;
        if (topic && this.layout?.placed.has(topic.id)) this.select(topic);
      }
    };
    if (structure === "org-down") {
      if (key === "ArrowDown") {
        forward(visibleChildren(node));
        return;
      }
      if (key === "ArrowUp") {
        back(node);
        return;
      }
      this.selectNearest(p, key === "ArrowLeft" ? "left" : "right");
      return;
    }
    if (structure === "tree-right") {
      if (key === "ArrowRight") {
        const kids = visibleChildren(node);
        if (kids.length) this.select(kids[0]);
        else forward(kids);
        return;
      }
      if (key === "ArrowLeft") {
        back(node);
        return;
      }
      this.selectNearest(p, key === "ArrowUp" ? "up" : "down");
      return;
    }
    const towardChildren = key === "ArrowRight" && p.side === "right" || key === "ArrowLeft" && p.side === "left";
    if (key === "ArrowLeft" || key === "ArrowRight") {
      if (node.depth === 0) {
        const kids = visibleChildren(node).filter((c) => !this.isFloating(c) && this.layout.placed.get(c.id)?.side === (key === "ArrowRight" ? "right" : "left"));
        if (kids.length) this.select(kids[Math.floor((kids.length - 1) / 2)]);
        return;
      }
      if (towardChildren) forward(visibleChildren(node));
      else back(node);
      return;
    }
    this.selectVertical(node, p, key === "ArrowUp" ? -1 : 1);
  }
  /**
   * 横向结构里的上下键：先在同一父节点、同一侧的兄弟里按屏幕顺序走；走到头再去相邻分支找
   * 同一层、最近的节点。对齐按节点贴着父节点的那条边算，不用中心点 —— 兄弟左对齐，
   * 文字长短不一时中心点会偏得很远，以前就因此从 2-2 跳去了别的分支。
   */
  /** 按自由主题排着的节点（中心主题下带 float 的子节点，聚焦分支时没有） */
  isFloating(node) {
    return !!this.layout?.floating?.has(node);
  }
  selectVertical(node, p, dir) {
    if (!this.layout || !node.parent) return;
    const placed = this.layout.placed;
    const sibs = (isSummaryTopic(node) ? [] : visibleChildren(node.parent)).map((c) => placed.get(c.id)).filter((q) => !!q && q.side === p.side && this.isFloating(q.node) === this.isFloating(node)).sort((a, b) => a.y - b.y);
    const next = sibs[sibs.indexOf(p) + dir];
    if (next) {
      this.select(next.node);
      return;
    }
    const edge = (q) => q.side === "left" ? q.x + q.w : q.x;
    const cy = p.y + p.h / 2;
    let best = null;
    let bestScore = Infinity;
    for (const q of placed.values()) {
      if (q === p || q.side !== p.side) continue;
      const qy = q.y + q.h / 2;
      if (dir < 0 ? qy >= cy - 1 : qy <= cy + 1) continue;
      const score = Math.abs(q.node.depth - node.depth) * 1e4 + Math.abs(qy - cy) + Math.abs(edge(q) - edge(p)) * 0.5;
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) this.select(best.node);
  }
  /** 朝某个方向找最近的节点（主轴距离为主，侧向偏移加权） */
  selectNearest(p, dir) {
    if (!this.layout) return;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    let best = null;
    let bestScore = Infinity;
    for (const q of this.layout.placed.values()) {
      if (q === p) continue;
      const qx = q.x + q.w / 2;
      const qy = q.y + q.h / 2;
      const ahead = dir === "up" ? qy < cy - 1 : dir === "down" ? qy > cy + 1 : dir === "left" ? qx < cx - 1 : qx > cx + 1;
      if (!ahead) continue;
      const main = dir === "up" || dir === "down" ? Math.abs(qy - cy) : Math.abs(qx - cx);
      const cross = dir === "up" || dir === "down" ? Math.abs(qx - cx) : Math.abs(qy - cy);
      const score = main + cross * 2;
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) this.select(best.node);
  }
  // ---------- 框选 ----------
  /** additive：在已有选中上追加（Shift 拖动）；否则从空选开始，点一下空白处等于取消选中 */
  startMarquee(ev, additive = true) {
    if (!additive) this.select(null, "replace");
    const host = this.el.getBoundingClientRect();
    const box = createDiv();
    box.className = "mm-marquee";
    this.el.append(box);
    this.marquee = { x: ev.clientX - host.left, y: ev.clientY - host.top, el: box, base: new Set(this.selected) };
    this.positionNodebar();
  }
  updateMarquee(ev) {
    if (!this.marquee) return;
    const host = this.el.getBoundingClientRect();
    if (!this.marquee.moved && Math.hypot(ev.clientX - host.left - this.marquee.x, ev.clientY - host.top - this.marquee.y) < 3) return;
    this.marquee.moved = true;
    const x2 = ev.clientX - host.left;
    const y2 = ev.clientY - host.top;
    const left = Math.min(this.marquee.x, x2);
    const top = Math.min(this.marquee.y, y2);
    const w = Math.abs(x2 - this.marquee.x);
    const h = Math.abs(y2 - this.marquee.y);
    Object.assign(this.marquee.el.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    this.selected = new Set(this.marquee.base);
    for (const el of this.els.values()) {
      const r3 = el.getBoundingClientRect();
      const rx = r3.left - host.left;
      const ry = r3.top - host.top;
      if (rx < left + w && rx + r3.width > left && ry < top + h && ry + r3.height > top) {
        const node = this.nodeFromEl(el);
        if (node && node.depth > 0) this.selected.add(node);
      }
    }
    for (const [id, el] of this.els) {
      let hit = false;
      for (const s of this.selected) if (s.id === id) hit = true;
      el.classList.toggle("is-selected", hit);
    }
  }
  endMarquee() {
    if (!this.marquee) return;
    this.marquee.el.remove();
    this.marquee = null;
    this.primary = [...this.selected].pop() ?? null;
    this.syncSelectionClasses();
  }
  // ---------- 拖拽 ----------
  startDrag(node, ev) {
    const el = this.els.get(node.id);
    if (!el || !this.doc) return;
    const movers = (this.selected.has(node) && this.selected.size > 1 ? this.topLevelSelection() : [node]).filter((m) => !isSummaryTopic(m));
    if (!movers.length || isSummaryTopic(node)) return;
    if (!movers.includes(node)) movers.splice(0, movers.length, node);
    const subtree = /* @__PURE__ */ new Set();
    for (const m of movers) walkMap(m, (n) => subtree.add(n));
    const ghost = el.cloneNode(true);
    ghost.classList.add("mm-ghost");
    ghost.classList.remove("is-selected");
    ghost.querySelector(".mm-toggle")?.remove();
    ghost.style.transform = `scale(${this.k})`;
    if (movers.length > 1) ghost.createSpan({ cls: "mm-ghost-count", text: String(movers.length) });
    this.el.append(ghost);
    const indicator = createDiv();
    indicator.className = "mm-drop-indicator";
    this.overlay.append(indicator);
    for (const n of subtree) this.els.get(n.id)?.classList.add("is-dragging");
    const w0 = this.toWorld(ev.clientX, ev.clientY);
    const p0 = this.layout?.placed.get(node.id);
    const grab = p0 ? { x: w0.x - (p0.x + p0.w / 2), y: w0.y - (p0.y + p0.h / 2) } : { x: 0, y: 0 };
    this.drag = { node, movers, ghost, subtree, target: null, indicator, grab, last: null };
    this.el.classList.add("is-dragging-node");
    this.positionNodebar();
    this.updateDrag(ev);
  }
  updateDrag(ev) {
    if (!this.drag) return;
    const host = this.el.getBoundingClientRect();
    this.drag.ghost.style.left = `${ev.clientX - host.left + 12}px`;
    this.drag.ghost.style.top = `${ev.clientY - host.top + 12}px`;
    const w = this.toWorld(ev.clientX, ev.clientY);
    this.drag.last = w;
    const target = this.findDropTarget(w.x, w.y, this.drag.subtree);
    this.drag.target = target;
    for (const el of this.els.values()) el.classList.remove("is-drop-target");
    const ind = this.drag.indicator;
    ind.setCssStyles({ display: "none" });
    if (!target || !this.layout) return;
    if (target.kind === "node") {
      this.els.get(target.parent.id)?.classList.add("is-drop-target");
      return;
    }
    const kids = visibleChildren(target.parent).filter((c) => !this.drag.subtree.has(c)).map((c) => this.layout.placed.get(c.id)).filter((k) => k && (!target.side || k.side === target.side)).sort((a, b) => target.side ? a.y - b.y : 0);
    if (!kids.length) return;
    const gap = target.parent.depth === 0 ? DEFAULT_LAYOUT.gapMain : DEFAULT_LAYOUT.gapSibling;
    const side = kids[0].side;
    const pos = target.slot !== void 0 ? target.slot >= kids.length ? -1 : target.slot : kids.findIndex((k) => target.parent.children.indexOf(k.node) >= target.index);
    ind.classList.toggle("is-vertical", side === "down");
    if (side === "down") {
      let x2;
      if (pos === -1) x2 = kids[kids.length - 1].x + kids[kids.length - 1].w + gap;
      else if (pos === 0) x2 = kids[0].x - gap;
      else x2 = (kids[pos - 1].x + kids[pos - 1].w + kids[pos].x) / 2;
      ind.setCssStyles({ display: "block", left: `${x2 - 2}px`, top: `${kids[0].y}px` });
      return;
    }
    let y;
    if (pos === -1) y = kids[kids.length - 1].y + kids[kids.length - 1].h + gap / 2;
    else if (pos === 0) y = kids[0].y - gap / 2;
    else y = (kids[pos - 1].y + kids[pos - 1].h + kids[pos].y) / 2;
    const x = side === "left" ? kids[0].x + kids[0].w - 48 : kids[0].x;
    ind.setCssStyles({ display: "block", left: `${x}px`, top: `${y - 2}px` });
  }
  /**
   * 拖拽落点，按优先级：
   *   1. 正落在某个节点的方框里 → 成为它的子节点（不再往里缩，下划线主题的细节点也好对准）
   *   2. 某个节点「屁股后面」的空白 → 成为它的最后一个子节点
   *   3. 左右分布结构里中心主题两侧的主主题列
   *   4. 相邻两个兄弟之间的那条窄带 → 插到它们之间
   * 第 4 步只看相邻两个兄弟本身的方框围出来的带子，多个命中取最窄的。以前用整列子节点的外接矩形，
   * 列里有一个很宽的节点、某个兄弟的分支又很高时，这个矩形会罩住大片深层节点，祖先先被查到，
   * 落点就被截走了 —— 子节点一多就「选不中」。
   */
  findDropTarget(wx, wy, exclude) {
    if (!this.layout) return null;
    const placed = [...this.layout.placed.values()].filter((p) => !exclude.has(p.node));
    let hit = null;
    for (const p of placed) {
      if (wx >= p.x && wx <= p.x + p.w && wy >= p.y && wy <= p.y + p.h && (!hit || p.w * p.h < hit.w * hit.h)) hit = p;
    }
    if (hit) return { parent: hit.node, index: hit.node.children.length, kind: "node" };
    const behind = this.behindTarget(placed, wx, wy);
    if (behind) return behind;
    const base = this.focusRoot ?? this.doc?.root;
    const kidsOf = (p) => visibleChildren(p.node).filter((c) => !exclude.has(c)).map((c) => this.layout.placed.get(c.id)).filter((k) => !!k);
    if (this.opts.structure === "mindmap" && base) {
      const rp = this.layout.placed.get(base.id);
      const kids = rp ? kidsOf(rp) : [];
      const side = rp && wx < rp.x + rp.w / 2 ? "left" : "right";
      const col = kids.filter((k) => k.side === side);
      const pad = DEFAULT_LAYOUT.gapMain;
      const inCol = col.length && wx >= Math.min(...col.map((k) => k.x)) - 12 && wx <= Math.max(...col.map((k) => k.x + k.w)) + 12 && wy >= Math.min(...col.map((k) => k.y)) - pad && wy <= Math.max(...col.map((k) => k.y + k.h)) + pad;
      const nearRoot = rp && !col.length && Math.abs(wy - (rp.y + rp.h / 2)) < 80 && (side === "left" ? wx < rp.x : wx > rp.x + rp.w);
      if (rp && (inCol || nearRoot)) return this.sideDropTarget(rp, kids, wx, wy);
    }
    let best = null;
    for (const p of placed) {
      if (this.opts.structure === "mindmap" && p.node === base) continue;
      const kids = kidsOf(p);
      if (!kids.length) continue;
      const across = kids[0].side === "down";
      kids.sort((a, b) => across ? a.x - b.x : a.y - b.y);
      const edgeGap = p.node === base ? DEFAULT_LAYOUT.gapMain : 24;
      for (let i = 0; i <= kids.length; i++) {
        const a = kids[i - 1];
        const b = kids[i];
        const two = [a, b].filter((k) => !!k);
        let inBand;
        let size;
        if (!across) {
          const top = a ? a.y + a.h : b.y - edgeGap;
          const bottom = b ? b.y : a.y + a.h + edgeGap;
          const left = Math.min(...two.map((k) => k.x)) - 12;
          const right = Math.max(...two.map((k) => k.x + k.w)) + 12;
          inBand = wy >= top && wy <= bottom && wx >= left && wx <= right;
          size = bottom - top;
        } else {
          const left = a ? a.x + a.w : b.x - edgeGap;
          const right = b ? b.x : a.x + a.w + edgeGap;
          const top = Math.min(...two.map((k) => k.y)) - 12;
          const bottom = Math.max(...two.map((k) => k.y + k.h)) + 12;
          inBand = wx >= left && wx <= right && wy >= top && wy <= bottom;
          size = right - left;
        }
        if (!inBand || best && size >= best.size) continue;
        const index = b ? p.node.children.indexOf(b.node) : p.node.children.indexOf(a.node) + 1;
        best = { t: { parent: p.node, index, kind: "gap" }, size };
      }
    }
    return best?.t ?? null;
  }
  /**
   * 节点「屁股后面」：在它那一行（纵向不超出节点本身）、子节点会长出来的那一侧的空白处，
   * 拖到这里就挂成它的最后一个子节点。已经有子节点的，范围只到子节点那一列为止，
   * 再往外就是在子节点之间插入了。先于「兄弟之间的空隙」判断 —— 同一列里有很长的兄弟时，
   * 那一列的空隙范围会把短节点后面的空白也包进去。
   */
  behindTarget(placed, wx, wy) {
    const base = this.focusRoot ?? this.doc?.root;
    let best = null;
    for (const p of placed) {
      if (p.node === base) continue;
      const kids = visibleChildren(p.node).map((c) => this.layout.placed.get(c.id)).filter((k) => !!k);
      let d = -1;
      if (p.side === "right" || p.side === "left") {
        if (wy < p.y || wy > p.y + p.h) continue;
        const outer = p.side === "right" ? p.x + p.w : p.x;
        d = p.side === "right" ? wx - outer : outer - wx;
        const kidEdge = kids.length ? Math.min(...kids.map((k) => p.side === "right" ? k.x - outer : outer - (k.x + k.w))) : Infinity;
        if (d <= 4 || d > Math.min(96, kidEdge - 4)) continue;
      } else {
        if (wx < p.x || wx > p.x + p.w) continue;
        d = wy - (p.y + p.h);
        const kidEdge = kids.length ? Math.min(...kids.map((k) => k.y - (p.y + p.h))) : Infinity;
        if (d <= 4 || d > Math.min(64, kidEdge - 4)) continue;
      }
      if (!best || d < best.d) best = { p, d };
    }
    return best ? { parent: best.p.node, index: best.p.node.children.length, kind: "node" } : null;
  }
  /**
   * 思维导图结构里中心主题两侧的落点：按鼠标在中心主题哪边决定 side，只在那一侧的主主题之间找位置。
   * 左侧是倒序排的（文档里靠后的在上面），所以插入下标要反过来算。
   */
  sideDropTarget(p, kids, wx, wy) {
    const side = wx < p.x + p.w / 2 ? "left" : "right";
    const list = kids.filter((k) => k.side === side).sort((a, b) => a.y - b.y);
    const children = p.node.children;
    if (!list.length) return { parent: p.node, index: children.length, kind: "gap", side, slot: 0 };
    const above = list.filter((k) => k.y + k.h / 2 < wy).length;
    let index;
    if (side === "right") {
      index = above < list.length ? children.indexOf(list[above].node) : children.indexOf(list[list.length - 1].node) + 1;
    } else {
      index = above > 0 ? children.indexOf(list[above - 1].node) : children.indexOf(list[0].node) + 1;
    }
    return { parent: p.node, index, kind: "gap", side, slot: above };
  }
  endDrag(commit) {
    this.stopAutoScroll();
    if (!this.drag) return;
    const { node, movers, ghost, indicator, target, grab, last } = this.drag;
    ghost.remove();
    indicator.remove();
    for (const el of this.els.values()) el.classList.remove("is-dragging", "is-drop-target");
    this.el.classList.remove("is-dragging-node");
    this.drag = null;
    const dropCenter = last && { x: last.x - grab.x, y: last.y - grab.y };
    if (movers.length > 1) {
      if (commit && target && this.doc) this.dropMany(movers, node, target);
      else if (commit && !target && dropCenter && this.canFloat() && this.opts.dragToFloat?.()) this.floatMany(movers, node, dropCenter);
      else this.positionNodebar();
      return;
    }
    if (commit && this.doc && this.isFloating(node)) {
      if (!target) {
        if (dropCenter) {
          node.float = this.floatPos(dropCenter);
          this.select(node);
          this.render();
          this.notify();
        }
        return;
      }
      if (target.parent !== node && !isAncestor(node, target.parent)) {
        node.float = void 0;
        if (target.side) node.side = target.side;
        if (target.parent.folded) target.parent.folded = false;
        moveNode(node, target.parent, target.index, this.doc.style, this.promoted);
        this.select(node);
        this.render();
        this.notify();
        return;
      }
    }
    if (commit && !target && dropCenter && this.doc && node.parent && this.canFloat() && this.opts.dragToFloat?.()) {
      this.floatMany([node], node, dropCenter);
      return;
    }
    if (commit && target && this.doc && !isAncestor(node, target.parent) && target.parent !== node) {
      const parent = target.parent;
      const sideChange = !!target.side && node.parent === parent && this.layout?.placed.get(node.id)?.side !== target.side;
      const sameSpot = node.parent === parent && parent.children.indexOf(node) === target.index && !sideChange;
      if (!sameSpot) {
        if (target.side) {
          for (const c of parent.children) {
            const s = this.layout?.placed.get(c.id)?.side;
            if (!c.side && (s === "left" || s === "right")) c.side = s;
          }
          node.side = target.side;
        } else if (parent !== (this.focusRoot ?? this.doc.root)) {
          node.side = void 0;
        }
        if (sideChange && parent.children.indexOf(node) === target.index) {
          this.select(node);
          this.render();
          this.notify();
          return;
        }
        if (parent.folded) parent.folded = false;
        if (moveNode(node, parent, target.index, this.doc.style, this.promoted)) {
          this.select(node);
          this.render();
          this.notify();
          return;
        }
      }
    }
    this.positionNodebar();
  }
  /**
   * 多个节点一起落到 target：按文档顺序排在一起，插在落点那个兄弟之前（或末尾）。
   * 落点在某个被拖节点的子树里时不动（findDropTarget 已经排除了，这里再兜一次）
   */
  dropMany(movers, primary, target) {
    if (!this.doc) return;
    const parent = target.parent;
    if (movers.some((m) => m === parent || isAncestor(m, parent))) {
      this.positionNodebar();
      return;
    }
    const anchor = parent.children.slice(target.index).find((c) => !movers.includes(c)) ?? null;
    if (target.side) {
      for (const c of parent.children) {
        const s = this.layout?.placed.get(c.id)?.side;
        if (!c.side && (s === "left" || s === "right")) c.side = s;
      }
    }
    if (parent.folded) parent.folded = false;
    for (const m of movers) {
      const at = anchor ? parent.children.indexOf(anchor) : parent.children.length;
      m.float = void 0;
      if (!moveNode(m, parent, at, this.doc.style, this.promoted)) continue;
      if (target.side) m.side = target.side;
      else if (parent !== (this.focusRoot ?? this.doc.root)) m.side = void 0;
    }
    this.select(null);
    for (const m of movers) this.select(m, "add");
    this.setPrimary(primary);
    this.render();
    this.notify();
  }
  // ---------- 自由主题 ----------
  /** 只有显示整张图（不在聚焦某个分支）时才能放自由主题 */
  canFloat() {
    return !!this.doc && this.opts.editable && !this.focusRoot;
  }
  /** 世界坐标（画布里的点）→ 自由主题的位置：相对中心主题中心 */
  floatPos(center) {
    const rp = this.doc && this.layout?.placed.get(this.doc.root.id);
    const cx = rp ? rp.x + rp.w / 2 : 0;
    const cy = rp ? rp.y + rp.h / 2 : 0;
    return { x: Math.round(center.x - cx), y: Math.round(center.y - cy) };
  }
  /** 节点所在位置的中心（世界坐标） */
  centerOf(node) {
    const p = this.layout?.placed.get(node.id);
    return p ? { x: p.x + p.w / 2, y: p.y + p.h / 2 } : null;
  }
  /** 在画布某处新建一个自由主题并进入编辑；没写字就按 Esc / 回车，等于没加 */
  createFloatAt(center) {
    if (!this.canFloat() || !this.doc) return;
    if (this.editing) this.commitEdit();
    const node = addChild(this.doc.root, this.doc.style, "");
    node.float = this.floatPos(center);
    this.select(node);
    this.render();
    this.startEdit(node, true);
  }
  /** 在一个自由主题整棵树的下方（dir = -1 时上方）再放一个自由主题 */
  addFloatNear(f, dir) {
    if (!this.canFloat() || !this.doc || !this.layout) return;
    const pf = this.layout.placed.get(f.id);
    if (!pf) return;
    let top = pf.y;
    let bottom = pf.y + pf.h;
    walkMap(f, (n) => {
      const p = this.layout.placed.get(n.id);
      if (!p) return;
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y + p.h);
    });
    const gap = 40;
    const y = dir > 0 ? bottom + gap + pf.h / 2 : top - gap - pf.h / 2;
    this.createFloatAt({ x: pf.x + pf.w / 2, y });
  }
  /**
   * 把节点（连同子树）变成自由主题：挪到中心主题下最后，放在 center（多个时保持彼此的相对位置）。
   * 原来罩着它的外框 / 概要少括一个，免得范围顺延到别的兄弟上
   */
  floatMany(nodes, primary, center) {
    if (!this.doc) return;
    const root = this.doc.root;
    const c0 = this.centerOf(primary) ?? center;
    const offsets = new Map(nodes.map((n) => {
      const c = this.centerOf(n) ?? c0;
      return [n, { x: c.x - c0.x, y: c.y - c0.y }];
    }));
    for (const n of nodes) {
      if (!n.parent || n === root) continue;
      shrinkGroupsAround(n);
      moveNode(n, root, root.children.length, this.doc.style, this.promoted);
      n.side = void 0;
      if (n.box) n.box.span = 1;
      if (n.summary) n.summary.span = 1;
      const o = offsets.get(n);
      n.float = this.floatPos({ x: center.x + o.x, y: center.y + o.y });
    }
    this.select(null);
    for (const n of nodes) this.select(n, "add");
    this.setPrimary(primary);
    this.render();
    this.notify();
  }
  /** 节点原地变成自由主题（右键「转为自由主题」） */
  convertToFloat(node) {
    if (!this.canFloat() || !node.parent || this.isFloating(node) || isSummaryTopic(node)) return;
    const c = this.centerOf(node);
    if (c) this.floatMany([node], node, c);
  }
  /** 自由主题挂回中心主题，排在主主题最后 */
  attachFloat(node) {
    if (!this.doc || !this.opts.editable || !node.float) return;
    node.float = void 0;
    const root = this.doc.root;
    moveNode(node, root, root.children.length, this.doc.style, this.promoted);
    this.select(node);
    this.render();
    this.notify();
  }
  /**
   * Alt+方向键对整组生效（单选时还是原来的 moveSibling / indentNode / outdentNode）。
   * 同一父节点下的选中节点一起动：上下移各挪一格，挪不动的（到顶 / 到底）连同挤着它的一起不动；
   * 降级挂到组里第一个前面那个没被选中的兄弟下；升级放到父节点之后
   */
  moveSelection(op) {
    const movers = this.topLevelSelection().filter((m) => !isSummaryTopic(m));
    const primary = this.primary && !isSummaryTopic(this.primary) ? this.primary : null;
    if (movers.length <= 1 || !this.doc) {
      const n = primary;
      if (!n) return;
      if (op === "up") this.moveSibling(n, -1);
      else if (op === "down") this.moveSibling(n, 1);
      else if (op === "outdent") this.outdentNode(n);
      else this.indentNode(n);
      return;
    }
    const style = this.doc.style;
    const groups = /* @__PURE__ */ new Map();
    for (const m of movers) groups.set(m.parent, [...groups.get(m.parent) ?? [], m]);
    let changed = false;
    for (const [parent, group] of groups) {
      const kids = parent.children;
      group.sort((a, b) => kids.indexOf(a) - kids.indexOf(b));
      if (op === "up" || op === "down") {
        const dir = op === "up" ? -1 : 1;
        const order = op === "up" ? group : [...group].reverse();
        const stuck = /* @__PURE__ */ new Set();
        for (const m of order) {
          const i = kids.indexOf(m);
          const j = i + dir;
          const other = kids[j];
          if (j < 0 || j >= kids.length || stuck.has(other) && group.includes(other)) {
            stuck.add(m);
            continue;
          }
          if (group.includes(other)) {
            stuck.add(m);
            continue;
          }
          moveNode(m, parent, dir < 0 ? j : j + 1, style, this.promoted);
          changed = true;
        }
      } else if (op === "indent") {
        const first = kids.indexOf(group[0]);
        const prev = kids.slice(0, first).reverse().find((c) => !group.includes(c));
        if (!prev) continue;
        if (prev.folded) prev.folded = false;
        for (const m of group) moveNode(m, prev, prev.children.length, style, this.promoted);
        changed = true;
      } else {
        const grand = parent.parent;
        if (!grand) continue;
        let at = grand.children.indexOf(parent) + 1;
        for (const m of group) {
          moveNode(m, grand, at, style, this.promoted);
          at = grand.children.indexOf(m) + 1;
        }
        changed = true;
      }
    }
    if (!changed) return;
    this.select(null);
    for (const m of movers) this.select(m, "add");
    if (primary) this.setPrimary(primary);
    this.render();
    this.notify();
  }
  // ---------- 编辑 ----------
  notify() {
    if (this.notifyTimer !== null) {
      window.clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
    if (this.promoted.length) {
      const names = this.promoted.map((n) => `\u300C${n.text.replace(/\s*\^[\w-]+$/, "")}\u300D`).join("");
      this.opts.host?.notice?.(t("notice.promotedToHeading", { names, count: this.promoted.length, key: sc("Mod", "Z") }));
      this.promoted.length = 0;
    }
    this.emitNoteCards();
    if (this.doc?.style.headingsOnly && !this.warnedDeep) {
      let deep = false;
      walkMap(this.doc.root, (n) => {
        if (n !== this.doc.root && n.kind === "list") deep = true;
      });
      if (deep) {
        this.warnedDeep = true;
        this.opts.host?.notice?.(t("notice.tooDeepForHeadings"));
      }
    }
    if (this.doc) this.opts.onChange?.(this.doc);
  }
  /** 输入过程中的延迟通知：让自动保存跟上，但不至于每个键都序列化一次 */
  scheduleNotify(delay = 500) {
    if (this.notifyTimer !== null) window.clearTimeout(this.notifyTimer);
    this.notifyTimer = window.setTimeout(() => {
      this.notifyTimer = null;
      this.notify();
    }, delay);
  }
  // ---------- 供大纲面板与快捷键调用的树操作 ----------
  renameNode(node, text) {
    if (!this.opts.editable || text === node.text) return;
    node.text = text;
    this.render();
    this.notify();
  }
  insertSibling(node) {
    if (!this.opts.editable || !node.parent) return null;
    if (this.editing) this.commitEdit();
    const created = addSibling(node, "", true);
    if (!created) return null;
    this.select(created);
    this.render();
    return created;
  }
  insertChild(node) {
    if (!this.opts.editable || !this.doc) return null;
    if (this.editing) this.commitEdit();
    if (node.folded) node.folded = false;
    const created = addChild(node, this.doc.style, "");
    this.select(created);
    this.render();
    return created;
  }
  deleteNode(node) {
    if (!this.opts.editable || !node.parent) return;
    const parent = node.parent;
    const idx = parent.children.indexOf(node);
    removeNode(node);
    this.select(parent.children[Math.min(idx, parent.children.length - 1)] ?? parent);
    this.render();
    this.notify();
  }
  moveNodeTo(node, parent, index) {
    if (!this.opts.editable || !this.doc) return false;
    if (parent.folded) parent.folded = false;
    if (!moveNode(node, parent, index, this.doc.style, this.promoted)) return false;
    this.select(node);
    this.render();
    this.notify();
    return true;
  }
  /** 降级：挂到前一个兄弟的末尾 */
  indentNode(node) {
    const parent = node.parent;
    if (!parent) return false;
    const idx = parent.children.indexOf(node);
    if (idx <= 0) return false;
    const prev = parent.children[idx - 1];
    return this.moveNodeTo(node, prev, prev.children.length);
  }
  /** 升级：放到父节点之后 */
  outdentNode(node) {
    const parent = node.parent;
    if (!parent || !parent.parent) return false;
    return this.moveNodeTo(node, parent.parent, parent.parent.children.indexOf(parent) + 1);
  }
  /** 在兄弟之间上下移动 */
  moveSibling(node, delta) {
    const parent = node.parent;
    if (!parent) return false;
    const idx = parent.children.indexOf(node);
    const to = idx + delta;
    if (to < 0 || to >= parent.children.length) return false;
    return this.moveNodeTo(node, parent, delta > 0 ? to + 1 : to);
  }
  toggleFold(node) {
    if (this.editing) this.commitEdit();
    node.folded = !node.folded;
    if (node.folded && [...this.selected].some((n) => isAncestor(node, n))) this.select(node);
    this.render();
    if (this.opts.editable) this.notify();
  }
  addChildToSelected() {
    const sel = this.primary;
    if (!sel || !this.doc) return;
    if (sel.folded) sel.folded = false;
    const node = addChild(sel, this.doc.style, "");
    this.select(node);
    this.render();
    this.startEdit(node, true);
    this.followSelection(node);
  }
  addSiblingToSelected(before) {
    const sel = this.primary;
    if (!sel || !this.doc) return;
    if (this.isFloating(sel)) {
      this.addFloatNear(sel, before ? -1 : 1);
      return;
    }
    const node = addSibling(sel, "", !before);
    if (!node) return;
    if (sel.side) node.side = sel.side;
    this.select(node);
    this.render();
    this.startEdit(node, true);
    this.followSelection(node);
  }
  deleteSelected() {
    const victims = [...this.selected].filter((n) => n.parent && ![...this.selected].some((o) => o !== n && isAncestor(o, n)));
    if (!victims.length) return;
    const primary = this.primary && victims.includes(this.primary) ? this.primary : victims[0];
    const parent = primary.parent;
    const fallback = isSummaryTopic(primary) ? primary.topicOf : null;
    const idx = parent.children.indexOf(primary);
    for (const v of victims) removeNode(v);
    this.pruneRels();
    const next = (fallback?.parent ? fallback : null) ?? parent.children[Math.min(Math.max(0, idx), parent.children.length - 1)] ?? parent;
    this.select(next);
    this.render();
    this.notify();
  }
  /** 视图把 ⌘↵ 交到这里：备注框里是关掉备注，搜索框里不管，其他时候插入父节点 */
  handleModEnter(ev) {
    const target = ev.target;
    if (target.closest?.(".gg-mm-search")) return;
    if (target.tagName === "TEXTAREA") {
      this.closePopover();
      this.el.focus({ preventScroll: true });
      return;
    }
    this.runNodeCommand("insert-parent");
  }
  /** 命令入口：和画布里的按键做同一件事；正在编辑的文字先提交 */
  runNodeCommand(cmd) {
    const sel = this.primary;
    if (!sel) return;
    if (cmd === "expand-branch") return this.setFoldLevel(null, sel);
    if (cmd === "collapse-branch") return this.collapseBranch(sel);
    if (cmd === "expand-level") return this.stepFoldLevel(sel, 1);
    if (cmd === "collapse-level") return this.stepFoldLevel(sel, -1);
    if (!this.opts.editable) return;
    if (this.editing) this.commitEdit();
    switch (cmd) {
      case "add-child":
        return this.addChildToSelected();
      case "add-sibling":
        if (!sel.parent) return this.addChildToSelected();
        return this.addSiblingToSelected(false);
      case "insert-before":
        return this.addSiblingToSelected(true);
      case "insert-parent":
        return this.insertParentForSelected();
      case "edit":
        return this.startEdit(sel);
      case "callout":
        return this.editCallout(sel);
      case "delete":
        return this.deleteSelected();
      case "delete-only":
        return this.deleteOnlySelected();
      case "add-rel":
        return this.startRel(sel);
      case "move-up":
        this.moveSelection("up");
        break;
      case "move-down":
        this.moveSelection("down");
        break;
      case "outdent":
        this.moveSelection("outdent");
        break;
      case "indent":
        this.moveSelection("indent");
        break;
    }
    this.ensureVisible(this.primary);
  }
  /**
   * 插入父节点（XMind 的 ⌘↵）：选中的兄弟收进一个新节点，不是兄弟的各自一个；建好就进入编辑。
   * 不当「新节点」编辑：Esc 或留空也不会删掉它（删它会连带收进去的节点），要撤销按 ⌘Z
   */
  insertParentForSelected() {
    if (!this.doc || !this.opts.editable) return;
    if (this.editing) this.commitEdit();
    const made = insertParents([...this.selected].filter((n) => !isSummaryTopic(n)), this.doc.style);
    if (!made.length) return;
    this.select(made[0]);
    for (const n of made.slice(1)) this.select(n, "add");
    this.setPrimary(made[0]);
    this.render();
    this.notify();
    if (made.length === 1) this.startEdit(made[0]);
    this.followSelection(made[0]);
  }
  /** 只删选中的节点本身，它的子节点按原顺序接到父节点下、它原来的位置 */
  deleteOnlySelected() {
    if (!this.doc) return;
    const victims = [...this.selected].filter((n) => n.parent && !isSummaryTopic(n));
    if (!victims.length) return;
    const primary = this.primary && victims.includes(this.primary) ? this.primary : victims[0];
    let next = null;
    for (const v of victims) {
      const parent = v.parent;
      if (!parent) continue;
      const idx = parent.children.indexOf(v);
      const kids = removeNodeKeepChildren(v, this.doc.style);
      if (v === primary) next = kids[0] ?? parent.children[Math.min(idx, parent.children.length - 1)] ?? parent;
    }
    const root = this.doc.root;
    const alive = (n) => {
      let x = n;
      while (x?.parent) x = x.parent;
      return x === root;
    };
    this.pruneRels();
    this.select(alive(next) ? next : root);
    this.render();
    this.notify();
  }
  startEdit(node, isNew = false) {
    if (!this.opts.editable) return;
    if (this.editing === node) return;
    if (this.editing) this.commitEdit();
    const el = this.els.get(node.id);
    const label = el?.querySelector(".mm-label");
    if (!el || !label) return;
    this.closePopover();
    this.select(node);
    this.editing = node;
    this.editingIsNew = isNew;
    this.positionNodebar();
    el.classList.add("is-editing");
    this.nodeEditor = new InlineEditor(label, {
      text: toEditableText(node.text),
      // 默认全选，打字直接替换；设置里可以改成光标放在末尾接着写
      selectAll: !this.opts.caretAtEnd?.(),
      multiline: true,
      // 回车提交、Esc、Tab、链接补全的上下键、⌘B 这些走画布的按键处理；画布没处理的（打字、方向键、⌘Z）归编辑框
      onKey: (ev) => {
        this.onKeyDown(ev);
        return ev.defaultPrevented;
      },
      onInput: (from, to, text) => this.wrapOnInput(from, to, text),
      linkTitle: this.linkTitle,
      hideSyntax: this.hideSyntax(),
      // 编辑节点文字时粘贴图片：标题里放不了，存成附件追加到这个节点的备注（正文）里
      onPaste: (ev) => {
        const imgs = [...ev.clipboardData?.files ?? []].filter((f) => f.type.startsWith("image/"));
        if (!imgs.length) return false;
        void this.addImagesToNote(node, imgs);
        return true;
      },
      onChange: () => {
        if (this.editing !== node) return;
        this.updateLinkSuggest();
        this.reflow(node);
      },
      onSelect: () => this.updateFormatBar(),
      onBlur: () => {
        if (this.editing === node) this.commitEdit();
      }
    });
    this.reflow();
  }
  commitEdit(cancel = false, refocus = true) {
    const node = this.editing;
    if (!node) return;
    this.closeLinkSuggest();
    const isNew = this.editingIsNew;
    this.editing = null;
    this.editingIsNew = false;
    const raw = fromEditableText(this.nodeEditor?.savedText ?? "");
    this.nodeEditor?.destroy();
    this.nodeEditor = null;
    this.updateFormatBar();
    const text = cancel ? node.text : raw;
    if (text === "" && isNew && !node.note) {
      const parent = node.parent;
      removeNode(node);
      this.select(parent);
      this.render();
      if (refocus) this.el.focus({ preventScroll: true });
      return;
    }
    const changed = !cancel && (text !== node.text || isNew);
    node.text = text;
    const el = this.els.get(node.id);
    if (el) {
      this.elSigs.delete(el);
      this.elContent.delete(el);
    }
    this.render();
    if (refocus) this.el.focus({ preventScroll: true });
    if (changed) this.notify();
  }
  // ---------- 拖拽时贴边自动平移 ----------
  /** 指针离画布边缘 48px 以内就朝那边平移，越靠边越快；离开边缘区就停 */
  updateAutoScroll(clientX, clientY, tick) {
    const r3 = this.el.getBoundingClientRect();
    const zone = 48;
    const speed = (d) => d < zone ? Math.min(1, (zone - Math.max(0, d)) / zone) * 16 : 0;
    const vx = speed(clientX - r3.left) - speed(r3.right - clientX);
    const vy = speed(clientY - r3.top) - speed(r3.bottom - clientY);
    if (!vx && !vy) return this.stopAutoScroll();
    if (this.autoScroll) {
      Object.assign(this.autoScroll, { vx, vy, tick });
      return;
    }
    const step = () => {
      const a = this.autoScroll;
      if (!a) return;
      this.tx += a.vx;
      this.ty += a.vy;
      this.applyTransform();
      a.tick();
      a.raf = this.el.win.requestAnimationFrame(step);
    };
    this.autoScroll = { raf: this.el.win.requestAnimationFrame(step), vx, vy, tick };
  }
  stopAutoScroll() {
    if (this.autoScroll) this.el.win.cancelAnimationFrame(this.autoScroll.raf);
    this.autoScroll = null;
  }
  // ---------- 编辑时的 [[ 链接补全 ----------
  /**
   * 选中文字再打【或 [：包成【文字】/[文字]，已经被【】或 [] 包着时再打一次升级成 [[文字]] 链接（同 Easy Typing 的习惯）。
   * 输入法打的【也走这里（CodeMirror 把组字结果交给 inputHandler）
   */
  wrapOnInput(from, to, typed) {
    const ed = this.nodeEditor;
    if (!ed || from === to || typed !== "\u3010" && typed !== "[") return false;
    const text = ed.text;
    let before = text.slice(0, from);
    let after = text.slice(to);
    const inner = text.slice(from, to);
    let open = typed === "\u3010" ? "\u3010" : "[";
    let close = typed === "\u3010" ? "\u3011" : "]";
    const wrapped = (o, c) => before.endsWith(o) && after.startsWith(c);
    if (wrapped("\u3010", "\u3011") || wrapped("[", "]") && !wrapped("[[", "]]")) {
      before = before.slice(0, -1);
      after = after.slice(1);
      open = "[[";
      close = "]]";
    }
    const start = before.length + open.length;
    ed.setText(before + open + inner + close + after, start, start + inner.length);
    this.closeLinkSuggest();
    return true;
  }
  /**
   * 输入后看光标前有没有一段还没闭合的 [[：有就弹候选。
   * 中文输入法下打出来的「【【」先换成 [[（别的笔记插件也这么做，省得切输入法）。
   */
  updateLinkSuggest() {
    const ed = this.nodeEditor;
    const host = this.opts.host;
    if (!ed || ed.composing || !host?.listLinkTargets) return this.closeLinkSuggest();
    const { from, to } = ed.selection;
    if (from !== to) return this.closeLinkSuggest();
    const caret = to;
    let text = ed.text;
    const cn = text.slice(0, caret).lastIndexOf("\u3010\u3010");
    if (cn >= 0 && text.slice(0, caret).lastIndexOf("[[") < cn) text = text.slice(0, cn) + "[[" + text.slice(cn + 2);
    if (text.slice(0, caret).endsWith("\u3011\u3011")) text = text.slice(0, caret - 2) + "]]" + text.slice(caret);
    if (text !== ed.text) ed.setText(text, caret);
    const before = text.slice(0, caret);
    const open = before.lastIndexOf("[[");
    const query = open < 0 ? "" : before.slice(open + 2);
    if (open < 0 || query.includes("]]") || /[\n|#^]/.test(query)) return this.closeLinkSuggest();
    const q = query.trim().toLowerCase();
    const scored = [];
    for (const t3 of host.listLinkTargets()) {
      const name = t3.name.toLowerCase();
      const m = !q ? 0 : name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : `${t3.folder}/${name}`.toLowerCase().includes(q) ? 3 : -1;
      if (m >= 0) scored.push({ t: t3, s: m + (t3.isNote ? 0 : 0.5) });
      if (!q && scored.length >= LINK_SUGGEST_MAX) break;
    }
    const items = scored.sort((a, b) => a.s - b.s || (q ? NAME_COLLATOR.compare(a.t.name, b.t.name) : 0)).slice(0, LINK_SUGGEST_MAX).map((x) => x.t);
    if (!items.length) return this.closeLinkSuggest();
    if (!this.linkSuggest) {
      const el2 = createDiv();
      el2.className = "mm-menu mm-link-suggest";
      el2.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const item = ev.target.closest("[data-index]");
        if (item) this.chooseLinkSuggest(Number(item.dataset.index));
      });
      this.el.append(el2);
      this.linkSuggest = { el: el2, items, index: 0, open };
    } else {
      this.linkSuggest.items = items;
      this.linkSuggest.open = open;
      this.linkSuggest.index = Math.min(this.linkSuggest.index, items.length - 1);
    }
    this.paintLinkSuggest();
    const host_ = this.el.getBoundingClientRect();
    const rect = ed.coordsAt(caret) ?? ed.host.getBoundingClientRect();
    const el = this.linkSuggest.el;
    el.style.left = `${Math.max(4, Math.min(rect.left - host_.left, host_.width - el.offsetWidth - 4))}px`;
    const below = rect.bottom - host_.top + 6;
    el.style.top = `${below + el.offsetHeight > host_.height - 4 ? Math.max(4, rect.top - host_.top - el.offsetHeight - 6) : below}px`;
  }
  paintLinkSuggest() {
    const s = this.linkSuggest;
    if (!s) return;
    s.el.replaceChildren();
    s.items.forEach((t3, i) => {
      const row = createDiv();
      row.className = "mm-link-suggest-item" + (i === s.index ? " is-active" : "");
      row.dataset.index = String(i);
      const name = createSpan();
      name.className = "mm-link-suggest-name";
      name.textContent = t3.name;
      row.append(name);
      if (t3.folder) {
        const folder = createSpan();
        folder.className = "mm-link-suggest-folder";
        folder.textContent = t3.folder;
        row.append(folder);
      }
      s.el.append(row);
    });
    const active = s.el.children[s.index];
    if (active) {
      if (active.offsetTop < s.el.scrollTop) s.el.scrollTop = active.offsetTop;
      else if (active.offsetTop + active.offsetHeight > s.el.scrollTop + s.el.clientHeight) s.el.scrollTop = active.offsetTop + active.offsetHeight - s.el.clientHeight;
    }
  }
  chooseLinkSuggest(index) {
    const s = this.linkSuggest;
    const ed = this.nodeEditor;
    const target = s?.items[index];
    if (!s || !ed || !target) return;
    const caret = ed.selection.to;
    const end = ed.text.slice(caret).startsWith("]]") ? caret + 2 : caret;
    const link2 = `[[${target.linktext}]]`;
    ed.replace(s.open, end, link2, s.open + link2.length);
    this.closeLinkSuggest();
  }
  closeLinkSuggest() {
    this.linkSuggest?.el.remove();
    this.linkSuggest = null;
  }
  // ---------- 折叠层级 ----------
  /** level 为 null 展开全部；否则深度 ≥ level 的节点折叠（1 = 只看主主题） */
  /** 只显示到第 level 层（相对当前聚焦的根；null 为全部展开），然后适应画布 */
  /**
   * 只显示到第 level 层（null = 全部展开）。from 给了某个节点就只动它这一支：层数从它算起，
   * 别的分支不受影响，视野也不跳，只保证它还在画面里；不给或给的是根，就是整张图并适应画布
   */
  setFoldLevel(level, from) {
    if (!this.doc) return;
    if (this.editing) this.commitEdit();
    const top = this.focusRoot ?? this.doc.root;
    const base = from && from !== top && isAncestor(top, from) ? from : top;
    walkMap(base, (n) => {
      if (n.children.length) n.folded = level !== null && n.depth - base.depth >= level;
    });
    this.render();
    if (base === top) this.fit();
    else this.ensureVisible(base);
    if (this.opts.editable) this.notify();
  }
  /**
   * 折叠全部子分支：这个节点连同下面所有分支都折起来，以后一层层展开时下面的还收着。
   * 对中心主题（或没选）就是整张图只露出主主题
   */
  collapseBranch(from) {
    if (!this.doc) return;
    const top = this.focusRoot ?? this.doc.root;
    this.setFoldLevel(!from || from === top ? 1 : 0, from);
  }
  /**
   * 展开一级 / 折叠一级：这一支现在露出几层，就按「只显示到第 N 层」（数字键那套）多露一层或少露一层。
   * 中心主题至少留一层，别的节点可以一直收到只剩自己
   */
  stepFoldLevel(from, step) {
    if (!this.doc) return;
    const top = this.focusRoot ?? this.doc.root;
    const base = from && from !== top && isAncestor(top, from) ? from : top;
    const shown = (n) => n.folded ? 0 : Math.max(0, ...visibleChildren(n).map((c) => 1 + shown(c)));
    const now = shown(base);
    const next = Math.max(base === top ? 1 : 0, now + step);
    if (next === now) return;
    this.setFoldLevel(next, base);
  }
  /** 把某个分支（含外框）缩放到正好占满画布 */
  fitBranch(node) {
    if (!this.layout) return;
    let b = null;
    const add = (r3) => {
      if (!b) b = { ...r3 };
      else {
        const x = Math.min(b.x, r3.x);
        const y = Math.min(b.y, r3.y);
        b = { x, y, w: Math.max(b.x + b.w, r3.x + r3.w) - x, h: Math.max(b.y + b.h, r3.y + r3.h) - y };
      }
    };
    walkMap(node, (n) => {
      const p = this.layout.placed.get(n.id);
      if (p) add(p);
    });
    for (const box of this.layout.boxes) if (box.members.some((m) => m === node || isAncestor(node, m))) add(box);
    if (b) this.fitBounds(b, 1.5);
  }
  toggleFoldMenu(anchor) {
    if (this.foldMenu) {
      this.closeFoldMenu();
      return;
    }
    this.foldMenu = this.buildMenu(
      [
        { label: `${t("canvas.expandAll")}  0`, run: () => this.setFoldLevel(null) },
        { label: `${t("canvas.mainTopicsOnly")}  1`, run: () => this.setFoldLevel(1) },
        { label: `${t("canvas.showToLevel", { n: 2 })}  2`, run: () => this.setFoldLevel(2) },
        { label: `${t("canvas.showToLevel", { n: 3 })}  3`, run: () => this.setFoldLevel(3) }
      ],
      anchor,
      () => this.closeFoldMenu()
    );
  }
  closeFoldMenu() {
    this.foldMenu?.remove();
    this.foldMenu = null;
  }
  // ---------- 搜索 ----------
  openSearch() {
    if (this.search) {
      this.search.input.focus();
      this.search.input.select();
      return;
    }
    const bar = createDiv();
    bar.className = "gg-mm-search";
    bar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    const input = createEl("input");
    input.type = "text";
    input.className = "gg-mm-search-input";
    input.placeholder = t("canvas.searchPlaceholder");
    input.spellcheck = false;
    const count = createSpan();
    count.className = "mm-search-count";
    count.textContent = "0/0";
    const tool = (name, title, fn) => {
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-tool";
      b.dataset.tool = name;
      this.tip(b, title, "fixed", this.toolbarPos === "top" ? "top" : "bottom");
      b.append(icon(name));
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        fn();
      });
      return b;
    };
    bar.append(
      input,
      count,
      tool("up", t("canvas.prevMatch", { key: sc("Shift", "Enter") }), () => this.stepMatch(-1)),
      tool("down", t("canvas.nextMatch", { key: sc("Enter") }), () => this.stepMatch(1)),
      tool("close", t("canvas.closeSearch", { key: "Esc" }), () => this.closeSearch())
    );
    this.el.append(bar);
    this.search = { bar, input, count, matches: /* @__PURE__ */ new Set(), list: [], index: -1 };
    input.addEventListener("input", () => this.runSearch(input.value));
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.isComposing || ev.keyCode === 229) return;
      if (ev.key === "Enter" || ev.key === "ArrowDown") {
        ev.preventDefault();
        this.stepMatch(ev.shiftKey && ev.key === "Enter" ? -1 : 1);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        this.stepMatch(-1);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        this.closeSearch();
      }
    });
    input.focus();
  }
  closeSearch() {
    if (!this.search) return;
    this.search.bar.remove();
    this.search = null;
    for (const el of this.els.values()) el.classList.remove("is-match", "is-current-match");
    this.el.focus({ preventScroll: true });
  }
  runSearch(query, reveal = true) {
    const s = this.search;
    if (!s || !this.doc) return;
    const q = query.trim().toLowerCase();
    const list = [];
    if (q) {
      walkMap(this.doc.root, (n) => {
        if (plainText(n.text).toLowerCase().includes(q) || unescapeNote(n.note).toLowerCase().includes(q) || (n.callout ?? "").toLowerCase().includes(q)) list.push(n);
      });
    }
    s.list = list;
    s.matches = new Set(list);
    s.index = list.length ? Math.min(Math.max(s.index, 0), list.length - 1) : -1;
    this.applyMatchClasses();
    if (reveal && s.index >= 0) this.revealMatch();
  }
  stepMatch(dir) {
    const s = this.search;
    if (!s || !s.list.length) return;
    s.index = (s.index + dir + s.list.length) % s.list.length;
    this.applyMatchClasses();
    this.revealMatch();
  }
  applyMatchClasses() {
    const s = this.search;
    if (!s) return;
    const current2 = s.index >= 0 ? s.list[s.index] : null;
    for (const [id, el] of this.els) {
      let node = null;
      for (const m of s.matches) if (m.id === id) node = m;
      el.classList.toggle("is-match", node !== null);
      el.classList.toggle("is-current-match", node !== null && node === current2);
    }
    s.count.textContent = `${s.index + 1}/${s.list.length}`;
  }
  /** 展开命中节点的祖先、选中并把它挪到画布中央 */
  revealMatch() {
    const s = this.search;
    if (!s || s.index < 0) return;
    const node = s.list[s.index];
    let unfolded = false;
    for (let p = node.parent; p; p = p.parent) {
      if (p.folded) {
        p.folded = false;
        unfolded = true;
      }
    }
    if (unfolded) {
      this.render();
      this.applyMatchClasses();
      if (this.opts.editable) this.notify();
    }
    this.select(node);
    this.centerOn(node);
    s.input.focus();
  }
  /** 节点出了画布（或贴得太近）就平移最小距离把它带回来，留 56px 余量；已经在视野里就不动 */
  ensureVisible(node) {
    const p = node && this.layout?.placed.get(node.id);
    if (!p) return;
    const m = 56;
    const cw = this.el.clientWidth;
    const ch = this.el.clientHeight;
    const shift = (lo, hi, max) => hi - lo > max - 2 * m ? m - lo : lo < m ? m - lo : hi > max - m ? max - m - hi : 0;
    const dx = shift(this.tx + p.x * this.k, this.tx + (p.x + p.w) * this.k, cw);
    const dy = shift(this.ty + p.y * this.k, this.ty + (p.y + p.h) * this.k, ch);
    if (!dx && !dy) return;
    this.tx += dx;
    this.ty += dy;
    this.applyTransform();
    this.positionNodebar();
  }
  /** smooth：约 0.2 秒平滑移过去（中途用户自己平移、缩放了就停下，不和他抢） */
  centerOn(node, smooth = false) {
    const p = this.layout?.placed.get(node.id);
    if (!p) return;
    const tx = this.el.clientWidth / 2 - (p.x + p.w / 2) * this.k;
    const ty = this.el.clientHeight / 2 - (p.y + p.h / 2) * this.k;
    this.stopPanAnim();
    if (!smooth || Math.abs(tx - this.tx) < 1 && Math.abs(ty - this.ty) < 1) {
      this.tx = tx;
      this.ty = ty;
      this.applyTransform();
      return;
    }
    const win = this.el.win;
    const sx = this.tx;
    const sy = this.ty;
    const k = this.k;
    let last = { tx: sx, ty: sy };
    const start = performance.now();
    const step = (now) => {
      if (this.tx !== last.tx || this.ty !== last.ty || this.k !== k) {
        this.panAnim = null;
        return;
      }
      const t3 = Math.min(1, (now - start) / 200);
      const e = 1 - Math.pow(1 - t3, 3);
      this.tx = sx + (tx - sx) * e;
      this.ty = sy + (ty - sy) * e;
      last = { tx: this.tx, ty: this.ty };
      this.applyTransform();
      this.panAnim = t3 < 1 ? win.requestAnimationFrame(step) : null;
    };
    this.panAnim = win.requestAnimationFrame(step);
  }
  stopPanAnim() {
    if (this.panAnim !== null) this.el.win.cancelAnimationFrame(this.panAnim);
    this.panAnim = null;
  }
  /** 选中变了以后把它带进视野：设置开了「选中节点时自动居中」就平滑移到中间，否则出了视野才挪最小距离 */
  followSelection(node) {
    if (node && this.opts.centerOnSelect?.()) this.centerOn(node, true);
    else this.ensureVisible(node);
  }
  /** 单击选中后的居中等双击间隔过了再做；期间又按下了（双击、拖动）就取消 */
  scheduleTapCenter(node) {
    this.cancelTapCenter();
    this.tapCenter = this.el.win.setTimeout(() => {
      this.tapCenter = null;
      if (this.primary === node && this.selected.size === 1 && !this.editing) this.centerOn(node, true);
    }, 350);
  }
  cancelTapCenter() {
    if (this.tapCenter !== null) this.el.win.clearTimeout(this.tapCenter);
    this.tapCenter = null;
  }
  // ---------- 剪贴板 ----------
  /** 选区里去掉被其他选中节点包含的，按文档顺序排列 */
  topLevelSelection() {
    const all = [...this.selected];
    const tops = all.filter((n) => n.parent && !all.some((o) => o !== n && isAncestor(o, n)));
    const key = (n) => pathOf(n).split("/").map((x) => Number(x));
    return tops.sort((a, b) => {
      const ka = key(a);
      const kb = key(b);
      for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
        const d = (ka[i] ?? -1) - (kb[i] ?? -1);
        if (d) return d;
      }
      return 0;
    });
  }
  /** 把选中的子树写成缩进列表放进剪贴板，返回文本；没有选中返回 null */
  copySelection() {
    const nodes = this.topLevelSelection();
    if (!nodes.length) return null;
    const text = nodes.map((n) => subtreeToList(n)).join("");
    this.clipboardText = text;
    const plain = this.opts.copyPlain?.() ? nodes.map((n) => subtreeToList(n, "	", true)).join("") : text;
    lastCopy = { plain, full: text };
    void navigator.clipboard?.writeText(plain).catch(() => void 0);
    return plain;
  }
  cutSelection() {
    if (!this.opts.editable) return;
    if (this.copySelection()) this.deleteSelected();
  }
  async pasteFromClipboard() {
    if (!this.opts.editable || !this.doc) return;
    const images = await this.clipboardImages();
    if (images.length) {
      await this.insertImageFiles(images, this.primary ?? this.doc.root);
      return;
    }
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = this.clipboardText;
    }
    if (!text.trim()) text = this.clipboardText;
    this.pasteText(text);
  }
  /** 剪贴板里的图片（截图、网页上复制的图片）；读不了（没权限、旧系统）就当没有 */
  async clipboardImages() {
    const files = [];
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t3) => t3.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        files.push(new File([blob], "image.png", { type }));
      }
    } catch {
    }
    return files;
  }
  /** 把文本解析成节点挂到当前节点下（无选中则挂到根） */
  /**
   * 剪贴板文字粘成选中节点的子节点。select：选中粘进来的节点（平常的粘贴）；
   * 不选（PDF 自动摘录）时选中留在原节点上，接着摘的还加到它下面，只把新节点挪进视野。粘进了东西返回 true
   */
  pasteText(text, select = true) {
    if (!this.opts.editable || !this.doc) return false;
    if (lastCopy && lastCopy.plain !== lastCopy.full && text.replace(/\r/g, "") === lastCopy.plain) text = lastCopy.full;
    const nodes = parseClipboard(text);
    if (!nodes.length) return false;
    if (this.editing) this.commitEdit();
    this.remapPastedAnchors(nodes);
    const target = this.primary ?? this.doc.root;
    if (target.folded) target.folded = false;
    for (const n of nodes) attachSubtree(n, target, this.doc.style);
    if (select) {
      this.select(null);
      nodes.forEach((n, i) => this.select(n, i === 0 ? "replace" : "add"));
    }
    this.render();
    if (!select) this.ensureVisible(nodes[nodes.length - 1]);
    this.notify();
    return true;
  }
  // ---------- 节点 ⇄ 笔记 ----------
  /** 已链接：弹菜单（打开 / 取消链接）；未链接：挑一篇笔记或新建，把标签变成 [[笔记|原文]] */
  async linkSelectedToNote() {
    const node = this.primary;
    if (!node || !this.opts.editable || this.linkMenu || this.linking) return;
    const link2 = wikilinkOf(node.text);
    if (link2) {
      const anchor = this.nodebar?.querySelector('.mm-tool[data-tool="link"]') ?? this.els.get(node.id);
      if (!anchor) return;
      this.linkMenu = this.buildMenu(
        [
          { label: t("menu.openLink", { target: link2.target }), run: () => this.opts.host?.openLink?.(link2.target, true, new MouseEvent("click")) },
          { label: t("menu.unlink"), run: () => this.unlinkNote(node) }
        ],
        anchor,
        () => {
          this.linkMenu?.remove();
          this.linkMenu = null;
        }
      );
      return;
    }
    const suggested = plainText(node.text).replace(/[\\/:*?"<>|#^[\]]/g, " ").trim() || t("canvas.untitled");
    this.linking = true;
    let name;
    try {
      name = await this.opts.host?.pickNote?.(suggested);
    } finally {
      this.linking = false;
    }
    if (!name) return;
    this.applyNoteLink(node, name);
  }
  applyNoteLink(node, basename) {
    const text = plainText(node.text).trim();
    node.text = !text || text === basename ? `[[${basename}]]` : `[[${basename}|${text}]]`;
    this.select(node);
    this.render();
    this.notify();
  }
  unlinkNote(node) {
    const link2 = wikilinkOf(node.text);
    if (!link2) return;
    node.text = link2.alias ?? link2.target;
    this.select(node);
    this.render();
    this.notify();
  }
  cancelTouchPress() {
    if (!this.touchPress) return;
    window.clearTimeout(this.touchPress.timer);
    this.touchPress = null;
  }
  // ---------- 右键菜单 ----------
  showContextMenu(entries, ev) {
    this.el.classList.add("is-menu-open");
    const doc = this.el.ownerDocument;
    let pressed = false;
    const onDown = () => pressed = true;
    const onUp = () => pressed = false;
    doc.addEventListener("pointerdown", onDown, true);
    doc.addEventListener("pointerup", onUp, true);
    const reveal = () => this.el.classList.remove("is-menu-open");
    const onClose = () => {
      doc.removeEventListener("pointerdown", onDown, true);
      doc.removeEventListener("pointerup", onUp, true);
      if (!pressed) return reveal();
      const fallback = window.setTimeout(reveal, 1500);
      doc.addEventListener(
        "pointerup",
        () => {
          window.clearTimeout(fallback);
          this.el.win.requestAnimationFrame(reveal);
        },
        { once: true }
      );
    };
    if (this.opts.host?.showMenu) {
      this.opts.host.showMenu(entries, ev, onClose);
      return;
    }
    const items = flattenMenu(entries).filter((e) => !e.separator && e.title && !e.disabled).map((e) => ({ label: e.title, active: e.checked, run: () => e.run?.() }));
    const host = this.el.getBoundingClientRect();
    this.contextMenu?.remove();
    this.contextMenu = this.buildMenu(items, null, () => {
      this.contextMenu?.remove();
      this.contextMenu = null;
      onClose();
    }, { x: ev.clientX - host.left, y: ev.clientY - host.top });
  }
  /** 空白处的右键菜单；落在外框里就是外框自己的菜单（加 / 改标题、移除） */
  showBackgroundMenu(ev) {
    const box = this.opts.editable ? this.boxAt(ev.clientX, ev.clientY) : null;
    if (box && this.editingBox !== box) {
      this.showContextMenu(this.boxMenuEntries(box), ev);
      return;
    }
    this.showContextMenu(this.backgroundMenuEntries(this.toWorld(ev.clientX, ev.clientY)), ev);
  }
  /**
   * 节点右键菜单。常用的留在第一层，成组的（插入、折叠展开、外框、概要）和低频的（更多）收进二级菜单，
   * 第一层固定二十项左右，矮窗口也放得下。Obsidian 拿不到二级菜单时由 host 平铺开
   */
  nodeMenuEntries(node) {
    const editable = this.opts.editable;
    const link2 = wikilinkOf(node.text);
    const sep = { separator: true };
    const entries = [];
    const topic = isSummaryTopic(node);
    if (editable) {
      entries.push(
        { title: `${t("menu.edit")}  F2`, icon: "pencil", run: () => this.startEdit(node) },
        { title: `${t("menu.addChild")}  Tab`, icon: "corner-down-right", run: () => this.addChildToSelected() },
        { title: `${t("menu.addSibling")}  ${sc("Enter")}`, icon: "list-plus", disabled: !node.parent || topic, run: () => this.addSiblingToSelected(false) },
        {
          title: t("menu.insertGroup"),
          icon: "between-horizontal-start",
          submenu: [
            { title: `${t("menu.insertBefore")}  ${sc("Shift", "Enter")}`, icon: "list-start", disabled: !node.parent || topic, run: () => this.addSiblingToSelected(true) },
            { title: `${t("menu.insertParent")}  ${sc("Mod", "Enter")}`, icon: "corner-left-up", disabled: !node.parent || topic, run: () => this.insertParentForSelected() },
            // 节点里的表格：没有就插入一张，备注里有表就放进节点（第一层菜单放不下了，归到「插入」里）
            ...this.nodeTable(node) ? [] : [this.tableMenuEntry(node)]
          ]
        },
        sep
      );
    }
    const leaf = !node.children.length;
    if (!leaf) {
      entries.push(
        { title: `${t("menu.expandBranch")}  0`, icon: "chevrons-up-down", run: () => this.setFoldLevel(null, node) },
        { title: `${t("menu.collapseBranch")}  ${sc("Shift", "0")}`, icon: "chevrons-down-up", run: () => this.collapseBranch(node) }
      );
    }
    entries.push(
      {
        title: t("menu.foldGroup"),
        icon: node.folded ? "chevron-down" : "chevron-right",
        submenu: [
          { title: `${node.folded ? t("menu.expand") : t("menu.collapse")}  /`, icon: node.folded ? "chevron-down" : "chevron-right", disabled: leaf, run: () => this.toggleFold(node) },
          { title: `${t("menu.expandLevel")}  =`, icon: "chevron-down", disabled: leaf, run: () => this.stepFoldLevel(node, 1) },
          { title: `${t("menu.collapseLevel")}  -`, icon: "chevron-up", disabled: leaf, run: () => this.stepFoldLevel(node, -1) },
          // 和数字键一样从这个节点往下算：1 = 只露出下一级
          { title: `${t("menu.expandNextLevel")}  1`, icon: "chevron-down", disabled: leaf, run: () => this.setFoldLevel(1, node) },
          sep,
          this.focusRoot === node ? { title: t("menu.exitFocus"), icon: "minimize", run: () => this.exitFocus() } : { title: t("menu.focusBranch"), icon: "focus", disabled: leaf, run: () => this.focusOn(node) },
          { title: `${t("menu.fitBranch")}  ${sc("Mod", "Shift", "0")}`, icon: "scan", run: () => this.fitBranch(node) }
        ]
      },
      sep
    );
    if (editable) {
      if (link2) {
        entries.push(
          { title: t("menu.openLink", { target: link2.target }), icon: "file-text", run: () => this.opts.host?.openLink?.(link2.target, true, new MouseEvent("click")) },
          { title: t("menu.unlink"), icon: "unlink", run: () => this.unlinkNote(node) }
        );
      } else if (this.opts.host?.pickNote) {
        entries.push({ title: `${t("menu.linkNote")}  ${sc("Mod")}K`, icon: "link", run: () => void this.linkSelectedToNote() });
      }
      entries.push(
        { title: node.note ? t("menu.editNote") : t("menu.addNote"), icon: "sticky-note", run: () => this.toggleNotePopover(node, true) }
      );
      if (this.noteShown(node)) entries.push({ title: t("menu.deleteNote"), icon: "trash-2", run: () => this.deleteNote(node) });
      entries.push(
        { title: node.callout ? t("menu.editCallout") : t("menu.addCallout"), icon: "message-square", run: () => this.editCallout(node) },
        { title: t("menu.addRel"), icon: "spline", run: () => this.startRel(node) },
        { title: t("menu.markers"), icon: "star", run: () => this.toggleMarkerPicker(true) },
        { title: t("menu.task"), icon: "check-square", checked: /^\[( |x|X)\]\s/.test(splitMarkers(node.text).rest), run: () => this.toggleTaskOnSelected() }
      );
      if (node.width) entries.push({ title: t("menu.resetWidth"), icon: "move-horizontal", run: () => this.resetWidth(node) });
      const box = this.boxOf(node);
      if (box) entries.push({ title: t("menu.boxGroup"), icon: "square-dashed", submenu: this.boxMenuEntries(box) });
      else entries.push({ title: t("menu.addBox"), icon: "square-dashed", disabled: !node.parent || this.isFloating(node) || topic, run: () => this.addBoxToSelected() });
      const summary = topic ? node.topicOf : this.summaryOf(node);
      if (summary) entries.push({ title: t("menu.summaryGroup"), icon: "brackets", submenu: this.summaryMenuEntries(summary) });
      else entries.push({ title: t("menu.addSummary"), icon: "brackets", disabled: !node.parent || this.isFloating(node), run: () => this.addSummaryToSelected() });
      entries.push(sep);
    }
    entries.push({ title: t("menu.copy"), icon: "copy", run: () => this.copySelection() });
    const img = this.els.get(node.id)?.querySelector(".mm-label img.mm-img");
    if (img) entries.push({ title: t("menu.copyImage"), icon: "image", run: () => void this.copyImage(img) });
    if (editable) {
      entries.push(
        { title: t("menu.cut"), icon: "scissors", run: () => this.cutSelection() },
        { title: t("menu.pasteChild"), icon: "clipboard-paste", run: () => void this.pasteFromClipboard() }
      );
    }
    entries.push(sep);
    const more = [];
    if (editable) {
      const parent = node.parent;
      const canHeading = !!parent && parent.kind === "heading" && parent.level + 1 <= 6;
      more.push(
        { title: t("menu.toHeading"), icon: "heading", disabled: !parent || topic || node.kind === "heading" || !canHeading, run: () => this.convertLevel(node, "heading") },
        { title: t("menu.toList"), icon: "list", disabled: !parent || topic || node.kind === "list" || !!this.doc?.style.headingsOnly, run: () => this.convertLevel(node, "list") }
      );
      more.push({ title: t("menu.splitByPunctuation"), icon: "split", disabled: !this.splittable(node).length, run: () => this.splitIntoChildren(node) });
      if (node.parent && !topic) {
        more.push(
          node.hidden ? { title: t("menu.unhideNode"), icon: "eye", run: () => this.unhideSelected() } : { title: t("menu.hideNode"), icon: "eye-off", run: () => this.hideSelected() }
        );
      }
      if (this.isFloating(node)) more.push({ title: t("menu.attachFloat"), icon: "link", run: () => this.attachFloat(node) });
      else if (node.parent && !topic && this.canFloat()) more.push({ title: t("menu.toFloat"), icon: "square-dashed-mouse-pointer", run: () => this.convertToFloat(node) });
      more.push(sep);
    }
    if (editable && this.nodeTable(node)) {
      more.push(
        { title: t("menu.tableToNote"), icon: "sticky-note", run: () => this.setTableInNode(node, false) },
        { title: t("menu.deleteTable"), icon: "trash-2", run: () => this.deleteNodeTable(node) },
        sep
      );
    }
    more.push({ title: t("menu.copyNodeLink"), icon: "link-2", disabled: !this.opts.host?.fileBasename, run: () => void this.copyNodeLink(node) });
    if (this.opts.onRevealInMarkdown) more.push({ title: t("menu.revealInMarkdown"), icon: "file-search", run: () => this.opts.onRevealInMarkdown?.() });
    entries.push({ title: t("menu.more"), icon: "more-horizontal", submenu: more });
    if (editable && node.parent) {
      entries.push(sep, { title: `${t("menu.delete")}  ${isApple() ? "\u232B" : "Delete"}`, icon: "trash", run: () => this.deleteSelected() });
      if (node.children.length && !topic) entries.push({ title: `${t("menu.deleteOnly")}  ${sc("Mod", isApple() ? "\u232B" : "Backspace")}`, icon: "eraser", run: () => this.deleteOnlySelected() });
    }
    return entries;
  }
  backgroundMenuEntries(at) {
    const entries = [];
    if (this.opts.editable) {
      if (at && this.canFloat()) entries.push({ title: t("menu.newFloat"), icon: "square-plus", run: () => this.createFloatAt(at) });
      entries.push({ title: t("menu.paste"), icon: "clipboard-paste", run: () => void this.pasteFromClipboard() }, { separator: true });
    }
    entries.push(
      { title: t("canvas.expandAll"), icon: "chevrons-down-up", run: () => this.setFoldLevel(null) },
      { title: t("canvas.mainTopicsOnly"), icon: "chevrons-up-down", run: () => this.setFoldLevel(1) },
      { title: t("menu.fit"), icon: "maximize", run: () => this.fit() }
    );
    if (this.focusRoot) entries.push({ separator: true }, { title: t("menu.exitFocus"), icon: "minimize", run: () => this.exitFocus() });
    const side = this.opts.onSideBySide;
    if (side) entries.push({ separator: true }, { title: t("command.openPreview"), icon: "columns-2", run: () => side() });
    return entries;
  }
  convertLevel(node, kind) {
    if (!this.doc || !this.opts.editable || isSummaryTopic(node)) return;
    if (!convertLevelKind(node, kind, this.doc.style)) {
      this.opts.host?.notice?.(t("notice.cannotHeading"));
      return;
    }
    this.render();
    this.notify();
  }
  toggleTaskOnSelected() {
    if (!this.opts.editable || !this.selected.size) return;
    const primaryHas = this.primary ? /^\[( |x|X)\]\s/.test(splitMarkers(this.primary.text).rest) : false;
    for (const n of this.selected) {
      const has = /^\[( |x|X)\]\s/.test(splitMarkers(n.text).rest);
      if (has === primaryHas) n.text = toggleTask(n.text, "add-remove");
    }
    this.render();
    this.notify();
  }
  /** 选中节点整体加粗/斜体：包一层或去掉一层 */
  // ---------- 局部格式 ----------
  /**
   * 粗体、斜体、高亮、文字颜色、荧光笔。编辑中作用于选中的那段文字（没选就是整段）；
   * 不在编辑就作用于每个选中节点的整段文字（开头的标记和任务框不动）
   */
  formatText(fmt2) {
    if (!this.opts.editable) return;
    if (this.editing) {
      this.formatEditing(fmt2);
      return;
    }
    if (!this.selected.size) return;
    let changed = false;
    for (const n of this.selected) {
      const editable = toEditableText(n.text);
      const { rest } = splitMarkers(n.text);
      const task = /^\[( |x|X)\]\s+/.exec(rest)?.[0].length ?? 0;
      const start = editable.length - toEditableText(rest).length + task;
      if (start >= editable.length) continue;
      const next = fromEditableText(applyInlineFormat(editable, start, editable.length, fmt2).text);
      if (next !== n.text) {
        n.text = next;
        changed = true;
      }
    }
    if (!changed) return;
    this.render();
    this.notify();
  }
  /** 用设置里第 index 个常用颜色上色；没有这一个就不动 */
  formatColor(kind, index) {
    const color = (kind === "color" ? this.opts.textColors?.() : this.opts.highlightColors?.())?.[index];
    if (color) this.formatText(highlightFormat(kind, color));
  }
  formatEditing(fmt2) {
    const ed = this.nodeEditor;
    if (!ed) return;
    const raw = ed.selection;
    const { from, to } = ed.visibleSelection;
    if (raw.from !== raw.to && from === to) return;
    const r3 = applyInlineFormat(ed.text, from, to, fmt2);
    if (r3.text !== ed.text) ed.setText(r3.text, r3.start, r3.end);
  }
  /** 编辑中选中一段文字时浮在它上面的格式栏（设置里打开才有） */
  updateFormatBar() {
    const ed = this.nodeEditor;
    const rect = ed && this.opts.formatBar?.() ? ed.selectionRect() : null;
    if (!ed || !rect) {
      this.formatBar?.remove();
      this.formatBar = null;
      return;
    }
    if (!this.formatBar) this.formatBar = this.buildFormatBar();
    const bar = this.formatBar;
    const host = this.el.getBoundingClientRect();
    const nodeRect = (ed.host.closest(".gg-mm-node") ?? ed.host).getBoundingClientRect();
    const w = bar.offsetWidth;
    const h = bar.offsetHeight;
    const left = Math.max(4, Math.min(host.width - w - 4, rect.left + rect.width / 2 - host.left - w / 2));
    const above = Math.min(rect.top, nodeRect.top) - host.top - h - 6;
    const top = above >= 4 ? above : Math.max(rect.bottom, nodeRect.bottom) - host.top + 6;
    bar.style.left = `${Math.round(left)}px`;
    bar.style.top = `${Math.round(top)}px`;
  }
  buildFormatBar() {
    const bar = createDiv({ cls: "mm-format-bar" });
    bar.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    bar.addEventListener("mousedown", (ev) => ev.preventDefault());
    const btn = (cls, title, fmt2, fill) => {
      const b = createEl("button", { cls: `mm-format-btn ${cls}` });
      b.type = "button";
      b.setAttribute("aria-label", title);
      this.tip(b, title);
      fill?.(b);
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.formatText(fmt2);
      });
      bar.append(b);
      return b;
    };
    btn("is-bold", t("format.bold"), { kind: "bold" }, (b) => b.textContent = "B");
    btn("is-italic", t("format.italic"), { kind: "italic" }, (b) => b.textContent = "I");
    btn("is-highlight", t("format.highlight"), { kind: "highlight" }, (b) => b.append(icon("highlighter")));
    const sep = () => bar.append(createSpan({ cls: "mm-format-sep" }));
    const colors = this.opts.textColors?.() ?? [];
    if (colors.length) sep();
    for (const c of colors)
      btn("is-color", t("format.textColor", { color: c }), { kind: "color", color: c }, (b) => {
        b.textContent = "A";
        b.style.color = c;
      });
    const bgs = this.opts.highlightColors?.() ?? [];
    if (bgs.length) sep();
    for (const c of bgs)
      btn("is-bg", t("format.highlightColor", { color: c }), highlightFormat("bg", c), (b) => {
        b.textContent = "A";
        const hl = highlightOf(c);
        if (hl) b.dataset.highlight = hl;
        else b.style.background = c;
      });
    sep();
    btn("is-clear", t("format.clear"), { kind: "clear" }, (b) => b.append(icon("eraser")));
    this.el.append(bar);
    return bar;
  }
  // ---------- 标记选择器 ----------
  toggleMarkerPicker(force) {
    if (this.markerPicker && !force) {
      this.closeMarkerPicker();
      return;
    }
    this.closeMarkerPicker();
    const node = this.primary;
    if (!node || !this.opts.editable) return;
    const picker = createDiv();
    picker.className = "mm-menu mm-marker-picker";
    picker.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    const refresh = () => {
      const current2 = new Set(this.primary ? splitMarkers(this.primary.text).markers : []);
      picker.querySelectorAll(".mm-marker-btn").forEach((b) => b.classList.toggle("is-active", current2.has(b.dataset.emoji ?? "")));
    };
    for (const group of MARKER_GROUPS) {
      const row = createDiv();
      row.className = "mm-marker-row";
      const label = createSpan();
      label.className = "mm-marker-label";
      label.textContent = group.name;
      row.append(label);
      for (const emoji of group.emojis) {
        const b = createEl("button");
        b.type = "button";
        b.className = "mm-marker-btn";
        b.dataset.emoji = emoji;
        b.textContent = emoji;
        if (emoji === ANSWER_MARKER) this.tip(b, t("marker.answerTip"));
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          for (const n of this.selected) n.text = toggleMarker(n.text, emoji);
          this.closeMarkerPicker();
          this.render();
          this.notify();
        });
        row.append(b);
      }
      picker.append(row);
    }
    const clear = createEl("button");
    clear.type = "button";
    clear.className = "mm-menu-item";
    clear.textContent = t("canvas.clearMarkers");
    clear.addEventListener("click", (ev) => {
      ev.stopPropagation();
      for (const n of this.selected) n.text = splitMarkers(n.text).rest;
      this.closeMarkerPicker();
      this.render();
      this.notify();
    });
    picker.append(clear);
    this.el.append(picker);
    refresh();
    const anchor = this.nodebar?.querySelector('.mm-tool[data-tool="marker"]') ?? this.els.get(node.id) ?? this.el;
    const host = this.el.getBoundingClientRect();
    const r3 = anchor.getBoundingClientRect();
    picker.style.left = `${Math.max(4, Math.min(r3.left - host.left + r3.width / 2 - picker.offsetWidth / 2, host.width - picker.offsetWidth - 4))}px`;
    let top = r3.top - host.top - picker.offsetHeight - 6;
    if (top < 4) top = r3.bottom - host.top + 6;
    picker.style.top = `${top}px`;
    this.markerPicker = picker;
    this.markerPickerCleanup = this.dismissOnOutside(picker, () => this.closeMarkerPicker());
  }
  closeMarkerPicker() {
    this.markerPickerCleanup?.();
    this.markerPickerCleanup = null;
    const refocus = !!this.markerPicker?.contains(this.el.ownerDocument.activeElement);
    this.markerPicker?.remove();
    this.markerPicker = null;
    if (refocus) this.el.focus({ preventScroll: true });
  }
  // ---------- 聚焦分支 ----------
  focusOn(node) {
    if (!this.doc || node === this.doc.root) {
      this.exitFocus();
      return;
    }
    if (this.editing) this.commitEdit();
    this.focusRoot = node;
    this.hasView = false;
    this.refitOnly = true;
    this.select(node);
    this.render();
  }
  exitFocus(rerender = true) {
    if (!this.focusRoot) return;
    this.focusRoot = null;
    this.hasView = false;
    this.refitOnly = true;
    if (rerender) this.render();
  }
  getFocus() {
    return this.focusRoot;
  }
  renderCrumbs() {
    this.crumbs?.remove();
    this.crumbs = null;
    if (!this.focusRoot) return;
    const bar = createDiv();
    bar.className = "mm-crumbs";
    bar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    const chain = [];
    for (let n = this.focusRoot; n; n = n.parent) chain.unshift(n);
    chain.forEach((n, i) => {
      if (i > 0) {
        const sepEl = createSpan();
        sepEl.className = "mm-crumb-sep";
        sepEl.textContent = "\u203A";
        bar.append(sepEl);
      }
      const b = createEl("button");
      b.type = "button";
      b.className = "mm-crumb" + (i === chain.length - 1 ? " is-current" : "");
      b.textContent = i === 0 ? t("canvas.wholeMap") : plainText(n.text) || t("canvas.emptyNode");
      b.addEventListener("click", () => i === 0 ? this.exitFocus() : this.focusOn(n));
      bar.append(b);
    });
    this.el.append(bar);
    this.crumbs = bar;
  }
  // ---------- 拖入与图片粘贴 ----------
  async handleDrop(ev, target) {
    if (!this.doc) return;
    const vaultFiles = this.opts.host?.getDraggedFiles?.() ?? null;
    const created = [];
    if (vaultFiles?.length) {
      for (const f of vaultFiles) {
        const n = addChild(target, this.doc.style, f.isImage ? `![[${f.linktext}]]` : `[[${f.linktext}]]`);
        created.push(n);
      }
    } else {
      const files = [...ev.dataTransfer?.files ?? []].filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        await this.insertImageFiles(files, target);
        return;
      }
      const text = ev.dataTransfer?.getData("text/plain")?.trim();
      if (!text) return;
      const n = addChild(target, this.doc.style, /^https?:\/\//.test(text) ? `[${text.replace(/^https?:\/\//, "").slice(0, 40)}](${text})` : text);
      created.push(n);
    }
    if (!created.length) return;
    if (target.folded) target.folded = false;
    this.select(null);
    created.forEach((n, i) => this.select(n, i === 0 ? "replace" : "add"));
    this.render();
    this.notify();
  }
  /** 图片文件存成附件，返回嵌入用的链接文本；失败给提示、返回 null */
  async saveImageFile(f) {
    const save = this.opts.host?.saveBinary;
    if (!save) {
      this.opts.host?.notice?.(t("notice.saveImageUnsupported"));
      return null;
    }
    try {
      const ext = (f.type.split("/")[1] || "png").replace("jpeg", "jpg");
      const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:T]/g, "").slice(0, 14);
      const name = f.name && f.name !== "image.png" ? f.name : `Pasted image ${stamp}.${ext}`;
      return await save(name, await f.arrayBuffer());
    } catch (e) {
      this.opts.host?.notice?.(t("notice.saveImageFailed", { error: e.message }));
      return null;
    }
  }
  /** 图片存成附件，追加到节点备注的末尾；正在编辑这个节点的文字时不打断，提交时备注图标一起出来 */
  async addImagesToNote(node, files) {
    const links = [];
    for (const f of files) {
      const link2 = await this.saveImageFile(f);
      if (link2) links.push(`![[${link2}]]`);
    }
    if (!links.length) return;
    node.note = normalizeNote([unescapeNote(node.note), ...links].filter(Boolean).join("\n"), node.kind === "list");
    this.opts.host?.notice?.(t("notice.imageAddedToNote"));
    if (this.editing !== node) this.render();
    this.notify();
  }
  /** 把图片文件存成附件并作为子节点插入 */
  async insertImageFiles(files, target) {
    if (!this.doc || !target) return;
    if (!this.opts.host?.saveBinary) {
      this.opts.host?.notice?.(t("notice.saveImageUnsupported"));
      return;
    }
    const created = [];
    for (const f of files) {
      try {
        const link2 = await this.saveImageFile(f);
        if (!link2) continue;
        created.push(addChild(target, this.doc.style, `![[${link2}]]`));
      } catch (e) {
        this.opts.host?.notice?.(t("notice.saveImageFailed", { error: e.message }));
      }
    }
    if (!created.length) return;
    if (target.folded) target.folded = false;
    this.select(null);
    created.forEach((n, i) => this.select(n, i === 0 ? "replace" : "add"));
    this.render();
    this.notify();
    const active = this.el.ownerDocument.activeElement;
    if (!active || active === this.el.ownerDocument.body || this.el.contains(active)) this.el.focus({ preventScroll: true });
  }
  // ---------- 复制节点链接 ----------
  async copyNodeLink(node) {
    const base = this.opts.host?.fileBasename?.();
    if (!base) return;
    let link2;
    if (!node.parent) link2 = `[[${base}]]`;
    else if (node.kind === "heading") link2 = `[[${base}#${plainText(node.text).replace(/[#|[\]]/g, " ").trim()}]]`;
    else {
      if (!node.blockId) {
        if (!this.opts.editable) {
          this.opts.host?.notice?.(t("notice.noBlockId"));
          return;
        }
        node.blockId = newBlockId();
        this.notify();
      }
      link2 = `[[${base}#^${node.blockId}]]`;
    }
    try {
      await navigator.clipboard.writeText(link2);
      this.opts.host?.notice?.(t("notice.copied", { link: link2 }));
    } catch {
      this.opts.host?.notice?.(t("notice.copyFailed"));
    }
  }
  /** 把节点里的图片以 PNG 放进剪贴板：剪贴板只认 PNG，其他格式先画到 canvas 上转一下 */
  async copyImage(img) {
    try {
      const blob = await new Promise((resolve2, reject) => {
        const src = new Image();
        src.crossOrigin = "anonymous";
        src.onload = () => {
          const c = createEl("canvas");
          c.width = src.naturalWidth;
          c.height = src.naturalHeight;
          c.getContext("2d")?.drawImage(src, 0, 0);
          c.toBlob((b) => b ? resolve2(b) : reject(new Error("toBlob")), "image/png");
        };
        src.onerror = () => reject(new Error("load"));
        src.src = img.currentSrc || img.src;
      });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      this.opts.host?.notice?.(t("notice.imageCopied"));
    } catch {
      this.opts.host?.notice?.(t("notice.copyFailed"));
    }
  }
  // ---------- 图片缩放手柄 ----------
  /** 选中含图片的节点时，在图片右下角放一个拖拽手柄 */
  /**
   * 节点右边缘的宽度手柄：一条铺满右边、平时透明的窄条，拖动改宽（文字跟着换行），双击见 toggleWidth。
   * 选中的节点一直有；设置里打开「悬停调宽度」后，鼠标指着的节点也有，不用先选中，竖条（选中的也一样）指到边上才显示。图片/视频节点有自己的手柄
   */
  updateWidthHandle() {
    if (this.widthResize) return;
    const target = this.widthHandleTarget();
    const el = target ? this.els.get(target.id) : void 0;
    const usable = target && el && !el.querySelector("img.mm-img, iframe.mm-frame") ? target : null;
    const hover = !!usable && !!this.opts.widthHandleOnHover?.();
    const kept = this.widthHandle;
    if (usable && kept && kept.parentElement === el && this.widthHandleNode === usable) {
      kept.classList.toggle("is-hover", hover);
      return;
    }
    this.widthHandle?.remove();
    this.widthHandle = null;
    this.widthHandleNode = null;
    if (!usable || !el) return;
    const node = usable;
    const dir = el.dataset.side === "left" ? -1 : 1;
    const handle = createDiv();
    handle.className = "mm-width-handle" + (dir < 0 ? " is-left" : "") + (hover ? " is-hover" : "");
    this.tip(handle, t("canvas.resizeWidth"), "fixed", dir < 0 ? "left" : "right");
    el.append(handle);
    handle.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      ev.stopPropagation();
      ev.preventDefault();
      this.widthResize = { node, el, startWorldX: this.toWorld(ev.clientX, ev.clientY).x, startW: el.offsetWidth, dir };
      try {
        handle.setPointerCapture(ev.pointerId);
      } catch {
      }
    });
    const apply = (clientX, clientY) => {
      const r3 = this.widthResize;
      if (!r3) return;
      const dx = this.toWorld(clientX, clientY).x - r3.startWorldX;
      const w = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, r3.startW + r3.dir * dx));
      r3.el.classList.add("has-width");
      r3.el.style.width = `${Math.round(w)}px`;
      this.reflow(r3.node);
      this.positionNodebar();
    };
    handle.addEventListener("pointermove", (ev) => {
      if (!this.widthResize) return;
      ev.stopPropagation();
      apply(ev.clientX, ev.clientY);
      const { clientX, clientY } = ev;
      this.updateAutoScroll(clientX, clientY, () => apply(clientX, clientY));
    });
    const finish = (ev) => {
      const r3 = this.widthResize;
      if (!r3) return;
      ev.stopPropagation();
      this.stopAutoScroll();
      this.widthResize = null;
      const w = Math.round(r3.el.offsetWidth);
      if (w === r3.startW) return;
      r3.node.width = w;
      this.render();
      this.notify();
    };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("click", (ev) => ev.stopPropagation());
    handle.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      this.toggleWidth(node);
    });
    this.widthHandle = handle;
    this.widthHandleNode = node;
  }
  /** 谁该有宽度手柄：悬停打开时是鼠标指着的节点，否则（或没指着）是唯一选中的节点；编辑、拖动中都没有 */
  widthHandleTarget() {
    if (!this.opts.editable || this.editing || this.drag) return null;
    const hovered = this.hoverNode;
    if (hovered && this.opts.widthHandleOnHover?.() && this.els.has(hovered.id)) return hovered;
    return this.primary && this.selected.size === 1 ? this.primary : null;
  }
  /** 鼠标指着的节点变了：悬停调宽度打开时把手柄挪过去 */
  setHoverNode(node) {
    this.hoverNode = node;
    if (this.opts.widthHandleOnHover?.()) this.updateWidthHandle();
  }
  /**
   * 双击宽度手柄：设过宽度的恢复自动宽度；自动宽度、文字折了行的拉成一行（最宽 NODE_MAX_WIDTH），
   * 已经是一行的不动
   */
  toggleWidth(node) {
    if (!this.opts.editable) return;
    if (node.width) {
      this.resetWidth(node);
      return;
    }
    const el = this.els.get(node.id);
    if (!el) return;
    const now = el.offsetWidth;
    el.classList.add("has-width");
    const one = Math.ceil(el.getBoundingClientRect().width / this.k);
    el.classList.remove("has-width");
    if (one <= now + 1) return;
    node.width = Math.max(NODE_MIN_WIDTH, Math.min(NODE_MAX_WIDTH, one));
    this.render();
    this.notify();
  }
  /** 右键的是选中的节点之一时就是选中的这几个，否则只有它；只留下文字能拆出两段以上的 */
  splittable(node) {
    const nodes = this.selected.has(node) ? [...this.selected] : [node];
    return nodes.flatMap((n) => {
      const parts = splitByPunctuation(splitMarkers(n.text).rest.replace(/^\[( |x|X)\]\s+/, ""));
      return parts ? [{ node: n, parts }] : [];
    });
  }
  /** 按标点把节点文字拆成几段，每段一个子节点，接在已有的子节点后面；节点自己的文字不动 */
  splitIntoChildren(node) {
    if (!this.opts.editable || !this.doc) return;
    const list = this.splittable(node);
    if (!list.length) return;
    for (const { node: n, parts } of list) {
      n.folded = false;
      for (const p of parts) addChild(n, this.doc.style, p);
    }
    this.render();
    this.notify();
  }
  /** 删掉备注：右键的是选中的节点之一时，选中的几个一起删 */
  deleteNote(node) {
    if (!this.opts.editable) return;
    const targets = (this.selected.has(node) ? [...this.selected] : [node]).filter((n) => this.noteShown(n));
    if (!targets.length) return;
    this.closePopover();
    for (const n of targets) n.note = this.nodeTable(n) ? noteOnlyTable(n.note) : "";
    this.render();
    this.notify();
  }
  resetWidth(node) {
    if (!this.opts.editable || !node.width) return;
    node.width = void 0;
    this.render();
    this.notify();
  }
  updateImageHandle() {
    this.updateWidthHandle();
    if (this.imgResize) return;
    this.imgHandle?.remove();
    this.imgHandle = null;
    if (!this.opts.editable || !this.primary || this.editing) return;
    const el = this.els.get(this.primary.id);
    const iframe = el?.querySelector("iframe.mm-frame");
    const img = iframe ? null : el?.querySelector("img.mm-img");
    const box = iframe ?? img;
    if (!el || !box || img && !img.complete) return;
    const frame2 = !!iframe;
    const handle = createDiv();
    handle.className = "mm-img-handle";
    this.tip(
      handle,
      frame2 ? t("canvas.resizeFrame") : t("canvas.resizeImage"),
      "fixed",
      "right"
    );
    el.append(handle);
    this.placeImageHandle(handle, box);
    const node = this.primary;
    handle.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      this.imgResize = {
        node,
        box,
        frame: frame2,
        startX: ev.clientX,
        startY: ev.clientY,
        startW: box.clientWidth,
        startH: box.clientHeight,
        handle
      };
      try {
        handle.setPointerCapture(ev.pointerId);
      } catch {
      }
    });
    handle.addEventListener("pointermove", (ev) => {
      const r3 = this.imgResize;
      if (!r3) return;
      ev.stopPropagation();
      const dx = (ev.clientX - r3.startX) / this.k;
      const dy = (ev.clientY - r3.startY) / this.k;
      if (r3.frame) {
        const w = Math.max(FRAME_MIN, Math.min(FRAME_MAX, r3.startW + dx));
        const h = ev.shiftKey ? Math.max(FRAME_MIN, Math.min(FRAME_MAX, r3.startH + dy)) : Math.max(FRAME_MIN, Math.min(FRAME_MAX, w * r3.startH / r3.startW));
        r3.box.style.width = `${Math.round(w)}px`;
        r3.box.style.height = `${Math.round(h)}px`;
      } else {
        const w = Math.max(IMAGE_MIN_WIDTH, Math.min(IMAGE_MAX_WIDTH, r3.startW + dx));
        r3.box.classList.add("has-size");
        r3.box.style.width = `${Math.round(w)}px`;
      }
      this.reflow();
      this.placeImageHandle(r3.handle, r3.box);
    });
    const finish = (ev) => {
      const r3 = this.imgResize;
      if (!r3) return;
      ev.stopPropagation();
      this.imgResize = null;
      const w = Math.round(r3.box.clientWidth);
      const h = Math.round(r3.box.clientHeight);
      if (w === r3.startW && h === r3.startH) return;
      if (r3.frame) {
        r3.node.text = setFrameSize(r3.node.text, { w, h });
        this.notify();
        return;
      }
      r3.node.text = setImageWidth(r3.node.text, w);
      this.render();
      this.notify();
    };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      if (frame2) {
        node.text = setFrameSize(node.text, null);
        box.style.width = `${FRAME_DEFAULT_W}px`;
        box.style.height = `${FRAME_DEFAULT_H}px`;
        this.reflow();
        this.placeImageHandle(handle, box);
        this.notify();
        return;
      }
      node.text = setImageWidth(node.text, null);
      this.render();
      this.notify();
    });
    this.imgHandle = handle;
  }
  /** 放开某个节点的播放器挡板。只改 class，不重渲染 —— 重建标签会让 iframe 重新加载 */
  setLiveFrame(id) {
    if (this.liveFrame === id) return;
    const prev = this.liveFrame ? this.els.get(this.liveFrame) : null;
    prev?.classList.remove("is-frame-live");
    this.liveFrame = id;
    if (id) this.els.get(id)?.classList.add("is-frame-live");
  }
  placeImageHandle(handle, box) {
    let left = box.offsetWidth;
    let top = box.offsetHeight;
    for (let n = box; n && !n.classList.contains("gg-mm-node"); n = n.offsetParent) {
      left += n.offsetLeft;
      top += n.offsetTop;
    }
    handle.style.left = `${left - 7}px`;
    handle.style.top = `${top - 7}px`;
  }
  // ---------- 节点里的表格 ----------
  /** 节点框里画的那张表：有 %%table%% 且备注里真有表格 */
  nodeTable(node) {
    return node.table ? noteTable(node.note)?.table ?? null : null;
  }
  /** 备注图标、展开的备注、备注弹窗看的部分：节点框里画了表格时去掉那张表；没有就是空串 */
  noteShown(node) {
    if (!node.note) return "";
    return this.nodeTable(node) ? noteRest(node.note) : node.note;
  }
  /** 在节点里（标题下面）挂一张表格编辑器 */
  mountTable(node, el, table) {
    const wrap2 = el.createDiv({ cls: "mm-node-table" });
    const editable = this.opts.editable && !this.recite;
    for (const type of ["keydown", "keyup", "keypress", "beforeinput", "input", "paste", "copy", "cut", "dblclick", "contextmenu", "click", "compositionstart", "compositionupdate", "compositionend"]) {
      wrap2.addEventListener(type, (ev) => ev.stopPropagation());
    }
    wrap2.addEventListener(
      "pointerdown",
      () => {
        if (!editable) return;
        this.cancelTapCenter();
        if (this.editing) this.commitEdit();
        this.closePopover();
        if (!(this.selected.size === 1 && this.selected.has(node))) this.select(node, "replace");
        this.positionNodebar();
      },
      true
    );
    wrap2.addEventListener("pointerdown", (ev) => {
      if (editable) ev.stopPropagation();
    });
    const host = this.opts.host;
    const tableHost = {
      renderMarkdown: host?.renderNote ? (cell, md) => host.renderNote(cell, md) : void 0,
      setIcon: host?.setIcon,
      onChange: (next) => this.onTableEdit(node, next),
      undo: () => this.opts.onUndo?.(),
      redo: () => this.opts.onRedo?.(),
      // Esc、从第一行往上、最后一行往下：回到画布，节点还选着，方向键接着在节点之间走
      onLeave: () => {
        this.el.focus({ preventScroll: true });
        if (!this.selected.has(node)) this.select(node, "replace");
      },
      suggestLinks: host?.listLinkTargets ? (query) => {
        const q = query.toLowerCase();
        const all = host.listLinkTargets().filter((x) => x.name.toLowerCase().includes(q));
        all.sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
        return all.slice(0, 12).map((x) => x.linktext);
      } : void 0,
      suggestTags: host?.listTags ? (query) => {
        const q = query.toLowerCase();
        return host.listTags().filter((x) => x.toLowerCase().includes(q)).slice(0, 12);
      } : void 0,
      readonly: !editable
    };
    const ed = new TableEditor(wrap2, table, tableHost);
    this.tableEds.set(node.id, { ed, src: tableSource(table), node });
    this.noteRo?.observe(wrap2);
  }
  /** 节点 DOM 留着、表格在别处改了（备注弹窗、撤销）：把新表交给编辑器 */
  syncTable(node, table) {
    const e = this.tableEds.get(node.id);
    if (!e) return;
    const src = tableSource(table);
    if (e.src === src) return;
    e.src = src;
    e.ed.update(table);
  }
  dropTable(id) {
    const e = this.tableEds.get(id);
    if (!e) return;
    this.tableEds.delete(id);
    const wrap2 = e.ed.root.parentElement;
    if (wrap2) this.noteRo?.unobserve(wrap2);
    e.ed.destroy();
  }
  /** 在表格里改了：写回备注，节点重新量尺寸，交出去存 */
  onTableEdit(node, next) {
    if (!this.opts.editable) return;
    node.note = withTable(node.note, next, node.kind === "list");
    const e = this.tableEds.get(node.id);
    if (e) e.src = tableSource(next);
    if (this.doc && this.els.has(node.id)) this.reflow(node);
    this.notify();
  }
  /** 「插入」菜单里的表格项：没有表就插入一张；备注里有表就放进节点（已经在节点里的，放回备注、删除在「更多」里） */
  tableMenuEntry(node) {
    if (noteTable(node.note)) return { title: t("menu.tableInNode"), icon: "table", run: () => this.setTableInNode(node, true) };
    return { title: t("menu.insertTable"), icon: "table", run: () => this.insertNodeTable(node) };
  }
  /** 插入一张空表（三列、表头加两行），画在节点里，选中第一格 */
  insertNodeTable(node) {
    if (!this.opts.editable || this.nodeTable(node)) return;
    this.closePopover();
    if (!noteTable(node.note)) node.note = addTable(node.note, node.kind === "list");
    node.table = true;
    this.render();
    this.reflow();
    this.notify();
    this.tableEds.get(node.id)?.ed.select(0, 0);
  }
  setTableInNode(node, on) {
    if (!this.opts.editable || !!node.table === on) return;
    node.table = on || void 0;
    this.render();
    this.reflow();
    this.notify();
  }
  deleteNodeTable(node) {
    if (!this.opts.editable) return;
    node.note = withoutTable(node.note, node.kind === "list");
    node.table = void 0;
    this.render();
    this.reflow();
    this.notify();
  }
  // ---------- 展开的备注 ----------
  /** 布局前把要展开的备注卡片建好（布局要量它的尺寸）；顺手更新节点上备注图标的状态 */
  syncNotes(base) {
    const need = /* @__PURE__ */ new Set();
    const visit = (n) => {
      const note = this.noteShown(n);
      if (note) {
        const card = this.cardState.get(n.id);
        const shown = this.notesExpanded && !card?.collapsed;
        const icon2 = this.els.get(n.id)?.querySelector(".mm-note-icon");
        const state = !this.notesExpanded ? "popover" : shown ? "open" : "closed";
        if (icon2 && icon2.dataset.state !== state) {
          icon2.dataset.state = state;
          icon2.classList.toggle("is-expanded", shown);
          this.tip(icon2, state === "popover" ? t("canvas.viewNote") : shown ? t("canvas.collapseNote") : t("canvas.expandNote"));
        }
        if (shown) {
          need.add(n.id);
          let el = this.noteEls.get(n.id);
          if (!el) {
            el = this.createNoteCard();
            this.noteEls.set(n.id, el);
          }
          this.noteNode.set(el, n);
          if (el.dataset.raw !== note) {
            el.dataset.raw = note;
            const body = el.querySelector(".mm-note-card-body");
            body.empty();
            body.scrollTop = 0;
            this.fillNoteBody(body, note);
          }
          this.applyCardSize(el, this.cardDrag?.id === n.id ? { ...card, ...this.cardDrag.size } : card);
        }
      }
      for (const c of visibleChildren(n)) visit(c);
      for (const t3 of visibleTopics(n)) visit(t3);
    };
    visit(base);
    for (const [id, el] of this.noteEls) {
      if (need.has(id)) continue;
      this.noteRo?.unobserve(el);
      el.remove();
      this.noteEls.delete(id);
    }
  }
  createNoteCard() {
    const el = createDiv();
    el.className = "mm-note-card";
    const body = el.createDiv({ cls: "mm-note-card-body" });
    this.wireNoteBody(body);
    body.addEventListener("scroll", () => this.updateNoteFade(el), { passive: true });
    const fold = el.createEl("button", { cls: "mm-note-card-fold" });
    fold.type = "button";
    fold.append(icon("up"));
    this.tip(fold, t("canvas.collapseNote"));
    this.wireCardResize(el);
    fold.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const n = this.noteNode.get(el);
      if (n) this.toggleNoteCard(n);
    });
    el.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const n = this.noteNode.get(el);
      if (!n) return;
      this.select(n);
      this.positionNodebar();
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const n = this.noteNode.get(el);
      if (n && this.opts.editable && !this.recite) this.editNoteCard(n, el);
    });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const n = this.noteNode.get(el);
      if (!n) return;
      const entries = [];
      if (this.opts.editable && !this.recite) entries.push({ title: t("menu.editNote"), icon: "pencil", run: () => this.editNoteCard(n, el) });
      if (this.opts.editable && !this.recite) entries.push({ title: t("menu.deleteNote"), icon: "trash-2", run: () => this.deleteNote(n) });
      entries.push({ title: t("canvas.collapseNote"), icon: "chevron-up", run: () => this.toggleNoteCard(n) });
      this.showContextMenu(entries, ev);
    });
    this.nodesEl.append(el);
    this.noteRo?.observe(el);
    return el;
  }
  /**
   * 右下角的手柄拖动改这条备注的宽高（图片跟着宽度放大），松手记住；双击手柄回到默认大小。
   * 拖的是屏幕像素，按当前缩放换回画布里的尺寸
   */
  wireCardResize(el) {
    const grip = el.createDiv({ cls: "mm-note-card-resize" });
    this.tip(grip, t("canvas.resizeNote"));
    grip.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      const node = this.noteNode.get(el);
      const body = el.querySelector(".mm-note-card-body");
      if (!node || !body) return;
      const k = this.k;
      const start = { x: ev.clientX, y: ev.clientY, w: el.offsetWidth, h: body.offsetHeight };
      let size = null;
      grip.setPointerCapture(ev.pointerId);
      el.classList.add("is-resizing");
      const move = (e) => {
        size = {
          w: Math.round(Math.max(NOTE_CARD_MIN.w, start.w + (e.clientX - start.x) / k)),
          h: Math.round(Math.max(NOTE_CARD_MIN.h, start.h + (e.clientY - start.y) / k))
        };
        this.cardDrag = { id: node.id, size };
        this.applyCardSize(el, size);
        this.updateNoteFade(el);
      };
      const up = () => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        el.classList.remove("is-resizing");
        this.cardDrag = null;
        if (size) this.updateCard(node, size);
        this.reflow();
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    grip.addEventListener("click", (ev) => ev.stopPropagation());
    grip.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      const node = this.noteNode.get(el);
      if (!node) return;
      this.updateCard(node, { w: void 0, h: void 0 });
      this.applyCardSize(el, this.cardState.get(node.id));
      this.reflow();
    });
  }
  /** 在卡片原位打开编辑框：和弹窗编辑是同一套（粘贴图片、拖入笔记都能用），起码留出能写字的大小 */
  editNoteCard(node, card) {
    const r3 = card.getBoundingClientRect();
    const host = this.el.getBoundingClientRect();
    const w = Math.min(Math.max(r3.width, 260), Math.max(160, host.width - 16));
    const h = Math.min(Math.max(r3.height, 140), Math.max(80, host.height - 16));
    const left = Math.max(8, Math.min(r3.left - host.left, host.width - w - 8));
    const top = Math.max(8, Math.min(r3.top - host.top, host.height - h - 8));
    this.toggleNotePopover(node, true, { left: `${left}px`, top: `${top}px`, w, h });
  }
  /** 内容超出卡片、还没滚到底时，底部渐隐提示下面还有 */
  updateNoteFade(el) {
    const body = el.querySelector(".mm-note-card-body");
    if (!body) return;
    const more = body.scrollHeight > body.clientHeight + 1 && body.scrollTop + body.clientHeight < body.scrollHeight - 1;
    if (el.classList.contains("is-overflow") !== more) el.classList.toggle("is-overflow", more);
  }
  /**
   * 一次滑动开始时落在哪：
   * - 节点里的表格超出了大小（能滚）：鼠标在这个节点任何地方（标题、边距也算）都滚表格，滚到头就停住，节点不动
   * - 展开的备注卡片：还能往这个方向滚才归卡片，滚到头了这次滑动交给画布（和原来一样）
   */
  wheelTargetAt(ev) {
    const target = ev.target;
    const tableNode = target.closest(".gg-mm-node.has-table");
    const sc2 = tableNode?.querySelector(".mm-node-table .ggt-scroll");
    if (sc2 && (sc2.scrollHeight > sc2.clientHeight + 1 || sc2.scrollWidth > sc2.clientWidth + 1)) return sc2;
    const body = target.closest(".mm-note-card-body");
    if (body && _MindMapCanvas.canScroll(body, ev)) return body;
    return null;
  }
  /** 滚轮在这个元素里还能不能往这个方向滚 */
  static canScroll(el, ev) {
    if (Math.abs(ev.deltaY) >= Math.abs(ev.deltaX)) {
      if (el.scrollHeight <= el.clientHeight + 1 || !ev.deltaY) return false;
      return ev.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    }
    if (el.scrollWidth <= el.clientWidth + 1) return false;
    return ev.deltaX < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  }
  drawNotes() {
    const layout = this.layout;
    let i = 0;
    for (const c of layout.notes) {
      const el = this.noteEls.get(c.node.id);
      const p = layout.placed.get(c.node.id);
      if (!el || !p) continue;
      const branch = this.els.get(c.node.id)?.dataset.branch;
      const color = branch !== void 0 ? `var(--mm-branch-${branch})` : "";
      if (el.style.getPropertyValue("--mm-note-color") !== color) {
        if (color) el.style.setProperty("--mm-note-color", color);
        else el.style.removeProperty("--mm-note-color");
      }
      el.setCssStyles({ left: `${round2(c.x)}px`, top: `${round2(c.y)}px` });
      this.updateNoteFade(el);
      if (!c.far) continue;
      let link2 = this.noteLinks[i];
      if (!link2) {
        link2 = createSvg("path");
        link2.setAttribute("class", "mm-note-link");
        this.noteLayer.append(link2);
        this.noteLinks.push(link2);
      }
      i++;
      const k = Math.min(12, p.w / 2);
      const centered = Math.abs(c.x + c.w / 2 - (p.x + p.w / 2)) < 1;
      const x = centered ? p.x + p.w / 2 : p.side === "left" ? p.x + p.w - k : p.x + k;
      const d = `M${round2(x)},${round2(p.y + p.h)} L${round2(x)},${round2(c.y)}`;
      if (link2.getAttribute("d") !== d) link2.setAttribute("d", d);
      if (link2.style.getPropertyValue("--mm-note-color") !== color) link2.style.setProperty("--mm-note-color", color);
      link2.classList.toggle("is-answer-covered", el.classList.contains("is-answer-covered"));
      if (link2.style.display) link2.setCssStyles({ display: "" });
    }
    for (let j = i; j < this.noteLinks.length; j++) {
      if (!this.noteLinks[j].style.display) this.noteLinks[j].setCssStyles({ display: "none" });
    }
  }
  /** 展开时单独收起 / 重新展开某一条（按文件记住） */
  toggleNoteCard(node) {
    const card = this.cardState.get(node.id);
    this.updateCard(node, { collapsed: card?.collapsed ? void 0 : true });
    this.reflow();
  }
  /** 改一条备注的单独状态；全部回到默认就删掉，然后交出去存 */
  updateCard(node, patch) {
    const next = { ...this.cardState.get(node.id), ...patch };
    for (const k of Object.keys(next)) if (next[k] === void 0) delete next[k];
    if (Object.keys(next).length) this.cardState.set(node.id, next);
    else this.cardState.delete(node.id);
    this.emitNoteCards();
  }
  /** 拖出来的大小写到卡片上；没拖过就按内容和设置里的上限 */
  applyCardSize(el, card) {
    const body = el.querySelector(".mm-note-card-body");
    const w = card?.w ? `${card.w}px` : "";
    const h = card?.h ? `${card.h}px` : "";
    if (el.style.width !== w) el.setCssStyles({ width: w, maxWidth: w ? "none" : "" });
    if (body && body.style.height !== h) body.setCssStyles({ height: h, maxHeight: h ? "none" : "" });
    el.classList.toggle("is-sized", !!(w || h));
  }
  /** 大纲面板里的标题：$公式$ 照节点里的样子渲染，其余按纯文本（图片、链接只留文字） */
  renderOutlineText(el, text) {
    el.empty();
    const re = /\$\$?(?!\s)([^$\n]+?)(?<!\s)\$\$?(?!\d)/g;
    let last = 0;
    let math2 = false;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      if (m.index > last) el.appendText(plainText(text.slice(last, m.index)));
      const r3 = this.opts.host?.renderMath?.(m[1]);
      if (r3) {
        r3.classList.add("mm-math");
        el.append(r3);
        math2 = true;
      } else el.appendText(m[0]);
      last = re.lastIndex;
    }
    if (last < text.length) el.appendText(plainText(text.slice(last)));
    if (math2) this.opts.host?.afterRender?.();
  }
  getNoteCards() {
    return this.cardKeys;
  }
  /** 宿主换了文件：交来这个文件记下的单条备注状态（随后的 setDoc 按它认节点） */
  setNoteCards(cards) {
    this.cardKeys = cards ?? {};
    this.resolveNoteCards();
  }
  /** 按文字路径把记下的状态认回到当前树的节点上 */
  resolveNoteCards() {
    this.cardState.clear();
    if (!this.doc || !Object.keys(this.cardKeys).length) return;
    walkMap(this.doc.root, (n) => {
      const c = this.cardKeys[noteKey(n)];
      if (c) this.cardState.set(n.id, { ...c });
    });
  }
  /** 按当前的树重算文字路径，变了才交出去 */
  emitNoteCards() {
    if (!this.doc) return;
    const out = {};
    walkMap(this.doc.root, (n) => {
      const c = this.cardState.get(n.id);
      if (c && n.note) out[noteKey(n)] = c;
    });
    if (JSON.stringify(out) === JSON.stringify(this.cardKeys)) return;
    this.cardKeys = out;
    this.opts.onNoteCardsChange?.(out);
  }
  isNotesExpanded() {
    return this.notesExpanded;
  }
  /** 打开别的文件时由宿主按记住的状态设置；不回调、不重画（随后的 setDoc 会画） */
  setNotesExpanded(expanded) {
    this.notesExpanded = expanded;
  }
  /** 设置里改了默认值：按宿主现在给的状态重画 */
  syncNotesExpanded() {
    const v = this.opts.notesExpanded?.() ?? false;
    if (v === this.notesExpanded) return;
    this.setNotesExpanded(v);
    this.render();
  }
  toggleNotes() {
    this.notesExpanded = !this.notesExpanded;
    if (this.notesExpanded) {
      for (const [id, c] of this.cardState) {
        if (!c.collapsed) continue;
        const { collapsed: _, ...rest } = c;
        if (Object.keys(rest).length) this.cardState.set(id, rest);
        else this.cardState.delete(id);
      }
    }
    this.emitNoteCards();
    this.opts.onNotesExpandedChange?.(this.notesExpanded);
    this.render();
  }
  updateNotesButton() {
    const b = this.notesButton;
    if (!b || !this.doc) return;
    let any = false;
    walkMap(this.doc.root, (n) => {
      if (n.note) any = true;
    });
    b.classList.toggle("is-hidden", !any);
    b.classList.toggle("is-active", any && this.notesExpanded);
    this.tip(b, this.notesExpanded ? t("canvas.collapseNotes") : t("canvas.expandNotes"), "toolbar");
  }
  // ---------- 备注弹层 ----------
  toggleNotePopover(node, edit = false, at) {
    const sameNode = this.popover?.dataset.id === node.id;
    const alreadyEditing = !!this.popover?.querySelector("textarea");
    if (sameNode && (!edit || alreadyEditing)) {
      this.closePopover();
      return;
    }
    const prev = sameNode && edit && this.popover?.classList.contains("is-view") ? this.popover : null;
    const keep = at ?? (prev ? { left: prev.style.left, top: prev.style.top, w: prev.offsetWidth, h: prev.offsetHeight } : null);
    this.closePopover();
    const nodeEl = this.els.get(node.id);
    if (!nodeEl) return;
    const pop = createDiv();
    pop.className = "mm-popover";
    pop.dataset.id = node.id;
    pop.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    pop.addEventListener("wheel", (ev) => ev.stopPropagation());
    pop.addEventListener("dragstart", () => this.dragFromPopover = true);
    pop.addEventListener("dragend", () => this.dragFromPopover = false);
    const editable = this.opts.editable && (edit || !node.note);
    if (editable) {
      const ta = createEl("textarea");
      ta.className = "mm-note-editor";
      ta.placeholder = t("canvas.notePlaceholder");
      const plain = unescapeNote(node.note);
      ta.value = plain;
      ta.rows = Math.min(12, Math.max(3, plain.split("\n").length + 1));
      const initial = node.note;
      const scope = this.opts.notePreview?.() ? this.opts.host?.notePreviewScope?.() : void 0;
      let preview2 = null;
      let previewTimer = 0;
      const refreshPreview = () => {
        if (preview2 && scope) scope.render(preview2, ta.value);
      };
      const apply = () => {
        const next = normalizeNote(ta.value.replace(/\s+$/, ""), node.kind === "list");
        if (next === node.note) return false;
        node.note = next;
        return true;
      };
      let saved = false;
      const save = () => {
        if (saved) return;
        saved = true;
        this.popoverApply = null;
        window.clearTimeout(previewTimer);
        scope?.dispose();
        apply();
        if (node.note !== initial) {
          this.render();
          this.notify();
        }
      };
      ta.addEventListener("input", () => {
        if (apply() && !this.opts.embedded) this.scheduleNotify();
        if (preview2) {
          window.clearTimeout(previewTimer);
          previewTimer = window.setTimeout(refreshPreview, 150);
        }
      });
      let downInPop = false;
      pop.addEventListener(
        "pointerdown",
        () => {
          downInPop = true;
          const doc = this.el.ownerDocument;
          const up = () => {
            doc.removeEventListener("pointerup", up, true);
            downInPop = false;
            if (!ta.isConnected || doc.activeElement === ta) return;
            const sel = doc.getSelection();
            if (sel && !sel.isCollapsed && preview2?.contains(sel.anchorNode)) return;
            ta.focus({ preventScroll: true });
          };
          doc.addEventListener("pointerup", up, true);
        },
        true
      );
      ta.addEventListener("blur", () => {
        if (downInPop) return;
        if (preview2 && preview2.contains(this.el.ownerDocument.activeElement)) return;
        if (this.popover === pop) this.closePopover();
      });
      const insertText = (text) => {
        if (!text) return;
        if (ta.isConnected) {
          ta.focus();
          ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
          ta.dispatchEvent(new Event("input"));
          return;
        }
        node.note = normalizeNote([unescapeNote(node.note), text].filter(Boolean).join("\n"), node.kind === "list");
        this.render();
        this.notify();
      };
      const insertImages = async (files) => {
        const links = [];
        for (const f of files) {
          const link2 = await this.saveImageFile(f);
          if (link2) links.push(`![[${link2}]]`);
        }
        insertText(links.join("\n"));
      };
      ta.addEventListener("paste", (ev) => {
        const files = [...ev.clipboardData?.files ?? []].filter((f) => f.type.startsWith("image/"));
        if (!files.length) return;
        ev.preventDefault();
        ev.stopPropagation();
        void insertImages(files);
      });
      ta.addEventListener("dragover", (ev) => {
        ev.stopPropagation();
        if (ev.dataTransfer?.types.includes("Files") || this.opts.host?.getDraggedFiles?.()?.length) {
          ev.preventDefault();
          ev.dataTransfer.dropEffect = "copy";
        }
      });
      ta.addEventListener("drop", (ev) => {
        ev.stopPropagation();
        const vaultFiles = this.opts.host?.getDraggedFiles?.() ?? null;
        if (vaultFiles?.length) {
          ev.preventDefault();
          insertText(vaultFiles.map((f) => f.isImage ? `![[${f.linktext}]]` : `[[${f.linktext}]]`).join("\n"));
          return;
        }
        const files = [...ev.dataTransfer?.files ?? []].filter((f) => f.type.startsWith("image/"));
        if (!files.length) return;
        ev.preventDefault();
        void insertImages(files);
      });
      this.popoverSave = save;
      this.popoverApply = apply;
      if (scope) {
        preview2 = createDiv({ cls: "mm-popover-body mm-note-preview markdown-rendered" });
        this.wireNoteBody(preview2);
        const split = createDiv({ cls: "mm-note-split" });
        split.append(ta, preview2);
        pop.append(split);
        pop.classList.add("has-preview");
        refreshPreview();
        ta.addEventListener("scroll", () => {
          if (!preview2) return;
          const room = ta.scrollHeight - ta.clientHeight;
          preview2.scrollTop = room > 0 ? ta.scrollTop / room * (preview2.scrollHeight - preview2.clientHeight) : 0;
        });
      } else {
        pop.append(ta);
      }
      this.el.append(pop);
      if (keep && scope) {
        const host = this.el.getBoundingClientRect();
        const w = Math.round(Math.max(keep.w, Math.min(680, host.width - 16)));
        const left = Math.max(8, Math.min(parseFloat(keep.left) || 8, host.width - w - 8));
        pop.classList.add("is-sized");
        pop.setCssStyles({ width: `${w}px`, height: `${keep.h}px`, left: `${left}px`, top: keep.top });
      } else if (keep) {
        pop.classList.add("is-sized");
        pop.setCssStyles({ width: `${keep.w}px`, height: `${keep.h}px`, left: keep.left, top: keep.top });
      } else if (scope) {
        const host = this.el.getBoundingClientRect();
        pop.classList.add("is-sized");
        pop.setCssStyles({ width: `${Math.round(Math.max(160, Math.min(680, host.width - 16)))}px`, height: `${Math.round(Math.max(120, Math.min(340, host.height - 16)))}px` });
        this.placePopover(pop, nodeEl);
      } else {
        this.placePopover(pop, nodeEl);
      }
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    } else {
      pop.classList.add("is-view");
      const body = createDiv();
      body.className = "mm-popover-body";
      this.wireNoteBody(body);
      this.fillNoteBody(body, node.note);
      pop.append(body);
      if (this.opts.editable) {
        const editBtn = createEl("button");
        editBtn.type = "button";
        editBtn.className = "mm-popover-edit";
        editBtn.textContent = t("menu.edit");
        editBtn.addEventListener("click", () => this.toggleNotePopover(node, true));
        pop.append(editBtn);
      }
      this.el.append(pop);
      this.applyPopoverSize(pop);
      this.placePopover(pop, nodeEl);
      body.addEventListener("load", () => this.placePopover(pop, nodeEl), true);
    }
    this.popover = pop;
  }
  /** 备注正文里的双链、图片：弹窗和展开的卡片共用 */
  wireNoteBody(body) {
    body.addEventListener("click", (ev) => {
      const link2 = ev.target.closest("a.internal-link");
      if (link2) {
        ev.preventDefault();
        ev.stopPropagation();
        this.opts.host?.openLink?.(link2.dataset.href ?? link2.getAttribute("href") ?? "", true, ev);
        return;
      }
      const img = ev.target.closest("img");
      if (!img) return;
      ev.preventDefault();
      ev.stopPropagation();
      this.openLightbox(img);
    });
    body.addEventListener("mouseover", (ev) => {
      const link2 = ev.target.closest("a.internal-link");
      const href = link2?.dataset.href ?? link2?.getAttribute("href");
      if (link2 && href) this.opts.host?.hoverLink?.(ev, href, link2);
    });
  }
  fillNoteBody(body, note) {
    if (this.opts.host?.renderNote) {
      body.classList.add("markdown-rendered");
      this.opts.host.renderNote(body, unescapeNote(note));
    } else {
      body.classList.add("is-plain");
      body.textContent = unescapeNote(note);
    }
  }
  /**
   * 查看备注的弹窗右下角可以拖动改大小（CSS resize）。用过的尺寸记下来，下次打开直接用；
   * 默认的最大宽高是为了不撑满画布，拖动时放开到画布大小
   */
  applyPopoverSize(pop) {
    const store = this.opts.notePopoverSize;
    const host = this.el.getBoundingClientRect();
    const room = (v, fallback) => v > 50 ? v - 16 : fallback;
    const lift = () => pop.setCssStyles({ maxWidth: `${room(host.width, 4e3)}px`, maxHeight: `${room(host.height, 4e3)}px` });
    const saved = store?.get();
    if (saved && saved.w >= 160 && saved.h >= 48) {
      lift();
      pop.setCssStyles({ width: `${Math.min(saved.w, room(host.width, saved.w))}px`, height: `${Math.min(saved.h, room(host.height, saved.h))}px` });
    }
    if (!store) return;
    pop.addEventListener("pointerdown", (ev) => {
      const r3 = pop.getBoundingClientRect();
      if (ev.clientX < r3.right - 18 || ev.clientY < r3.bottom - 18) return;
      const w0 = pop.offsetWidth;
      const h0 = pop.offsetHeight;
      pop.setCssStyles({ width: `${w0}px`, height: `${h0}px` });
      lift();
      const doc = this.el.ownerDocument;
      const up = () => {
        doc.removeEventListener("pointerup", up, true);
        if (!pop.isConnected || pop.offsetWidth < 160 || pop.offsetHeight < 48) return;
        if (pop.offsetWidth !== w0 || pop.offsetHeight !== h0) store.set({ w: pop.offsetWidth, h: pop.offsetHeight });
      };
      doc.addEventListener("pointerup", up, true);
    });
  }
  placePopover(pop, nodeEl) {
    const r3 = nodeEl.getBoundingClientRect();
    const host = this.el.getBoundingClientRect();
    const left = Math.max(8, Math.min(r3.left - host.left, host.width - pop.offsetWidth - 8));
    let top = r3.bottom - host.top + 8;
    if (top + pop.offsetHeight > host.height - 8) top = Math.max(8, r3.top - host.top - pop.offsetHeight - 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }
  closePopover() {
    if (!this.popover) return;
    const pop = this.popover;
    const save = this.popoverSave;
    this.popover = null;
    this.popoverSave = null;
    this.popoverApply = null;
    pop.remove();
    save?.();
  }
};

// src/settings.ts
var import_obsidian7 = require("obsidian");

// src/custom-theme-modal.ts
var import_obsidian6 = require("obsidian");
var SAMPLE = `# \u8BFB\u4E66\u7B14\u8BB0

## \u7B2C\u4E00\u7AE0
- \u8981\u70B9
	- \u5173\u952E\u6982\u5FF5
- \u6458\u5F55

## \u7B2C\u4E8C\u7AE0
- \u601D\u8003
- \u7591\u95EE

## \u7B2C\u4E09\u7AE0
- \u884C\u52A8\u6E05\u5355
`;
function themeFromBase(base, name, id) {
  const th = THEMES[base];
  const body = document.body;
  const wasDark = body.classList.contains("theme-dark");
  if (wasDark) body.classList.replace("theme-dark", "theme-light");
  const root = createDiv({ cls: "gg-mm-root" });
  root.dataset.theme = base;
  root.dataset.branchColors = th.branchColors ? "true" : "false";
  root.setCssStyles({ position: "absolute", left: "-10000px", top: "0", visibility: "hidden" });
  const svg = createSvg("svg", { cls: "mm-edges" });
  root.append(svg);
  const tiers = [];
  body.append(root);
  try {
    for (let depth = 0; depth < 4; depth++) {
      const node = root.createDiv({ cls: "gg-mm-node" });
      node.dataset.depth = String(depth);
      const underline = depth > 0 && isUnderlineAt(th, depth);
      if (underline) node.addClass("is-underline");
      node.createDiv({ cls: "mm-label", text: "Aa" });
      const path = createSvg("path", { cls: "mm-edge" });
      path.dataset.depth = String(Math.max(1, depth));
      svg.append(path);
      const cs = getComputedStyle(node);
      const ps = getComputedStyle(path);
      const bg = cs.backgroundColor;
      const transparent = !bg || bg === "transparent" || /rgba\([^)]*,\s*0\)$/.test(bg);
      const borderStyle = cs.borderTopStyle === "dashed" ? "dashed" : cs.borderTopStyle === "none" || parseFloat(cs.borderTopWidth) === 0 ? "none" : "solid";
      tiers.push({
        fontSize: Math.round(parseFloat(cs.fontSize)) || 14,
        bold: Number(cs.fontWeight) >= 600,
        italic: cs.fontStyle === "italic",
        color: toHex(cs.color),
        fill: transparent ? null : toHex(bg),
        underline,
        radius: Math.round(parseFloat(cs.borderTopLeftRadius)) || 0,
        borderStyle,
        borderWidth: borderStyle === "none" ? 1 : parseFloat(cs.borderTopWidth) || 1,
        borderColor: borderStyle === "none" ? "#8a8a8a" : toHex(cs.borderTopColor),
        maxWidth: null,
        align: false,
        lineColor: ps.stroke && ps.stroke !== "none" ? toHex(ps.stroke) : "#2b2b2b",
        lineWidth: parseFloat(ps.strokeWidth) || 1.5
      });
    }
  } finally {
    root.remove();
    if (wasDark) body.classList.replace("theme-light", "theme-dark");
  }
  if (th.branchColors && !tiers[1].fill) tiers[1].fill = "#e9e9ef";
  return { id, name, base, edge: th.edge, sharp: false, dashed: false, branchColors: th.branchColors, spacing: "normal", tiers };
}
var CustomThemeModal = class extends import_obsidian6.Modal {
  constructor(app, plugin, theme, onSave) {
    super(app);
    this.plugin = plugin;
    this.onSave = onSave;
    this.tier = 1;
    this.canvas = null;
    this.relayout = 0;
    this.draft = structuredClone(theme);
  }
  onOpen() {
    this.plugin.openThemeEditors.add(this);
    this.modalEl.addClass("mm-theme-modal");
    this.setTitle(t("customTheme.editTitle"));
    const body = this.contentEl.createDiv({ cls: "mm-theme-editor" });
    this.controls = body.createDiv({ cls: "mm-theme-controls" });
    const previewWrap = body.createDiv({ cls: "mm-theme-preview" });
    previewWrap.createDiv({ cls: "mm-theme-preview-label", text: t("customTheme.preview") });
    const host = previewWrap.createDiv({ cls: "mm-theme-preview-canvas" });
    this.updatePreviewTheme();
    host.tabIndex = -1;
    this.canvas = new MindMapCanvas(host, { structure: "logic-right", theme: PREVIEW_ID, editable: false, embedded: true });
    host.tabIndex = -1;
    this.canvas.setDoc(parseMarkdown(SAMPLE, { fallbackTitle: "" }));
    window.setTimeout(() => this.canvas?.fit(), 50);
    const footer = this.contentEl.createDiv({ cls: "modal-button-container" });
    footer.createEl("button", { text: t("customTheme.cancel") }).addEventListener("click", () => this.close());
    const save = footer.createEl("button", { text: t("customTheme.save"), cls: "mod-cta" });
    save.addEventListener("click", () => {
      this.onSave({ ...this.draft, name: this.draft.name.trim() || t("customTheme.untitled") });
      this.close();
    });
    this.renderControls();
  }
  onClose() {
    if (this.relayout) window.cancelAnimationFrame(this.relayout);
    this.plugin.openThemeEditors.delete(this);
    this.canvas?.destroy();
    this.canvas = null;
    setPreviewTheme(null);
    this.plugin.refreshCustomCss();
    this.contentEl.empty();
  }
  updatePreviewTheme() {
    setPreviewTheme(this.draft);
    this.plugin.refreshCustomCss();
    this.plugin.injectCustomCss(this.modalEl.ownerDocument);
  }
  /** 改了任何一项：刷新预览主题的样式表，画布按新行为（连线、间距、下划线）重画 */
  changed(rerenderControls = false) {
    this.updatePreviewTheme();
    if (this.canvas) {
      this.canvas.setEdge({});
      this.canvas.setTheme(PREVIEW_ID);
      this.canvas.fit();
      if (this.relayout) window.cancelAnimationFrame(this.relayout);
      this.relayout = window.requestAnimationFrame(() => {
        this.relayout = 0;
        this.canvas?.render();
        this.canvas?.fit();
      });
    }
    if (rerenderControls) this.renderControls();
  }
  renderControls() {
    const el = this.controls;
    const scroll = el.scrollTop;
    el.empty();
    const d = this.draft;
    new import_obsidian6.Setting(el).setName(t("customTheme.name")).addText(
      (x) => x.setValue(d.name).onChange((v) => {
        d.name = v;
      })
    );
    new import_obsidian6.Setting(el).setName(t("customTheme.base")).setDesc(t("customTheme.baseDesc")).addDropdown(
      (x) => x.addOptions(Object.fromEntries(THEME_LIST.map((th) => [th.name, themeShortLabel(th.name)]))).setValue(d.base).onChange((v) => {
        const fresh = themeFromBase(v, d.name, d.id);
        this.draft = fresh;
        this.changed(true);
      })
    );
    el.createDiv({ cls: "mm-theme-section", text: t("customTheme.overall") });
    new import_obsidian6.Setting(el).setName(t("customTheme.edge")).addDropdown(
      (x) => x.addOptions({ curve: t("edge.curve"), elbow: t("edge.elbow"), straight: t("edge.straight") }).setValue(d.edge).onChange((v) => {
        d.edge = v;
        this.changed();
      })
    );
    new import_obsidian6.Setting(el).setName(t("edge.rounded")).addToggle(
      (x) => x.setValue(!d.sharp).onChange((v) => {
        d.sharp = !v;
        this.changed();
      })
    );
    new import_obsidian6.Setting(el).setName(t("edge.dashed")).addToggle(
      (x) => x.setValue(d.dashed).onChange((v) => {
        d.dashed = v;
        this.changed();
      })
    );
    new import_obsidian6.Setting(el).setName(t("customTheme.branchColors")).addToggle(
      (x) => x.setValue(d.branchColors).onChange((v) => {
        d.branchColors = v;
        this.changed();
      })
    );
    new import_obsidian6.Setting(el).setName(t("customTheme.spacing")).addDropdown(
      (x) => x.addOptions({ compact: t("customTheme.spacing.compact"), normal: t("customTheme.spacing.normal"), loose: t("customTheme.spacing.loose") }).setValue(d.spacing).onChange((v) => {
        d.spacing = v;
        this.changed();
      })
    );
    el.createDiv({ cls: "mm-theme-section", text: t("customTheme.byLevel") });
    const tabs = el.createDiv({ cls: "mm-theme-tiers" });
    [t("customTheme.tier0"), t("customTheme.tier1"), t("customTheme.tier2"), t("customTheme.tier3")].forEach((label, i) => {
      const b = tabs.createEl("button", { text: label, cls: i === this.tier ? "is-active" : "" });
      b.addEventListener("click", () => {
        this.tier = i;
        this.renderControls();
      });
    });
    const tier = d.tiers[this.tier];
    const slider = (s, min, max, step, get, set) => {
      let num2 = null;
      s.addSlider((x) => {
        const sync = (v) => {
          set(v);
          if (num2) num2.value = String(v);
          this.changed();
        };
        x.setLimits(min, max, step).setValue(get()).onChange(sync);
        x.sliderEl.addEventListener("input", () => sync(Number(x.sliderEl.value)));
        s.addText((tx) => {
          num2 = tx.inputEl;
          num2.type = "number";
          num2.min = String(min);
          num2.max = String(max);
          num2.step = "any";
          num2.addClass("mm-theme-num");
          num2.value = String(get());
          const commit = () => {
            const raw = Number(num2.value);
            if (!num2.value.trim() || !Number.isFinite(raw)) {
              num2.value = String(get());
              return;
            }
            const v = Math.min(max, Math.max(min, Math.round(raw * 10) / 10));
            num2.value = String(v);
            if (v === get()) return;
            set(v);
            x.setValue(v);
            this.changed();
          };
          num2.addEventListener("change", commit);
          num2.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          });
        });
      });
    };
    const color = (s, get, set) => s.addColorPicker(
      (x) => x.setValue(get()).onChange((v) => {
        set(v);
        this.changed();
      })
    );
    slider(new import_obsidian6.Setting(el).setName(t("customTheme.fontSize")), 10, 40, 1, () => tier.fontSize, (v) => tier.fontSize = v);
    new import_obsidian6.Setting(el).setName(t("customTheme.bold")).addToggle(
      (x) => x.setValue(tier.bold).onChange((v) => {
        tier.bold = v;
        this.changed();
      })
    );
    new import_obsidian6.Setting(el).setName(t("customTheme.italic")).addToggle(
      (x) => x.setValue(tier.italic).onChange((v) => {
        tier.italic = v;
        this.changed();
      })
    );
    color(new import_obsidian6.Setting(el).setName(t("customTheme.textColor")), () => tier.color, (v) => tier.color = v);
    const shape = tier.underline ? "underline" : tier.fill ? "fill" : "none";
    new import_obsidian6.Setting(el).setName(t("customTheme.shape")).addDropdown(
      (x) => x.addOptions({ fill: t("customTheme.shape.fill"), none: t("customTheme.shape.none"), underline: t("customTheme.shape.underline") }).setValue(shape).onChange((v) => {
        tier.underline = v === "underline";
        tier.fill = v === "fill" ? tier.fill ?? "#f1f1f4" : null;
        this.changed(true);
      })
    );
    if (shape === "fill") color(new import_obsidian6.Setting(el).setName(t("customTheme.fill")), () => tier.fill ?? "#f1f1f4", (v) => tier.fill = v);
    if (shape !== "underline") {
      slider(new import_obsidian6.Setting(el).setName(t("customTheme.radius")), 0, 30, 1, () => tier.radius, (v) => tier.radius = v);
      new import_obsidian6.Setting(el).setName(t("customTheme.border")).addDropdown(
        (x) => x.addOptions({ none: t("customTheme.border.none"), solid: t("customTheme.border.solid"), dashed: t("customTheme.border.dashed") }).setValue(tier.borderStyle).onChange((v) => {
          tier.borderStyle = v;
          this.changed(true);
        })
      );
      if (tier.borderStyle !== "none") {
        slider(new import_obsidian6.Setting(el).setName(t("customTheme.borderWidth")), 0.5, 4, 0.5, () => tier.borderWidth, (v) => tier.borderWidth = v);
        color(new import_obsidian6.Setting(el).setName(t("customTheme.borderColor")), () => tier.borderColor, (v) => tier.borderColor = v);
      }
    }
    new import_obsidian6.Setting(el).setName(t("customTheme.width")).setDesc(t("customTheme.widthDesc")).addDropdown(
      (x) => x.addOptions({ auto: t("customTheme.width.auto"), custom: t("customTheme.width.custom") }).setValue(tier.maxWidth ? "custom" : "auto").onChange((v) => {
        tier.maxWidth = v === "custom" ? tier.maxWidth ?? (this.tier === 0 ? 440 : 300) : null;
        this.changed(true);
      })
    );
    if (tier.maxWidth) slider(new import_obsidian6.Setting(el).setName(t("customTheme.widthPx")), 60, 1200, 10, () => tier.maxWidth ?? 300, (v) => tier.maxWidth = v);
    new import_obsidian6.Setting(el).setName(t("customTheme.align")).setDesc(t("customTheme.alignDesc")).addToggle(
      (x) => x.setValue(tier.align).onChange((v) => {
        tier.align = v;
        this.changed();
      })
    );
    if (this.tier > 0) {
      color(new import_obsidian6.Setting(el).setName(t("customTheme.lineColor")), () => tier.lineColor, (v) => tier.lineColor = v);
      slider(new import_obsidian6.Setting(el).setName(t("customTheme.lineWidth")), 0.5, 6, 0.5, () => tier.lineWidth, (v) => tier.lineWidth = v);
    }
    el.scrollTop = scroll;
  }
};
var ConfirmModal = class extends import_obsidian6.Modal {
  constructor(app, message, onYes) {
    super(app);
    this.message = message;
    this.onYes = onYes;
  }
  onOpen() {
    this.contentEl.createEl("p", { text: this.message });
    const footer = this.contentEl.createDiv({ cls: "modal-button-container" });
    footer.createEl("button", { text: t("customTheme.cancel") }).addEventListener("click", () => this.close());
    const yes = footer.createEl("button", { text: t("customTheme.delete"), cls: "mod-warning" });
    yes.addEventListener("click", () => {
      this.onYes();
      this.close();
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/settings.ts
var FUNDING_URL = "https://afdian.com/a/jackweigogoga";
var TOOLBAR_POSITIONS = [
  { id: "bottom", get label() {
    return t("toolbarPos.bottom");
  } },
  { id: "top", get label() {
    return t("toolbarPos.top");
  } },
  { id: "left", get label() {
    return t("toolbarPos.left");
  } },
  { id: "right", get label() {
    return t("toolbarPos.right");
  } }
];
var DEFAULT_NODE_COLORS = COLOR_NAMES.join(", ");
var DEFAULT_TEXT_COLORS = "#e03e3e, #2f80ed, #27ae60";
var DEFAULT_HIGHLIGHT_COLORS = "#ffd43b99, #69db7c99, #ff8fab99";
var DEFAULT_SETTINGS = {
  defaultStructure: "logic-right",
  defaultTheme: "snow",
  maxHeadingLevel: 3,
  indent: "tab",
  codeBlockMaxHeight: 600,
  claimMindmapBlock: true,
  rememberViewport: true,
  outlineOpen: false,
  outlineWrap: false,
  toolbarPosition: "bottom",
  showNodebar: true,
  nodeColors: DEFAULT_NODE_COLORS,
  wheelAction: "pan",
  leftDrag: "pan",
  editCaret: "select",
  dragToFloat: false,
  openView: "fit",
  syncSplit: false,
  followExpand: false,
  foldFollow: false,
  customMarkers: "",
  customMarkersExclusive: false,
  rememberView: true,
  newFileTemplate: "",
  embedToolbarAutoHide: false,
  fileNameAsRoot: false,
  headingsOnly: false,
  followActiveNote: false,
  spacingScale: 100,
  fontScale: 100,
  notesExpanded: false,
  notePreview: false,
  formatBar: false,
  copyPlain: false,
  pasteLinkTitle: false,
  centerOnSelect: false,
  hideSyntax: false,
  widthHandleOnHover: false,
  textColors: DEFAULT_TEXT_COLORS,
  highlightColors: DEFAULT_HIGHLIGHT_COLORS,
  noteMaxHeight: 240,
  noteMaxWidth: 320,
  tableMaxWidth: 640,
  tableMaxHeight: 480,
  customThemes: [],
  listIcon: MINDMAP_LIST_ICON
};
function indentString(s) {
  return s === "tab" ? "	" : " ".repeat(Number(s));
}
function declarative() {
  return "getControlValue" in import_obsidian7.PluginSettingTab.prototype;
}
var NUMBER_DROPDOWNS = /* @__PURE__ */ new Set(["maxHeadingLevel"]);
var MindMapSettingTab = class extends import_obsidian7.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    if (declarative()) {
      super.display();
      return;
    }
    this.containerEl.empty();
    renderFallback(this.containerEl, this.getSettingDefinitions(), this);
  }
  /**
   * 列表变了（自定义主题增删）之后重画。新版用 update()：重新取清单、刷新搜索、只重画当前这一页，
   * 人还停在子页面里；display() 会把子页面画空。旧版没有 update()，整页重画
   */
  refresh() {
    const tab = this;
    if (declarative() && typeof tab.update === "function") tab.update();
    else this.display();
  }
  getControlValue(key) {
    const v = this.plugin.settings[key];
    return NUMBER_DROPDOWNS.has(key) ? String(v) : v;
  }
  async setControlValue(key, value) {
    const settings = this.plugin.settings;
    settings[key] = NUMBER_DROPDOWNS.has(key) ? Number(value) : value;
    if (key === "rememberViewport" && !value) this.plugin.viewports.clear();
    await this.plugin.saveSettings();
    this.afterChange(key, value);
  }
  /** 改完要立刻生效的设置：重排、重画、挪工具栏…… */
  afterChange(key, value) {
    const p = this.plugin;
    switch (key) {
      case "fileNameAsRoot":
      case "headingsOnly":
        return p.reloadMaps();
      case "notesExpanded":
        return syncNotesExpandedAll();
      case "toolbarPosition":
        return p.applyToolbarPosition();
      case "embedToolbarAutoHide":
      case "outlineWrap":
        return p.applyEmbedToolbar();
      case "customMarkers":
      case "customMarkersExclusive":
        return p.applyCustomMarkers();
      case "foldFollow":
        if (value) p.syncFolds();
        return;
      default:
        return;
    }
  }
  getSettingDefinitions() {
    const toggle = (key, name, desc, aliases) => ({ name, desc, aliases, control: { type: "toggle", key } });
    const dropdown = (key, name, desc, options, aliases) => ({
      name,
      desc,
      aliases,
      control: { type: "dropdown", key, options }
    });
    const text = (key, name, desc, placeholder2, aliases) => ({
      name,
      desc,
      aliases,
      control: { type: "text", key, placeholder: placeholder2 }
    });
    const group = (heading, items) => ({ type: "group", heading, items });
    const page = (name, desc, items, displayValue) => ({
      type: "page",
      name,
      desc,
      items,
      displayValue
    });
    const settings = this.plugin.settings;
    return [
      page(
        t("settings.group.open"),
        t("settings.page.open"),
        [
          dropdown("openView", t("settings.openView.name"), t("settings.openView.desc"), { fit: t("settings.openView.fit"), center: t("settings.openView.center") }),
          toggle("rememberViewport", t("settings.rememberViewport.name"), t("settings.rememberViewport.desc")),
          toggle("rememberView", t("settings.rememberView.name"), t("settings.rememberView.desc")),
          dropdown("defaultStructure", t("settings.structure.name"), t("settings.structure.desc"), Object.fromEntries(STRUCTURES.map((x) => [x.id, x.label])), ["layout", "\u5E03\u5C40"]),
          dropdown("defaultTheme", t("settings.theme.name"), t("settings.theme.desc"), Object.fromEntries(themeIds().map((id) => [id, themeLabel(id)])), ["style", "\u98CE\u683C", "\u914D\u8272"]),
          this.scaleSetting("spacingScale", t("settings.spacing.name"), t("settings.spacing.desc"), 50, 200),
          this.scaleSetting("fontScale", t("settings.fontScale.name"), t("settings.fontScale.desc"), 70, 150)
        ],
        () => STRUCTURES.find((x) => x.id === settings.defaultStructure)?.label ?? ""
      ),
      page(t("settings.group.edit"), t("settings.page.edit"), [
        dropdown("editCaret", t("settings.editCaret.name"), t("settings.editCaret.desc"), { select: t("settings.editCaret.select"), end: t("settings.editCaret.end") }, ["cursor", "\u5149\u6807"]),
        dropdown("wheelAction", t("settings.wheel.name"), t("settings.wheel.desc"), { pan: t("settings.wheel.pan"), zoom: t("settings.wheel.zoom") }, ["scroll", "\u6EDA\u52A8", "\u7F29\u653E"]),
        dropdown("leftDrag", t("settings.leftDrag.name"), t("settings.leftDrag.desc"), { pan: t("settings.leftDrag.pan"), select: t("settings.leftDrag.select") }, ["marquee", "\u6846\u9009", "\u5E73\u79FB"]),
        toggle("dragToFloat", t("settings.dragToFloat.name"), t("settings.dragToFloat.desc")),
        toggle("centerOnSelect", t("settings.centerOnSelect.name"), t("settings.centerOnSelect.desc"), ["center", "\u5C45\u4E2D", "\u8DDF\u968F"]),
        toggle("hideSyntax", t("settings.hideSyntax.name"), t("settings.hideSyntax.desc"), ["markdown", "bold", "\u52A0\u7C97", "\u8367\u5149\u7B14", "\u6E90\u7801"]),
        toggle("widthHandleOnHover", t("settings.widthHandleOnHover.name"), t("settings.widthHandleOnHover.desc"), ["width", "\u5BBD\u5EA6", "\u624B\u67C4"]),
        toggle("copyPlain", t("settings.copyPlain.name"), t("settings.copyPlain.desc"), ["clipboard", "\u526A\u8D34\u677F"]),
        toggle("pasteLinkTitle", t("settings.pasteLinkTitle.name"), t("settings.pasteLinkTitle.desc"), ["link", "url", "\u94FE\u63A5", "\u7F51\u5740"]),
        { name: t("settings.hover.name"), desc: t("settings.hover.desc", { source: t("hover.display") }), aliases: ["page preview", "\u9875\u9762\u9884\u89C8"] },
        group(t("settings.group.markers"), [
          text("customMarkers", t("settings.customMarkers.name"), t("settings.customMarkers.desc"), "\u{1F3AF} \u{1F4CE} \u2605 \u25C6", ["emoji", "icon", "\u56FE\u6807"]),
          toggle("customMarkersExclusive", t("settings.customMarkersExclusive.name"), t("settings.customMarkersExclusive.desc"))
        ])
      ]),
      page(
        t("settings.group.toolbar"),
        t("settings.page.toolbar"),
        [
          dropdown("toolbarPosition", t("settings.toolbar.name"), t("settings.toolbar.desc"), Object.fromEntries(TOOLBAR_POSITIONS.map((x) => [x.id, x.label]))),
          toggle("showNodebar", t("settings.showNodebar.name"), t("settings.showNodebar.desc")),
          text("nodeColors", t("settings.nodeColors.name"), t("settings.nodeColors.desc"), DEFAULT_NODE_COLORS, ["palette", "\u8272\u5757", "\u8C03\u8272\u677F"]),
          toggle("formatBar", t("settings.formatBar.name"), t("settings.formatBar.desc")),
          text("textColors", t("settings.textColors.name"), t("settings.textColors.desc"), DEFAULT_TEXT_COLORS, ["font color", "\u5B57\u4F53\u989C\u8272"]),
          text("highlightColors", t("settings.highlightColors.name"), t("settings.highlightColors.desc"), DEFAULT_HIGHLIGHT_COLORS, ["highlight", "\u9AD8\u4EAE", "\u80CC\u666F\u8272"])
        ],
        () => t("settings.page.colorCount", { n: parseNodeColors(settings.nodeColors).length })
      ),
      page(t("settings.group.notes"), t("settings.page.notes"), [
        toggle("notesExpanded", t("settings.notesExpanded.name"), t("settings.notesExpanded.desc")),
        this.sizeSetting("noteMaxHeight", t("settings.noteMaxHeight.name"), t("settings.noteMaxHeight.desc"), 120, 800, t("settings.resetNoteHeight")),
        this.sizeSetting("noteMaxWidth", t("settings.noteMaxWidth.name"), t("settings.noteMaxWidth.desc"), 160, 960, t("settings.resetNoteWidth")),
        this.sizeSetting("tableMaxWidth", t("settings.tableMaxWidth.name"), t("settings.tableMaxWidth.desc"), 320, 1600, t("settings.resetTableWidth")),
        this.sizeSetting("tableMaxHeight", t("settings.tableMaxHeight.name"), t("settings.tableMaxHeight.desc"), 160, 1200, t("settings.resetTableHeight")),
        toggle("notePreview", t("settings.notePreview.name"), t("settings.notePreview.desc"))
      ]),
      page(t("settings.group.markdown"), t("settings.page.markdown"), [
        group(t("settings.group.parse"), [
          toggle("headingsOnly", t("settings.headingsOnly.name"), t("settings.headingsOnly.desc")),
          dropdown("maxHeadingLevel", t("settings.headingLevel.name"), t("settings.headingLevel.desc"), { "2": t("settings.headingLevel.h2"), "3": "H3", "4": "H4", "5": "H5", "6": "H6" })
        ]),
        group(t("settings.group.sync"), [
          toggle("syncSplit", t("settings.syncSplit.name"), t("settings.syncSplit.desc"), ["split", "\u5206\u5C4F", "\u8054\u52A8"]),
          toggle("followExpand", t("settings.followExpand.name"), t("settings.followExpand.desc")),
          toggle("foldFollow", t("settings.foldFollow.name"), t("settings.foldFollow.desc"), ["fold", "\u6298\u53E0"]),
          toggle("followActiveNote", t("settings.followActive.name"), t("settings.followActive.desc"), ["sidebar", "\u4FA7\u8FB9\u680F"]),
          toggle("outlineWrap", t("settings.outlineWrap.name"), t("settings.outlineWrap.desc"), ["outline", "\u5927\u7EB2"])
        ]),
        group(t("settings.group.embed"), [
          toggle("claimMindmapBlock", t("settings.claimBlock.name"), t("settings.claimBlock.desc"), ["code block", "\u4EE3\u7801\u5757"]),
          {
            name: t("settings.codeBlockHeight.name"),
            desc: t("settings.codeBlockHeight.desc"),
            control: { type: "number", key: "codeBlockMaxHeight", min: 120, validate: (v) => Number.isFinite(v) && v >= 120 ? void 0 : "\u2265 120" }
          },
          toggle("embedToolbarAutoHide", t("settings.embedToolbar.name"), t("settings.embedToolbar.desc"))
        ])
      ]),
      page(t("settings.group.newMap"), t("settings.page.newMap"), [
        this.templateSetting(),
        dropdown("indent", t("settings.indent.name"), t("settings.indent.desc"), {
          tab: t("settings.indent.tab"),
          "2": t("settings.indent.spaces", { n: 2 }),
          "4": t("settings.indent.spaces", { n: 4 })
        }),
        toggle("fileNameAsRoot", t("settings.fileNameAsRoot.name"), t("settings.fileNameAsRoot.desc")),
        this.listIconSetting()
      ]),
      this.customThemesPage(),
      {
        name: t("settings.support.name"),
        desc: t("settings.support.desc"),
        render: (setting) => {
          setting.addButton((b) => b.setButtonText(t("settings.support.button")).onClick(() => window.open(FUNDING_URL)));
        }
      }
    ];
  }
  /** 节点间距、字号：滑块加一个恢复 100% 的按钮（声明式的滑块没有按钮，自己画） */
  scaleSetting(key, name, desc, min, max) {
    return this.sliderWithReset(key, name, desc, min, max, 5, 100, t("settings.reset"), () => this.plugin.applyDisplayScale());
  }
  sizeSetting(key, name, desc, min, max, resetTip) {
    return this.sliderWithReset(key, name, desc, min, max, 20, DEFAULT_SETTINGS[key], resetTip, () => this.plugin.applyDisplayScale());
  }
  sliderWithReset(key, name, desc, min, max, step, reset, resetTip, apply) {
    return {
      name,
      desc,
      render: (setting) => {
        let slider = null;
        setting.addSlider((s) => {
          slider = s;
          s.setLimits(min, max, step).setValue(this.plugin.settings[key]).onChange(async (v) => {
            this.plugin.settings[key] = v;
            await this.plugin.saveSettings();
            apply();
          });
        }).addExtraButton(
          (b) => b.setIcon("rotate-ccw").setTooltip(resetTip).onClick(async () => {
            this.plugin.settings[key] = reset;
            slider?.setValue(reset);
            await this.plugin.saveSettings();
            apply();
          })
        );
      }
    };
  }
  /** 模板：文字框带笔记补全 */
  templateSetting() {
    return {
      name: t("settings.template.name"),
      desc: t("settings.template.desc"),
      render: (setting) => {
        setting.addText((text) => {
          text.setPlaceholder(t("settings.template.placeholder")).setValue(this.plugin.settings.newFileTemplate).onChange(async (v) => {
            this.plugin.settings.newFileTemplate = v.trim();
            await this.plugin.saveSettings();
          });
          new NoteSuggest(this.app, text.inputEl);
        });
      }
    };
  }
  /** 文件列表里的图标：预览 + 选择 / 恢复默认 / 去掉 */
  listIconSetting() {
    return {
      name: t("settings.listIcon.name"),
      desc: t("settings.listIcon.desc", { command: t("command.addListIcons") }),
      aliases: ["icon", "\u56FE\u6807"],
      render: (setting) => {
        const preview2 = setting.controlEl.createSpan({ cls: "mm-setting-icon-preview" });
        const label = setting.controlEl.createSpan({ cls: "mm-setting-icon-value" });
        const refresh = () => {
          const v = this.plugin.settings.listIcon;
          preview2.empty();
          preview2.toggleClass("is-emoji", isEmojiValue(v));
          if (!v) {
            label.setText(t("settings.listIcon.none"));
            return;
          }
          if (isEmojiValue(v)) preview2.setText(displayEmoji(v));
          else {
            const id = iconIdOf(v);
            if (id) (0, import_obsidian7.setIcon)(preview2, id);
          }
          label.setText(v);
        };
        refresh();
        const set = async (v) => {
          this.plugin.settings.listIcon = v;
          await this.plugin.saveSettings();
          refresh();
        };
        setting.addButton(
          (b) => b.setButtonText(t("settings.listIcon.choose")).setCta().onClick(() => {
            new IconPickerModal(this.app, (pick) => {
              if (pick) void set(storedValue(pick));
            }).open();
          })
        ).addExtraButton(
          (b) => b.setIcon("rotate-ccw").setTooltip(t("settings.listIcon.reset")).onClick(() => void set(MINDMAP_LIST_ICON))
        ).addExtraButton(
          (b) => b.setIcon("x").setTooltip(t("settings.listIcon.clear")).onClick(() => void set(""))
        );
      }
    };
  }
  /** 自定义主题：一个子页面，列表（编辑 / 复制 / 删除）+ 选基础主题新建 */
  customThemesPage() {
    const plugin = this.plugin;
    const save = async (theme) => {
      const list = plugin.settings.customThemes;
      const i = list.findIndex((x) => x.id === theme.id);
      if (i >= 0) list[i] = theme;
      else list.push(theme);
      await plugin.saveSettings();
      plugin.applyCustomThemes();
      this.refresh();
    };
    const rows = plugin.settings.customThemes.map((theme) => ({
      name: theme.name,
      desc: t("customTheme.basedOn", { base: themeShortLabel(theme.base) }),
      render: (setting) => {
        setting.addButton((b) => b.setButtonText(t("customTheme.edit")).onClick(() => new CustomThemeModal(this.app, plugin, theme, (x) => void save(x)).open())).addButton(
          (b) => b.setButtonText(t("customTheme.duplicate")).onClick(() => {
            const copy = { ...structuredClone(theme), id: newCustomThemeId(), name: t("customTheme.copyName", { name: theme.name }) };
            void save(copy);
          })
        ).addExtraButton(
          (b) => b.setIcon("trash").setTooltip(t("customTheme.delete")).onClick(
            () => new ConfirmModal(this.app, t("customTheme.deleteConfirm", { name: theme.name }), () => {
              plugin.settings.customThemes = plugin.settings.customThemes.filter((x) => x.id !== theme.id);
              if (plugin.settings.defaultTheme === theme.id) plugin.settings.defaultTheme = "snow";
              void plugin.saveSettings().then(() => {
                plugin.applyCustomThemes();
                this.refresh();
              });
            }).open()
          )
        );
      }
    }));
    let base = "snow";
    rows.push({
      name: t("customTheme.new"),
      desc: t("customTheme.newDesc"),
      render: (setting) => {
        setting.addDropdown(
          (d) => d.addOptions(Object.fromEntries(THEME_LIST.map((th) => [th.name, themeShortLabel(th.name)]))).setValue(base).onChange((v) => base = v)
        ).addButton(
          (b) => b.setButtonText(t("customTheme.create")).setCta().onClick(() => {
            const name = t("customTheme.defaultName", { n: plugin.settings.customThemes.length + 1 });
            new CustomThemeModal(this.app, plugin, themeFromBase(base, name, newCustomThemeId()), (x) => void save(x)).open();
          })
        );
      }
    });
    return {
      type: "page",
      name: t("customTheme.heading"),
      desc: t("settings.customThemes.desc"),
      displayValue: () => t("settings.page.themeCount", { n: plugin.settings.customThemes.length }),
      items: rows
    };
  }
};
function renderFallback(el, items, tab) {
  for (const raw of items) {
    const item = raw;
    if ("type" in item && (item.type === "group" || item.type === "list" || item.type === "page")) {
      const heading = item.type === "page" ? item.name : item.heading;
      if (heading) new import_obsidian7.Setting(el).setName(heading).setHeading();
      renderFallback(el, item.items ?? [], tab);
      continue;
    }
    const def = item;
    const setting = new import_obsidian7.Setting(el).setName(def.name);
    if (def.desc) setting.setDesc(def.desc);
    if (def.render) {
      def.render(setting, void 0);
      continue;
    }
    const c = def.control;
    if (!c) continue;
    const value = tab.getControlValue(c.key);
    const set = (v) => void tab.setControlValue(c.key, v);
    switch (c.type) {
      case "toggle":
        setting.addToggle((tg) => tg.setValue(Boolean(value)).onChange(set));
        break;
      case "dropdown":
        setting.addDropdown((d) => d.addOptions(c.options).setValue(String(value)).onChange(set));
        break;
      case "text":
        setting.addText((tx) => tx.setPlaceholder(c.placeholder ?? "").setValue(typeof value === "string" ? value : "").onChange(set));
        break;
      case "number":
        setting.addText((tx) => {
          tx.inputEl.type = "number";
          tx.setValue(String(value)).onChange((v) => {
            const n = Number(v);
            if (!c.validate || !c.validate(n)) set(n);
          });
        });
        break;
      default:
        break;
    }
  }
}
var NoteSuggest = class extends import_obsidian7.AbstractInputSuggest {
  constructor(app, input) {
    super(app, input);
    this.input = input;
  }
  getSuggestions(query) {
    const q = query.trim().toLowerCase();
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.toLowerCase().includes(q)).sort((a, b) => a.path.localeCompare(b.path)).slice(0, 50);
  }
  renderSuggestion(file, el) {
    el.setText(file.path);
  }
  selectSuggestion(file) {
    this.setValue(file.path);
    this.input.dispatchEvent(new Event("input"));
    this.close();
  }
};

// src/view.ts
var import_obsidian8 = require("obsidian");

// src/export.ts
var INLINE_PROPS = [
  "position",
  "left",
  "top",
  "width",
  "height",
  "box-sizing",
  "display",
  "align-items",
  "justify-content",
  "gap",
  "flex",
  "padding",
  "margin",
  "border",
  "border-radius",
  "border-bottom",
  "background-color",
  "color",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-decoration",
  "white-space",
  "overflow-wrap",
  "word-break",
  "max-width",
  "vertical-align",
  // 展开的备注：超出最大高度的部分照画面裁掉，底部渐隐
  "overflow",
  "max-height",
  "mask-image",
  "-webkit-mask-image",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin"
];
var fontCssCache = /* @__PURE__ */ new Map();
function blobToDataUrl(blob) {
  return new Promise((resolve2, reject) => {
    const r3 = new FileReader();
    r3.onload = () => resolve2(r3.result);
    r3.onerror = () => reject(r3.error ?? new Error(t("export.readFailed")));
    r3.readAsDataURL(blob);
  });
}
async function collectFontCss(families) {
  const key = families.join("|").toLowerCase();
  const cached = fontCssCache.get(key);
  if (cached) return cached;
  const task = (async () => {
    const wanted = new Set(families.map((f) => f.toLowerCase()));
    const parts = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(rules)) {
        if (!(rule instanceof CSSFontFaceRule)) continue;
        const fam = rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim();
        if (!wanted.has(fam.toLowerCase())) continue;
        const m = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue("src"));
        if (!m) continue;
        try {
          const url = new URL(m[1], sheet.href ?? location.href).toString();
          const blob = await (await fetch(url)).blob();
          const data = await blobToDataUrl(blob);
          const style = rule.style.getPropertyValue("font-style") || "normal";
          const weight = rule.style.getPropertyValue("font-weight") || "normal";
          parts.push(`@font-face{font-family:"${fam}";font-style:${style};font-weight:${weight};src:url(${data})}`);
        } catch {
        }
      }
    }
    return parts.join("");
  })();
  fontCssCache.set(key, task);
  return task;
}
var mathCssCache = null;
function collectMathJaxCss() {
  if (mathCssCache) return mathCssCache;
  mathCssCache = (async () => {
    const style = document.getElementById("MJX-CHTML-styles");
    let css = "";
    try {
      css = [...style?.sheet?.cssRules ?? []].map((r3) => r3.cssText).join("\n");
    } catch {
      css = style?.textContent ?? "";
    }
    if (!css) return "";
    const urls = [...new Set([...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]))];
    for (const url of urls) {
      try {
        const blob = await (await fetch(url)).blob();
        const data = await blobToDataUrl(blob);
        css = css.split(url).join(data);
      } catch {
      }
    }
    return css;
  })();
  return mathCssCache;
}
function inlineStyles(orig, clone) {
  const cs = getComputedStyle(orig);
  const target = clone;
  for (const prop of INLINE_PROPS) {
    const v = cs.getPropertyValue(prop);
    if (v) target.style.setProperty(prop, v);
  }
  const oc = orig.children;
  const cc = clone.children;
  for (let i = 0; i < oc.length; i++) inlineStyles(oc[i], cc[i]);
}
async function buildSvg(canvas, opts = {}) {
  const bounds = canvas.getBounds();
  if (!bounds) throw new Error(t("export.nothing"));
  const pad = opts.padding ?? 32;
  const width = Math.ceil(bounds.w + pad * 2);
  const height = Math.ceil(bounds.h + pad * 2);
  const ox = -bounds.x + pad;
  const oy = -bounds.y + pad;
  const { nodes, edges } = canvas.layers;
  const boxes = [...edges.querySelectorAll("rect.mm-box")].filter((r3) => r3.style.display !== "none").map((r3) => {
    const cs = getComputedStyle(r3);
    const a = (k) => r3.getAttribute(k) ?? "0";
    return `<rect x="${a("x")}" y="${a("y")}" width="${a("width")}" height="${a("height")}" rx="${a("rx")}" fill="${cs.fill}" fill-opacity="${cs.fillOpacity}" stroke="${cs.stroke}" stroke-opacity="${cs.strokeOpacity}" stroke-width="${cs.strokeWidth}" stroke-dasharray="${cs.strokeDasharray}"/>`;
  });
  const paths = [...edges.querySelectorAll("path")].filter((p) => p.style.display !== "none" && !p.classList.contains("is-peek") && !p.classList.contains("mm-rel-hit") && !p.classList.contains("mm-rel-draft")).map((p) => {
    const cs = getComputedStyle(p);
    const d = p.getAttribute("d") ?? "";
    const dash = cs.strokeDasharray && cs.strokeDasharray !== "none" ? ` stroke-dasharray="${cs.strokeDasharray}"` : "";
    if (p.classList.contains("mm-callout-tail")) return `<path d="${d}" fill="${cs.fill}" stroke="none"/>`;
    if (p.classList.contains("mm-rel-arrow")) return `<path d="${d}" fill="${cs.fill}" fill-opacity="${cs.opacity}" stroke="none"/>`;
    if (p.classList.contains("mm-rel-line")) return `<path d="${d}" fill="none" stroke="${cs.stroke}" stroke-opacity="${cs.opacity}" stroke-width="${cs.strokeWidth}" stroke-linecap="${cs.strokeLinecap}"${dash}/>`;
    return `<path d="${d}" fill="none" stroke="${cs.stroke}" stroke-width="${cs.strokeWidth}" stroke-linecap="${cs.strokeLinecap}" stroke-linejoin="${cs.strokeLinejoin}"${dash}/>`;
  });
  const clone = nodes.cloneNode(true);
  inlineStyles(nodes, clone);
  const origImgs = nodes.querySelectorAll("img");
  const cloneImgs = clone.querySelectorAll("img");
  await Promise.all(
    [...origImgs].map(async (img, i) => {
      try {
        const blob = await (await fetch(img.src)).blob();
        cloneImgs[i].src = await blobToDataUrl(blob);
      } catch {
        cloneImgs[i].remove();
      }
      cloneImgs[i].removeAttribute("srcset");
      cloneImgs[i].style.width = `${img.clientWidth}px`;
      cloneImgs[i].style.height = `${img.clientHeight}px`;
    })
  );
  const origLabels = nodes.querySelectorAll(".mm-label");
  const cloneLabels = clone.querySelectorAll(".mm-label");
  origLabels.forEach((label, i) => {
    const lh = parseFloat(getComputedStyle(label).lineHeight) || 20;
    const scale = canvas.el.getBoundingClientRect().width / Math.max(1, canvas.el.clientWidth);
    const h = label.getBoundingClientRect().height / (scale || 1);
    const zoom = canvas.k || 1;
    if (h / zoom <= lh * 1.5) cloneLabels[i].setCssStyles({ whiteSpace: "nowrap" });
  });
  clone.querySelectorAll(".mm-toggle:not(.is-folded), .mm-img-handle, .mm-width-handle, .mm-range-handle, .mm-summary-handle, .mm-callout-icon, .mm-callout.is-peek, .mm-note-card-fold, .mm-note-card-resize, .mm-quiz-tag, .mm-pdf-jump").forEach((t3) => t3.remove());
  clone.querySelectorAll(".is-selected, .is-drop-target, .mm-rel-label.is-active").forEach((n) => {
    n.setCssStyles({ boxShadow: "none" });
  });
  clone.querySelectorAll("[class]").forEach((n) => {
    if (!n.closest("mjx-container")) n.removeAttribute("class");
  });
  clone.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));
  clone.setCssStyles({ position: "absolute", left: `${ox}px`, top: `${oy}px` });
  const xhtml = new XMLSerializer().serializeToString(clone);
  const bg = opts.background === void 0 ? getComputedStyle(canvas.el).backgroundColor : opts.background;
  let fontCss = "";
  if (opts.embedFonts !== false) {
    const families = getComputedStyle(canvas.el).fontFamily.split(",").map((f) => f.replace(/["']/g, "").trim()).filter(Boolean);
    fontCss = await collectFontCss(families);
    if (clone.querySelector("mjx-container")) fontCss += await collectMathJaxCss();
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` + (fontCss ? `<defs><style>${fontCss}</style></defs>` : "") + (bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : "") + `<g transform="translate(${ox} ${oy})">${boxes.join("")}${paths.join("")}</g><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${width}px;height:${height}px;overflow:hidden">${xhtml}</div></foreignObject></svg>`;
  return { svg, width, height };
}
async function svgToPng(exp, scale = 2) {
  const img = new Image();
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(exp.svg)}`;
  await new Promise((resolve2, reject) => {
    img.onload = () => resolve2();
    img.onerror = () => reject(new Error(t("export.svgRenderFailed")));
    img.src = url;
  });
  const c = createEl("canvas");
  c.width = Math.round(exp.width * scale);
  c.height = Math.round(exp.height * scale);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error(t("export.noCanvas"));
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  return new Promise((resolve2, reject) => {
    c.toBlob((b) => b ? resolve2(b) : reject(new Error(t("export.pngEncodeFailed"))), "image/png");
  });
}

// src/outline.ts
var OutlinePanel = class {
  constructor(container, canvas, onClose) {
    this.canvas = canvas;
    this.rows = /* @__PURE__ */ new Map();
    this.editing = null;
    this.disposers = [];
    this.el = container;
    this.el.classList.add("mm-outline");
    this.el.tabIndex = 0;
    const header = createDiv();
    header.className = "mm-outline-header";
    const title = createSpan();
    title.textContent = t("outline.title");
    const close = createEl("button");
    close.type = "button";
    close.className = "mm-tool mm-outline-close";
    canvas.tipFor(close, t("outline.close"), "left");
    close.textContent = "\xD7";
    close.addEventListener("click", onClose);
    header.append(title, close);
    this.list = createDiv();
    this.list.className = "mm-outline-list";
    this.el.append(header, this.list);
    const onKey = (ev) => this.onKeyDown(ev);
    this.el.addEventListener("keydown", onKey);
    this.disposers.push(() => this.el.removeEventListener("keydown", onKey));
    this.refresh();
  }
  destroy() {
    this.editing?.editor.destroy();
    this.editing = null;
    for (const d of this.disposers) d();
    this.el.replaceChildren();
    this.el.classList.remove("mm-outline");
  }
  /** 按当前树重建所有行；折叠的子树不显示 */
  refresh() {
    const doc = this.canvas.getDoc();
    if (!doc) return;
    if (this.editing) return;
    const scroll = this.list.scrollTop;
    this.list.replaceChildren();
    this.rows.clear();
    const primary = this.canvas.getPrimary();
    const visit = (node) => {
      const row = createDiv();
      row.className = "mm-outline-row";
      row.dataset.id = node.id;
      row.style.setProperty("--depth", String(node.depth));
      if (node === primary) row.classList.add("is-selected");
      if (isSummaryTopic(node)) row.classList.add("is-summary-topic");
      const chevron = createSpan();
      chevron.className = "mm-outline-chevron" + (node.children.length ? "" : " is-leaf") + (node.folded ? " is-folded" : "");
      chevron.textContent = node.children.length ? "\u25BE" : "";
      chevron.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.canvas.toggleFold(node);
      });
      row.append(chevron);
      if (node.color) {
        const dot = createSpan();
        dot.className = "mm-outline-dot";
        dot.dataset.color = node.color;
        if (!/^[a-z]+$/.test(node.color)) dot.style.background = node.color;
        row.append(dot);
      }
      const text = createSpan();
      text.className = "mm-outline-text";
      if (plainText(node.text)) this.canvas.renderOutlineText(text, node.text);
      else text.textContent = node.depth === 0 ? t("canvas.centralTopic") : "";
      row.append(text);
      if (node.note) {
        const n = createSpan();
        n.className = "mm-outline-note";
        n.textContent = "\u2261";
        row.append(n);
      }
      row.addEventListener("click", () => {
        this.canvas.select(node);
        this.canvas.centerOn(node);
        this.el.focus({ preventScroll: true });
      });
      row.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        this.startRename(node);
      });
      this.list.append(row);
      this.rows.set(node.id, row);
      for (const c of withTopics(visibleChildren(node))) visit(c);
    };
    visit(doc.root);
    this.list.scrollTop = scroll;
  }
  syncSelection(primary) {
    for (const row2 of this.rows.values()) row2.classList.remove("is-selected");
    if (!primary) return;
    const row = this.rows.get(primary.id);
    if (!row) return;
    row.classList.add("is-selected");
    row.scrollIntoView({ block: "nearest" });
  }
  visibleNodes() {
    const doc = this.canvas.getDoc();
    if (!doc) return [];
    const out = [];
    const visit = (n) => {
      out.push(n);
      for (const c of withTopics(visibleChildren(n))) visit(c);
    };
    visit(doc.root);
    return out;
  }
  onKeyDown(ev) {
    if (this.editing) {
      if (ev.isComposing || ev.keyCode === 229) {
        ev.stopPropagation();
        return;
      }
      if (ev.key === "Enter") {
        ev.preventDefault();
        this.commitRename();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        this.commitRename(true);
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        const node2 = this.editing.node;
        this.commitRename();
        if (ev.shiftKey) this.canvas.outdentNode(node2);
        else this.canvas.indentNode(node2);
      }
      ev.stopPropagation();
      return;
    }
    const node = this.canvas.getPrimary();
    const list = this.visibleNodes();
    const idx = node ? list.indexOf(node) : -1;
    const alt = ev.altKey;
    switch (ev.key) {
      case "ArrowUp":
      case "ArrowDown": {
        ev.preventDefault();
        if (alt && node) {
          this.canvas.moveSibling(node, ev.key === "ArrowUp" ? -1 : 1);
          return;
        }
        const next = list[ev.key === "ArrowUp" ? Math.max(0, idx - 1) : Math.min(list.length - 1, idx + 1)];
        if (next) {
          this.canvas.select(next);
          this.canvas.centerOn(next);
        }
        return;
      }
      case "Tab":
        ev.preventDefault();
        if (!node) return;
        if (ev.shiftKey) this.canvas.outdentNode(node);
        else this.canvas.indentNode(node);
        return;
      case "Enter": {
        ev.preventDefault();
        if (!node) return;
        const created = node.parent ? this.canvas.insertSibling(node) : this.canvas.insertChild(node);
        if (created) this.startRename(created, true);
        return;
      }
      case "Delete":
      case "Backspace":
        ev.preventDefault();
        if (node) this.canvas.deleteNode(node);
        return;
      case " ":
        ev.preventDefault();
        if (node?.children.length) this.canvas.toggleFold(node);
        return;
      case "F2":
        ev.preventDefault();
        if (node) this.startRename(node);
        return;
      default:
        return;
    }
  }
  startRename(node, isNew = false) {
    if (!this.canvas.isEditable()) return;
    if (this.editing) this.commitRename();
    const row = this.rows.get(node.id);
    const text = row?.querySelector(".mm-outline-text");
    if (!row || !text) return;
    this.canvas.select(node);
    row.classList.add("is-editing");
    const editor = new InlineEditor(text, {
      text: node.text,
      selectAll: true,
      multiline: false,
      linkTitle: this.canvas.linkTitle,
      hideSyntax: this.canvas.hideSyntax(),
      // Enter、Esc、Tab 走面板的按键处理（编辑中它会拦下事件，不再往面板上冒）；别的键归编辑框
      onKey: (ev) => {
        this.onKeyDown(ev);
        return ev.defaultPrevented;
      },
      onBlur: () => {
        if (this.editing?.editor === editor) this.commitRename();
      }
    });
    this.editing = { node, editor, isNew };
  }
  commitRename(cancel = false) {
    const e = this.editing;
    if (!e) return;
    this.editing = null;
    const raw = e.editor.savedText.replace(/\s*\n\s*/g, " ").trim();
    e.editor.destroy();
    if (cancel ? e.isNew : raw === "" && e.isNew) {
      this.canvas.deleteNode(e.node);
      this.el.focus({ preventScroll: true });
      return;
    }
    if (!cancel && raw !== e.node.text) this.canvas.renameNode(e.node, raw);
    else this.refresh();
    this.el.focus({ preventScroll: true });
  }
};

// src/view.ts
var VIEW_TYPE_MINDMAP = "mindmap";
function foldedSignature(doc) {
  const out = [];
  walk(doc.root, (n) => {
    if (n.folded) out.push(pathOf(n));
  });
  return out.join("\n");
}
var MindMapView = class extends import_obsidian8.TextFileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    /** 页面预览（hover-link）需要宿主提供这个字段 */
    this.hoverPopover = null;
    this.canvas = null;
    this.outline = null;
    this.outlineHost = null;
    this.history = new History();
    this.doc = null;
    this.following = false;
    // ---------- PDF 自动摘录（见 pdf-excerpt.ts） ----------
    this.excerptAction = null;
    /** 链接带过来的 #^块id / #标题（Obsidian 打开 [[笔记#…]] 时传进来）：内容还没读进来就先记着 */
    this.pendingSubpath = null;
    this.viewportTimer = null;
    this.restoringViewport = false;
    /** 脑图这边的文本。文件在外部变了时，Obsidian 调 setViewData 之前已经把 this.data 换成磁盘内容，本地版本靠这个找回 */
    this.local = "";
    /** 上次读入或写盘时磁盘上的文本，外部改动和本地没落盘的编辑合并时的基准 */
    this.disk = null;
    /** 上次保存时折叠着的节点（路径），判断这次改动有没有改折叠 */
    this.lastFolds = null;
    this.isPlaintext = false;
    this.scope = new import_obsidian8.Scope(this.app.scope);
    this.scope.register(["Mod"], "f", () => {
      this.canvas?.openSearch();
      return false;
    });
    this.scope.register(["Mod"], "k", () => {
      void this.canvas?.linkSelectedToNote();
      return false;
    });
    this.scope.register(["Mod"], "Enter", (ev) => {
      const own = this.plugin.ownHotkeyCommand(ev);
      const commands = this.app.commands;
      if (own && own !== `${this.plugin.manifest.id}:insert-parent` && commands?.executeCommandById) commands.executeCommandById(own);
      else this.canvas?.handleModEnter(ev);
      return false;
    });
    for (const [k, kind] of [["b", "bold"], ["i", "italic"]]) {
      this.scope.register(["Mod"], k, (ev) => {
        const own = this.plugin.ownHotkeyCommand(ev);
        const commands = this.app.commands;
        if (own && commands?.executeCommandById) commands.executeCommandById(own);
        else this.canvas?.formatText({ kind });
        return false;
      });
    }
  }
  linkSelectedToNote() {
    return this.canvas?.linkSelectedToNote() ?? Promise.resolve();
  }
  setToolbarPosition(pos) {
    this.canvas?.setToolbarPosition(pos);
  }
  focusSelected() {
    const n = this.canvas?.getPrimary();
    if (n) this.canvas?.focusOn(n);
  }
  exitFocus() {
    this.canvas?.exitFocus();
  }
  copySelectedNodeLink() {
    const n = this.canvas?.getPrimary();
    return n ? this.canvas?.copyNodeLink(n) ?? Promise.resolve() : Promise.resolve();
  }
  async toggleOutline() {
    if (this.outline) this.closeOutline();
    else this.openOutline();
    this.plugin.settings.outlineOpen = !!this.outline;
    await this.plugin.saveSettings();
  }
  openOutline() {
    if (this.outline || !this.canvas || !this.outlineHost) return;
    this.outline = new OutlinePanel(this.outlineHost, this.canvas, () => void this.toggleOutline());
    this.contentEl.addClass("has-outline");
  }
  closeOutline() {
    this.outline?.destroy();
    this.outline = null;
    this.contentEl.removeClass("has-outline");
  }
  openSearch() {
    this.canvas?.openSearch();
  }
  /** 折叠 / 展开选中的节点（画布里按 / 也是它） */
  toggleFoldSelected() {
    const n = this.canvas?.getPrimary();
    if (n?.children.length) this.canvas?.toggleFold(n);
  }
  /** 分屏联动：Markdown 光标在第 line 行，选中对应节点（只在看不见时挪画面） */
  followLine(text, line) {
    if (!this.canvas) return;
    const path = pathAtLine(text, line, this.plugin.rootRule());
    if (path === null || path === this.canvas.getSelectedPath()) return;
    this.following = true;
    try {
      this.canvas.followPath(path, this.plugin.settings.followExpand);
    } finally {
      this.following = false;
    }
  }
  /** 标记的定义变了：节点开头哪些算标记要重新认，不能复用旧的节点 DOM */
  redrawAll() {
    this.canvas?.redrawAll();
  }
  toggleNotes() {
    this.canvas?.toggleNotes();
  }
  toggleCallouts() {
    this.canvas?.toggleCallouts();
  }
  applyLock(locked) {
    this.canvas?.setLocked(locked);
  }
  /** state.json 被别的设备同步改过：按新的锁定、标注、备注状态更新这张图 */
  applyFileState() {
    const path = this.file?.path;
    const c = this.canvas;
    if (!path || !c) return;
    if (c.isLocked() !== this.plugin.isLocked(path)) c.setLocked(this.plugin.isLocked(path));
    let redraw = false;
    if (c.isCalloutsHidden() !== this.plugin.isCalloutsHidden(path)) {
      c.setCalloutsHidden(this.plugin.isCalloutsHidden(path));
      redraw = true;
    }
    if (c.isNotesExpanded() !== this.plugin.isNotesExpanded(path)) {
      c.setNotesExpanded(this.plugin.isNotesExpanded(path));
      redraw = true;
    }
    const cards = this.plugin.getNoteCards(path);
    if (JSON.stringify(cards ?? {}) !== JSON.stringify(c.getNoteCards())) {
      c.setNoteCards(cards);
      redraw = true;
    }
    if (redraw) c.render();
  }
  toggleLock() {
    if (!this.canvas || !this.file) return;
    this.canvas.setLocked(!this.canvas.isLocked());
    this.plugin.setLocked(this.file.path, this.canvas.isLocked());
  }
  toggleRecite() {
    this.canvas?.setRecite(!this.canvas.isRecite());
  }
  pasteExcerpt(text) {
    return this.canvas?.pasteText(text, false) ?? false;
  }
  isAlive() {
    return !!this.canvas && this.containerEl.isConnected;
  }
  /** 摘录开着时标题栏多一个高亮的按钮，点它关掉 */
  setExcerpting(on) {
    this.excerptAction?.remove();
    this.excerptAction = null;
    if (!on) return;
    this.excerptAction = this.addAction("file-input", t("action.stopExcerpt"), () => this.plugin.pdfExcerpt.toggle(this));
    this.excerptAction.addClass("is-active", "mm-excerpt-action");
  }
  fitSelectedBranch() {
    const n = this.canvas?.getPrimary();
    if (n) this.canvas?.fitBranch(n);
  }
  formatText(fmt2) {
    this.canvas?.formatText(fmt2);
  }
  formatColor(kind, index) {
    this.canvas?.formatColor(kind, index);
  }
  toggleBoxOnSelected() {
    this.canvas?.toggleBoxOnSelected();
  }
  toggleSummaryOnSelected() {
    this.canvas?.toggleSummaryOnSelected();
  }
  runNodeCommand(cmd) {
    this.canvas?.runNodeCommand(cmd);
  }
  /** 自定义主题改了之后重画（主题 id 不变，样式和行为可能变了） */
  refreshTheme() {
    const c = this.canvas;
    if (c) c.setTheme(c.getTheme());
  }
  setFoldLevel(level) {
    this.canvas?.setFoldLevel(level);
  }
  /** 和数字键一样：从选中的节点往下算 */
  showLevelFromSelected(level) {
    this.canvas?.setFoldLevel(level, this.canvas.getPrimary());
  }
  getViewType() {
    return VIEW_TYPE_MINDMAP;
  }
  getDisplayText() {
    return this.file?.basename ?? t("view.displayText");
  }
  getIcon() {
    return MINDMAP_ICON;
  }
  async onOpen() {
    this.contentEl.addClass("mm-view-content");
    this.addAction(MARKDOWN_ICON, t("menu.openAsMarkdown"), () => {
      if (this.file) void this.plugin.openAsMarkdown(this.file, this.leaf);
    });
    this.outlineHost = this.contentEl.createDiv({ cls: "mm-outline-host" });
    const host = this.contentEl.createDiv({ cls: "mm-canvas-host" });
    this.canvas = new MindMapCanvas(host, {
      structure: this.plugin.settings.defaultStructure,
      theme: this.plugin.settings.defaultTheme,
      editable: true,
      host: this.plugin.canvasHost(() => this.file?.path ?? "", this, this),
      onChange: (doc) => this.onDocChange(doc),
      onUndo: () => this.undo(),
      onRedo: () => this.redo(),
      onStructureChange: (s) => this.persistStructure(s),
      onThemeChange: (t3) => this.persistTheme(t3),
      onEdgeChange: (e) => this.persistEdge(e),
      onRender: () => this.outline?.refresh(),
      onSelectionChange: (primary) => {
        this.outline?.syncSelection(primary);
        this.rememberViewportSoon();
        if (!this.following) this.plugin.syncMarkdownToMap(this);
      },
      initialView: () => this.plugin.settings.openView,
      onViewChange: () => this.rememberViewportSoon(),
      onRevealInMarkdown: () => {
        if (this.file) void this.plugin.openAsMarkdown(this.file, this.leaf);
      },
      onToggleOutline: () => void this.toggleOutline(),
      onSideBySide: () => {
        if (this.file) void this.plugin.openSideBySide(this.file, this.leaf);
      },
      showHidden: () => this.plugin.showHidden,
      onToggleHidden: () => this.plugin.toggleShowHidden(),
      onLockChange: (locked) => {
        if (this.file) this.plugin.setLocked(this.file.path, locked);
      },
      toolbarPosition: this.plugin.settings.toolbarPosition,
      wheelZoom: () => this.plugin.settings.wheelAction === "zoom",
      notePreview: () => this.plugin.settings.notePreview,
      formatBar: () => this.plugin.settings.formatBar,
      centerOnSelect: () => this.plugin.settings.centerOnSelect,
      hideSyntax: () => this.plugin.settings.hideSyntax,
      widthHandleOnHover: () => this.plugin.settings.widthHandleOnHover,
      copyPlain: () => this.plugin.settings.copyPlain,
      showNodebar: () => this.plugin.settings.showNodebar,
      nodeColors: () => parseNodeColors(this.plugin.settings.nodeColors),
      textColors: () => parseColorList(this.plugin.settings.textColors),
      highlightColors: () => parseColorList(this.plugin.settings.highlightColors, true),
      marqueeDrag: () => this.plugin.settings.leftDrag === "select",
      caretAtEnd: () => this.plugin.settings.editCaret === "end",
      dragToFloat: () => this.plugin.settings.dragToFloat,
      calloutsHidden: () => this.plugin.isCalloutsHidden(this.file?.path ?? ""),
      onCalloutsHiddenChange: (hidden) => {
        if (this.file) this.plugin.setCalloutsHidden(this.file.path, hidden);
      },
      notesExpanded: () => this.plugin.isNotesExpanded(this.file?.path ?? ""),
      onNotesExpandedChange: (expanded) => {
        if (this.file) this.plugin.setNotesExpanded(this.file.path, expanded);
      },
      onNoteCardsChange: (cards) => {
        if (this.file) this.plugin.setNoteCards(this.file.path, cards);
      },
      notePopoverSize: this.plugin.notePopoverSize,
      ownsHotkey: (ev) => this.plugin.isOwnHotkey(ev),
      onToolbarPositionChange: (pos) => {
        this.plugin.settings.toolbarPosition = pos;
        void this.plugin.saveSettings();
        this.plugin.applyToolbarPosition(this);
      }
    });
    if (this.plugin.settings.outlineOpen) this.openOutline();
  }
  getSelectedPath() {
    return this.canvas?.getSelectedPath() ?? null;
  }
  setEphemeralState(state) {
    super.setEphemeralState(state);
    const sub = state?.subpath;
    if (typeof sub !== "string" || !sub.replace(/^#/, "")) return;
    if (this.doc && this.canvas) this.canvas.revealSubpath(sub);
    else this.pendingSubpath = sub;
  }
  /** 选中路径对应的节点并移到中间（从 Markdown 切回来时） */
  revealPath(path) {
    this.canvas?.revealPath(path);
  }
  /** 平移、缩放、选中变了就记下来（攒 300ms），下次打开这个文件时恢复 */
  rememberViewportSoon() {
    if (this.viewportTimer !== null) window.clearTimeout(this.viewportTimer);
    this.viewportTimer = window.setTimeout(() => this.rememberViewportNow(), 300);
  }
  rememberViewportNow() {
    if (this.viewportTimer !== null) window.clearTimeout(this.viewportTimer);
    this.viewportTimer = null;
    if (!this.canvas || !this.file || !this.doc || this.restoringViewport) return;
    this.plugin.rememberViewport(this.file.path, { ...this.canvas.getViewState(), sel: this.canvas.getSelectedPath() });
  }
  /** 卸载前把正在输入的内容提交，Obsidian 随后会 save(true) 写盘 */
  async onUnloadFile(file) {
    this.rememberViewportNow();
    this.canvas?.flush();
    return super.onUnloadFile(file);
  }
  async onClose() {
    this.canvas?.flush();
    if (this.plugin.pdfExcerpt.isOn(this)) this.plugin.pdfExcerpt.stop();
    await super.onClose();
    this.outline?.destroy();
    this.outline = null;
    this.canvas?.destroy();
    this.canvas = null;
  }
  onPaneMenu(menu, source) {
    super.onPaneMenu(menu, source);
    menu.addItem(
      (item) => item.setTitle(t("menu.openAsMarkdown")).setIcon(MARKDOWN_ICON).setSection("pane").onClick(() => {
        if (this.file) void this.plugin.openAsMarkdown(this.file, this.leaf);
      })
    );
    menu.addItem((item) => item.setTitle(t("command.exportPng")).setIcon("image").setSection("pane").onClick(() => void this.exportPng()));
    menu.addItem((item) => item.setTitle(t("command.exportSvg")).setIcon("image").setSection("pane").onClick(() => void this.exportSvg()));
    menu.addItem((item) => item.setTitle(t("command.copyPng")).setIcon("copy").setSection("pane").onClick(() => void this.copyPng()));
  }
  // ---------- 导出 ----------
  async attachmentPath(ext) {
    if (!this.file) throw new Error(t("error.noOpenFile"));
    return this.app.fileManager.getAvailablePathForAttachment(`${this.file.basename}.${ext}`, this.file.path);
  }
  async exportPng() {
    if (!this.canvas) return;
    try {
      this.canvas.select(null);
      const blob = await svgToPng(await buildSvg(this.canvas), 2);
      const path = await this.attachmentPath("png");
      await this.app.vault.createBinary(path, await blob.arrayBuffer());
      new import_obsidian8.Notice(t("notice.exported", { path }));
    } catch (e) {
      new import_obsidian8.Notice(t("notice.exportFailed", { error: e.message }));
    }
  }
  async exportSvg() {
    if (!this.canvas) return;
    try {
      this.canvas.select(null);
      const { svg } = await buildSvg(this.canvas);
      const path = await this.attachmentPath("svg");
      await this.app.vault.create(path, svg);
      new import_obsidian8.Notice(t("notice.exported", { path }));
    } catch (e) {
      new import_obsidian8.Notice(t("notice.exportFailed", { error: e.message }));
    }
  }
  async copyPng() {
    if (!this.canvas) return;
    try {
      this.canvas.select(null);
      const blob = await svgToPng(await buildSvg(this.canvas), 2);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      new import_obsidian8.Notice(t("notice.copiedAsImage"));
    } catch (e) {
      new import_obsidian8.Notice(t("notice.copyFailedWithError", { error: e.message }));
    }
  }
  getViewData() {
    this.canvas?.syncPending();
    return this.data;
  }
  async save(clear) {
    const saving = super.save(clear);
    const saved = this.lastSavedData;
    if (saved !== null) this.disk = saved;
    return saving;
  }
  setViewData(data, clear) {
    if (clear) this.history.reset();
    if (!clear && this.canvas) {
      const merged = this.mergeWithLocal(data);
      this.disk = data;
      if (merged !== data) {
        if (merged !== this.data) {
          this.data = this.local = merged;
          this.reparse();
        }
        this.requestSave();
        return;
      }
    }
    this.disk = data;
    this.data = this.local = data;
    this.doc = this.parseText(data);
    this.lastFolds = foldedSignature(this.doc);
    this.applyFrontmatterOptions(this.doc);
    const saved = clear && this.file ? this.plugin.getViewport(this.file.path) : void 0;
    if (clear && this.file) this.canvas?.setCalloutsHidden(this.plugin.isCalloutsHidden(this.file.path));
    if (clear && this.file) this.canvas?.setNotesExpanded(this.plugin.isNotesExpanded(this.file.path));
    if (clear && this.file) this.canvas?.setNoteCards(this.plugin.getNoteCards(this.file.path));
    if (clear && this.file) this.canvas?.setLocked(this.plugin.isLocked(this.file.path));
    if (saved && this.canvas) {
      this.restoringViewport = true;
      this.canvas.setViewState(saved);
      this.restoringViewport = false;
    }
    this.canvas?.setDoc(this.doc);
    const sub = this.pendingSubpath;
    this.pendingSubpath = null;
    if (sub && this.canvas?.revealSubpath(sub)) return;
    if (saved?.sel != null) this.canvas?.selectPath(saved.sel);
  }
  /**
   * 文件在外部变了：脑图这边没落盘的编辑（已经进了文本的，和画布上还没提交的）和磁盘上的改动合到一起。
   * 两边改到同一处时以脑图这边为准，提示一下；磁盘上那次改动会被下次保存覆盖
   */
  mergeWithLocal(disk) {
    const base = this.disk;
    this.data = this.local;
    this.canvas?.flush();
    const ours = this.data;
    if (base === null) return ours;
    const merged = mergeExternal(base, ours, disk);
    if (merged !== null) return merged;
    new import_obsidian8.Notice(t("notice.externalConflict", { file: this.file?.basename ?? "" }));
    return ours;
  }
  /**
   * 旁边的 Markdown 编辑器正在改同一个文件：不等它落盘（约 2 秒），直接跟上。
   * 脑图这边有没提交的编辑时跳过，等落盘后走 setViewData 的正常合并。
   */
  syncFromEditor(text) {
    if (!this.canvas || text === this.data || this.canvas.isBusy()) return;
    this.data = text;
    this.setViewData(text, false);
  }
  clear() {
    this.data = this.local = "";
    this.disk = null;
    this.doc = null;
    this.history.reset();
  }
  applyFrontmatterOptions(doc) {
    if (!this.canvas) return;
    const structure = frontmatterValue(doc.frontmatter, "mindmap-structure");
    this.canvas.setStructure(isStructure(structure) ? structure : this.plugin.settings.defaultStructure);
    const theme = frontmatterValue(doc.frontmatter, "mindmap-theme");
    this.canvas.setTheme(isThemeId(theme) ? theme : this.plugin.settings.defaultTheme);
    this.canvas.setEdge(edgeFromFrontmatter((k) => frontmatterValue(doc.frontmatter, k)));
  }
  onDocChange(doc) {
    const next = preserveFormat(this.data, serializeMarkdown(doc), (text) => serializeMarkdown(this.parseText(text)));
    if (this.file && next !== this.data) this.plugin.fixHeadingLinks(this.file, strippedMarkerRenames(this.data, next));
    if (next === this.data) return;
    this.history.push(this.data);
    this.data = this.local = next;
    const folds = this.plugin.settings.foldFollow ? foldedSignature(doc) : null;
    if (folds !== null && folds !== this.lastFolds) {
      this.lastFolds = folds;
      void this.save();
      return;
    }
    this.requestSave();
  }
  persistTheme(theme) {
    if (!this.doc) return;
    const value = theme === this.plugin.settings.defaultTheme ? null : theme;
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-theme", value);
    if (!this.doc.frontmatter) this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    this.onDocChange(this.doc);
  }
  persistEdge(edge) {
    if (!this.doc) return;
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-edge", edge.shape ?? null);
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-edge-dash", edge.dashed === void 0 ? null : String(edge.dashed));
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-edge-corner", edge.sharp === void 0 ? null : edge.sharp ? "sharp" : "round");
    if (!this.doc.frontmatter) this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    this.onDocChange(this.doc);
  }
  persistStructure(structure) {
    if (!this.doc) return;
    const value = structure === this.plugin.settings.defaultStructure ? null : structure;
    this.doc.frontmatter = setFrontmatterValue(this.doc.frontmatter, "mindmap-structure", value);
    if (!this.doc.frontmatter) this.doc.frontmatter = setFrontmatterValue("", "mindmap", "true");
    this.onDocChange(this.doc);
  }
  undo() {
    if (this.canvas?.isLocked()) return;
    const prev = this.history.undo(this.data);
    if (prev === null) return;
    this.data = this.local = prev;
    this.reparse();
    this.requestSave();
  }
  redo() {
    if (this.canvas?.isLocked()) return;
    const next = this.history.redo(this.data);
    if (next === null) return;
    this.data = this.local = next;
    this.reparse();
    this.requestSave();
  }
  /** 影响解析结果的设置变了（比如中心主题规则）：按当前文本重新解析 */
  reloadFromSettings() {
    if (!this.doc) return;
    this.canvas?.flush();
    this.reparse();
  }
  /** 按这个视图的规则解析一段文本（文件名作兜底标题、中心主题规则、新节点的写法） */
  parseText(text) {
    return parseMarkdown(text, {
      fallbackTitle: this.file?.basename ?? "",
      ...this.plugin.rootRule(),
      // 只把标题当节点时新节点一律写成标题，能写到六级
      style: { maxHeadingLevel: this.plugin.settings.headingsOnly ? 6 : this.plugin.settings.maxHeadingLevel, indent: indentString(this.plugin.settings.indent) }
    });
  }
  reparse() {
    this.doc = this.parseText(this.data);
    this.applyFrontmatterOptions(this.doc);
    this.canvas?.setDoc(this.doc);
  }
};

// src/xmind-view.ts
var import_obsidian9 = require("obsidian");

// src/xmind.ts
var noLoss = () => ({ detached: 0, relationships: 0, summaries: 0, comments: 0, images: 0 });
function packagePath(src) {
  const m = /^xap:(.+)$/.exec((src ?? "").trim());
  return m ? m[1] : null;
}
function imageOf(src, width, align) {
  const path = packagePath(src);
  if (!path) return void 0;
  const w = Number.isFinite(width) && width > 0 ? Math.round(width) : void 0;
  return { src: path, width: w, after: align === "bottom" || align === "right" || void 0 };
}
function applyBoundary(topic, range, title) {
  const m = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(range ?? "");
  const box = (span) => ({ span: Math.max(1, span), title: cleanTitle(title).replace(/["%]/g, "") });
  if (!m) {
    if (range === "master" && !topic.box) topic.box = box(1);
    return;
  }
  const a = Number(m[1]);
  const b = Math.min(Number(m[2]), topic.children.length - 1);
  const start = topic.children[a];
  if (start && b >= a && !start.box) start.box = box(b - a + 1);
}
function applySummary(topic, range, text, sub) {
  const m = /^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(range ?? "");
  if (!m) return;
  const a = Number(m[1]);
  const b = Math.min(Number(m[2]), topic.children.length - 1);
  const start = topic.children[a];
  if (!start || b < a || start.summary) return;
  start.summary = { span: b - a + 1, text: cleanTitle(text).replace(/["%]/g, "") };
  if (sub?.children.length) start.summary.topic = sub;
}
function collectIds(t3, out) {
  if (t3.id) out.add(t3.id);
  for (const c of t3.children) {
    collectIds(c, out);
    if (c.summary?.topic) collectIds(c.summary.topic, out);
  }
}
async function inflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function readZip(buf) {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (dv.getUint32(i, true) === 101010256) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(t("xmind.notZip"));
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = /* @__PURE__ */ new Map();
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 33639248) throw new Error(t("xmind.zipCorrupt"));
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nlen));
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const data = bytes.subarray(start, start + csize);
    if (method === 0) entries.set(name, data);
    else if (method === 8) entries.set(name, await inflateRaw(data));
    else throw new Error(t("xmind.unsupportedCompression", { method }));
    p += 46 + nlen + elen + clen;
  }
  return entries;
}
function cleanTitle(s) {
  return (s ?? "").replace(/\s*[\r\n]+\s*/g, " ").trim();
}
function calloutText(titles) {
  const text = titles.map((s) => (s ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join("\n")).filter(Boolean).join("\n");
  return text || void 0;
}
function floatPos(x, y, i) {
  return Number.isFinite(x) && Number.isFinite(y) ? { x: Math.round(x), y: Math.round(y) } : { x: 360, y: 160 + i * 80 };
}
function fromJsonTopic(t3, lost = noLoss(), isRoot = false) {
  const fill = t3.style?.properties?.["fill"];
  const color = fill && /^#[0-9a-f]{6}/i.test(fill) ? fill.slice(0, 7).toLowerCase() : void 0;
  const notes = [];
  const plain = t3.notes?.plain?.content?.trim();
  if (plain) notes.push(plain);
  if (t3.labels?.length) notes.push(t3.labels.map((l) => `#${l.replace(/\s+/g, "-")}`).join(" "));
  const detached = t3.children?.detached ?? [];
  if (!isRoot) lost.detached += detached.length;
  lost.comments += t3.comments?.length ?? 0;
  const topic = {
    id: t3.id,
    title: cleanTitle(t3.title),
    note: notes.length ? notes.join("\n\n") : void 0,
    color,
    folded: t3.branch === "folded" || void 0,
    callout: calloutText((t3.children?.callout ?? []).map((c) => c.title)),
    image: imageOf(t3.image?.src, t3.image?.width, t3.image?.align),
    children: [
      ...(t3.children?.attached ?? []).map((c) => fromJsonTopic(c, lost)),
      ...isRoot ? detached.map((d, i) => ({ ...fromJsonTopic(d, lost), float: floatPos(d.position?.x, d.position?.y, i) })) : []
    ]
  };
  for (const b of t3.boundaries ?? []) applyBoundary(topic, b.range, b.title ?? "");
  for (const s of t3.summaries ?? []) {
    const st = t3.children?.summary?.find((x) => x.id === s.topicId);
    applySummary(topic, s.range, st?.title ?? "", st?.children?.attached?.length ? fromJsonTopic(st, lost) : void 0);
  }
  return topic;
}
function withRelationships(sheet, rels) {
  const ids = /* @__PURE__ */ new Set();
  collectIds(sheet.root, ids);
  const ok = rels.filter((r3) => r3.from && r3.to && r3.from !== r3.to && ids.has(r3.from) && ids.has(r3.to));
  sheet.lost.relationships += rels.length - ok.length;
  if (ok.length) sheet.relationships = ok;
  return sheet;
}
function parseContentJson(text) {
  const sheets = JSON.parse(text);
  return sheets.filter((s) => s.rootTopic).map((s, i) => {
    const lost = noLoss();
    const relationships = (s.relationships ?? []).map((r3) => ({ from: r3.end1Id ?? "", to: r3.end2Id ?? "", title: cleanTitle(r3.title) }));
    const root = fromJsonTopic(s.rootTopic, lost, true);
    return withRelationships({ title: cleanTitle(s.title) || t("xmind.sheet", { n: i + 1 }), root, lost }, relationships);
  });
}
function decodeEntities2(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (m, e) => {
    const low = e.toLowerCase();
    if (low === "lt") return "<";
    if (low === "gt") return ">";
    if (low === "amp") return "&";
    if (low === "quot") return '"';
    if (low === "apos") return "'";
    if (low.startsWith("#x")) return String.fromCodePoint(parseInt(low.slice(2), 16));
    if (low.startsWith("#")) return String.fromCodePoint(parseInt(low.slice(1), 10));
    return m;
  });
}
function parseXml(src) {
  const root = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const top = () => stack[stack.length - 1];
  let i = 0;
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    if (lt < 0) {
      top().text += decodeEntities2(src.slice(i));
      break;
    }
    if (lt > i) top().text += decodeEntities2(src.slice(i, lt));
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt);
      i = end < 0 ? src.length : end + 3;
      continue;
    }
    if (src.startsWith("<![CDATA[", lt)) {
      const end = src.indexOf("]]>", lt);
      top().text += src.slice(lt + 9, end < 0 ? src.length : end);
      i = end < 0 ? src.length : end + 3;
      continue;
    }
    if (src.startsWith("<?", lt) || src.startsWith("<!", lt)) {
      const end = src.indexOf(">", lt);
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    let j = lt + 1;
    let quote = "";
    while (j < src.length) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = "";
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ">") break;
      j++;
    }
    const tag2 = src.slice(lt + 1, j).trim();
    i = j + 1;
    if (tag2.startsWith("/")) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const selfClose = tag2.endsWith("/");
    const body = selfClose ? tag2.slice(0, -1) : tag2;
    const m = /^(\S+)\s*([\s\S]*)$/.exec(body);
    if (!m) continue;
    const attrs = {};
    for (const a of m[2].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decodeEntities2(a[2] ?? a[3] ?? "");
    const el = { name: m[1].replace(/^.*:/, ""), attrs, children: [], text: "" };
    top().children.push(el);
    if (!selfClose) stack.push(el);
  }
  return root;
}
function childrenByName(el, name) {
  return el.children.filter((c) => c.name === name);
}
function fromXmlTopic(el, lost = noLoss(), isRoot = false) {
  const title = cleanTitle(childrenByName(el, "title")[0]?.text ?? "");
  const notesEl = childrenByName(el, "notes")[0];
  const plain = notesEl ? childrenByName(notesEl, "plain")[0]?.text.trim() : void 0;
  const children = [];
  const floats = [];
  const callouts = [];
  for (const ch of childrenByName(el, "children")) {
    for (const topics of childrenByName(ch, "topics")) {
      if (topics.attrs["type"] === "callout") {
        for (const t3 of childrenByName(topics, "topic")) callouts.push(childrenByName(t3, "title")[0]?.text ?? "");
        continue;
      }
      if (topics.attrs["type"] === "detached") {
        if (!isRoot) {
          lost.detached += childrenByName(topics, "topic").length;
          continue;
        }
        for (const t3 of childrenByName(topics, "topic")) {
          const pos = childrenByName(t3, "position")[0];
          floats.push({ ...fromXmlTopic(t3, lost), float: floatPos(Number(pos?.attrs["svg:x"]), Number(pos?.attrs["svg:y"]), floats.length) });
        }
        continue;
      }
      if (topics.attrs["type"] !== "attached") continue;
      for (const t3 of childrenByName(topics, "topic")) children.push(fromXmlTopic(t3, lost));
    }
  }
  children.push(...floats);
  const img = childrenByName(el, "img")[0];
  const topic = {
    id: el.attrs["id"],
    title,
    note: plain || void 0,
    image: img ? imageOf(img.attrs["xhtml:src"] ?? img.attrs["src"], Number(img.attrs["svg:width"]), img.attrs["align"]) : void 0,
    folded: el.attrs["branch"] === "folded" || void 0,
    callout: calloutText(callouts),
    children
  };
  for (const bs of childrenByName(el, "boundaries")) {
    for (const b of childrenByName(bs, "boundary")) applyBoundary(topic, b.attrs["range"], childrenByName(b, "title")[0]?.text ?? "");
  }
  const summaryTopics = childrenByName(el, "children").flatMap((ch) => childrenByName(ch, "topics")).filter((ts) => ts.attrs["type"] === "summary").flatMap((ts) => childrenByName(ts, "topic"));
  for (const s of childrenByName(el, "summaries")) {
    for (const sm of childrenByName(s, "summary")) {
      const st = summaryTopics.find((x) => x.attrs["id"] === sm.attrs["topic-ref"]);
      const hasKids = !!st && childrenByName(st, "children").some((ch) => childrenByName(ch, "topics").some((ts) => childrenByName(ts, "topic").length));
      applySummary(topic, sm.attrs["range"], st ? childrenByName(st, "title")[0]?.text ?? "" : "", st && hasKids ? fromXmlTopic(st, lost, false) : void 0);
    }
  }
  return topic;
}
function parseContentXml(text) {
  const root = parseXml(text);
  const content = root.children.find((c) => c.name === "xmap-content") ?? root;
  return childrenByName(content, "sheet").map((s, i) => {
    const topic = childrenByName(s, "topic")[0];
    if (!topic) return null;
    const lost = noLoss();
    const relationships = childrenByName(s, "relationships").flatMap((r3) => childrenByName(r3, "relationship")).map((r3) => ({ from: r3.attrs["end1"] ?? "", to: r3.attrs["end2"] ?? "", title: cleanTitle(childrenByName(r3, "title")[0]?.text ?? "") }));
    const root2 = fromXmlTopic(topic, lost, true);
    return withRelationships({ title: cleanTitle(childrenByName(s, "title")[0]?.text ?? "") || t("xmind.sheet", { n: i + 1 }), root: root2, lost }, relationships);
  }).filter((s) => !!s);
}
async function parseXmind(buf) {
  const entries = await readZip(buf);
  const decoder = new TextDecoder();
  const json = entries.get("content.json");
  const xml = entries.get("content.xml");
  const sheets = json ? parseContentJson(decoder.decode(json)) : xml ? parseContentXml(decoder.decode(xml)) : null;
  if (!sheets) throw new Error(t("xmind.noContent"));
  for (const sheet of sheets) attachImages(sheet, sheet.root, entries);
  const comments = entries.get("comments.xml");
  if (comments) {
    const targets = [...decoder.decode(comments).matchAll(/<(?:\w+:)?comment\b[^>]*\bobject-id\s*=\s*"([^"]*)"/g)].map((m) => m[1]);
    for (const sheet of sheets) {
      const ids = /* @__PURE__ */ new Set();
      collectIds(sheet.root, ids);
      sheet.lost.comments += targets.filter((id) => ids.has(id)).length;
    }
  }
  return sheets;
}
function attachImages(sheet, topic, entries) {
  if (topic.image) {
    const data = entries.get(topic.image.src);
    if (data) (sheet.images ?? (sheet.images = /* @__PURE__ */ new Map())).set(topic.image.src, data);
    else {
      sheet.lost.images += 1;
      topic.image = void 0;
    }
  }
  for (const c of topic.children) attachImages(sheet, c, entries);
}
var IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  bmp: "image/bmp"
};
function imageExt(src) {
  return /\.([a-z0-9]+)$/i.exec(src)?.[1].toLowerCase() ?? "png";
}
function sheetImageUrls(sheet) {
  const urls = /* @__PURE__ */ new Map();
  for (const [src, data] of sheet.images ?? []) {
    urls.set(src, URL.createObjectURL(new Blob([data], { type: IMAGE_TYPES[imageExt(src)] ?? "application/octet-stream" })));
  }
  return {
    link: (src) => urls.get(src) ?? null,
    revoke: () => {
      for (const u of urls.values()) URL.revokeObjectURL(u);
      urls.clear();
    }
  };
}
function describeLost(lost) {
  const items = ["detached", "relationships", "summaries", "comments", "images"].filter((k) => lost[k] > 0).map((k) => t(`xmind.lost.${k}`, { n: lost[k] }));
  return items.length ? t("xmind.lost", { items: items.join(t("xmind.lost.sep")) }) : "";
}
function withImage(title, image2, link2) {
  if (!image2 || !link2) return title;
  const img = `![[${link2}${image2.width ? `|${image2.width}` : ""}]]`;
  if (!title) return img;
  return image2.after ? `${title} ${img}` : `${img} ${title}`;
}
function xmindSheetToDoc(sheet, style = {}, imageLink) {
  const st = { ...DEFAULT_STYLE, ...style };
  const maxHeading = Math.min(6, Math.max(1, st.maxHeadingLevel));
  const byId = /* @__PURE__ */ new Map();
  const build2 = (t3, parent, depth) => {
    const asHeading = depth + 1 <= maxHeading;
    const node = createNode({
      parent,
      text: withImage(t3.title, t3.image, t3.image && imageLink ? imageLink(t3.image.src) : null),
      note: t3.note ?? "",
      color: t3.color,
      folded: !!t3.folded,
      box: t3.box && { ...t3.box },
      // 概要主题和括住的兄弟同一层：父节点、层级都跟起始节点一样
      summary: t3.summary && (t3.summary.topic ? { span: t3.summary.span, text: "", topic: build2(t3.summary.topic, parent, depth) } : { span: t3.summary.span, text: t3.summary.text }),
      float: parent && !parent.parent && t3.float ? { ...t3.float } : void 0,
      callout: t3.callout,
      kind: asHeading ? "heading" : "list",
      level: asHeading ? depth + 1 : 0
    });
    if (t3.id) byId.set(t3.id, node);
    node.children = t3.children.map((c) => build2(c, node, depth + 1));
    return node;
  };
  const root = build2(sheet.root, null, 0);
  if (!root.text) root.text = sheet.title;
  let n = 0;
  for (const r3 of sheet.relationships ?? []) {
    const from = byId.get(r3.from);
    const to = byId.get(r3.to);
    if (!from || !to) continue;
    to.anchor ?? (to.anchor = `r${++n}`);
    (from.rels ?? (from.rels = [])).push({ to: to.anchor, label: r3.title.replace(/["%]/g, "").trim() });
  }
  return { root, frontmatter: "---\nmindmap: true\n---", preamble: "", rootFromHeading: true, style: st };
}
function xmindSheetToMarkdown(sheet, style = {}, imageLink) {
  return serializeMarkdown(xmindSheetToDoc(sheet, style, imageLink));
}

// src/xmind-view.ts
var VIEW_TYPE_XMIND = "mindmap-xmind";
var XmindView = class extends import_obsidian9.FileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.canvas = null;
    this.sheets = [];
    this.current = 0;
    this.sheetBar = null;
    this.lostBar = null;
    /** 当前工作表图片的 blob: 地址，换工作表、关视图时释放 */
    this.releaseImages = null;
    this.navigation = true;
  }
  getViewType() {
    return VIEW_TYPE_XMIND;
  }
  getDisplayText() {
    return this.file?.basename ?? "XMind";
  }
  getIcon() {
    return MINDMAP_ICON;
  }
  canAcceptExtension(extension) {
    return extension === "xmind";
  }
  async onOpen() {
    this.contentEl.addClass("mm-view-content");
    this.addAction(MARKDOWN_ICON, t("xmind.convert"), () => void this.convert());
    const host = this.contentEl.createDiv();
    this.canvas = new MindMapCanvas(host, {
      structure: this.plugin.settings.defaultStructure,
      theme: this.plugin.settings.defaultTheme,
      editable: false,
      host: this.plugin.canvasHost(() => this.file?.path ?? "", this)
    });
  }
  async onClose() {
    await super.onClose();
    this.canvas?.destroy();
    this.canvas = null;
    this.releaseImages?.();
    this.releaseImages = null;
  }
  async onLoadFile(file) {
    try {
      this.sheets = await parseXmind(await this.app.vault.readBinary(file));
    } catch (e) {
      this.sheets = [];
      new import_obsidian9.Notice(t("xmind.readFailed", { name: file.name, error: e.message }));
    }
    this.current = 0;
    this.renderSheet();
  }
  docStyle() {
    return { maxHeadingLevel: this.plugin.settings.maxHeadingLevel, indent: indentString(this.plugin.settings.indent) };
  }
  renderSheet() {
    if (!this.canvas) return;
    this.sheetBar?.remove();
    this.sheetBar = null;
    this.lostBar?.remove();
    this.lostBar = null;
    const sheet = this.sheets[this.current];
    const prev = this.releaseImages;
    this.releaseImages = null;
    if (!sheet) {
      prev?.();
      return;
    }
    const urls = sheetImageUrls(sheet);
    this.releaseImages = urls.revoke;
    this.canvas.setDoc(xmindSheetToDoc(sheet, this.docStyle(), urls.link));
    prev?.();
    const lost = describeLost(sheet.lost);
    if (lost) {
      this.lostBar = this.canvas.el.createDiv({ cls: "mm-xmind-lost", text: lost });
      this.lostBar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    }
    if (this.sheets.length > 1) {
      const bar = this.canvas.el.createDiv({ cls: "mm-sheets" });
      bar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
      this.sheets.forEach((s, i) => {
        const b = bar.createEl("button", { text: s.title, cls: i === this.current ? "is-active" : "" });
        b.addEventListener("click", () => {
          this.current = i;
          this.renderSheet();
        });
      });
      this.sheetBar = bar;
    }
  }
  async convert() {
    const file = this.file;
    const sheet = this.sheets[this.current];
    if (!file || !sheet) return;
    const folder = file.parent?.path ?? "";
    const base = this.sheets.length > 1 ? `${file.basename} - ${sheet.title}` : file.basename;
    let name = `${base}.md`;
    for (let i = 1; this.app.vault.getAbstractFileByPath(folder && folder !== "/" ? `${folder}/${name}` : name); i++) {
      name = `${base} ${i}.md`;
    }
    const path = folder && folder !== "/" ? `${folder}/${name}` : name;
    const links = /* @__PURE__ */ new Map();
    let n = 0;
    for (const [src, data] of sheet.images ?? []) {
      const attachment = await this.app.fileManager.getAvailablePathForAttachment(`${name.replace(/\.md$/, "")} ${++n}.${imageExt(src)}`, path);
      const saved = await this.app.vault.createBinary(attachment, data.slice().buffer);
      links.set(src, this.app.metadataCache.fileToLinktext(saved, path));
    }
    let md = xmindSheetToMarkdown(sheet, this.docStyle(), (src) => links.get(src) ?? null);
    const icon2 = this.plugin.settings.listIcon;
    if (icon2) md = md.replace(/^---\nmindmap: true\n/, `---
mindmap: true
icon: ${icon2}
`);
    const created = await this.app.vault.create(path, md);
    await this.leaf.setViewState({ type: VIEW_TYPE_MINDMAP, state: { file: created.path }, active: true });
    const lost = describeLost(sheet.lost);
    new import_obsidian9.Notice(t("xmind.converted", { path: created.path }) + (lost ? `
${lost}` : ""), lost ? 8e3 : void 0);
  }
};

// src/embed.ts
var import_obsidian10 = require("obsidian");
function registerMindMapEmbeds(plugin) {
  const registry2 = plugin.app.embedRegistry;
  if (!registry2?.registerExtension) return;
  const create = (ctx, file, subpath) => new MindMapEmbed(plugin, ctx, file, subpath);
  if (!registry2.embedByExtension.xmind) {
    registry2.registerExtension("xmind", create);
    plugin.register(() => registry2.unregisterExtension("xmind"));
  }
  const original = registry2.embedByExtension.md;
  if (original) {
    registry2.unregisterExtension("md");
    registry2.registerExtension(
      "md",
      (ctx, file, subpath) => plugin.isMindMapFile(file.path) ? create(ctx, file, subpath) : original(ctx, file, subpath)
    );
    plugin.register(() => {
      registry2.unregisterExtension("md");
      registry2.registerExtension("md", original);
    });
  }
}
var MindMapEmbed = class extends import_obsidian10.Component {
  constructor(plugin, ctx, file, subpath = "") {
    super();
    this.plugin = plugin;
    this.ctx = ctx;
    this.file = file;
    this.subpath = subpath;
    this.canvas = null;
    this.wrap = null;
    this.lastHeight = 0;
    /** 嵌入的 .xmind 里的图片做成的 blob: 地址，重读或卸载时释放 */
    this.releaseImages = null;
    this.bounds = null;
  }
  /** 放在白板卡片里：卡片多大就铺多大，而不是按图的大小算高度 */
  inCanvas() {
    return !!this.ctx.containerEl.closest(".canvas-node");
  }
  onload() {
    this.registerEvent(
      this.plugin.app.vault.on("modify", (f) => {
        if (f === this.file) void this.loadFile();
      })
    );
  }
  onunload() {
    this.releaseImages?.();
    this.releaseImages = null;
    this.canvas?.destroy();
    this.canvas = null;
    this.wrap?.remove();
    this.wrap = null;
  }
  async loadFile() {
    const { doc, lost, release } = await this.readDoc();
    if (!doc) {
      release?.();
      return;
    }
    const settings = this.plugin.settings;
    const fm = (k) => frontmatterValue(doc.frontmatter, k);
    const structure = fm("mindmap-structure");
    const theme = fm("mindmap-theme");
    if (!this.canvas) {
      this.ctx.containerEl.addClass("mm-file-embed");
      const wrap2 = this.ctx.containerEl.createDiv({ cls: "mm-codeblock" });
      this.wrap = wrap2;
      this.canvas = new MindMapCanvas(wrap2, {
        structure: isStructure(structure) ? structure : settings.defaultStructure,
        theme: isThemeId(theme) ? theme : settings.defaultTheme,
        edge: edgeFromFrontmatter(fm),
        editable: false,
        embedded: true,
        toolbarPosition: settings.toolbarPosition,
        wheelZoom: () => settings.wheelAction === "zoom",
        notePreview: () => settings.notePreview,
        formatBar: () => settings.formatBar,
        centerOnSelect: () => settings.centerOnSelect,
        hideSyntax: () => settings.hideSyntax,
        widthHandleOnHover: () => settings.widthHandleOnHover,
        copyPlain: () => settings.copyPlain,
        showNodebar: () => settings.showNodebar,
        nodeColors: () => parseNodeColors(settings.nodeColors),
        textColors: () => parseColorList(settings.textColors),
        highlightColors: () => parseColorList(settings.highlightColors, true),
        marqueeDrag: () => settings.leftDrag === "select",
        caretAtEnd: () => settings.editCaret === "end",
        dragToFloat: () => settings.dragToFloat,
        notesExpanded: () => settings.notesExpanded,
        notePopoverSize: this.plugin.notePopoverSize,
        host: this.plugin.canvasHost(() => this.ctx.sourcePath, this),
        onOpenFile: () => void this.plugin.app.workspace.openLinkText(this.file.path, this.ctx.sourcePath),
        onLayout: (bounds) => {
          this.bounds = bounds;
          this.ctx.containerEl.win.requestAnimationFrame(() => this.resize());
        }
      });
      let last = "";
      const ro = new ResizeObserver(() => {
        const size = this.inCanvas() ? `${wrap2.clientWidth}x${wrap2.clientHeight}` : String(wrap2.clientWidth);
        if (size === last) return;
        last = size;
        this.resize();
      });
      ro.observe(wrap2);
      this.register(() => ro.disconnect());
    }
    this.canvas.setDoc(doc);
    this.releaseImages?.();
    this.releaseImages = release ?? null;
    this.focusSubpath(doc.root);
    this.wrap?.querySelector(".mm-xmind-lost")?.remove();
    if (lost) this.wrap?.createDiv({ cls: "mm-xmind-lost", text: lost });
  }
  /**
   * 预览框高度：宽图按宽度缩小来适应，高度也按同样的比例算，免得下面空出一大片。
   * 高度变了要重新适应一次，不然图还按旧尺寸摆着
   */
  resize() {
    const wrap2 = this.wrap;
    const b = this.bounds;
    if (!wrap2 || !b || !wrap2.clientWidth) return;
    if (this.inCanvas()) {
      this.ctx.containerEl.addClass("mm-in-canvas");
      this.canvas?.fit();
      return;
    }
    const k = Math.min(1, Math.max(0.2, (wrap2.clientWidth - 96) / Math.max(1, b.w)));
    const h = Math.min(this.plugin.settings.codeBlockMaxHeight, Math.max(200, Math.round(b.h * k + 96 + this.toolbarRoom())));
    if (h !== this.lastHeight) {
      this.lastHeight = h;
      wrap2.setCssStyles({ height: `${h}px` });
    }
    this.canvas?.fit();
  }
  /** 工具栏在上下边时，预览框要多出它占的高度，图才不会被挡住 */
  toolbarRoom() {
    const bar = this.canvas?.toolbarInsets();
    return bar ? bar.top + bar.bottom : 0;
  }
  /** 链接指向某个节点就聚焦到它（见 findSubpathNode）。找不到就显示整张图 */
  focusSubpath(root) {
    const canvas = this.canvas;
    if (!canvas || !this.subpath) return;
    const found = findSubpathNode(root, this.subpath);
    if (!found || found === root || canvas.getFocus() === found) return;
    canvas.focusOn(found);
    canvas.select(null);
  }
  /** release：.xmind 图片的 blob: 地址，换上新图之后再释放 */
  async readDoc() {
    const settings = this.plugin.settings;
    const style = { maxHeadingLevel: settings.maxHeadingLevel, indent: indentString(settings.indent) };
    const vault = this.plugin.app.vault;
    try {
      if (this.file.extension === "xmind") {
        const sheet = (await parseXmind(await vault.readBinary(this.file)))[0];
        if (!sheet) return { doc: null, lost: "" };
        const urls = sheetImageUrls(sheet);
        return { doc: xmindSheetToDoc(sheet, style, urls.link), lost: describeLost(sheet.lost), release: urls.revoke };
      }
      return { doc: parseMarkdown(await vault.cachedRead(this.file), { fallbackTitle: this.file.basename, style, ...this.plugin.rootRule() }), lost: "" };
    } catch (e) {
      this.ctx.containerEl.setText(t("xmind.readFailed", { name: this.file.name, error: e.message }));
      return { doc: null, lost: "" };
    }
  }
};

// src/state.ts
var SECTIONS = ["hiddenCallouts", "locked", "notesExpanded", "noteCards"];
var VIEWPORT_KEY = "gogoga-mindmap-viewports";
var MAX_VIEWPORTS = 50;
var empty = () => ({ hiddenCallouts: {}, locked: {}, notesExpanded: {}, noteCards: {} });
var num = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : void 0;
function cleanCards(v) {
  if (!v || typeof v !== "object") return void 0;
  const out = {};
  for (const [k, c] of Object.entries(v)) {
    if (!c || typeof c !== "object") continue;
    const r3 = c;
    const card = {};
    if (r3.collapsed === true) card.collapsed = true;
    const w = num(r3.w);
    const h = num(r3.h);
    if (w) card.w = w;
    if (h) card.h = h;
    if (Object.keys(card).length) out[k] = card;
  }
  return Object.keys(out).length ? out : void 0;
}
function normalize2(raw) {
  const out = empty();
  if (!raw || typeof raw !== "object") return out;
  for (const s of SECTIONS) {
    const v = raw[s];
    if (!v || typeof v !== "object") continue;
    for (const [k, b] of Object.entries(v)) {
      if (s === "noteCards") {
        const cards = cleanCards(b);
        if (cards) out.noteCards[k] = cards;
      } else if (typeof b === "boolean") out[s][k] = b;
    }
  }
  return out;
}
var FileStateStore = class {
  constructor(adapter, file) {
    this.adapter = adapter;
    this.file = file;
    this.data = empty();
    /** 上次读到 / 写出时文件的修改时间：写之前对一下，别的设备同步过来改过就先合并 */
    this.mtime = 0;
    /** 读进来以后本机改过的键（值为 undefined 表示删掉），合并时盖在磁盘内容上 */
    this.dirty = /* @__PURE__ */ new Map();
    this.timer = null;
    this.saving = null;
  }
  async load() {
    try {
      if (!await this.adapter.exists(this.file)) return;
      this.data = normalize2(JSON.parse(await this.adapter.read(this.file)));
      this.mtime = (await this.adapter.stat(this.file))?.mtime ?? 0;
    } catch {
      this.data = empty();
    }
  }
  get(section, path) {
    return this.data[section][path];
  }
  set(section, path, value) {
    const sec = this.data[section];
    if (!path || JSON.stringify(sec[path]) === JSON.stringify(value)) return;
    if (value === void 0) delete sec[path];
    else sec[path] = value;
    this.dirty.set(`${section}${path}`, { section, path, value });
    this.saveSoon();
  }
  /** 迁移用：只补上还没有的键，已有的（比如别的设备先迁好的）不覆盖 */
  fill(section, entries) {
    for (const [path, value] of Object.entries(entries)) if (this.data[section][path] === void 0) this.set(section, path, value);
  }
  rename(oldPath, newPath) {
    for (const s of SECTIONS) {
      const v = this.data[s][oldPath];
      if (v === void 0) continue;
      this.set(s, oldPath, void 0);
      this.set(s, newPath, v);
    }
  }
  remove(path) {
    for (const s of SECTIONS) this.set(s, path, void 0);
  }
  /** 窗口重新拿到焦点时：别的设备同步过来改过，就读回来（本机没改动时） */
  async refresh() {
    if (this.dirty.size || this.saving) return false;
    const st = await this.adapter.stat(this.file).catch(() => null);
    if (!st || st.mtime === this.mtime) return false;
    await this.load();
    return true;
  }
  saveSoon() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, 500);
  }
  async flush() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    while (this.saving) await this.saving;
    if (!this.dirty.size) return;
    this.saving = this.write().finally(() => this.saving = null);
    await this.saving;
  }
  async write() {
    const changes = [...this.dirty.values()];
    this.dirty.clear();
    try {
      const st = await this.adapter.stat(this.file);
      if (st && st.mtime !== this.mtime) {
        const disk = normalize2(JSON.parse(await this.adapter.read(this.file)));
        for (const c of changes) {
          const sec = disk[c.section];
          if (c.value === void 0) delete sec[c.path];
          else sec[c.path] = c.value;
        }
        this.data = disk;
      }
    } catch {
    }
    const out = {};
    for (const s of SECTIONS) if (Object.keys(this.data[s]).length) out[s] = this.data[s];
    await this.adapter.write(this.file, JSON.stringify(out, null, 2) + "\n");
    this.mtime = (await this.adapter.stat(this.file))?.mtime ?? Date.now();
  }
};
var ViewportStore = class {
  constructor(app) {
    this.app = app;
    const raw = this.app.loadLocalStorage(VIEWPORT_KEY);
    let parsed = raw;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }
    this.all = parsed && typeof parsed === "object" ? parsed : {};
  }
  get(path) {
    return this.all[path];
  }
  set(path, vp) {
    this.all[path] = vp;
    const keys = Object.keys(this.all);
    if (keys.length > MAX_VIEWPORTS) {
      keys.sort((a, b) => this.all[a].at - this.all[b].at);
      for (const k of keys.slice(0, keys.length - MAX_VIEWPORTS)) delete this.all[k];
    }
    this.save();
  }
  /** 迁移用：只补上还没有的 */
  fill(entries) {
    var _a;
    for (const [k, v] of Object.entries(entries)) (_a = this.all)[k] ?? (_a[k] = v);
    this.save();
  }
  rename(oldPath, newPath) {
    const vp = this.all[oldPath];
    if (!vp) return;
    delete this.all[oldPath];
    this.all[newPath] = vp;
    this.save();
  }
  remove(path) {
    if (!(path in this.all)) return;
    delete this.all[path];
    this.save();
  }
  clear() {
    this.all = {};
    this.save();
  }
  save() {
    this.app.saveLocalStorage(VIEWPORT_KEY, Object.keys(this.all).length ? JSON.stringify(this.all) : null);
  }
};
var LEGACY_KEYS = ["viewports", "hiddenCallouts", "notesExpandedFiles", "lockedFiles"];

// src/main.ts
var IMAGE_EXTS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);
var FRONTMATTER_KEY = "mindmap";
var HOVER_SOURCE = "gogoga-mindmap";
var ICON_KEY = "icon";
function previewSections(view) {
  const sections = view.previewMode.renderer?.sections ?? [];
  return sections.filter((s) => !!s.el && !!s.start && !!s.end && !s.el.classList.contains("mod-ui"));
}
function previewElAtLine(view, line) {
  const sec = previewSections(view).filter((s) => s.start.line <= line && line <= s.end.line).pop();
  if (!sec) return null;
  const ready = sec.rendered !== false && sec.shown !== false && sec.el.childElementCount > 0;
  const li = [...sec.el.querySelectorAll("li[data-line]")].find((l) => sec.start.line + Number(l.dataset.line) === line);
  return { el: li ?? sec.el, ready };
}
function unfoldPreviewLine(view, line) {
  const secs = previewSections(view);
  const i = secs.findIndex((s) => s.start.line <= line && line <= s.end.line);
  if (i < 0) return;
  let level = secs[i].level ?? 7;
  for (let j = i - 1; j >= 0 && level > 1; j--) {
    const h = secs[j];
    if ((h.level ?? 7) >= level) continue;
    level = h.level ?? 7;
    if (h.headingCollapsed) h.el.querySelector(".heading-collapse-indicator")?.click();
  }
}
function previewLineAt(view, target) {
  const sec = previewSections(view).find((s) => s.el.contains(target));
  if (!sec) return null;
  const li = target.closest("li[data-line]");
  return li && sec.el.contains(li) ? sec.start.line + Number(li.dataset.line) : sec.start.line;
}
var MindMapPlugin = class extends import_obsidian11.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    /** PDF 自动摘录：同一时间只有一张脑图接 PDF++ 复制的内容 */
    this.pdfExcerpt = new PdfExcerpt(this.app);
    /** 用户明确要求以 Markdown 打开的文件，跳过一次视图重定向 */
    this.markdownOverride = /* @__PURE__ */ new Set();
    /** 脑图笔记临时以 Markdown 打开时，标签页右上角那个「以思维导图打开」按钮 */
    this.mapButtons = /* @__PURE__ */ new Map();
    this.mathReady = false;
    this.propertyIcons = null;
    /** 「显示隐藏的节点」：只在这次运行里有效，所有脑图一起切换 */
    this.showHidden = false;
    this.saveTimer = null;
    // ---------- 自定义主题 ----------
    this.customCssEls = [];
    /** 打开着的主题编辑器：插件卸载 / 重载时一并关掉，免得旧代码继续往样式表里写 */
    this.openThemeEditors = /* @__PURE__ */ new Set();
    /**
     * 分屏联动（设置里打开）：同一文件的脑图和 Markdown 同时显示时，Markdown 里的光标换了行，
     * 脑图选中对应节点。光标移动没有公开事件，用 document 的 selectionchange（CodeMirror 会同步 DOM 选区），
     * 只认有焦点的编辑器 —— 脑图那边带过来的光标不会再弹回去
     */
    /** 分屏联动最近一次对上的「文件 + 行」：两边互相带的时候靠它别来回弹 */
    this.lastFollowKey = "";
    /** Markdown 跟着脑图折叠：每个 Markdown 视图上次跟着脑图折起来的节点（路径）。按它算增减，用户自己折的不碰 */
    this.appliedFolds = /* @__PURE__ */ new WeakMap();
    // ---------- 代码块 ----------
    /** 代码块重新渲染之间要保住的状态，按「文件路径:起始行」缓存 */
    this.blockStates = /* @__PURE__ */ new Map();
    /**
     * 按键是否命中用户给本插件命令设的快捷键。读的是 Obsidian 内部的 hotkeyManager（没有公开 API），
     * 读不到就当没有，画布按原来的方式处理
     */
    /** 各处画布共用的备注弹窗尺寸存取 */
    this.notePopoverSize = {
      get: () => this.settings.notePopoverSize,
      set: (size) => {
        this.settings.notePopoverSize = size;
        void this.saveSettings();
      }
    };
  }
  async onload() {
    const atStartup = !this.app.workspace.layoutReady;
    setLocale((0, import_obsidian11.getLanguage)());
    setLanguage((0, import_obsidian11.getLanguage)());
    registerMindMapIcon();
    await this.loadSettings();
    this.register(() => this.pdfExcerpt.stop());
    this.applyCustomThemes();
    this.applyCustomMarkers(false);
    this.applyEmbedToolbar();
    this.applyDisplayScale(false);
    this.registerEvent(this.app.workspace.on("window-open", (win) => this.injectCustomCss(win.doc)));
    this.registerEvent(this.app.workspace.on("window-open", (win) => this.applyEmbedToolbar(win.doc)));
    this.registerEvent(this.app.workspace.on("window-open", (win) => this.setFontScale(win.doc)));
    this.register(() => {
      this.applyEmbedToolbar(void 0, false);
      for (const d of this.allDocs()) {
        d.body.style.removeProperty("--mm-font-scale");
        d.body.style.removeProperty("--mm-note-max-h");
        d.body.style.removeProperty("--mm-note-max-w");
      }
    });
    this.register(() => {
      for (const m of [...this.openThemeEditors]) m.close();
      for (const el of this.customCssEls) el.remove();
      this.customCssEls = [];
    });
    void (0, import_obsidian11.loadMathJax)().then(() => this.mathReady = true).catch(() => void 0);
    void (0, import_obsidian11.loadPrism)().catch(() => void 0);
    this.registerHoverLinkSource(HOVER_SOURCE, { display: t("hover.display"), defaultMod: true });
    this.registerView(VIEW_TYPE_MINDMAP, (leaf) => new MindMapView(leaf, this));
    this.registerView(VIEW_TYPE_XMIND, (leaf) => new XmindView(leaf, this));
    this.registerExtensions(["xmind"], VIEW_TYPE_XMIND);
    this.addSettingTab(new MindMapSettingTab(this.app, this));
    this.patchSetViewState();
    this.registerCodeBlock();
    registerMindMapEmbeds(this);
    this.registerCommands();
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file, _source, leaf) => {
        if (file instanceof import_obsidian11.TFolder) this.addFolderMenuItems(menu, file);
        else this.addFileMenuItems(menu, file, leaf);
      })
    );
    this.register(
      registerNotebookNavigatorMenus(this.app, {
        folder: (menu, folder, tweak) => this.addFolderMenuItems(menu, folder, tweak),
        file: (menu, file) => this.addFileMenuItems(menu, file)
      })
    );
    this.propertyIcons = new PropertyIconDecorator(this.app);
    const refreshProps = () => this.propertyIcons?.schedule();
    this.registerEvent(this.app.workspace.on("file-open", refreshProps));
    this.registerEditorSync();
    this.registerSplitSync();
    this.registerFoldFollow();
    this.registerFollowActive();
    const syncButtons = () => this.syncMapButtons();
    this.registerEvent(this.app.workspace.on("layout-change", syncButtons));
    this.registerEvent(this.app.workspace.on("file-open", syncButtons));
    this.registerEvent(this.app.metadataCache.on("changed", syncButtons));
    this.app.workspace.onLayoutReady(syncButtons);
    this.register(() => {
      for (const el of this.mapButtons.values()) el.remove();
      this.mapButtons.clear();
    });
    this.registerEvent(this.app.workspace.on("layout-change", refreshProps));
    this.registerEvent(this.app.workspace.on("active-leaf-change", refreshProps));
    this.registerEvent(
      this.app.vault.on("rename", (f, oldPath) => {
        this.fileState.rename(oldPath, f.path);
        this.viewports.rename(oldPath, f.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (f) => {
        this.fileState.remove(f.path);
        this.viewports.remove(f.path);
      })
    );
    const refreshState = () => void this.fileState.refresh().then((changed) => changed && this.applyFileState());
    this.registerDomEvent(window, "focus", refreshState);
    this.registerEvent(this.app.workspace.on("window-open", (win) => this.registerDomEvent(win.win, "focus", refreshState)));
    this.register(() => void this.fileState.flush());
    this.register(() => {
      if (this.saveTimer === null) return;
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void this.saveSettings();
    });
    this.registerEvent(this.app.metadataCache.on("changed", refreshProps));
    this.register(() => {
      this.propertyIcons?.destroy();
      this.propertyIcons = null;
    });
    this.app.workspace.onLayoutReady(() => {
      if (atStartup) this.convertOpenLeaves();
      this.propertyIcons?.schedule();
    });
  }
  async loadSettings() {
    const raw = await this.loadData() ?? {};
    this.settings = { ...DEFAULT_SETTINGS, ...raw };
    this.fileState = new FileStateStore(this.app.vault.adapter, `${this.manifest.dir}/state.json`);
    await this.fileState.load();
    this.viewports = new ViewportStore(this.app);
    if (LEGACY_KEYS.some((k) => k in raw)) {
      const flags = (list) => Object.fromEntries((list ?? []).map((p) => [p, true]));
      this.fileState.fill("hiddenCallouts", flags(raw.hiddenCallouts));
      this.fileState.fill("locked", flags(raw.lockedFiles));
      this.fileState.fill("notesExpanded", raw.notesExpandedFiles ?? {});
      if (raw.viewports) this.viewports.fill(raw.viewports);
      const s = this.settings;
      for (const k of LEGACY_KEYS) delete s[k];
      await this.fileState.flush();
      await this.saveSettings();
    }
    this.settings.customThemes = this.settings.customThemes.map(normalizeCustomTheme);
    if (this.settings.listIcon === "lucide:git-fork" || this.settings.listIcon === MINDMAP_ICON) {
      this.settings.listIcon = MINDMAP_LIST_ICON;
      await this.saveSettings();
    }
  }
  /**
   * 嵌入的脑图（代码块、![[笔记]]）自动隐藏工具栏：开关挂在 body 上，样式表按阅读 / 编辑模式分别处理。
   * 新开的独立窗口也要挂；卸载插件时摘掉
   */
  applyEmbedToolbar(doc, on = true) {
    for (const d of doc ? [doc] : this.allDocs()) {
      d.body.classList.toggle("gg-mm-embed-toolbar-autohide", on && this.settings.embedToolbarAutoHide);
      d.body.classList.toggle("gg-mm-outline-wrap", on && this.settings.outlineWrap);
    }
  }
  /** 主窗口和打开着的独立窗口 */
  allDocs() {
    const docs = /* @__PURE__ */ new Set([document]);
    this.app.workspace.iterateAllLeaves((l) => docs.add(l.view.containerEl.ownerDocument));
    return [...docs];
  }
  /**
   * 设置里的节点间距、节点字号：间距交给排版，字号写成 body 上的 --mm-font-scale（样式表和自定义主题都乘它）。
   * 改了以后所有画布重新量、重新排
   */
  applyDisplayScale(redraw = true) {
    setSpacingScale(this.settings.spacingScale / 100);
    for (const d of this.allDocs()) this.setFontScale(d);
    if (redraw) redrawAllCanvases();
  }
  setFontScale(doc) {
    const k = this.settings.fontScale / 100;
    if (k === 1) doc.body.style.removeProperty("--mm-font-scale");
    else doc.body.style.setProperty("--mm-font-scale", String(k));
    const h = this.settings.noteMaxHeight;
    if (h === DEFAULT_SETTINGS.noteMaxHeight) doc.body.style.removeProperty("--mm-note-max-h");
    else doc.body.style.setProperty("--mm-note-max-h", `${h}px`);
    const w = this.settings.noteMaxWidth;
    if (w === DEFAULT_SETTINGS.noteMaxWidth) doc.body.style.removeProperty("--mm-note-max-w");
    else doc.body.style.setProperty("--mm-note-max-w", `${w}px`);
    const tw = this.settings.tableMaxWidth;
    if (tw === DEFAULT_SETTINGS.tableMaxWidth) doc.body.style.removeProperty("--mm-table-max-w");
    else doc.body.style.setProperty("--mm-table-max-w", `${tw}px`);
    const th = this.settings.tableMaxHeight;
    if (th === DEFAULT_SETTINGS.tableMaxHeight) doc.body.style.removeProperty("--mm-table-max-h");
    else doc.body.style.setProperty("--mm-table-max-h", `${th}px`);
  }
  /** 笔记文件（不是代码块）的中心主题规则：设置「用文件名作中心主题」打开时，一级标题不再升格 */
  rootRule() {
    return { rootFromH1: !this.settings.fileNameAsRoot, headingsOnly: this.settings.headingsOnly, showHidden: this.showHidden };
  }
  toggleShowHidden() {
    this.showHidden = !this.showHidden;
    this.reloadMaps();
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /** 连续改设置（拖滑块之类）时攒一下再写 data.json */
  saveSettingsSoon() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.saveSettings();
    }, 1500);
  }
  /** state.json 读回了别的设备的改动：打开着的脑图跟上 */
  applyFileState() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      if (leaf.view instanceof MindMapView) leaf.view.applyFileState();
    }
  }
  // ---------- 标注的显示 / 隐藏（按文件记） ----------
  isCalloutsHidden(path) {
    return !!path && !!this.fileState.get("hiddenCallouts", path);
  }
  setCalloutsHidden(path, hidden) {
    this.fileState.set("hiddenCallouts", path, hidden || void 0);
  }
  // ---------- 备注展开（默认值在设置里，工具栏上切换过的按文件记） ----------
  isNotesExpanded(path) {
    return (path ? this.fileState.get("notesExpanded", path) : void 0) ?? this.settings.notesExpanded;
  }
  setNotesExpanded(path, expanded) {
    this.fileState.set("notesExpanded", path, expanded);
  }
  /** 每条展开备注单独的状态（单独收起、拖出来的大小） */
  getNoteCards(path) {
    return path ? this.fileState.get("noteCards", path) : void 0;
  }
  setNoteCards(path, cards) {
    this.fileState.set("noteCards", path, Object.keys(cards).length ? cards : void 0);
  }
  // ---------- 锁定编辑（按文件记，不写进笔记） ----------
  isLocked(path) {
    return !!path && !!this.fileState.get("locked", path);
  }
  setLocked(path, locked) {
    if (!path) return;
    this.fileState.set("locked", path, locked || void 0);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      const v = leaf.view;
      if (v instanceof MindMapView && v.file?.path === path) v.applyLock(locked);
    }
  }
  // ---------- 记住视口 ----------
  getViewport(path) {
    return this.settings.rememberViewport ? this.viewports.get(path) : void 0;
  }
  rememberViewport(path, vp) {
    if (!this.settings.rememberViewport || !path || !this.app.vault.getAbstractFileByPath(path)) return;
    this.viewports.set(path, { ...vp, at: Date.now() });
  }
  /** 设置里的自定义主题 → 注册表 + 样式表，并让已打开的脑图重画 */
  applyCustomThemes() {
    setCustomThemes(this.settings.customThemes);
    this.refreshCustomCss();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      if (leaf.view instanceof MindMapView) leaf.view.refreshTheme();
    }
  }
  /** 设置里的自定义标记 → 标记面板；redraw 时让已打开的脑图按新的标记重新识别、重画 */
  applyCustomMarkers(redraw = true) {
    setCustomMarkers(parseCustomMarkers(this.settings.customMarkers), this.settings.customMarkersExclusive);
    if (!redraw) return;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      if (leaf.view instanceof MindMapView) leaf.view.redrawAll();
    }
  }
  /**
   * 标题改名后修别的笔记里的链接：[[笔记#旧标题]] / [[笔记#上级#旧标题]] / ![[笔记#旧标题]] 改成新标题。
   * 只改链接目标确实是这篇笔记、而且那一段标题完全一致的；笔记自己里面的 [[#旧标题]] 不动（正在写这篇）
   */
  fixHeadingLinks(file, renames) {
    if (!renames.size) return;
    const sources = Object.entries(this.app.metadataCache.resolvedLinks).filter(([src, targets]) => src !== file.path && targets[file.path]).map(([src]) => src);
    void (async () => {
      let count = 0;
      for (const src of sources) {
        const srcFile = this.app.vault.getAbstractFileByPath(src);
        const cache = srcFile instanceof import_obsidian11.TFile ? this.app.metadataCache.getFileCache(srcFile) : null;
        if (!(srcFile instanceof import_obsidian11.TFile) || !cache) continue;
        const swaps = [];
        for (const l of [...cache.links ?? [], ...cache.embeds ?? []]) {
          const hash = l.link.indexOf("#");
          if (hash < 0) continue;
          if (this.app.metadataCache.getFirstLinkpathDest(l.link.slice(0, hash), src) !== file) continue;
          const parts = l.link.slice(hash + 1).split("#");
          const last = parts[parts.length - 1];
          const to = renames.get(last);
          if (to === void 0) continue;
          for (const from of [`#${last}`, `#${encodeURI(last)}`, `#${last.replace(/ /g, "%20")}`]) {
            if (!l.original.includes(from)) continue;
            const enc = from === `#${last}` ? to : from === `#${encodeURI(last)}` ? encodeURI(to) : to.replace(/ /g, "%20");
            swaps.push([l.original, l.original.replace(from, `#${enc}`)]);
            break;
          }
        }
        if (!swaps.length) continue;
        await this.app.vault.process(srcFile, (text) => {
          for (const [a, b] of swaps) {
            if (!text.includes(a)) continue;
            text = text.split(a).join(b);
            count++;
          }
          return text;
        });
      }
      if (count) new import_obsidian11.Notice(t("notice.headingLinksUpdated", { n: count }));
    })();
  }
  /** 中心主题规则这类影响解析的设置变了：已打开的脑图重新解析 */
  reloadMaps() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      if (leaf.view instanceof MindMapView) leaf.view.reloadFromSettings();
    }
  }
  /** 重新生成样式表（含编辑器里的预览主题），主窗口和弹出窗口都写一份 */
  refreshCustomCss() {
    this.customCssEls = this.customCssEls.filter((el) => el.isConnected);
    const docs = /* @__PURE__ */ new Set([document, ...this.customCssEls.map((el) => el.ownerDocument)]);
    for (const doc of docs) this.injectCustomCss(doc);
  }
  /** 写进指定窗口的样式表；设置页开在单独窗口时，主题编辑器要把样式直接写进那个窗口 */
  injectCustomCss(doc) {
    const preview2 = getCustomTheme(PREVIEW_ID);
    const css = customThemeCss([...this.settings.customThemes, ...preview2 ? [preview2] : []]);
    let el = this.customCssEls.find((e) => e.ownerDocument === doc) ?? doc.getElementById("gogoga-mindmap-custom-themes") ?? void 0;
    if (el && !this.customCssEls.includes(el)) this.customCssEls.push(el);
    if (!el) {
      el = doc.createElement("style");
      el.id = "gogoga-mindmap-custom-themes";
      doc.head.append(el);
      this.customCssEls.push(el);
    }
    if (el.textContent !== css) el.textContent = css;
  }
  /** 给所有还没有 icon 属性的脑图笔记补上，返回处理数量 */
  async addListIcons() {
    const icon2 = this.settings.listIcon;
    if (!icon2) {
      new import_obsidian11.Notice(t("notice.setIconFirst"));
      return;
    }
    const targets = this.app.vault.getMarkdownFiles().filter((f) => this.isMindMapFile(f.path) && !this.app.metadataCache.getCache(f.path)?.frontmatter?.[ICON_KEY]);
    if (!targets.length) {
      new import_obsidian11.Notice(t("notice.allHaveIcons"));
      return;
    }
    let done = 0;
    for (const file of targets) {
      try {
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          fm[ICON_KEY] = icon2;
        });
        done += 1;
      } catch (e) {
        console.error(t("log.iconWriteFailed", { path: file.path }), e);
      }
    }
    new import_obsidian11.Notice(t("notice.iconsAdded", { count: done }));
  }
  /** 把设置里的工具栏位置应用到所有打开的脑图视图（except 可跳过刚发起改动的那个） */
  applyToolbarPosition(except) {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP)) {
      const view = leaf.view;
      if (view instanceof MindMapView && view !== except) view.setToolbarPosition(this.settings.toolbarPosition);
    }
  }
  // ---------- 视图切换 ----------
  isMindMapFile(path) {
    const fm = this.app.metadataCache.getCache(path)?.frontmatter;
    const v = fm?.[FRONTMATTER_KEY];
    return v === true || v === "true" || typeof v === "string" && v.length > 0 && v !== "false";
  }
  patchSetViewState() {
    const shouldRedirect = (file) => !this.markdownOverride.has(file) && this.isMindMapFile(file);
    const proto = import_obsidian11.WorkspaceLeaf.prototype;
    const original = Object.getOwnPropertyDescriptor(proto, "setViewState").value;
    proto.setViewState = function(state, eState) {
      const file = state?.state?.file;
      const current2 = this.view;
      const alreadyMarkdown = this.view?.getViewType() === "markdown" && current2?.file?.path === file;
      if (state?.type === "markdown" && typeof file === "string" && !alreadyMarkdown && shouldRedirect(file)) {
        state = { ...state, type: VIEW_TYPE_MINDMAP };
      }
      return original.call(this, state, eState);
    };
    this.register(() => {
      proto.setViewState = original;
    });
  }
  convertOpenLeaves() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const file = leaf.view.file;
      if (file && this.isMindMapFile(file.path)) void this.openAsMindMap(file, leaf);
    }
  }
  /** 从脑图切到 Markdown：选中了节点就跳到它那一行（先落盘，行号按文件里的实际文本算） */
  async openAsMarkdown(file, leaf) {
    const from = leaf.view;
    let path = null;
    if (from instanceof MindMapView && from.file === file) {
      path = from.getSelectedPath();
      from.rememberViewportNow();
      await from.save();
    }
    this.markdownOverride.add(file.path);
    try {
      await leaf.setViewState({ type: "markdown", state: { file: file.path, mode: "source" }, active: true });
    } finally {
      this.markdownOverride.delete(file.path);
    }
    if (path === null) return;
    const view = leaf.view;
    if (!(view instanceof import_obsidian11.MarkdownView) || view.file !== file) return;
    const line = lineOfPath(view.editor.getValue(), path, this.rootRule());
    if (line === null) return;
    const editor = view.editor;
    editor.setCursor({ line, ch: editor.getLine(line).length });
    editor.scrollIntoView({ from: { line, ch: 0 }, to: { line, ch: 0 } }, true);
    editor.focus();
  }
  /**
   * remember 为真时往 frontmatter 写 mindmap: true（和列表图标），以后都用脑图打开；
   * 否则只把这个标签页换成脑图视图，不动文件
   */
  /** 和脑图视图右上角的「以 Markdown 打开」对称：带 mindmap: true 的笔记在 Markdown 里显示时给一个回脑图的按钮 */
  syncMapButtons() {
    const live = /* @__PURE__ */ new Set();
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof import_obsidian11.MarkdownView) || !view.file || !this.isMindMapFile(view.file.path)) continue;
      live.add(view);
      if (this.mapButtons.has(view)) continue;
      const el = view.addAction(MINDMAP_ICON, t("menu.openAsMindMap"), () => {
        if (view.file) void this.openAsMindMap(view.file, view.leaf);
      });
      this.mapButtons.set(view, el);
    }
    for (const [view, el] of this.mapButtons) {
      if (live.has(view)) continue;
      el.remove();
      this.mapButtons.delete(view);
    }
  }
  registerSplitSync() {
    let timer = null;
    const onSelectionChange = (ev) => {
      if (!this.settings.syncSplit) return;
      const doc = ev.target;
      const view = this.app.workspace.getLeavesOfType("markdown").map((l) => l.view).find((v) => v instanceof import_obsidian11.MarkdownView && v.containerEl.doc === doc && v.editor.hasFocus());
      const file = view?.file;
      if (!view || !file || !view.editor.hasFocus()) return;
      const maps = this.visibleMapsOf(file.path);
      if (!maps.length) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        if (!view.editor.hasFocus()) return;
        const line = view.editor.getCursor().line;
        const key = `${file.path}${line}`;
        if (key === this.lastFollowKey) return;
        this.lastFollowKey = key;
        const text = view.editor.getValue();
        for (const m of this.visibleMapsOf(file.path)) m.followLine(text, line);
      }, 200);
    };
    const onPreviewClick = (ev) => {
      if (!this.settings.syncSplit) return;
      const target = ev.target;
      if (!target?.closest?.(".markdown-reading-view")) return;
      const view = this.app.workspace.getLeavesOfType("markdown").map((l) => l.view).find((v) => v instanceof import_obsidian11.MarkdownView && v.getMode() === "preview" && v.containerEl.contains(target));
      const file = view?.file;
      if (!view || !file) return;
      const line = previewLineAt(view, target);
      if (line === null) return;
      const maps = this.visibleMapsOf(file.path);
      if (!maps.length) return;
      this.lastFollowKey = `${file.path}${line}`;
      const text = view.editor.getValue();
      for (const m of maps) m.followLine(text, line);
    };
    const watched = /* @__PURE__ */ new WeakSet();
    const watch = (doc) => {
      if (watched.has(doc)) return;
      watched.add(doc);
      this.registerDomEvent(doc, "selectionchange", onSelectionChange);
      this.registerDomEvent(doc, "click", onPreviewClick);
    };
    watch(document);
    this.registerEvent(this.app.workspace.on("window-open", (win) => watch(win.doc)));
    this.app.workspace.onLayoutReady(() => this.allDocs().forEach(watch));
    this.register(() => {
      if (timer !== null) window.clearTimeout(timer);
    });
  }
  /**
   * 跟随当前笔记（设置里打开）：编辑器里换了一篇 Markdown 笔记，旁边正显示着的脑图也换成它。
   * 只动一个脑图标签页（最近用过的那个），钉住的不动；那篇已经有脑图在显示就不用换
   */
  registerFollowActive() {
    const follow = () => {
      if (!this.settings.followActiveNote) return;
      const view = this.app.workspace.getActiveViewOfType(import_obsidian11.MarkdownView);
      const file = view?.file;
      if (!view || !file || file.extension !== "md") return;
      const maps = this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP).filter((l) => l !== view.leaf && l.view instanceof MindMapView && l.view.containerEl.isShown());
      if (!maps.length || maps.some((l) => l.view.file?.path === file.path)) return;
      const target = maps.filter((l) => !l.pinned).sort((a, b) => (b.activeTime ?? 0) - (a.activeTime ?? 0))[0];
      if (!target) return;
      const mapView = target.view;
      mapView.rememberViewportNow();
      void target.setViewState({ type: VIEW_TYPE_MINDMAP, state: { file: file.path }, active: false });
    };
    this.registerEvent(this.app.workspace.on("file-open", follow));
    this.registerEvent(this.app.workspace.on("active-leaf-change", follow));
  }
  registerFoldFollow() {
    let timer = null;
    const soon = () => {
      if (!this.settings.foldFollow) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        this.syncFolds();
      }, 300);
    };
    this.registerEvent(this.app.workspace.on("layout-change", soon));
    this.registerEvent(
      this.app.vault.on("modify", (f) => {
        if (f instanceof import_obsidian11.TFile && this.app.workspace.getLeavesOfType("markdown").some((l) => l.view.file?.path === f.path)) soon();
      })
    );
    this.register(() => {
      if (timer !== null) window.clearTimeout(timer);
    });
  }
  /**
   * 把文件里的 %%fold%% 应用到打开着的同一篇 Markdown（编辑器和阅读视图都有 getFoldInfo / applyFoldInfo，
   * Obsidian 记折叠状态用的就是它们，没有公开 API，取不到就跳过）。只增减跟着脑图走的那些节点的折叠
   */
  syncFolds() {
    if (!this.settings.foldFollow) return;
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof import_obsidian11.MarkdownView) || !view.file) continue;
      if (!this.isMindMapFile(view.file.path) && !this.visibleMapsOf(view.file.path).length) continue;
      const mode = view.currentMode;
      if (typeof mode?.getFoldInfo !== "function" || typeof mode.applyFoldInfo !== "function") continue;
      const plan = foldPlan(view.editor.getValue(), this.rootRule());
      const now = new Set(plan.paths);
      const prev = this.appliedFolds.get(view);
      const modeName = `${view.file.path}${view.getMode()}`;
      const before = prev && prev.mode === modeName ? prev.paths : /* @__PURE__ */ new Set();
      if (prev && prev.mode === modeName && before.size === now.size && [...now].every((p) => before.has(p))) continue;
      this.appliedFolds.set(view, { mode: modeName, paths: now });
      const unfold = new Set([...before].filter((p) => !now.has(p)).map((p) => plan.lineOf.get(p)).filter((l) => l !== void 0));
      const add = plan.folds.filter((f) => !before.has(plan.paths[plan.folds.indexOf(f)]));
      const cur = mode.getFoldInfo()?.folds ?? [];
      const kept = cur.filter((f) => !unfold.has(f.from) && !add.some((a) => a.from === f.from));
      const folds = [...kept, ...add].sort((a, b) => a.from - b.from);
      mode.applyFoldInfo({ folds, lines: view.editor.lineCount() });
    }
  }
  /** 正在显示（不是藏在别的标签页后面）的同一文件的脑图 */
  visibleMapsOf(path) {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP).map((l) => l.view).filter((v) => v instanceof MindMapView && v.file?.path === path && v.containerEl.isShown());
  }
  /** 分屏联动的另一半：脑图里选中了节点，旁边显示着的同一文件的 Markdown 滚到那一行，不抢焦点 */
  syncMarkdownToMap(from) {
    if (!this.settings.syncSplit || !from.file) return;
    const path = from.getSelectedPath();
    if (path === null) return;
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof import_obsidian11.MarkdownView) || view.file?.path !== from.file.path || !view.containerEl.isShown()) continue;
      if (view.getMode() === "preview") {
        const line2 = lineOfPath(view.editor.getValue(), path, this.rootRule());
        if (line2 === null) continue;
        this.lastFollowKey = `${from.file.path}${line2}`;
        this.revealPreviewLine(view, line2);
        continue;
      }
      if (view.editor.hasFocus() && view.containerEl.doc === from.containerEl.doc) continue;
      const editor = view.editor;
      const line = lineOfPath(editor.getValue(), path, this.rootRule());
      if (line === null) continue;
      this.lastFollowKey = `${from.file.path}${line}`;
      editor.setCursor({ line, ch: editor.getLine(line).length });
      editor.scrollIntoView({ from: { line, ch: 0 }, to: { line, ch: 0 } }, true);
      this.flashLine(view, line);
    }
  }
  /**
   * 阅读模式：滚到那一行并闪一下。阅读视图是按段懒渲染的，先用 applyScroll 让那一段画出来，
   * 等它渲染好再找到元素居中（列表项找到那一项，其余是整段）
   */
  revealPreviewLine(view, line) {
    unfoldPreviewLine(view, line);
    view.previewMode.applyScroll(line);
    const win = view.containerEl.win;
    let frames = 0;
    const tick = () => {
      const hit = previewElAtLine(view, line);
      if (!hit) return;
      if (!hit.ready && ++frames < 20) {
        win.requestAnimationFrame(tick);
        return;
      }
      const el = hit.el;
      el.scrollIntoView({ block: "center" });
      if (!el.animate) return;
      const color = win.getComputedStyle(el).getPropertyValue("--text-highlight-bg").trim() || "rgba(255, 208, 0, 0.4)";
      el.animate([{ backgroundColor: color }, { backgroundColor: color, offset: 0.5 }, { backgroundColor: "transparent" }], { duration: 1500, easing: "ease-out" });
    };
    win.requestAnimationFrame(tick);
  }
  /**
   * 联动跳到的那一行底色闪一下。直接对行元素放 Web Animation：不碰 CodeMirror 的装饰，
   * 它重设 class 也不影响；滚动后那一行要等 CodeMirror 画出来，所以晚两帧再找
   */
  flashLine(view, line) {
    const cm = view.editor.cm;
    if (!cm || line + 1 > cm.state.doc.lines) return;
    const pos = cm.state.doc.line(line + 1).from;
    const win = view.containerEl.win;
    win.requestAnimationFrame(
      () => win.requestAnimationFrame(() => {
        const node = cm.domAtPos(pos).node;
        const el = (node.instanceOf(HTMLElement) ? node : node.parentElement)?.closest(".cm-line");
        if (!el?.animate) return;
        const color = win.getComputedStyle(el).getPropertyValue("--text-highlight-bg").trim() || "rgba(255, 208, 0, 0.4)";
        el.animate([{ backgroundColor: color }, { backgroundColor: color, offset: 0.5 }, { backgroundColor: "transparent" }], { duration: 1500, easing: "ease-out" });
      })
    );
  }
  /** Markdown 编辑器打字时，同一文件的脑图视图随之更新（分屏预览靠它做到实时） */
  registerEditorSync() {
    const timers = /* @__PURE__ */ new Map();
    this.registerEvent(
      this.app.workspace.on("editor-change", (editor, info) => {
        const path = info.file?.path;
        if (!path) return;
        const views = this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP).map((l) => l.view).filter((v) => v instanceof MindMapView && v.file?.path === path);
        if (!views.length) return;
        window.clearTimeout(timers.get(path));
        timers.set(
          path,
          window.setTimeout(() => {
            timers.delete(path);
            const text = editor.getValue();
            for (const v of views) v.syncFromEditor(text);
          }, 150)
        );
      })
    );
    this.register(() => timers.forEach((id) => window.clearTimeout(id)));
  }
  /**
   * 左右分屏对照：左边 Markdown，右边脑图，都不写 frontmatter。
   * leaf 正显示着这篇的脑图（脑图笔记默认就是）：先把它换成 Markdown，再在右侧开脑图；
   * 没给 leaf、或 leaf 显示的不是这篇：在当前标签页打开 Markdown
   */
  async openSideBySide(file, leaf) {
    const target = leaf ?? this.app.workspace.getLeaf(false);
    const view = target.view;
    if (!(view instanceof import_obsidian11.MarkdownView && view.file === file)) await this.openAsMarkdown(file, target);
    this.app.workspace.setActiveLeaf(target, { focus: true });
    await this.openPreview(file);
  }
  /** 在右侧分屏用脑图看当前笔记，不写 frontmatter；已经开着就直接显示那个 */
  async openPreview(file) {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP).find((l) => l.view.file?.path === file.path);
    if (existing) {
      await this.app.workspace.revealLeaf(existing);
      return;
    }
    const source = this.app.workspace.getMostRecentLeaf();
    const leaf = this.app.workspace.getLeaf("split", "vertical");
    await leaf.setViewState({ type: VIEW_TYPE_MINDMAP, state: { file: file.path }, active: false });
    if (source) this.app.workspace.setActiveLeaf(source, { focus: true });
  }
  async openAsMindMap(file, leaf, remember = this.settings.rememberView) {
    const icon2 = this.settings.listIcon;
    const needsIcon = !!icon2 && !this.app.metadataCache.getCache(file.path)?.frontmatter?.[ICON_KEY];
    if (remember && (!this.isMindMapFile(file.path) || needsIcon)) {
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        fm[FRONTMATTER_KEY] = true;
        if (needsIcon) fm[ICON_KEY] = icon2;
      });
    }
    const from = leaf.view;
    let path = null;
    if (from instanceof import_obsidian11.MarkdownView && from.file === file) {
      path = pathAtLine(from.editor.getValue(), from.editor.getCursor().line, this.rootRule());
      if (path === "") path = null;
    }
    await leaf.setViewState({ type: VIEW_TYPE_MINDMAP, state: { file: file.path }, active: true });
    if (path !== null && leaf.view instanceof MindMapView) leaf.view.revealPath(path);
  }
  // ---------- 命令 ----------
  registerCommands() {
    this.addCommand({
      id: "toggle-view",
      name: t("command.toggleView"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(import_obsidian11.FileView);
        const leaf = view?.leaf;
        const file = view?.file;
        if (!leaf || !file || !view) return false;
        const type = view.getViewType();
        if (type !== "markdown" && type !== VIEW_TYPE_MINDMAP) return false;
        if (!checking) void (type === "markdown" ? this.openAsMindMap(file, leaf) : this.openAsMarkdown(file, leaf));
        return true;
      }
    });
    this.addCommand({
      id: "new-mindmap",
      name: t("command.newMindMap"),
      callback: () => void this.createMindMap()
    });
    this.addRibbonIcon(MINDMAP_ICON, t("command.newMindMap"), () => void this.createMindMap());
    const exportCommand = (id, name, run) => this.addCommand({
      id,
      name,
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MindMapView);
        if (!view) return false;
        if (!checking) void run(view);
        return true;
      }
    });
    this.addCommand({
      id: "open-preview",
      name: t("command.openPreview"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(import_obsidian11.MarkdownView) ?? this.app.workspace.getActiveViewOfType(MindMapView);
        const file = view?.file;
        if (!view || !file || file.extension !== "md") return false;
        if (!checking) void this.openSideBySide(file, view.leaf);
        return true;
      }
    });
    exportCommand("link-note", t("command.linkNote"), (v) => v.linkSelectedToNote());
    exportCommand("toggle-outline", t("command.toggleOutline"), (v) => v.toggleOutline());
    this.addCommand({
      id: "add-list-icons",
      name: t("command.addListIcons"),
      callback: () => void this.addListIcons()
    });
    exportCommand("focus-branch", t("command.focusBranch"), async (v) => v.focusSelected());
    exportCommand("exit-focus", t("command.exitFocus"), async (v) => v.exitFocus());
    exportCommand("copy-node-link", t("command.copyNodeLink"), (v) => v.copySelectedNodeLink());
    exportCommand("search", t("command.search"), async (v) => v.openSearch());
    exportCommand("toggle-fold", t("command.toggleFold"), async (v) => v.toggleFoldSelected());
    for (const n of [1, 2, 3, 4, 5]) exportCommand(`show-level-${n}`, t("command.showLevel", { n }), async (v) => v.showLevelFromSelected(n));
    exportCommand("fit-branch", t("command.fitBranch"), async (v) => v.fitSelectedBranch());
    exportCommand("toggle-box", t("command.toggleBox"), async (v) => v.toggleBoxOnSelected());
    exportCommand("toggle-summary", t("command.toggleSummary"), async (v) => v.toggleSummaryOnSelected());
    exportCommand("toggle-recite", t("command.toggleRecite"), async (v) => v.toggleRecite());
    exportCommand("toggle-pdf-excerpt", t("command.togglePdfExcerpt"), async (v) => this.pdfExcerpt.toggle(v));
    exportCommand("toggle-callouts", t("command.toggleCallouts"), async (v) => v.toggleCallouts());
    exportCommand("toggle-notes", t("command.toggleNotes"), async (v) => v.toggleNotes());
    exportCommand("toggle-hidden", t("command.toggleHidden"), async () => this.toggleShowHidden());
    exportCommand("toggle-lock", t("command.toggleLock"), async (v) => v.toggleLock());
    exportCommand("reveal-in-markdown", t("command.revealInMarkdown"), async (v) => {
      if (v.file) await this.openAsMarkdown(v.file, v.leaf);
    });
    const nodeCommands = [
      ["add-child", "add-child", "command.addChild"],
      ["add-sibling", "add-sibling", "command.addSibling"],
      ["insert-before", "insert-before", "command.insertBefore"],
      ["insert-parent", "insert-parent", "command.insertParent"],
      ["edit-node", "edit", "command.editNode"],
      ["edit-callout", "callout", "command.editCallout"],
      ["add-relationship", "add-rel", "command.addRel"],
      ["delete-node", "delete", "command.deleteNode"],
      ["delete-node-only", "delete-only", "command.deleteNodeOnly"],
      ["move-up", "move-up", "command.moveUp"],
      ["move-down", "move-down", "command.moveDown"],
      ["outdent", "outdent", "command.outdent"],
      ["indent", "indent", "command.indent"],
      ["expand-branch", "expand-branch", "command.expandBranch"],
      ["collapse-branch", "collapse-branch", "command.collapseBranch"],
      ["expand-level", "expand-level", "command.expandLevel"],
      ["collapse-level", "collapse-level", "command.collapseLevel"]
    ];
    for (const [id, cmd, name] of nodeCommands) exportCommand(id, t(name), async (v) => v.runNodeCommand(cmd));
    exportCommand("format-bold", t("command.formatBold"), async (v) => v.formatText({ kind: "bold" }));
    exportCommand("format-italic", t("command.formatItalic"), async (v) => v.formatText({ kind: "italic" }));
    exportCommand("format-highlight", t("command.formatHighlight"), async (v) => v.formatText({ kind: "highlight" }));
    for (const n of [1, 2, 3, 4, 5]) {
      exportCommand(`format-text-color-${n}`, t("command.formatTextColor", { n }), async (v) => v.formatColor("color", n - 1));
      exportCommand(`format-highlight-color-${n}`, t("command.formatHighlightColor", { n }), async (v) => v.formatColor("bg", n - 1));
    }
    exportCommand("format-clear", t("command.formatClear"), async (v) => v.formatText({ kind: "clear" }));
    exportCommand("expand-all", t("command.expandAll"), async (v) => v.setFoldLevel(null));
    exportCommand("collapse-all", t("command.collapseAll"), async (v) => v.setFoldLevel(1));
    exportCommand("export-png", t("command.exportPng"), (v) => v.exportPng());
    exportCommand("export-svg", t("command.exportSvg"), (v) => v.exportSvg());
    exportCommand("copy-png", t("command.copyPng"), (v) => v.copyPng());
  }
  addFolderMenuItems(menu, folder, tweak) {
    menu.addItem((item) => {
      item.setTitle(t("command.newMindMap")).setIcon(MINDMAP_ICON).setSection("action-primary").onClick(() => void this.createMindMap(folder));
      tweak?.(item);
    });
  }
  /**
   * 文件菜单里切换项按「这个文件当前怎么显示」来定，而不是只看 frontmatter：
   * 带 mindmap: true 的笔记临时切成 Markdown 后，菜单要给出「以思维导图打开」才回得去。
   * leaf 是标签页 ⋯ 菜单传进来的；文件列表右键没有 leaf，就看当前活动标签页是不是这个文件。
   */
  addFileMenuItems(menu, file, leaf) {
    if (!(file instanceof import_obsidian11.TFile) || file.extension !== "md") return;
    const active = this.app.workspace.getMostRecentLeaf();
    const shown = leaf ?? (active?.view?.file === file ? active : null);
    const shownType = shown?.view.getViewType();
    const isMap = shownType === "markdown" ? false : shownType === VIEW_TYPE_MINDMAP ? true : this.isMindMapFile(file.path);
    menu.addItem(
      (item) => item.setTitle(isMap ? t("menu.openAsMarkdown") : t("menu.openAsMindMap")).setIcon(isMap ? MARKDOWN_ICON : MINDMAP_ICON).onClick(() => {
        const target = shown ?? this.app.workspace.getLeaf(false);
        void (isMap ? this.openAsMarkdown(file, target) : this.openAsMindMap(file, target));
      })
    );
    menu.addItem(
      (item) => item.setTitle(t("command.openPreview")).setIcon("columns-2").onClick(() => void this.openSideBySide(file, shown ?? void 0))
    );
  }
  /** 不传文件夹就按 Obsidian 的新建笔记位置设置来 */
  async createMindMap(target) {
    const active = this.app.workspace.getActiveFile();
    const folder = target ?? this.app.fileManager.getNewFileParent(active?.path ?? "");
    const base = t("newFile.baseName");
    let name = `${base}.md`;
    for (let i = 1; this.app.vault.getAbstractFileByPath(joinPath(folder.path, name)); i++) name = `${base} ${i}.md`;
    const title = name.replace(/\.md$/, "");
    const content = await this.templateContent(title) ?? this.defaultContent(title);
    const file = await this.app.vault.create(joinPath(folder.path, name), content);
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.setViewState({ type: VIEW_TYPE_MINDMAP, state: { file: file.path }, active: true });
    new import_obsidian11.Notice(t("notice.created", { path: file.path }));
  }
  /** 内置的起始内容：跟随界面语言；只影响新建的文件 */
  defaultContent(title) {
    const iconLine = this.settings.listIcon ? `${ICON_KEY}: ${this.settings.listIcon}
` : "";
    const topics = [1, 2, 3].map((n) => `## ${t("newFile.topic", { n })}
`).join("\n");
    return `---
${FRONTMATTER_KEY}: true
${iconLine}---

# ${title}

${topics}`;
  }
  /** 设置里指定了模板笔记就用它；没设返回 null，设了但找不到也提示一下再用内置内容 */
  async templateContent(title) {
    const path = this.settings.newFileTemplate.trim();
    if (!path) return null;
    const file = this.app.vault.getAbstractFileByPath(path) ?? this.app.metadataCache.getFirstLinkpathDest(path.replace(/\.md$/, ""), "");
    if (!(file instanceof import_obsidian11.TFile)) {
      new import_obsidian11.Notice(t("notice.templateMissing", { path }));
      return null;
    }
    const text = fillTemplate(await this.app.vault.cachedRead(file), title, (p) => (0, import_obsidian11.moment)().format(p));
    const values = [[FRONTMATTER_KEY, "true"]];
    if (this.settings.listIcon) values.push([ICON_KEY, this.settings.listIcon]);
    return withFrontmatter(text, values, [ICON_KEY]);
  }
  registerCodeBlock() {
    const processor = (source, el, ctx) => {
      const wrap2 = el.createDiv({ cls: "mm-codeblock" });
      const child = new import_obsidian11.MarkdownRenderChild(wrap2);
      const info = ctx.getSectionInfo(el);
      const key = `${ctx.sourcePath}:${info?.lineStart ?? "?"}`;
      const state = this.blockStates.get(key) ?? { view: null, selected: null, editable: false, focused: false, history: new History() };
      this.blockStates.set(key, state);
      const style = { maxHeadingLevel: this.settings.maxHeadingLevel, indent: indentString(this.settings.indent) };
      const doc = parseMarkdown(source, { fallbackTitle: "", style });
      const structure = frontmatterValue(doc.frontmatter, "mindmap-structure");
      const theme = frontmatterValue(doc.frontmatter, "mindmap-theme");
      let current2 = source.replace(/\n$/, "");
      let lastHeight = 0;
      let writing = Promise.resolve();
      const keepFormat = (next) => preserveFormat(current2, next.replace(/\n$/, ""), (text) => serializeMarkdown(parseMarkdown(text, { fallbackTitle: "", style })).replace(/\n$/, ""));
      const writeBack = (next, pushHistory = true) => {
        next = next.replace(/\n$/, "");
        if (next === current2) return;
        if (pushHistory) state.history.push(current2);
        const prev = current2;
        current2 = next;
        state.selected = canvas.getSelectedPath();
        state.view = canvas.getViewState();
        state.focused = wrap2.contains(wrap2.ownerDocument.activeElement);
        writing = writing.then(async () => {
          try {
            await this.replaceCodeBlock(ctx, el, prev, next);
          } catch (e) {
            new import_obsidian11.Notice(t("notice.writeBackFailed", { error: e.message }));
          }
        });
      };
      const canvas = new MindMapCanvas(wrap2, {
        structure: isStructure(structure) ? structure : this.settings.defaultStructure,
        theme: isThemeId(theme) ? theme : this.settings.defaultTheme,
        edge: edgeFromFrontmatter((k) => frontmatterValue(doc.frontmatter, k)),
        editable: state.editable,
        embedded: true,
        toolbarPosition: this.settings.toolbarPosition,
        wheelZoom: () => this.settings.wheelAction === "zoom",
        notePreview: () => this.settings.notePreview,
        formatBar: () => this.settings.formatBar,
        centerOnSelect: () => this.settings.centerOnSelect,
        hideSyntax: () => this.settings.hideSyntax,
        widthHandleOnHover: () => this.settings.widthHandleOnHover,
        copyPlain: () => this.settings.copyPlain,
        showNodebar: () => this.settings.showNodebar,
        nodeColors: () => parseNodeColors(this.settings.nodeColors),
        textColors: () => parseColorList(this.settings.textColors),
        highlightColors: () => parseColorList(this.settings.highlightColors, true),
        marqueeDrag: () => this.settings.leftDrag === "select",
        caretAtEnd: () => this.settings.editCaret === "end",
        dragToFloat: () => this.settings.dragToFloat,
        notesExpanded: () => this.settings.notesExpanded,
        notePopoverSize: this.notePopoverSize,
        host: this.canvasHost(() => ctx.sourcePath, child),
        onChange: (d) => writeBack(keepFormat(serializeMarkdown(d))),
        onUndo: () => {
          const prev = state.history.undo(current2);
          if (prev !== null) writeBack(prev, false);
        },
        onRedo: () => {
          const next = state.history.redo(current2);
          if (next !== null) writeBack(next, false);
        },
        onStructureChange: (s) => {
          const d = canvas.getDoc();
          if (!d) return;
          d.frontmatter = setFrontmatterValue(d.frontmatter, "mindmap-structure", s === this.settings.defaultStructure ? null : s);
          writeBack(keepFormat(serializeMarkdown(d)));
        },
        onEdgeChange: (e) => {
          const d = canvas.getDoc();
          if (!d) return;
          d.frontmatter = setFrontmatterValue(d.frontmatter, "mindmap-edge", e.shape ?? null);
          d.frontmatter = setFrontmatterValue(d.frontmatter, "mindmap-edge-dash", e.dashed === void 0 ? null : String(e.dashed));
          d.frontmatter = setFrontmatterValue(d.frontmatter, "mindmap-edge-corner", e.sharp === void 0 ? null : e.sharp ? "sharp" : "round");
          writeBack(keepFormat(serializeMarkdown(d)));
        },
        onLayout: (bounds) => {
          const bar = canvas.toolbarInsets();
          const h = Math.min(this.settings.codeBlockMaxHeight, Math.max(200, Math.round(bounds.h + 96 + bar.top + bar.bottom)));
          if (h !== lastHeight) {
            lastHeight = h;
            wrap2.win.requestAnimationFrame(() => {
              wrap2.style.height = `${h}px`;
            });
          }
        },
        onViewChange: (v) => {
          state.view = v;
        },
        onEditableChange: (e) => {
          state.editable = e;
          wrap2.classList.toggle("is-editable", e);
        }
      });
      wrap2.classList.toggle("is-editable", state.editable);
      if (state.view) canvas.setViewState(state.view);
      canvas.setDoc(doc);
      if (state.selected) canvas.selectPath(state.selected);
      if (state.focused) {
        state.focused = false;
        let tries = 0;
        const refocus = () => {
          if (wrap2.isConnected) canvas.focus();
          else if (++tries < 10) wrap2.win.requestAnimationFrame(refocus);
        };
        wrap2.win.requestAnimationFrame(refocus);
      }
      child.register(() => {
        state.selected = canvas.getSelectedPath();
        state.view = canvas.getViewState();
        if (wrap2.contains(wrap2.ownerDocument.activeElement)) state.focused = true;
        canvas.destroy();
      });
      ctx.addChild(child);
    };
    this.registerMarkdownCodeBlockProcessor("gogoga-mindmap", processor);
    if (this.settings.claimMindmapBlock) this.registerMarkdownCodeBlockProcessor("mindmap", processor);
  }
  /** 把新的块内容写回宿主笔记：文件在编辑器里打开就走编辑器，否则直接改文件 */
  async replaceCodeBlock(ctx, el, expectedInner, nextInner) {
    const info = ctx.getSectionInfo(el);
    const hint = info ? { lineStart: info.lineStart, lineEnd: info.lineEnd } : null;
    const card = this.canvasTextCard(el);
    if (card) {
      const range = locateBlock(card.node.text, hint, expectedInner);
      if (!range) throw new Error(t("error.blockNotFound"));
      card.node.setText(replaceBlock(card.node.text, range, nextInner));
      card.canvas.requestSave();
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (!(file instanceof import_obsidian11.TFile)) throw new Error(t("error.fileNotFound", { path: ctx.sourcePath }));
    const views = this.app.workspace.getLeavesOfType("markdown").map((l) => l.view).filter((v) => v.file?.path === file.path);
    const editorView = views.find((v) => v.containerEl.contains(el)) ?? views[0];
    if (editorView && editorView.getMode() === "source") {
      const editor = editorView.editor;
      const range = locateBlock(editor.getValue(), hint, expectedInner);
      if (!range) throw new Error(t("error.blockNotFound"));
      const body = nextInner === "" ? "" : `${nextInner}
`;
      editor.replaceRange(body, { line: range.lineStart + 1, ch: 0 }, { line: range.lineEnd, ch: 0 });
      return;
    }
    let failed = false;
    await this.app.vault.process(file, (data) => {
      const range = locateBlock(data, hint, expectedInner);
      if (!range) {
        failed = true;
        return data;
      }
      return replaceBlock(data, range, nextInner);
    });
    if (failed) throw new Error(t("error.blockNotFound"));
  }
  /**
   * 代码块所在的白板文本卡片。白板没有公开 API：从打开着的白板视图里找 nodeEl 包含它、带 text 的卡片；
   * 文件卡片（嵌入的笔记）有自己的宿主笔记，不在这里处理
   */
  canvasTextCard(el) {
    if (!el.closest(".canvas-node")) return null;
    for (const leaf of this.app.workspace.getLeavesOfType("canvas")) {
      const canvas = leaf.view.canvas;
      if (!canvas?.nodes || typeof canvas.requestSave !== "function") continue;
      for (const node of canvas.nodes.values()) {
        if (!node.nodeEl?.contains(el)) continue;
        if (typeof node.text !== "string" || typeof node.setText !== "function") return null;
        const setText = node.setText.bind(node);
        const requestSave = canvas.requestSave.bind(canvas);
        return {
          canvas: { requestSave },
          node: {
            get text() {
              return node.text;
            },
            setText
          }
        };
      }
    }
    return null;
  }
  isOwnHotkey(ev) {
    return this.ownHotkeyCommand(ev) !== null;
  }
  /** 按键命中的本插件命令 id（用户在快捷键设置里绑的），没有返回 null */
  ownHotkeyCommand(ev) {
    const hm = this.app.hotkeyManager;
    const ids = hm?.bakedIds;
    const keys = hm?.bakedHotkeys;
    if (!ids || !keys) return null;
    const mods = [ev.altKey && "Alt", ev.ctrlKey && "Ctrl", ev.metaKey && "Meta", ev.shiftKey && "Shift"].filter(Boolean).join(",");
    const key = ev.key.toLowerCase();
    const code = ev.code.replace(/^(Key|Digit)/, "").toLowerCase();
    const prefix = `${this.manifest.id}:`;
    const i = ids.findIndex((id, i2) => {
      const hk = keys[i2];
      if (!id.startsWith(prefix) || !hk || hk.modifiers !== mods) return false;
      const k = hk.key.toLowerCase();
      return k === key || k === code;
    });
    return i < 0 ? null : ids[i];
  }
  /**
   * 链接指向一个已经在别的标签页里打开的 PDF：在那个标签页里跳到对应位置（页码、选区高亮），
   * 不把脑图所在的标签页换成 PDF。左脑图右 PDF 边读边记时，点节点就在右边定位
   */
  revealInOpenPdf(href, sourcePath) {
    const hash = href.indexOf("#");
    const path = hash < 0 ? href : href.slice(0, hash);
    const file = this.app.metadataCache.getFirstLinkpathDest(path, sourcePath);
    if (!file || file.extension !== "pdf") return false;
    let target = null;
    this.app.workspace.iterateAllLeaves((l) => {
      if (!target && l.view.getViewType() === "pdf" && l.view.file?.path === file.path) target = l;
    });
    if (!target) return false;
    const leaf = target;
    void leaf.openFile(file, { eState: { subpath: hash < 0 ? "" : href.slice(hash) } }).then(() => {
      void this.app.workspace.revealLeaf(leaf);
      const child = leaf.view.viewer?.child;
      const h = child?.subpathHighlight;
      if (h?.type === "text" && typeof child?.highlightText === "function") {
        try {
          child.highlightText(h.page, h.range);
        } catch {
        }
      }
    });
    return true;
  }
  /** 抓网页标题；10 秒没回来、出错、不是网页都当没有 */
  async fetchPageTitle(url) {
    const fetch2 = (async () => {
      const res = await (0, import_obsidian11.requestUrl)({ url, method: "GET", throw: false });
      if (res.status >= 400) return null;
      const type = res.headers["content-type"] ?? res.headers["Content-Type"];
      if (type && !/html/i.test(type)) return null;
      const bytes = res.arrayBuffer;
      const head = new TextDecoder("latin1").decode(bytes.slice(0, 4096));
      let html;
      try {
        html = new TextDecoder(htmlCharset(type, head)).decode(bytes);
      } catch {
        html = new TextDecoder().decode(bytes);
      }
      return titleFromHtml(html);
    })();
    const timeout = new Promise((resolve2) => window.setTimeout(() => resolve2(null), 1e4));
    try {
      return await Promise.race([fetch2, timeout]);
    } catch {
      return null;
    }
  }
  canvasHost(sourcePath, component, hoverParent) {
    return {
      claimKeys: (el, onKey) => {
        const scope = new import_obsidian11.Scope(this.app.scope);
        scope.register([], "F2", (ev) => {
          onKey(ev);
          return false;
        });
        for (const k of ["b", "i"]) {
          scope.register(["Mod"], k, (ev) => {
            onKey(ev);
            return false;
          });
        }
        let pushed = false;
        const pop = () => {
          if (!pushed) return;
          this.app.keymap.popScope(scope);
          pushed = false;
        };
        const onIn = () => {
          if (pushed) return;
          this.app.keymap.pushScope(scope);
          pushed = true;
        };
        const onOut = (ev) => {
          if (!el.contains(ev.relatedTarget)) pop();
        };
        el.addEventListener("focusin", onIn);
        el.addEventListener("focusout", onOut);
        return () => {
          el.removeEventListener("focusin", onIn);
          el.removeEventListener("focusout", onOut);
          pop();
        };
      },
      notePreviewScope: () => {
        const scope = new import_obsidian11.Component();
        scope.load();
        let child = null;
        return {
          render: (el, markdown) => {
            if (child) scope.removeChild(child);
            child = scope.addChild(new import_obsidian11.Component());
            el.empty();
            void import_obsidian11.MarkdownRenderer.render(this.app, markdown, el, sourcePath(), child);
          },
          dispose: () => scope.unload()
        };
      },
      renderNote: (el, markdown) => {
        void import_obsidian11.MarkdownRenderer.render(this.app, markdown, el, sourcePath(), component).then(() => {
          const prism = window.Prism;
          if (el.querySelector("pre code[class*=language-]")) prism?.highlightAllUnder?.(el);
        });
      },
      renderMath: (tex) => {
        if (!this.mathReady) return null;
        try {
          return (0, import_obsidian11.renderMath)(tex, false);
        } catch {
          return null;
        }
      },
      afterRender: () => {
        if (this.mathReady) void (0, import_obsidian11.finishRenderMath)();
      },
      renderPdfCrop: (link2, el, onImage) => {
        const plugins = this.app.plugins;
        if (!plugins?.enabledPlugins?.has("pdf-plus")) return false;
        let done = false;
        const settle = (img) => {
          if (done) return;
          done = true;
          observer.disconnect();
          onImage(img);
        };
        const observer = new MutationObserver(() => {
          const img = el.querySelector("img");
          if (!img) return;
          if (img.complete && img.naturalWidth) settle(img);
          else img.addEventListener("load", () => settle(img), { once: true });
        });
        observer.observe(el, { childList: true, subtree: true });
        void import_obsidian11.MarkdownRenderer.render(this.app, `![[${link2}]]`, el, sourcePath(), component);
        return true;
      },
      resolveImage: (link2) => {
        if (/^(https?:|data:|app:|blob:)/.test(link2)) return link2;
        const file = this.app.metadataCache.getFirstLinkpathDest(link2.split("#")[0], sourcePath());
        return file ? this.app.vault.getResourcePath(file) : null;
      },
      showMenu: (entries, ev, onClose) => {
        const menu = new import_obsidian11.Menu();
        if (onClose) menu.onHide(onClose);
        let canSub = false;
        new import_obsidian11.Menu().addItem((item) => {
          canSub = typeof item.setSubmenu === "function";
        });
        const fill = (m, list) => {
          for (const e of list) {
            if (e.separator) {
              m.addSeparator();
              continue;
            }
            m.addItem((item) => {
              item.setTitle(e.title ?? "");
              if (e.icon) item.setIcon(e.icon);
              if (e.checked) item.setChecked(true);
              item.setDisabled(!!e.disabled);
              if (e.submenu) {
                const sub = item.setSubmenu();
                fill(sub, e.submenu);
              } else {
                item.onClick(() => e.run?.());
              }
            });
          }
        };
        fill(menu, canSub ? entries : flattenMenu(entries));
        menu.showAtMouseEvent(ev);
      },
      openTag: (tag2) => {
        const search = this.app.internalPlugins.getPluginById("global-search");
        search?.instance?.openGlobalSearch?.(`tag:${tag2}`);
      },
      getDraggedFiles: () => {
        const d = this.app.dragManager?.draggable;
        if (!d) return null;
        const files = d.type === "file" && d.file ? [d.file] : d.type === "files" && d.files ? d.files : [];
        return files.filter((f) => f instanceof import_obsidian11.TFile).map((f) => ({
          name: f.name,
          basename: f.basename,
          linktext: this.app.metadataCache.fileToLinktext(f, sourcePath()),
          isImage: IMAGE_EXTS.has(f.extension.toLowerCase())
        }));
      },
      saveBinary: async (name, data) => {
        const path = await this.app.fileManager.getAvailablePathForAttachment(name, sourcePath());
        const file = await this.app.vault.createBinary(path, data);
        return this.app.metadataCache.fileToLinktext(file, sourcePath());
      },
      fileBasename: () => {
        const p = sourcePath();
        const f = this.app.vault.getAbstractFileByPath(p);
        return f instanceof import_obsidian11.TFile ? f.basename : p.replace(/\.md$/, "").split("/").pop() ?? p;
      },
      notice: (m) => new import_obsidian11.Notice(m),
      linkTitle: (url) => this.settings.pasteLinkTitle ? this.fetchPageTitle(url) : null,
      // 工具栏按钮只有图标：提示别让人等（Obsidian 默认要停一会儿才出）
      setTooltip: (el, text, placement) => (0, import_obsidian11.setTooltip)(el, text, { placement, delay: 150 }),
      setIcon: (el, name) => (0, import_obsidian11.setIcon)(el, name),
      listTags: () => Object.keys(this.app.metadataCache.getTags?.() ?? {}).map((x) => x.replace(/^#/, "")),
      openLink: (href, internal, ev) => {
        const newTab = ev.metaKey || ev.ctrlKey;
        if (internal && !newTab && this.revealInOpenPdf(href, sourcePath())) return;
        if (internal) void this.app.workspace.openLinkText(href, sourcePath(), newTab);
        else window.open(href, "_blank");
      },
      hoverLink: hoverParent ? (event, linktext, targetEl) => {
        this.app.workspace.trigger("hover-link", { event, source: HOVER_SOURCE, hoverParent, targetEl, linktext, sourcePath: sourcePath() });
      } : void 0,
      listLinkTargets: () => this.app.vault.getFiles().sort((a, b) => b.stat.mtime - a.stat.mtime).map((f) => ({
        name: f.extension === "md" ? f.basename : f.name,
        folder: f.parent && f.parent.path !== "/" ? f.parent.path : "",
        linktext: this.app.metadataCache.fileToLinktext(f, sourcePath(), true),
        isNote: f.extension === "md"
      })),
      pickNote: (suggested) => new Promise((resolve2) => {
        new NotePickerModal(this.app, suggested, (item) => {
          if (!item) return resolve2(null);
          if (item.kind === "file") return resolve2(item.file.basename);
          void this.createLinkedNote(item.name, sourcePath()).then((f) => resolve2(f ? f.basename : null));
        }).open();
      })
    };
  }
  /** 从节点新建笔记：放在新文件默认位置，已存在就直接复用，并在右侧分栏打开 */
  async createLinkedNote(name, sourcePath) {
    const folder = this.app.fileManager.getNewFileParent(sourcePath);
    const path = joinPath(folder.path, `${name}.md`);
    let file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian11.TFile)) {
      try {
        file = await this.app.vault.create(path, "");
      } catch (e) {
        new import_obsidian11.Notice(t("notice.createNoteFailed", { error: e.message }));
        return null;
      }
    }
    if (!(file instanceof import_obsidian11.TFile)) return null;
    const origin = this.app.workspace.getActiveViewOfType(import_obsidian11.ItemView)?.leaf;
    const leaf = this.app.workspace.getLeaf("split", "vertical");
    await leaf.openFile(file, { active: false });
    if (origin) this.app.workspace.setActiveLeaf(origin, { focus: true });
    return file;
  }
};
function joinPath(folder, name) {
  return folder && folder !== "/" ? `${folder}/${name}` : name;
}

/* nosourcemap */