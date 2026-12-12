'use strict';

var ObsidianApi = require('obsidian');
var state = require('@codemirror/state');
var view = require('@codemirror/view');

function _interopNamespace(e) {
    if (e && e.__esModule) return e;
    var n = Object.create(null);
    if (e) {
        Object.keys(e).forEach(function (k) {
            if (k !== 'default') {
                var d = Object.getOwnPropertyDescriptor(e, k);
                Object.defineProperty(n, k, d.get ? d : {
                    enumerable: true,
                    get: function () { return e[k]; }
                });
            }
        });
    }
    n["default"] = e;
    return Object.freeze(n);
}

var ObsidianApi__namespace = /*#__PURE__*/_interopNamespace(ObsidianApi);

/******************************************************************************
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
***************************************************************************** */

function __awaiter(thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
}

typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
    var e = new Error(message);
    return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
};

/**
 * 把选中文字按句末标点拆成一行一句。
 * 英文句号后原有的空格留在上一行，和「capability. \nAt」一致。
 * 小数、行首编号、单字母缩写（U.S. / e.g.）和 Mr. / Dr. 这类称呼不拆。
 */
const ABBREV = new Set([
    "mr",
    "mrs",
    "ms",
    "dr",
    "prof",
    "sr",
    "jr",
    "st",
    "vs",
    "inc",
    "ltd",
    "co",
    "corp",
    "gen",
    "rep",
    "sen",
    "gov",
    "lt",
    "col",
    "rev",
    "hon",
    "pres",
    "dept",
    "univ",
    "eg",
    "ie",
    "cf",
    "al",
    "mt",
    "ft",
    "jan",
    "feb",
    "mar",
    "apr",
    "jun",
    "jul",
    "aug",
    "sep",
    "sept",
    "oct",
    "nov",
    "dec",
]);
const HARD_CLOSERS = new Set(["”", "’", "」", "』", "）", ")", "]", "】", "》", "*", "_"]);
function isHSpace$1(ch) {
    return ch === " " || ch === "\t" || ch === "\u00a0" || ch === "\u3000";
}
function isDigitChar$1(ch) {
    return (ch >= "0" && ch <= "9") || (ch >= "０" && ch <= "９");
}
function isLatinLetter(ch) {
    return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z");
}
function isUpperLatin(ch) {
    return ch >= "A" && ch <= "Z";
}
function isCjk$1(ch) {
    var _a;
    const code = (_a = ch.codePointAt(0)) !== null && _a !== void 0 ? _a : 0;
    return (code >= 0x3400 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff);
}
function isSentenceStart(ch) {
    return isUpperLatin(ch) || isCjk$1(ch) || "\"“‘'「『（([《".includes(ch);
}
function consumeClosers(src, index) {
    let p = index;
    while (p < src.length) {
        const ch = src[p];
        if (HARD_CLOSERS.has(ch)) {
            p += 1;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const next = p + 1 < src.length ? src[p + 1] : "";
            if (next === "" || isHSpace$1(next) || next === "\n" || HARD_CLOSERS.has(next)) {
                p += 1;
                continue;
            }
        }
        break;
    }
    return p;
}
/** 单个英文句号是不是句子结束，而不是小数、编号或缩写 */
function isSinglePeriodBoundary(src, index) {
    const prev = index > 0 ? src[index - 1] : "";
    const next = index + 1 < src.length ? src[index + 1] : "";
    if (isDigitChar$1(prev) && isDigitChar$1(next)) {
        return false;
    }
    if (isDigitChar$1(prev)) {
        let p = index - 1;
        while (p >= 0 && isDigitChar$1(src[p])) {
            p -= 1;
        }
        let q = p;
        while (q >= 0 && isHSpace$1(src[q])) {
            q -= 1;
        }
        if (q < 0 || src[q] === "\n") {
            return false;
        }
        return true;
    }
    let p = index - 1;
    while (p >= 0 && HARD_CLOSERS.has(src[p])) {
        p -= 1;
    }
    if (p < 0) {
        return false;
    }
    const before = src[p];
    if (isCjk$1(before)) {
        return true;
    }
    if (!isLatinLetter(before)) {
        return false;
    }
    const wordEnd = p + 1;
    while (p >= 0 && isLatinLetter(src[p])) {
        p -= 1;
    }
    const word = src.slice(p + 1, wordEnd);
    if (word.length === 1) {
        return false;
    }
    if (ABBREV.has(word.toLowerCase())) {
        return false;
    }
    return true;
}
/**
 * 若 index 处是句末标点，返回标点和随后闭引号之后的位置。
 * 小数、缩写、行首编号不算句末。扩大选区和按句换行共用这套判断。
 */
function sentencePunctEnd(src, index) {
    const ch = src[index];
    let after = index;
    if (ch === "。" || ch === "！" || ch === "？" || ch === "．") {
        if (ch === "．") {
            const prev = index > 0 ? src[index - 1] : "";
            const next = index + 1 < src.length ? src[index + 1] : "";
            if (isDigitChar$1(prev) && isDigitChar$1(next)) {
                return null;
            }
        }
        after = index + 1;
    }
    else if (ch === "…" || ch === "⋯" || ch === "‥") {
        after = index + 1;
        while (after < src.length && (src[after] === "…" || src[after] === "⋯" || src[after] === "‥")) {
            after += 1;
        }
    }
    else if (ch === "." || ch === "!" || ch === "?") {
        if (ch === ".") {
            let dotEnd = index + 1;
            while (dotEnd < src.length && src[dotEnd] === ".") {
                dotEnd += 1;
            }
            if (dotEnd - index === 1 && !isSinglePeriodBoundary(src, index)) {
                return null;
            }
            after = dotEnd;
        }
        else {
            after = index + 1;
            while (after < src.length && (src[after] === "!" || src[after] === "?")) {
                after += 1;
            }
        }
    }
    else {
        return null;
    }
    return consumeClosers(src, after);
}
function findBoundary(src, index) {
    const ch = src[index];
    const afterPunct = sentencePunctEnd(src, index);
    if (afterPunct == null) {
        return null;
    }
    let keepSpaces = ch === "." || ch === "!" || ch === "?";
    let after = afterPunct;
    let look = after;
    while (look < src.length && isHSpace$1(src[look])) {
        look += 1;
    }
    if (look >= src.length || src[look] === "\n") {
        return null;
    }
    if (keepSpaces) {
        if (look === after) {
            if (!isCjk$1(src[look])) {
                return null;
            }
            keepSpaces = false;
        }
        else if (!isSentenceStart(src[look])) {
            return null;
        }
    }
    return { afterPunct: after, keepSpaces };
}
function breakSentences(text) {
    const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    let out = "";
    let i = 0;
    while (i < src.length) {
        const boundary = findBoundary(src, i);
        if (!boundary) {
            out += src[i];
            i += 1;
            continue;
        }
        out += src.slice(i, boundary.afterPunct);
        let next = boundary.afterPunct;
        while (next < src.length && isHSpace$1(src[next])) {
            next += 1;
        }
        if (boundary.keepSpaces) {
            out += src.slice(boundary.afterPunct, next);
        }
        out += "\n";
        i = next;
    }
    return out;
}

/** 把选区里的 a/b 转成 LaTeX \frac{a}{b} */
const SLASH = /[/／]/;
function hasSlash(text) {
    return SLASH.test(text);
}
function isOpenGroup(ch) {
    return ch === "(" || ch === "（" || ch === "{" || ch === "[";
}
function isCloseGroup(ch) {
    return ch === ")" || ch === "）" || ch === "}" || ch === "]";
}
function isOpenParen(ch) {
    return ch === "(" || ch === "（";
}
function isCloseParen(ch) {
    return ch === ")" || ch === "）";
}
function groupDelta(ch) {
    if (isOpenGroup(ch))
        return 1;
    if (isCloseGroup(ch))
        return -1;
    return 0;
}
function isMathExpr(text) {
    const core = text.trim();
    if (!core)
        return false;
    if (/[\u4e00-\u9fff，。；：！？、]/.test(core))
        return false;
    if (/[A-Za-z]{2,}\s+[A-Za-z]/.test(core))
        return false;
    if (/[a-z][a-z0-9+.-]*:\/\//i.test(core))
        return false;
    return /^[A-Za-z0-9\\_^{}()（）[\]+\-*/.=<>|,'\s／]+$/.test(core);
}
function urlSpan(text, slash) {
    let start = slash;
    while (start > 0 && !/\s/.test(text[start - 1]))
        start--;
    let end = slash;
    while (end < text.length && !/\s/.test(text[end]))
        end++;
    if (/[a-z][a-z0-9+.-]*:\/\//i.test(text.slice(start, end))) {
        return { start, end };
    }
    return null;
}
function dateSpan(text, start, end) {
    let s = start;
    let e = end;
    while (s > 0 && /[\d/]/.test(text[s - 1]))
        s--;
    while (e < text.length && /[\d/]/.test(text[e]))
        e++;
    const chunk = text.slice(s, e);
    if (/^\d{4}\/\d{1,2}(\/\d{1,2})?$/.test(chunk) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(chunk)) {
        return { start: s, end: e };
    }
    return null;
}
function stripOuterParens(text) {
    var _a, _b;
    let core = text.trim();
    while (isOpenParen((_a = core[0]) !== null && _a !== void 0 ? _a : "") && isCloseParen((_b = core[core.length - 1]) !== null && _b !== void 0 ? _b : "")) {
        let depth = 0;
        let wrapsAll = true;
        for (let i = 0; i < core.length; i++) {
            if (isOpenParen(core[i]))
                depth++;
            else if (isCloseParen(core[i])) {
                depth--;
                if (depth === 0 && i < core.length - 1) {
                    wrapsAll = false;
                    break;
                }
            }
        }
        if (!wrapsAll || depth !== 0)
            break;
        core = core.slice(1, -1).trim();
    }
    return core;
}
function hasBinaryPlusMinus(expr) {
    let depth = 0;
    for (let i = 0; i < expr.length; i++) {
        depth += groupDelta(expr[i]);
        if (depth < 0)
            depth = 0;
        if (depth !== 0 || (expr[i] !== "+" && expr[i] !== "-"))
            continue;
        const prev = expr.slice(0, i).trimEnd().slice(-1);
        if (prev && !/[(\[{\uFF08+\-*/=,／]/.test(prev))
            return true;
    }
    return false;
}
function splitTopLevelSlashes(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    let found = false;
    for (let i = 0; i < text.length; i++) {
        depth += groupDelta(text[i]);
        if (depth < 0)
            depth = 0;
        if (depth !== 0 || (text[i] !== "/" && text[i] !== "／"))
            continue;
        if (urlSpan(text, i))
            return null;
        parts.push(text.slice(start, i));
        start = i + 1;
        found = true;
    }
    if (!found)
        return null;
    parts.push(text.slice(start));
    if (parts.some((part) => part.trim() === ""))
        return null;
    return parts;
}
function tryPureMathFraction(text, asSelection) {
    var _a, _b, _c, _d;
    const lead = (_b = (_a = text.match(/^[ \t]*/)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : "";
    const trail = (_d = (_c = text.match(/[ \t]*$/)) === null || _c === void 0 ? void 0 : _c[0]) !== null && _d !== void 0 ? _d : "";
    if (lead.length + trail.length >= text.length)
        return null;
    const core = text.slice(lead.length, text.length - trail.length);
    if (core.includes("\n") || !isMathExpr(core) || dateSpan(core, 0, core.length))
        return null;
    const parts = splitTopLevelSlashes(core);
    if (!parts)
        return null;
    if (parts.length > 2 && parts.some(hasBinaryPlusMinus))
        return null;
    if (parts.length === 2 &&
        !asSelection &&
        (hasBinaryPlusMinus(parts[0]) || hasBinaryPlusMinus(parts[1]))) {
        return null;
    }
    let acc = stripOuterParens(parts[0].trim());
    for (let i = 1; i < parts.length; i++) {
        const den = stripOuterParens(parts[i].trim());
        if (!acc || !den)
            return null;
        acc = `\\frac{${convertInner(acc)}}{${convertInner(den)}}`;
    }
    return lead + acc + trail;
}
function matchingBack(text, closeIndex, openCh, closeCh) {
    let depth = 0;
    for (let i = closeIndex; i >= 0; i--) {
        if (closeCh(text[i]))
            depth++;
        else if (openCh(text[i])) {
            depth--;
            if (depth === 0)
                return i;
        }
    }
    return -1;
}
function matchingForward(text, openIndex, openCh, closeCh) {
    let depth = 0;
    for (let i = openIndex; i < text.length; i++) {
        if (openCh(text[i]))
            depth++;
        else if (closeCh(text[i])) {
            depth--;
            if (depth === 0)
                return i;
        }
    }
    return -1;
}
function isUnaryMinus(text, index) {
    if (text[index] !== "-")
        return false;
    if (index === 0)
        return true;
    const prev = text[index - 1];
    return /[\s(\[{\uFF08+\-*/=,／]/.test(prev);
}
function readAtomBackward(text, slash) {
    let i = slash - 1;
    while (i >= 0 && (text[i] === " " || text[i] === "\t"))
        i--;
    if (i < 0)
        return null;
    const rawEnd = i + 1;
    let start;
    if (isCloseParen(text[i])) {
        const open = matchingBack(text, i, isOpenParen, isCloseParen);
        if (open < 0)
            return null;
        start = open;
        let j = open - 1;
        while (j >= 0 && /[A-Za-z0-9\\]/.test(text[j]))
            j--;
        start = j + 1;
    }
    else {
        let consumed = false;
        while (i >= 0) {
            const ch = text[i];
            if (/[A-Za-z0-9\\.*']/.test(ch)) {
                i--;
                consumed = true;
                continue;
            }
            if (ch === "}") {
                const open = matchingBack(text, i, (c) => c === "{", (c) => c === "}");
                if (open <= 0 || (text[open - 1] !== "_" && text[open - 1] !== "^"))
                    break;
                i = open - 2;
                consumed = true;
                continue;
            }
            if ((ch === "_" || ch === "^") && consumed) {
                i--;
                continue;
            }
            break;
        }
        if (!consumed)
            return null;
        start = i + 1;
    }
    if (start > 0 && isUnaryMinus(text, start - 1))
        start--;
    const raw = text.slice(start, rawEnd);
    if (!raw.trim())
        return null;
    return { start, raw };
}
function readAtomForward(text, start) {
    let i = start;
    while (i < text.length && (text[i] === " " || text[i] === "\t"))
        i++;
    if (i >= text.length)
        return null;
    const rawStart = i;
    if (text[i] === "-") {
        const rest = readAtomBody(text, i + 1);
        if (!rest)
            return null;
        return { end: rest.end, raw: text.slice(rawStart, rest.end) };
    }
    return readAtomBody(text, i);
}
function readAtomBody(text, index) {
    if (index >= text.length)
        return null;
    if (isOpenParen(text[index])) {
        const close = matchingForward(text, index, isOpenParen, isCloseParen);
        if (close < 0)
            return null;
        return { end: close + 1, raw: text.slice(index, close + 1) };
    }
    let i = index;
    let consumed = false;
    while (i < text.length) {
        const ch = text[i];
        if (/[A-Za-z0-9\\.*']/.test(ch)) {
            i++;
            consumed = true;
            continue;
        }
        if ((ch === "_" || ch === "^") && i + 1 < text.length) {
            if (text[i + 1] === "{") {
                const close = matchingForward(text, i + 1, (c) => c === "{", (c) => c === "}");
                if (close < 0)
                    break;
                i = close + 1;
                consumed = true;
                continue;
            }
            if (/[A-Za-z0-9\\.]/.test(text[i + 1])) {
                i += 2;
                consumed = true;
                continue;
            }
        }
        break;
    }
    if (!consumed)
        return null;
    return { end: i, raw: text.slice(index, i) };
}
function indexOfSlash(text) {
    for (let i = 0; i < text.length; i++) {
        if (text[i] === "/" || text[i] === "／")
            return i;
    }
    return -1;
}
function keepSlash(text, slash) {
    return convertByAtoms(text.slice(0, slash)) + text[slash] + convertByAtoms(text.slice(slash + 1));
}
function convertByAtoms(text) {
    const slash = indexOfSlash(text);
    if (slash < 0)
        return text;
    const url = urlSpan(text, slash);
    if (url) {
        return (convertByAtoms(text.slice(0, url.start)) +
            text.slice(url.start, url.end) +
            convertByAtoms(text.slice(url.end)));
    }
    const left = readAtomBackward(text, slash);
    const right = readAtomForward(text, slash + 1);
    if (!left || !right)
        return keepSlash(text, slash);
    const date = dateSpan(text, left.start, right.end);
    if (date) {
        return convertByAtoms(text.slice(0, date.start)) + text.slice(date.start, date.end) + convertByAtoms(text.slice(date.end));
    }
    const num = stripOuterParens(left.raw.trim());
    const den = stripOuterParens(right.raw.trim());
    if (!num || !den)
        return keepSlash(text, slash);
    const frac = `\\frac{${convertInner(num)}}{${convertInner(den)}}`;
    return convertByAtoms(text.slice(0, left.start)) + frac + convertByAtoms(text.slice(right.end));
}
function convertInner(text) {
    if (!hasSlash(text))
        return text;
    const pure = tryPureMathFraction(text, false);
    if (pure !== null)
        return pure;
    return convertByAtoms(text);
}
/** 将文本中的分数写成 \frac{分子}{分母}。整段选区若本身就是一个分数，按整段转换。 */
function convertTextToLatexFraction(text) {
    if (!hasSlash(text))
        return text;
    const pure = tryPureMathFraction(text, true);
    if (pure !== null)
        return pure;
    return convertByAtoms(text);
}

/** 保护代码块 / 行内代码 / 公式，避免格式变换误伤 */
const PLACEHOLDER_START = "\uE000";
const PLACEHOLDER_END = "\uE001";
function withProtectedRegions(text, transform) {
    const slots = [];
    const stash = (match) => {
        slots.push(match);
        return `${PLACEHOLDER_START}${slots.length - 1}${PLACEHOLDER_END}`;
    };
    const masked = text
        .replace(/```[\s\S]*?```/g, stash)
        .replace(/\$\$[\s\S]*?\$\$/g, stash)
        .replace(/\$[^$\n]+\$/g, stash)
        .replace(/`[^`\n]+`/g, stash);
    const transformed = transform(masked);
    return transformed.replace(/\uE000(\d+)\uE001/g, (_, index) => { var _a; return (_a = slots[Number(index)]) !== null && _a !== void 0 ? _a : ""; });
}
const RED_VALUES = new Set([
    "red",
    "#f00",
    "#ff0000",
    "#d1242f",
    "#cf222e",
    "#d73a49",
    "#c41e3a",
    "#c00000",
    "#d93333",
    "#ff7b72",
    "#f85149",
    "rgb(255,0,0)",
    "rgb(255, 0, 0)",
]);
function normalizeColor(value) {
    return value.trim().toLowerCase().replace(/\s+/g, "");
}
function isRedColorValue(value) {
    return RED_VALUES.has(normalizeColor(value));
}
function colorFromAttrs$1(attrs) {
    const quoted = attrs.match(/\bcolor\s*=\s*["']([^"']+)["']/i);
    if (quoted) {
        return quoted[1];
    }
    const bare = attrs.match(/\bcolor\s*=\s*([#\w()]+)/i);
    if (bare) {
        return bare[1];
    }
    const style = attrs.match(/\bstyle\s*=\s*["']([^"']+)["']/i);
    if (style) {
        const color = style[1].match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
        if (color) {
            return color[1];
        }
    }
    return null;
}
const RED_UNDERLINE_CLASS = "fh-red-underline";
const RED_WAVY_CLASS = "fh-red-wavy";
function htmlAttrsHaveClass(attrs, className) {
    const quoted = attrs.match(/\bclass\s*=\s*["']([^"']+)["']/i);
    if (!quoted) {
        return false;
    }
    return quoted[1].split(/\s+/).includes(className);
}
function hasBoldWeight$1(attrs) {
    return /font-weight\s*:\s*(bold|[6-9]00)/i.test(attrs);
}
function isRedEmphasisAttrs(attrs) {
    if (htmlAttrsHaveClass(attrs, RED_UNDERLINE_CLASS) || htmlAttrsHaveClass(attrs, RED_WAVY_CLASS)) {
        return true;
    }
    const color = colorFromAttrs$1(attrs);
    return !!color && isRedColorValue(color);
}
function wrapAsBold(inner) {
    var _a, _b, _c, _d;
    const lead = (_b = (_a = inner.match(/^\s*/)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : "";
    const trail = (_d = (_c = inner.match(/\s*$/)) === null || _c === void 0 ? void 0 : _c[0]) !== null && _d !== void 0 ? _d : "";
    let core = inner.slice(lead.length, inner.length - trail.length);
    core = core.replace(/\*\*/g, "");
    if (!core) {
        return inner;
    }
    return `${lead}**${core}**`;
}
function unwrapHtmlOnce(text, toBold, redOnly) {
    const replaceTag = (attrs, inner) => {
        if (redOnly) {
            if (!isRedEmphasisAttrs(attrs)) {
                return null;
            }
            if (hasBoldWeight$1(attrs)) {
                return wrapAsBold(inner);
            }
            return inner;
        }
        return wrapAsBold(inner);
    };
    let out = text.replace(/<font\b([^>]*)>([\s\S]*?)<\/font>/gi, (full, attrs, inner) => {
        const next = replaceTag(attrs, inner);
        return next === null ? full : next;
    });
    out = out.replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (full, attrs, inner) => {
        if (redOnly) {
            if (!isRedEmphasisAttrs(attrs)) {
                return full;
            }
            return hasBoldWeight$1(attrs) ? wrapAsBold(inner) : inner;
        }
        if (!colorFromAttrs$1(attrs) && !hasBoldWeight$1(attrs) && !isRedEmphasisAttrs(attrs)) {
            return full;
        }
        return wrapAsBold(inner);
    });
    if (!redOnly) {
        out = out.replace(/<u>([\s\S]*?)<\/u>/gi, (_full, inner) => wrapAsBold(inner));
        out = out.replace(/<(?:b|strong)>([\s\S]*?)<\/(?:b|strong)>/gi, (_full, inner) => wrapAsBold(inner));
    }
    return out;
}
function stabilize(text, step) {
    let current = text;
    for (let i = 0; i < 8; i++) {
        const next = step(current);
        if (next === current) {
            return current;
        }
        current = next;
    }
    return current;
}
/** 选区内 HTML 变色 / 下划线 / 加粗标签全部变成 Markdown **加粗** */
function flattenInlineToBold(text) {
    return withProtectedRegions(text, (plain) => stabilize(plain, (value) => unwrapHtmlOnce(value, true, false)));
}
/** 去掉选区内的变红标记；若原标签带 bold，则保留为 **加粗** */
function stripRedMarkup(text) {
    return withProtectedRegions(text, (plain) => stabilize(plain, (value) => unwrapHtmlOnce(value, false, true)));
}
function selectionAlreadyBoldWrapped(text) {
    return /^\*\*[\s\S]+\*\*$/.test(text) && !text.slice(2, -2).includes("**");
}

const UNDO_ORIGIN$1 = "format-hotkeys";
/** 一次替换，进入同一个撤销步 */
function replaceRangeOnce(editor, replacement, from = editor.getCursor("from"), to = editor.getCursor("to")) {
    editor.replaceRange(replacement, from, to, UNDO_ORIGIN$1);
}
const RED_UNDERLINE_OPEN = '<span class="fh-red-underline">';
const RED_WAVY_OPEN = '<span class="fh-red-wavy">';
const SPAN_CLOSE = "</span>";
function toggleRedUnderline(editor) {
    toggleWrap(editor, RED_UNDERLINE_OPEN, SPAN_CLOSE);
}
function toggleRedWavy(editor) {
    toggleWrap(editor, RED_WAVY_OPEN, SPAN_CLOSE);
}
/** 切换包裹格式：已包裹则取消，否则添加。有选区时结束后光标落在词后，不保持选中。 */
function toggleWrap(editor, open, close) {
    const selected = editor.getSelection();
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    if (from.line !== to.line) {
        editor.replaceSelection(open + selected + close, UNDO_ORIGIN$1);
        if (selected.length > 0) {
            editor.setCursor({ line: to.line, ch: to.ch });
        }
        else {
            editor.setCursor({ line: from.line, ch: from.ch + open.length });
        }
        return;
    }
    const line = editor.getLine(from.line);
    const beforeStart = from.ch - open.length;
    const afterEnd = to.ch + close.length;
    if (beforeStart >= 0 &&
        afterEnd <= line.length &&
        line.substring(beforeStart, from.ch) === open &&
        line.substring(to.ch, afterEnd) === close) {
        editor.replaceRange(selected, { line: from.line, ch: beforeStart }, { line: to.line, ch: afterEnd }, UNDO_ORIGIN$1);
        editor.setCursor({ line: from.line, ch: beforeStart + selected.length });
        return;
    }
    editor.replaceSelection(open + selected + close, UNDO_ORIGIN$1);
    if (selected.length > 0) {
        editor.setCursor({ line: to.line, ch: to.ch + open.length });
    }
    else {
        editor.setCursor({ line: from.line, ch: from.ch + open.length });
    }
}
/** 光标在正文中的偏移；落在标题标记或行首空白上时视为 0 */
function contentOffset(cursorCh, prefixLen) {
    return Math.max(0, cursorCh - prefixLen);
}
/**
 * 设置当前行标题级别；已是该级别则取消标题。
 * 加上标题后，光标停在 `#` 标记之后（正文里原有位置会保留）。
 */
function toggleHeading(editor, level) {
    const cursor = editor.getCursor();
    const line = editor.getLine(cursor.line);
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    const prefix = "#".repeat(level) + " ";
    if (headingMatch) {
        const currentLevel = headingMatch[1].length;
        const content = headingMatch[2];
        const oldPrefixLen = line.length - content.length;
        const offset = contentOffset(cursor.ch, oldPrefixLen);
        if (currentLevel === level) {
            editor.setLine(cursor.line, content);
            editor.setCursor({ line: cursor.line, ch: Math.min(offset, content.length) });
            return;
        }
        editor.setLine(cursor.line, prefix + content);
        editor.setCursor({ line: cursor.line, ch: prefix.length + offset });
        return;
    }
    const content = line.trimStart();
    const leading = line.length - content.length;
    const offset = contentOffset(cursor.ch, leading);
    editor.setLine(cursor.line, prefix + content);
    editor.setCursor({ line: cursor.line, ch: prefix.length + offset });
}
/** 在光标处插入文本 */
function insertTextAtCursor(editor, text) {
    const cursor = editor.getCursor();
    editor.replaceSelection(text);
    editor.setCursor({ line: cursor.line, ch: cursor.ch + text.length });
}
const CODE_FENCE = "```";
const CODE_BLOCK_RE = /^```(\S*)\n([\s\S]*)\n```$/;
function openFence(language) {
    return language ? `${CODE_FENCE}${language}` : CODE_FENCE;
}
/** 创建或切换代码块 */
function toggleCodeBlock(editor, language = "") {
    const selected = editor.getSelection();
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    const fence = openFence(language);
    if (selected.length > 0) {
        const trimmed = selected.trim();
        const match = trimmed.match(CODE_BLOCK_RE);
        if (match) {
            const inner = match[2];
            editor.replaceSelection(inner);
            editor.setSelection({ line: from.line, ch: from.ch }, { line: from.line, ch: from.ch + inner.length });
            return;
        }
        editor.replaceSelection(`${fence}\n${selected}\n${CODE_FENCE}`);
        editor.setSelection({ line: from.line + 1, ch: 0 }, { line: to.line + 1, ch: editor.getLine(to.line + 1).length });
        return;
    }
    const cursor = editor.getCursor();
    editor.replaceSelection(`${fence}\n\n${CODE_FENCE}`);
    editor.setCursor({ line: cursor.line + 1, ch: 0 });
}
/** 去除选区内的空行（仅含空白字符的行） */
function removeBlankLinesInSelection(editor) {
    var _a, _b;
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    const startLine = from.line;
    const endLine = to.line;
    const lines = [];
    for (let i = startLine; i <= endLine; i++) {
        lines.push(editor.getLine(i));
    }
    const nonBlankLines = lines.filter((line) => line.trim().length > 0);
    if (nonBlankLines.length === lines.length) {
        return;
    }
    const newText = nonBlankLines.join("\n");
    editor.replaceRange(newText, { line: startLine, ch: 0 }, { line: endLine, ch: editor.getLine(endLine).length });
    const lastLine = startLine + nonBlankLines.length - 1;
    editor.setSelection({ line: startLine, ch: 0 }, { line: lastLine, ch: (_b = (_a = nonBlankLines[nonBlankLines.length - 1]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0 });
}
/** 将块级 LaTeX 公式 ($$...$$) 转换为行内 LaTeX 公式 ($...$) */
function convertBlockMathToInline(editor) {
    const selected = editor.getSelection();
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    if (selected.length === 0) {
        return;
    }
    const trimmed = selected.trim();
    const blockMathRe = /^\$\$\s*([\s\S]*?)\s*\$\$$/;
    const match = trimmed.match(blockMathRe);
    if (match) {
        const result = "$" + match[1].trim() + "$";
        editor.replaceSelection(result);
        editor.setSelection({ line: from.line, ch: from.ch }, { line: from.line, ch: from.ch + result.length });
        return;
    }
    const openPos = findBlockMathOpenDelimiter(editor, from);
    if (!openPos)
        return;
    const closePos = findBlockMathCloseDelimiter(editor, to);
    if (!closePos)
        return;
    const innerParts = [];
    for (let l = openPos.line; l <= closePos.line; l++) {
        let lineText = editor.getLine(l);
        let s = 0;
        let e = lineText.length;
        if (l === openPos.line)
            s = openPos.ch + 2;
        if (l === closePos.line)
            e = closePos.ch;
        if (l === openPos.line && l === closePos.line) {
            innerParts.push(lineText.substring(s, e));
        }
        else if (l === openPos.line) {
            innerParts.push(lineText.substring(s));
        }
        else if (l === closePos.line) {
            innerParts.push(lineText.substring(0, e));
        }
        else {
            innerParts.push(lineText);
        }
    }
    const innerContent = innerParts.join("\n").trim();
    const newText = "$" + innerContent + "$";
    const closeEndPos = { line: closePos.line, ch: closePos.ch + 2 };
    editor.replaceRange(newText, openPos, closeEndPos);
    editor.setSelection({ line: openPos.line, ch: openPos.ch }, { line: openPos.line, ch: openPos.ch + newText.length });
}
function findBlockMathOpenDelimiter(editor, from) {
    const line = editor.getLine(from.line);
    const before = line.substring(0, from.ch);
    const directIdx = before.lastIndexOf("$$");
    if (directIdx >= 0 && /^\s*$/.test(before.substring(directIdx + 2))) {
        return { line: from.line, ch: directIdx };
    }
    for (let l = from.line - 1; l >= 0; l--) {
        const text = editor.getLine(l);
        if (/^\s*\$\$\s*$/.test(text)) {
            const idx = text.indexOf("$$");
            return { line: l, ch: idx };
        }
        const lastIdx = text.lastIndexOf("$$");
        if (lastIdx >= 0 && /^\s*$/.test(text.substring(lastIdx + 2))) {
            return { line: l, ch: lastIdx };
        }
    }
    return null;
}
function findBlockMathCloseDelimiter(editor, to) {
    const line = editor.getLine(to.line);
    const after = line.substring(to.ch);
    const directIdx = after.indexOf("$$");
    if (directIdx >= 0 && /^\s*$/.test(after.substring(0, directIdx))) {
        return { line: to.line, ch: to.ch + directIdx };
    }
    for (let l = to.line + 1; l < editor.lineCount(); l++) {
        const text = editor.getLine(l);
        if (/^\s*\$\$\s*$/.test(text)) {
            const idx = text.indexOf("$$");
            return { line: l, ch: idx };
        }
        const firstIdx = text.indexOf("$$");
        if (firstIdx >= 0 && /^\s*$/.test(text.substring(0, firstIdx))) {
            return { line: l, ch: firstIdx };
        }
    }
    return null;
}
/** 块级公式转行内公式并上移一行（与上一行合并） */
function convertBlockMathToInlineAndJoin(editor) {
    convertBlockMathToInline(editor);
    const cursor = editor.getCursor();
    if (cursor.line <= 0)
        return;
    const currentLine = editor.getLine(cursor.line);
    const prevLine = editor.getLine(cursor.line - 1);
    const merged = prevLine + currentLine;
    editor.replaceRange(merged, { line: cursor.line - 1, ch: 0 }, { line: cursor.line, ch: currentLine.length });
    const newCh = prevLine.length + cursor.ch;
    editor.setCursor({ line: cursor.line - 1, ch: newCh });
}
const CN_TO_EN_PUNCT = [
    [/，/g, ","],
    [/。/g, "."],
    [/；/g, ";"],
    [/：/g, ":"],
    [/！/g, "!"],
    [/？/g, "?"],
    [/（/g, "("],
    [/）/g, ")"],
    [/【/g, "["],
    [/】/g, "]"],
    [/「/g, '"'],
    [/」/g, '"'],
    [/『/g, "'"],
    [/』/g, "'"],
    [/《/g, "<"],
    [/》/g, ">"],
    [/……/g, "..."],
    [/—/g, "-"],
    [/～/g, "~"],
    [/￥/g, "$"],
    [/　/g, " "],
];
/** 将全文中文标点符号转换为英文标点符号 */
function normalizePunctuation(editor) {
    const lineCount = editor.lineCount();
    if (lineCount === 0)
        return;
    const cursor = editor.getCursor();
    const totalCharsBefore = (() => {
        let total = 0;
        for (let l = 0; l < cursor.line; l++) {
            total += editor.getLine(l).length + 1;
        }
        return total + cursor.ch;
    })();
    const fullText = (() => {
        const lines = [];
        for (let l = 0; l < lineCount; l++)
            lines.push(editor.getLine(l));
        return lines.join("\n");
    })();
    let converted = fullText;
    for (const [re, replacement] of CN_TO_EN_PUNCT) {
        converted = converted.replace(re, replacement);
    }
    if (converted === fullText)
        return;
    const start = { line: 0, ch: 0 };
    const end = { line: lineCount - 1, ch: editor.getLine(lineCount - 1).length };
    editor.replaceRange(converted, start, end);
    let remaining = Math.min(totalCharsBefore, converted.length);
    let newLine = 0;
    const convertedLines = converted.split("\n");
    for (; newLine < convertedLines.length; newLine++) {
        const len = convertedLines[newLine].length + 1;
        if (remaining < len) {
            break;
        }
        remaining -= len;
    }
    if (newLine >= convertedLines.length) {
        newLine = convertedLines.length - 1;
        remaining = convertedLines[newLine].length;
    }
    editor.setCursor({ line: newLine, ch: remaining });
}
const CALLOUT_OPTIONS = [
    { type: "term", label: "概念" },
    { type: "tip", label: "Tip 提示" },
    { type: "note", label: "Note 笔记" },
    { type: "info", label: "Info 信息" },
    { type: "warning", label: "Warning 警告" },
    { type: "important", label: "Important 重要" },
    { type: "question", label: "Question 问题" },
    { type: "example", label: "Example 示例" },
    { type: "quote", label: "Quote 引用" },
];
const CALLOUT_HEADER_TYPE_RE = /^(\s*(?:>\s*)+)\[!([\w-]+)\]/;
function quoteDepth(line) {
    const match = line.match(/^\s*((?:>\s*)+)/);
    if (!match)
        return 0;
    return match[1].split(">").length - 1;
}
function calloutTypeOfLine(line) {
    const match = line.match(CALLOUT_HEADER_TYPE_RE);
    return match ? match[2].toLowerCase() : null;
}
function calloutTypeInText(text) {
    for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
        const type = calloutTypeOfLine(line);
        if (type)
            return type;
    }
    return null;
}
/** 这一行所在的最内层 Callout 头。普通正文返回 null，避免把上面一块算进来。 */
function findCalloutHeaderLine(editor, lineNo) {
    if (lineNo < 0 || lineNo >= editor.lineCount())
        return null;
    const origin = editor.getLine(lineNo);
    const cursorDepth = quoteDepth(origin);
    if (cursorDepth === 0 && !calloutTypeOfLine(origin))
        return null;
    for (let l = lineNo; l >= 0; l--) {
        const text = editor.getLine(l);
        const depth = quoteDepth(text);
        if (l !== lineNo && depth === 0)
            break;
        if (l !== lineNo && cursorDepth > 0 && depth > cursorDepth)
            continue;
        if (!calloutTypeOfLine(text))
            continue;
        if (l === lineNo || depth <= cursorDepth)
            return l;
    }
    return null;
}
function selectedCalloutHeaderLine(editor) {
    if (!calloutTypeInText(editor.getSelection()))
        return null;
    const from = editor.getCursor("from").line;
    const to = editor.getCursor("to").line;
    for (let l = from; l <= to; l++) {
        if (calloutTypeOfLine(editor.getLine(l)))
            return l;
    }
    return null;
}
/** 光标或选区里正在用的 Callout 类型。 */
function currentCalloutType(editor) {
    const selectedLine = selectedCalloutHeaderLine(editor);
    if (selectedLine !== null)
        return calloutTypeOfLine(editor.getLine(selectedLine));
    const header = findCalloutHeaderLine(editor, editor.getCursor("from").line);
    return header === null ? null : calloutTypeOfLine(editor.getLine(header));
}
let calloutMenuHint = null;
/** 右键点在渲染出来的 Callout 上时，光标往往不在块内，先把这一块记下来。 */
function rememberCalloutMenuHint(line, type) {
    calloutMenuHint = { line, type: type.toLowerCase(), at: Date.now() };
}
function clearCalloutMenuHint() {
    calloutMenuHint = null;
}
function consumeCalloutMenuHint() {
    const hint = calloutMenuHint;
    calloutMenuHint = null;
    if (!hint || Date.now() - hint.at > 800)
        return null;
    return hint;
}
function headerLineOfType(editor, around, type) {
    const wanted = type.toLowerCase();
    const start = Math.max(0, around - 8);
    const end = Math.min(editor.lineCount() - 1, around + 8);
    let best = null;
    let bestDist = Infinity;
    for (let l = start; l <= end; l++) {
        if (calloutTypeOfLine(editor.getLine(l)) !== wanted)
            continue;
        const dist = Math.abs(l - around);
        if (dist < bestDist) {
            best = l;
            bestDist = dist;
        }
    }
    return best;
}
function calloutMenuTarget(editor) {
    var _a;
    const hint = consumeCalloutMenuHint();
    if (hint && hint.line >= 0) {
        const line = hint.type ? headerLineOfType(editor, hint.line, hint.type) : null;
        const header = line !== null && line !== void 0 ? line : findCalloutHeaderLine(editor, hint.line);
        const type = (_a = (header !== null ? calloutTypeOfLine(editor.getLine(header)) : null)) !== null && _a !== void 0 ? _a : (hint.type || null);
        return { type, line: header };
    }
    const selectedLine = selectedCalloutHeaderLine(editor);
    if (selectedLine !== null) {
        return { type: calloutTypeOfLine(editor.getLine(selectedLine)), line: selectedLine };
    }
    const header = findCalloutHeaderLine(editor, editor.getCursor("from").line);
    if (header === null)
        return { type: null, line: null };
    return { type: calloutTypeOfLine(editor.getLine(header)), line: header };
}
function setCalloutTypeAtLine(editor, line, type) {
    const text = editor.getLine(line);
    const next = text.replace(/\[![\w-]+\]/, `[!${type}]`);
    if (next === text)
        return;
    replaceRangeOnce(editor, next, { line, ch: 0 }, { line, ch: text.length });
}
/**
 * 工具栏和右键里的标注类型。当前这块 Callout 会勾上。
 * 点另一项就改这一块的类型；光标不在 Callout 里时仍按原来的方式包一层。
 */
function addCalloutTypeMenuItems(menu, editor, source) {
    var _a, _b;
    const target = source === "context" ? calloutMenuTarget(editor) : null;
    const current = target ? target.type : currentCalloutType(editor);
    const headerLine = (_b = (_a = target === null || target === void 0 ? void 0 : target.line) !== null && _a !== void 0 ? _a : selectedCalloutHeaderLine(editor)) !== null && _b !== void 0 ? _b : findCalloutHeaderLine(editor, editor.getCursor("from").line);
    if (source === "context" && !current && editor.getSelection().length === 0)
        return;
    if (source === "context") {
        menu.addSeparator();
        menu.addItem((item) => {
            item.setTitle("标注类型");
            item.setIsLabel(true);
        });
    }
    for (const option of CALLOUT_OPTIONS) {
        menu.addItem((item) => {
            item.setTitle(option.label);
            item.setChecked(option.type === current);
            item.onClick(() => {
                if (headerLine !== null) {
                    setCalloutTypeAtLine(editor, headerLine, option.type);
                    return;
                }
                wrapCallout(editor, option.type);
            });
        });
    }
}
const CALLOUT_HEADER_RE = /^>\s*\[![\w-]+\][+-]?(?:\s+.*)?\s*$/;
const CALLOUT_BODY_RE = /^>\s?(.*)$/;
function unwrapCalloutText(text, keepTitle = false) {
    var _a;
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    let start = 0;
    while (start < lines.length && lines[start].trim() === "") {
        start++;
    }
    if (start >= lines.length || !CALLOUT_HEADER_RE.test(lines[start])) {
        return null;
    }
    const titleMatch = lines[start].match(/^>\s*\[![\w-]+\][+-]?(?:\s+(.*?))?\s*$/);
    const title = ((_a = titleMatch === null || titleMatch === void 0 ? void 0 : titleMatch[1]) !== null && _a !== void 0 ? _a : "").trim();
    const body = lines.slice(start + 1).map((line) => {
        const match = line.match(CALLOUT_BODY_RE);
        return match ? match[1] : line;
    });
    if (keepTitle && title.length > 0) {
        return [title, ...body].join("\n");
    }
    return body.join("\n");
}
function stripOneQuote(line) {
    return line.replace(/^>\s?/, "");
}
function asQuoteLine(content) {
    return content.trim().length > 0 ? `> ${content}` : ">";
}
/**
 * 概念：标题写在 `[!term]` 同一行，介绍写在下面的引用行。
 * 选中多行时第一行是概念名，其余是介绍。
 */
function wrapTermCallout(editor) {
    const selected = editor.getSelection();
    const from = editor.getCursor("from");
    const prefix = "> [!term] ";
    if (selected.length > 0) {
        const unwrapped = unwrapCalloutText(selected, true);
        if (unwrapped !== null) {
            editor.replaceSelection(unwrapped);
            return;
        }
        const lines = selected.replace(/\r\n/g, "\n").split("\n");
        let start = 0;
        while (start < lines.length && lines[start].trim() === "")
            start++;
        const titleSource = start < lines.length ? stripOneQuote(lines[start]).trim() : "";
        const rest = lines.slice(start + 1);
        const title = titleSource || "概念名";
        const body = (rest.length > 0 ? rest : [""]).map((line) => asQuoteLine(stripOneQuote(line)));
        editor.replaceSelection(`${prefix}${title}\n${body.join("\n")}`);
        if (!titleSource) {
            editor.setSelection({ line: from.line, ch: prefix.length }, { line: from.line, ch: prefix.length + title.length });
            return;
        }
        if (rest.length === 0 && from.ch === 0) {
            editor.setCursor({ line: from.line + 1, ch: 2 });
        }
        return;
    }
    const line = editor.getLine(from.line);
    if (CALLOUT_HEADER_RE.test(line)) {
        editor.replaceRange("\n> ", { line: from.line, ch: line.length });
        editor.setCursor({ line: from.line + 1, ch: 2 });
        return;
    }
    const plain = stripOneQuote(line).trim();
    if (!plain) {
        const title = "概念名";
        editor.replaceRange(`${prefix}${title}\n> `, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
        editor.setSelection({ line: from.line, ch: prefix.length }, { line: from.line, ch: prefix.length + title.length });
        return;
    }
    editor.replaceRange(`${prefix}${plain}\n> `, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
    editor.setCursor({ line: from.line + 1, ch: 2 });
}
/** 将选中文字包成 Callout（默认 tip）；已是 Callout 则取消 */
function wrapCallout(editor, type = "tip") {
    if (type === "term") {
        wrapTermCallout(editor);
        return;
    }
    const selected = editor.getSelection();
    const from = editor.getCursor("from");
    if (selected.length > 0) {
        const unwrapped = unwrapCalloutText(selected);
        if (unwrapped !== null) {
            editor.replaceSelection(unwrapped);
            return;
        }
        const bodyLines = selected.replace(/\r\n/g, "\n").split("\n").map((line) => {
            const stripped = line.replace(/^>\s?/, "");
            return stripped.length > 0 ? `> ${stripped}` : ">";
        });
        editor.replaceSelection(`> [!${type}]\n${bodyLines.join("\n")}`);
        return;
    }
    const line = editor.getLine(from.line);
    if (CALLOUT_HEADER_RE.test(line)) {
        editor.replaceRange("\n> ", { line: from.line, ch: line.length });
        editor.setCursor({ line: from.line + 1, ch: 2 });
        return;
    }
    const unwrappedLine = unwrapCalloutText(line);
    if (unwrappedLine !== null) {
        editor.replaceRange(unwrappedLine, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
        return;
    }
    const body = line.length > 0 ? `> ${line}` : "> ";
    editor.replaceRange(`> [!${type}]\n${body}`, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
    editor.setCursor({ line: from.line + 1, ch: body.length });
}
/** 统计一行的引用深度（开头连续 `>` 的数量） */
function calloutQuoteDepth(line) {
    const m = line.match(/^\s*>(?:\s*>)*/);
    return m ? m[0].split(">").length - 1 : 0;
}
/** 取消选中的 Callout：移除 `> [!类型][+-]` 头，并去掉正文每行前的一个 `>`（嵌套引用保留一层） */
function removeCallout(editor) {
    var _a;
    const from = editor.getCursor("from");
    const posDepth = calloutQuoteDepth(editor.getLine(from.line));
    // 向上查找包含光标/选区起点的 Callout 头行（取所在引用块中最外层、深度最小的头）
    let headerLine = -1;
    let minDepth = Infinity;
    for (let l = from.line; l >= 0; l--) {
        const t = editor.getLine(l);
        if (CALLOUT_HEADER_RE.test(t)) {
            const d = calloutQuoteDepth(t);
            if (d <= posDepth && d < minDepth) {
                minDepth = d;
                headerLine = l;
            }
        }
        // 越过非引用内容行则停止向上搜索
        if (t.trim() !== "" && !t.trimStart().startsWith(">")) {
            break;
        }
    }
    if (headerLine === -1)
        return;
    // 确定 Callout 结束行：头行之后连续的引用行（含仅 ">" 的空白行）
    const lineCount = editor.lineCount();
    let endLine = headerLine;
    for (let l = headerLine + 1; l < lineCount; l++) {
        if (editor.getLine(l).trimStart().startsWith(">")) {
            endLine = l;
        }
        else {
            break;
        }
    }
    // 头行：去掉 "> [!类型][+-] " 前缀，保留标题文本（若有）作为普通行
    const headerText = editor.getLine(headerLine);
    const titleMatch = headerText.match(/^>\s*\[![\w-]+\][+-]?(?:\s+(.*))?\s*$/);
    const title = titleMatch ? ((_a = titleMatch[1]) !== null && _a !== void 0 ? _a : "").trim() : "";
    const out = [];
    if (title.length > 0) {
        out.push(title);
    }
    // 正文：每行去掉一个 "> " 前缀（嵌套引用保留一层）
    for (let l = headerLine + 1; l <= endLine; l++) {
        const t = editor.getLine(l);
        const m = t.match(/^(\s*)>\s?(.*)$/);
        out.push(m ? m[1] + m[2] : t);
    }
    const newText = out.join("\n");
    const startPos = { line: headerLine, ch: 0 };
    const endPos = { line: endLine, ch: editor.getLine(endLine).length };
    replaceRangeOnce(editor, newText, startPos, endPos);
    const endSel = { line: headerLine + out.length - 1, ch: out[out.length - 1].length };
    editor.setSelection(startPos, endSel);
}
/** 清理一个 HTML 单元格内容：去标签、解码实体、压缩空白、转义管道符 */
function cleanHtmlCell(raw) {
    let s = raw;
    // <br> 视为换行（Markdown 单元格内用空格代替）
    s = s.replace(/<br\s*\/?\s*>/gi, " ");
    // 去掉其余标签
    s = s.replace(/<[^>]+>/g, "");
    // 解码常见 HTML 实体
    s = s
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/g, "'");
    // 压缩空白（多行单元格合并为单行）
    s = s.replace(/\s+/g, " ").trim();
    // 转义 Markdown 表格分隔符
    s = s.replace(/\|/g, "\\|");
    return s;
}
/** 把 HTML `<table>` 文本解析为 Markdown 表格；无法解析时返回 null */
function htmlTableToMarkdown(html) {
    const tableMatch = html.match(/<table[\s\S]*?<\/table>/i);
    if (!tableMatch)
        return null;
    const table = tableMatch[0];
    const rows = [];
    const trRe = /<tr[\s\S]*?<\/tr>/gi;
    let trMatch;
    while ((trMatch = trRe.exec(table)) !== null) {
        const cells = [];
        const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
        let cellMatch;
        while ((cellMatch = cellRe.exec(trMatch[0])) !== null) {
            cells.push(cleanHtmlCell(cellMatch[1]));
        }
        if (cells.length > 0) {
            rows.push(cells);
        }
    }
    if (rows.length === 0)
        return null;
    // 第一行作为表头；列数以最宽行为准
    const colCount = Math.max(...rows.map((r) => r.length));
    const header = rows[0];
    const body = rows.slice(1);
    const padRow = (cells) => {
        const padded = [...cells];
        while (padded.length < colCount)
            padded.push("");
        return `| ${padded.join(" | ")} |`;
    };
    const lines = [padRow(header), `| ${Array(colCount).fill("---").join(" | ")} |`];
    for (const row of body) {
        lines.push(padRow(row));
    }
    return lines.join("\n");
}
/** 光标不在表格内时，向上/向下查找包围光标的 `<table>...</table>` 范围 */
function findEnclosingTable(editor, pos) {
    let startLine = -1;
    for (let l = pos.line; l >= 0; l--) {
        if (/<table[\s>]/i.test(editor.getLine(l))) {
            startLine = l;
            break;
        }
    }
    if (startLine === -1)
        return null;
    let endLine = -1;
    const lineCount = editor.lineCount();
    for (let l = pos.line; l < lineCount; l++) {
        if (/<\/table>/i.test(editor.getLine(l))) {
            endLine = l;
            break;
        }
    }
    if (endLine === -1)
        return null;
    const lines = [];
    for (let l = startLine; l <= endLine; l++) {
        lines.push(editor.getLine(l));
    }
    return {
        text: lines.join("\n"),
        start: { line: startLine, ch: 0 },
        end: { line: endLine, ch: editor.getLine(endLine).length },
    };
}
/** 将选中（或光标所在）的 HTML 表格转换为 Obsidian Markdown 表格 */
function convertHtmlTableToMarkdown(editor) {
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    let text = editor.getSelection();
    let start = from;
    let end = to;
    if (text.trim().length === 0) {
        const found = findEnclosingTable(editor, from);
        if (!found)
            return;
        text = found.text;
        start = found.start;
        end = found.end;
    }
    const md = htmlTableToMarkdown(text);
    if (md === null)
        return;
    replaceRangeOnce(editor, md, start, end);
    const lines = md.split("\n");
    editor.setSelection(start, { line: start.line + lines.length - 1, ch: lines[lines.length - 1].length });
}
/** 切换选区 Markdown 加粗 `** **` */
function toggleBold(editor) {
    const selected = editor.getSelection();
    if (selected.length > 0 && selectionAlreadyBoldWrapped(selected)) {
        const inner = selected.slice(2, -2);
        const from = editor.getCursor("from");
        const to = editor.getCursor("to");
        replaceRangeOnce(editor, inner, from, to);
        editor.setSelection(from, { line: from.line, ch: from.ch + inner.length });
        return;
    }
    toggleWrap(editor, "**", "**");
}
function rewriteSelection(editor, rewrite) {
    const selected = editor.getSelection();
    if (selected.length === 0) {
        return;
    }
    const next = rewrite(selected);
    if (next === selected) {
        return;
    }
    const from = editor.getCursor("from");
    replaceRangeOnce(editor, next, from, editor.getCursor("to"));
    const lines = next.split("\n");
    const end = lines.length === 1
        ? { line: from.line, ch: from.ch + next.length }
        : { line: from.line + lines.length - 1, ch: lines[lines.length - 1].length };
    editor.setSelection(from, end);
}
/** 选区内 HTML 变色 / 下划线等全部变成 **加粗** */
function flattenSelectionToBold(editor) {
    rewriteSelection(editor, flattenInlineToBold);
}
/** 去掉选区内变红；带粗体的红字保留为 **加粗** */
function removeRedInSelection(editor) {
    rewriteSelection(editor, stripRedMarkup);
}
/** 将选区中的 a/b 转为 LaTeX 分数 \frac{a}{b} */
function convertSelectionToFraction(editor) {
    rewriteSelection(editor, convertTextToLatexFraction);
}
/** 选中文字按句号、问号、叹号等拆成一行一句 */
function breakSelectionIntoSentences(editor) {
    rewriteSelection(editor, breakSentences);
}

const PHRASE_BREAKS = new Set([",", ";", "，", "；", "、"]);
const CLOSERS = new Set(["”", "’", "」", "』", "）", ")", "]", "】", "》", "*", "_", '"', "'"]);
const END_PUNCT = new Set([".", "!", "?", "。", "！", "？", "．", "…", "⋯", "‥"]);
const ELLIPSIS = new Set(["…", "⋯", "‥"]);
let wordSegmenter;
function getWordSegmenter() {
    if (wordSegmenter !== undefined) {
        return wordSegmenter;
    }
    const Ctor = Intl.Segmenter;
    wordSegmenter = Ctor ? new Ctor("zh-CN", { granularity: "word" }) : null;
    return wordSegmenter;
}
function isHSpace(ch) {
    return ch === " " || ch === "\t" || ch === "\r" || ch === "\u00a0" || ch === "\u3000";
}
function isDigitChar(ch) {
    if (!ch) {
        return false;
    }
    return (ch >= "0" && ch <= "9") || (ch >= "０" && ch <= "９");
}
function isLatinNum(ch) {
    if (!ch) {
        return false;
    }
    const code = ch.charCodeAt(0);
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}
function isCjk(ch) {
    var _a;
    if (!ch) {
        return false;
    }
    const code = (_a = ch.codePointAt(0)) !== null && _a !== void 0 ? _a : 0;
    return ((code >= 0x3400 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0x3040 && code <= 0x30ff) ||
        (code >= 0xac00 && code <= 0xd7af));
}
function isBaseWordChar(ch) {
    return isLatinNum(ch) || ch === "_" || isCjk(ch);
}
function clampIndex(doc, index) {
    if (index < 0) {
        return 0;
    }
    if (index > doc.length) {
        return doc.length;
    }
    return index;
}
function lineBounds(doc, index) {
    const i = clampIndex(doc, index);
    const from = doc.lastIndexOf("\n", i - 1) + 1;
    const nl = doc.indexOf("\n", i);
    return { from, to: nl < 0 ? doc.length : nl };
}
function lineText(doc, span) {
    let text = doc.slice(span.from, span.to);
    if (text.endsWith("\r")) {
        text = text.slice(0, -1);
    }
    return text;
}
function isBlankLine(line) {
    for (let i = 0; i < line.length; i++) {
        if (!isHSpace(line[i])) {
            return false;
        }
    }
    return true;
}
function indentStripped(line) {
    return line.replace(/^[ \t]+/, "");
}
/** 列表、引用会带上后面的续行；标题、分隔线和表格各自成块 */
function isOwningOpener(line) {
    const text = indentStripped(line);
    return /^[-*+]\s+/.test(text) || /^\d{1,3}[.)]\s+/.test(text) || /^>/.test(text);
}
function isStructuralLine(line) {
    const text = indentStripped(line);
    if (!text) {
        return false;
    }
    if (isOwningOpener(line)) {
        return true;
    }
    if (/^#{1,6}(\s|$)/.test(text)) {
        return true;
    }
    if (/^(```|~~~)/.test(text)) {
        return true;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(text)) {
        return true;
    }
    return text.startsWith("|");
}
/** 光标所在段落：空行、标题、下一条列表会挡住，列表续行算在同一条里 */
function blockRange(doc, index) {
    const origin = lineBounds(doc, index);
    const originText = lineText(doc, origin);
    let from = origin.from;
    if (!isStructuralLine(originText)) {
        while (from > 0) {
            const prev = lineBounds(doc, from - 1);
            const text = lineText(doc, prev);
            if (isBlankLine(text)) {
                break;
            }
            if (isOwningOpener(text)) {
                from = prev.from;
                break;
            }
            if (isStructuralLine(text)) {
                break;
            }
            from = prev.from;
        }
    }
    let to = origin.to;
    const absorbFollowing = !isStructuralLine(originText) || isOwningOpener(originText);
    if (absorbFollowing) {
        let cursor = origin.to;
        while (cursor < doc.length && doc[cursor] === "\n") {
            const nextStart = cursor + 1;
            if (nextStart >= doc.length) {
                break;
            }
            const next = lineBounds(doc, nextStart);
            const text = lineText(doc, next);
            if (isBlankLine(text) || isStructuralLine(text)) {
                break;
            }
            to = next.to;
            cursor = next.to;
        }
    }
    return { from, to };
}
function trimRight(doc, span) {
    let to = span.to;
    while (to > span.from && (isHSpace(doc[to - 1]) || doc[to - 1] === "\n")) {
        to -= 1;
    }
    return { from: span.from, to };
}
const LINE_MARKER = /^(?:[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d{1,3}[.)][ \t]+))/;
function contentStart(doc, block) {
    const lineEnd = doc.indexOf("\n", block.from);
    const end = lineEnd < 0 || lineEnd > block.to ? block.to : lineEnd;
    const line = lineText(doc, { from: block.from, to: end });
    const marker = LINE_MARKER.exec(line);
    if (!marker) {
        return block.from;
    }
    return Math.min(block.to, block.from + marker[0].length);
}
function splitSentences(doc, block) {
    const ranges = [];
    let i = contentStart(doc, block);
    while (i < block.to && isHSpace(doc[i])) {
        i += 1;
    }
    let start = i;
    while (i < block.to) {
        const punctEnd = sentencePunctEnd(doc, i);
        if (punctEnd != null && punctEnd > i) {
            const end = Math.min(punctEnd, block.to);
            if (end > start) {
                ranges.push({ from: start, to: end });
            }
            i = end;
            while (i < block.to && isHSpace(doc[i])) {
                i += 1;
            }
            if (i < block.to && doc[i] === "\n") {
                const next = i + 1;
                if (next < block.to && doc[next] !== "\n") {
                    i = next;
                }
            }
            while (i < block.to && isHSpace(doc[i])) {
                i += 1;
            }
            start = i;
            continue;
        }
        i += 1;
    }
    if (start < block.to) {
        const tail = trimRight(doc, { from: start, to: block.to });
        if (tail.to > tail.from) {
            ranges.push(tail);
        }
    }
    return ranges;
}
function sentenceAt(doc, block, head) {
    const sentences = splitSentences(doc, block);
    if (sentences.length === 0) {
        return null;
    }
    for (let i = 0; i < sentences.length; i++) {
        const nextFrom = i + 1 < sentences.length ? sentences[i + 1].from : block.to + 1;
        if (head < nextFrom) {
            return sentences[i];
        }
    }
    return sentences[sentences.length - 1];
}
function isPhraseBreak(doc, index) {
    const ch = doc[index];
    if (!PHRASE_BREAKS.has(ch)) {
        return false;
    }
    if ((ch === "," || ch === "，") && isDigitChar(doc[index - 1]) && isDigitChar(doc[index + 1])) {
        return false;
    }
    return true;
}
function stripTrailingSentencePunct(doc, start, end) {
    let cursor = end;
    while (cursor > start && isHSpace(doc[cursor - 1])) {
        cursor -= 1;
    }
    while (cursor > start && CLOSERS.has(doc[cursor - 1])) {
        cursor -= 1;
    }
    while (cursor > start && isHSpace(doc[cursor - 1])) {
        cursor -= 1;
    }
    if (cursor > start && END_PUNCT.has(doc[cursor - 1])) {
        if (ELLIPSIS.has(doc[cursor - 1])) {
            while (cursor > start && ELLIPSIS.has(doc[cursor - 1])) {
                cursor -= 1;
            }
        }
        else {
            const punct = doc[cursor - 1];
            while (cursor > start && doc[cursor - 1] === punct) {
                cursor -= 1;
            }
        }
        while (cursor > start && CLOSERS.has(doc[cursor - 1])) {
            cursor -= 1;
        }
    }
    while (cursor > start && isHSpace(doc[cursor - 1])) {
        cursor -= 1;
    }
    return cursor > start ? cursor : end;
}
function phraseAt(doc, sentence, pivot) {
    const caret = Math.min(Math.max(pivot, sentence.from), sentence.to);
    let start = sentence.from;
    for (let i = sentence.from; i < caret; i++) {
        if (isPhraseBreak(doc, i)) {
            start = i + 1;
        }
    }
    let from = start;
    while (from < sentence.to && (isHSpace(doc[from]) || doc[from] === "\n")) {
        from += 1;
    }
    let end = sentence.to;
    let found = false;
    for (let i = Math.min(caret, sentence.to); i < sentence.to; i++) {
        if (isPhraseBreak(doc, i)) {
            end = i + 1;
            found = true;
            break;
        }
    }
    if (!found) {
        end = stripTrailingSentencePunct(doc, from, sentence.to);
    }
    if (from >= end) {
        return null;
    }
    if (from === sentence.from && end === sentence.to) {
        return null;
    }
    return { from, to: end };
}
function segmentIsWord(part) {
    if (part.isWordLike === true) {
        return true;
    }
    if (part.isWordLike === false) {
        return false;
    }
    return isBaseWordChar(part.segment[0]);
}
function wordSegments(doc, limit) {
    const text = doc.slice(limit.from, limit.to);
    const segmenter = getWordSegmenter();
    const spans = [];
    if (segmenter) {
        for (const part of segmenter.segment(text)) {
            if (!segmentIsWord(part) || part.segment.length === 0) {
                continue;
            }
            const from = limit.from + part.index;
            spans.push({ from, to: from + part.segment.length });
        }
        return spans;
    }
    let i = 0;
    while (i < text.length) {
        if (!isBaseWordChar(text[i])) {
            i += 1;
            continue;
        }
        const from = i;
        while (i < text.length && isBaseWordChar(text[i])) {
            i += 1;
        }
        spans.push({ from: limit.from + from, to: limit.from + i });
    }
    return spans;
}
function expandHyphen(doc, span, limit) {
    let { from, to } = span;
    const joiner = (ch) => ch === "-" || ch === "_" || ch === "'" || ch === "’";
    while (to < limit.to && joiner(doc[to]) && isLatinNum(doc[to + 1])) {
        to += 1;
        while (to < limit.to && isLatinNum(doc[to])) {
            to += 1;
        }
    }
    while (from > limit.from && joiner(doc[from - 1]) && isLatinNum(doc[from - 2])) {
        from -= 1;
        while (from > limit.from && isLatinNum(doc[from - 1])) {
            from -= 1;
        }
    }
    return { from, to };
}
function wordAt(doc, limit, head) {
    const segments = wordSegments(doc, limit);
    if (segments.length === 0) {
        return null;
    }
    for (const seg of segments) {
        if (head >= seg.from && head < seg.to) {
            return expandHyphen(doc, seg, limit);
        }
    }
    for (const seg of segments) {
        if (seg.to === head) {
            return expandHyphen(doc, seg, limit);
        }
    }
    let nearest = null;
    let dist = Number.POSITIVE_INFINITY;
    for (const seg of segments) {
        const gap = head < seg.from ? seg.from - head : head - seg.to;
        if (gap < dist) {
            dist = gap;
            nearest = seg;
        }
    }
    return nearest ? expandHyphen(doc, nearest, limit) : null;
}
/** 选区右端是开区间，光标落在末尾时改看最后一个已选字符，避免贴着的下一个词把层级带偏 */
function focusIndex(from, to, head) {
    if (from === to) {
        return head;
    }
    if (head > from && head < to) {
        return head;
    }
    if (head <= from) {
        return from;
    }
    return to - 1;
}
function covers(span, from, to) {
    return span.from <= from && span.to >= to;
}
function sameSpan(a, b) {
    if (!a || !b) {
        return false;
    }
    return a.from === b.from && a.to === b.to;
}
function levelsAt(doc, head) {
    if (!doc) {
        return [];
    }
    const safe = clampIndex(doc, head);
    const block = trimRight(doc, blockRange(doc, safe));
    if (block.to <= block.from) {
        return [];
    }
    const sentence = sentenceAt(doc, block, safe);
    const scope = sentence && sentence.to > sentence.from ? sentence : block;
    const wordHead = Math.min(Math.max(safe, scope.from), scope.to);
    const word = wordAt(doc, scope, wordHead);
    const levels = [];
    if (word && word.to > word.from && covers(scope, word.from, word.to)) {
        levels.push(word);
    }
    if (sentence && sentence.to > sentence.from) {
        const pivot = word && word.from >= sentence.from && word.from < sentence.to ? word.from : wordHead;
        const phrase = phraseAt(doc, sentence, pivot);
        if (phrase && (!word || covers(phrase, word.from, word.to))) {
            levels.push(phrase);
        }
        levels.push(sentence);
    }
    if (!sameSpan(block, sentence)) {
        levels.push(block);
    }
    const unique = [];
    for (const level of levels) {
        const prev = unique[unique.length - 1];
        if (prev && prev.from === level.from && prev.to === level.to) {
            continue;
        }
        unique.push(level);
    }
    return unique;
}
/** 选区为空时选中单词；否则扩到刚好包住当前选区的下一层 */
function growSelection(doc, from, to, head) {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    const levels = levelsAt(doc, focusIndex(start, end, head));
    if (start === end) {
        for (const level of levels) {
            if (level.to > level.from) {
                return level;
            }
        }
        return null;
    }
    let best = null;
    for (const level of levels) {
        if (covers(level, start, end) && (level.from < start || level.to > end)) {
            if (!best || level.to - level.from < best.to - best.from) {
                best = level;
            }
        }
    }
    return best;
}
/** 缩回仍包住光标、且严格落在当前选区里的最大一层 */
function shrinkSelection(doc, from, to, head) {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    if (start === end) {
        return null;
    }
    const levels = levelsAt(doc, focusIndex(start, end, head));
    let best = null;
    for (const level of levels) {
        const inside = level.from >= start && level.to <= end && (level.from > start || level.to < end);
        if (!inside || level.to <= level.from) {
            continue;
        }
        if (!best || level.to - level.from > best.to - best.from) {
            best = level;
        }
    }
    return best;
}

function posToOffset$1(doc, pos) {
    let line = 0;
    let i = 0;
    while (i < doc.length && line < pos.line) {
        if (doc.charCodeAt(i) === 10) {
            line += 1;
        }
        i += 1;
    }
    return Math.min(doc.length, i + Math.max(0, pos.ch));
}
function offsetToPos$1(doc, offset) {
    let line = 0;
    let lineStart = 0;
    const end = Math.max(0, Math.min(offset, doc.length));
    for (let i = 0; i < end; i++) {
        if (doc.charCodeAt(i) === 10) {
            line += 1;
            lineStart = i + 1;
        }
    }
    return { line, ch: end - lineStart };
}
function applySpan(editor, doc, span) {
    const anchor = offsetToPos$1(doc, span.from);
    const head = offsetToPos$1(doc, span.to);
    editor.setSelection(anchor, head);
    editor.scrollIntoView({ from: anchor, to: head }, false);
}
function extendEditorSelection(editor) {
    const doc = editor.getValue();
    const anchor = posToOffset$1(doc, editor.getCursor("anchor"));
    const head = posToOffset$1(doc, editor.getCursor("head"));
    const next = growSelection(doc, Math.min(anchor, head), Math.max(anchor, head), head);
    if (!next) {
        return;
    }
    applySpan(editor, doc, next);
}
function shrinkEditorSelection(editor) {
    const doc = editor.getValue();
    const headPos = editor.getCursor("head");
    const anchor = posToOffset$1(doc, editor.getCursor("anchor"));
    const head = posToOffset$1(doc, headPos);
    const from = Math.min(anchor, head);
    const to = Math.max(anchor, head);
    if (from === to) {
        return;
    }
    const next = shrinkSelection(doc, from, to, head);
    if (!next) {
        editor.setCursor(headPos);
        return;
    }
    applySpan(editor, doc, next);
}
function isExtendChord(evt) {
    if (evt.altKey || evt.isComposing) {
        return false;
    }
    if ((evt.key || "").toLowerCase() !== "w") {
        return false;
    }
    if (ObsidianApi.Platform.isMacOS) {
        return evt.metaKey && !evt.ctrlKey;
    }
    return evt.ctrlKey && !evt.metaKey;
}
function editorForChord(view, evt) {
    var _a;
    if (view.getMode() !== "source") {
        return null;
    }
    const editor = view.editor;
    if (!editor) {
        return null;
    }
    if (editor.hasFocus()) {
        return editor;
    }
    const target = evt.target;
    if (!(target instanceof Node)) {
        return null;
    }
    const dom = editor.cm;
    const root = (_a = dom === null || dom === void 0 ? void 0 : dom.contentDOM) !== null && _a !== void 0 ? _a : dom === null || dom === void 0 ? void 0 : dom.dom;
    return root && root.contains(target) ? editor : null;
}
function markdownScope(view) {
    var _a, _b;
    const scoped = view;
    return (_b = (_a = scoped.initialScope) !== null && _a !== void 0 ? _a : scoped.scope) !== null && _b !== void 0 ? _b : null;
}
/**
 * 挂到 Markdown 视图的快捷键层上，比「关闭当前标签」更早接到 Ctrl+W。
 * 只有源码编辑器正获得焦点时才接管。
 */
function installExtendSelection(plugin) {
    const seen = new WeakSet();
    const handlers = [];
    const bindView = (view) => {
        const scope = markdownScope(view);
        if (!scope || seen.has(scope)) {
            return;
        }
        seen.add(scope);
        const register = scope.register.bind(scope);
        const handler = register(null, null, (evt) => {
            if (!isExtendChord(evt)) {
                return;
            }
            const editor = editorForChord(view, evt);
            if (!editor) {
                return;
            }
            try {
                if (evt.shiftKey) {
                    shrinkEditorSelection(editor);
                }
                else {
                    extendEditorSelection(editor);
                }
            }
            catch (error) {
                console.error("Obsidian_Editor: 扩大选区失败", error);
                return;
            }
            return false;
        });
        handlers.push({ scope, handler });
    };
    const bindAll = () => {
        plugin.app.workspace.iterateAllLeaves((leaf) => {
            if (leaf.view instanceof ObsidianApi.MarkdownView) {
                bindView(leaf.view);
            }
        });
    };
    plugin.registerEvent(plugin.app.workspace.on("layout-change", bindAll));
    plugin.registerEvent(plugin.app.workspace.on("active-leaf-change", bindAll));
    plugin.app.workspace.onLayoutReady(bindAll);
    bindAll();
    plugin.register(() => {
        for (const item of handlers) {
            item.scope.unregister(item.handler);
        }
    });
}

const DEFAULT_ANNO_PALETTE = [
    { id: "yellow", name: "黄色", hex: "#ffd000" },
    { id: "green", name: "绿色", hex: "#48bb78" },
    { id: "blue", name: "蓝色", hex: "#589cf6" },
    { id: "pink", name: "粉色", hex: "#ec78a8" },
    { id: "orange", name: "橙色", hex: "#f2994a" },
];
const ID_RE = /^[a-z][a-z0-9]{0,15}$/;
const HEX_RE = /^#[0-9a-f]{6}$/;
const MAX_COLORS = 24;
const EXTRA_HEX = ["#c084fc", "#38bdf8", "#f472b6", "#facc15", "#fb7185", "#a3e635", "#94a3b8"];
function cloneAnnoPalette(palette) {
    return palette.map((item) => ({ id: item.id, name: item.name, hex: item.hex }));
}
function normalizeAnnoPalette(raw) {
    if (!Array.isArray(raw)) {
        return cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
    }
    const out = [];
    const seen = new Set();
    for (const item of raw) {
        if (!item || typeof item !== "object") {
            continue;
        }
        const rec = item;
        const id = typeof rec.id === "string" ? rec.id.trim().toLowerCase() : "";
        const hex = typeof rec.hex === "string" ? rec.hex.trim().toLowerCase() : "";
        const name = typeof rec.name === "string" ? rec.name.trim() : "";
        if (!ID_RE.test(id) || !HEX_RE.test(hex) || seen.has(id)) {
            continue;
        }
        seen.add(id);
        out.push({ id, name: name || "颜色", hex });
        if (out.length >= MAX_COLORS) {
            break;
        }
    }
    return out.length ? out : cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
}
function defaultAnnoColorId(palette) {
    var _a, _b;
    return (_b = (_a = palette[0]) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : "yellow";
}
function sanitizeColorId(id, fallback) {
    const clean = id.trim().toLowerCase();
    return ID_RE.test(clean) ? clean : fallback;
}
function createPaletteColorId(palette) {
    const used = new Set(palette.map((item) => item.id));
    for (let n = 0; n < 8; n++) {
        const id = "c" + Math.random().toString(36).slice(2, 7);
        if (ID_RE.test(id) && !used.has(id)) {
            return id;
        }
    }
    return "c" + Date.now().toString(36).slice(-5);
}
function hexToRgb(hex) {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
function annoPaletteCss(palette) {
    const rules = [];
    for (const item of palette) {
        if (!ID_RE.test(item.id) || !HEX_RE.test(item.hex)) {
            continue;
        }
        const light = rgba(item.hex, 0.42);
        const dark = rgba(item.hex, 0.3);
        const id = item.id;
        rules.push(`:is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .fh-anno[data-color="${id}"]{background-color:${light}}`, `body.theme-dark :is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .fh-anno[data-color="${id}"]{background-color:${dark}}`, `:is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .callout .fh-anno[data-color="${id}"]{background-color:${light} !important}`, `body.theme-dark :is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .callout .fh-anno[data-color="${id}"]{background-color:${dark} !important}`, `.fh-anno-preview.is-add[data-color="${id}"]{background:${light}}`, `body.theme-dark .fh-anno-preview.is-add[data-color="${id}"]{background:${dark}}`);
    }
    return rules.join("\n");
}
const STYLE_ID = "fh-anno-palette";
function applyAnnoPalette(palette) {
    let el = document.getElementById(STYLE_ID);
    if (!(el instanceof HTMLStyleElement)) {
        el = document.createElement("style");
        el.id = STYLE_ID;
        document.head.appendChild(el);
    }
    el.textContent = annoPaletteCss(palette);
}
function clearAnnoPalette() {
    var _a;
    (_a = document.getElementById(STYLE_ID)) === null || _a === void 0 ? void 0 : _a.remove();
}
function nextHex(palette) {
    var _a;
    const used = new Set(palette.map((item) => item.hex));
    return (_a = EXTRA_HEX.find((hex) => !used.has(hex))) !== null && _a !== void 0 ? _a : "#a78bfa";
}
function normalizeHex(value) {
    const hex = value.trim().toLowerCase();
    return HEX_RE.test(hex) ? hex : null;
}
/** 浅色底用深色勾，深色底用白色勾 */
function swatchInk(hex) {
    if (!HEX_RE.test(hex)) {
        return "light";
    }
    const [r, g, b] = hexToRgb(hex);
    const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luma > 0.72 ? "dark" : "light";
}
function nextCustomName(list) {
    const used = new Set(list.map((item) => item.name));
    if (!used.has("自定义")) {
        return "自定义";
    }
    for (let n = 2; n < 100; n++) {
        const name = `自定义${n}`;
        if (!used.has(name)) {
            return name;
        }
    }
    return "自定义";
}
function svgNode(tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, value);
    }
    return el;
}
function paintSwatchFace(btn, hex) {
    const ink = swatchInk(hex);
    btn.style.setProperty("background-color", hex, "important");
    btn.style.setProperty("color", ink === "dark" ? "#1c1c1c" : "#ffffff", "important");
    btn.dataset.ink = ink;
}
function appendCheck(parent) {
    const svg = svgNode("svg", { viewBox: "0 0 24 24", class: "fh-anno-swatch-mark", "aria-hidden": "true" });
    svg.appendChild(svgNode("path", {
        d: "M6.2 12.4 10.2 16.4 17.8 8.2",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "2.6",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
    }));
    parent.appendChild(svg);
}
function appendPlus(parent) {
    const svg = svgNode("svg", { viewBox: "0 0 24 24", class: "fh-anno-swatch-plus", "aria-hidden": "true" });
    svg.appendChild(svgNode("path", {
        d: "M12 5.5v13M5.5 12h13",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "2.2",
        "stroke-linecap": "round",
    }));
    parent.appendChild(svg);
}
/**
 * 用指针拖拽排序，不依赖 HTML5 拖放。
 * Obsidian 设置页和 Electron 里，小把手上的 draggable 经常拖不起来。
 */
function bindPointerReorder(handle, options) {
    options.row.addEventListener("click", (evt) => {
        if (options.row.dataset.fhDragged !== "1") {
            return;
        }
        evt.preventDefault();
        evt.stopPropagation();
        delete options.row.dataset.fhDragged;
    }, true);
    handle.addEventListener("pointerdown", (evt) => {
        var _a;
        if (evt.button !== 0 || ((_a = options.ignore) === null || _a === void 0 ? void 0 : _a.call(options, evt.target))) {
            return;
        }
        const pointerId = evt.pointerId;
        const startX = evt.clientX;
        const startY = evt.clientY;
        let dragging = false;
        const move = (ev) => {
            var _a;
            if (ev.pointerId !== pointerId) {
                return;
            }
            if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
                return;
            }
            if (!dragging) {
                dragging = true;
                options.row.addClass("is-dragging");
                try {
                    handle.setPointerCapture(pointerId);
                }
                catch (_b) {
                    // 指针已经松开时捕获会失败，拖动仍靠后续事件完成
                }
            }
            ev.preventDefault();
            const others = Array.from(options.list.querySelectorAll(options.rowSelector)).filter((el) => el !== options.row);
            const tail = options.tailSelector ? options.list.querySelector(options.tailSelector) : null;
            let index = others.length;
            for (let i = 0; i < others.length; i++) {
                const rect = others[i].getBoundingClientRect();
                if (options.axis === "y") {
                    if (ev.clientY < rect.top + rect.height / 2) {
                        index = i;
                        break;
                    }
                    continue;
                }
                const onRow = ev.clientY >= rect.top - 6 && ev.clientY <= rect.bottom + 6;
                if (onRow && ev.clientX < rect.left + rect.width / 2) {
                    index = i;
                    break;
                }
                if (!onRow && ev.clientY < rect.top) {
                    index = i;
                    break;
                }
            }
            const anchor = (_a = others[index]) !== null && _a !== void 0 ? _a : tail;
            if (options.row.nextSibling !== anchor) {
                options.list.insertBefore(options.row, anchor);
            }
        };
        const up = (ev) => {
            if (ev.pointerId !== pointerId) {
                return;
            }
            handle.removeEventListener("pointermove", move);
            handle.removeEventListener("pointerup", up);
            handle.removeEventListener("pointercancel", up);
            options.row.removeClass("is-dragging");
            if (!dragging) {
                return;
            }
            if (options.onCommit()) {
                options.row.dataset.fhDragged = "1";
            }
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", up);
        handle.addEventListener("pointercancel", up);
    });
}
/** 设置页里的颜色列表：改色、改名、拖拽或上下移动排序、新增和删除 */
function mountAnnoPaletteEditor(container, palette, commit) {
    let items = cloneAnnoPalette(palette);
    container.empty();
    container.createEl("h3", { text: "批注颜色" });
    container.createEl("p", {
        text: "批注选色按这个顺序排列。点击色块可改成任意颜色，按住这一行或左侧把手拖动排序，也可以用上下按钮。改色后，笔记里同一种颜色的高亮会一起变。",
        cls: "setting-item-description",
    });
    const list = container.createDiv({ cls: "fh-anno-palette" });
    const persist = (rerender) => {
        void Promise.resolve(commit(cloneAnnoPalette(items)));
        if (rerender) {
            render();
        }
    };
    const syncOrderFromDom = () => {
        const ids = Array.from(list.querySelectorAll(":scope > .fh-anno-palette-row")).map((el) => el.dataset.id || "");
        if (ids.length === items.length && ids.every((id, index) => { var _a; return ((_a = items[index]) === null || _a === void 0 ? void 0 : _a.id) === id; })) {
            return false;
        }
        const next = [];
        for (const id of ids) {
            const found = items.find((item) => item.id === id);
            if (found) {
                next.push(found);
            }
        }
        if (next.length !== items.length) {
            return false;
        }
        items = next;
        persist(true);
        return true;
    };
    const move = (from, to) => {
        if (to < 0 || to >= items.length || from === to) {
            return;
        }
        const [row] = items.splice(from, 1);
        items.splice(to, 0, row);
        persist(true);
    };
    const render = () => {
        list.empty();
        items.forEach((item, index) => {
            const row = list.createDiv({ cls: "fh-anno-palette-row" });
            row.setAttr("data-id", item.id);
            const grip = row.createSpan({ text: "≡", cls: "fh-anno-palette-grip" });
            grip.setAttr("title", "按住拖动调整顺序");
            bindPointerReorder(row, {
                row,
                list,
                rowSelector: ":scope > .fh-anno-palette-row",
                axis: "y",
                ignore: (target) => target instanceof Element &&
                    !!target.closest("button, textarea, select, input:not([type='color'])"),
                onCommit: syncOrderFromDom,
            });
            const colorInput = row.createEl("input", { type: "color", cls: "fh-anno-palette-color" });
            colorInput.value = item.hex;
            colorInput.setAttr("aria-label", `${item.name}的颜色`);
            const applyPicked = () => {
                const hex = normalizeHex(colorInput.value);
                if (!hex || hex === items[index].hex) {
                    return;
                }
                items[index].hex = hex;
                persist(false);
            };
            colorInput.addEventListener("input", applyPicked);
            colorInput.addEventListener("change", applyPicked);
            const nameInput = row.createEl("input", { type: "text", cls: "fh-anno-palette-name" });
            nameInput.value = item.name;
            nameInput.placeholder = "颜色名称";
            nameInput.addEventListener("input", () => {
                items[index].name = nameInput.value;
                persist(false);
            });
            nameInput.addEventListener("blur", () => {
                const trimmed = nameInput.value.trim() || "颜色";
                items[index].name = trimmed;
                nameInput.value = trimmed;
                persist(false);
            });
            const actions = row.createDiv({ cls: "fh-anno-palette-actions" });
            const up = actions.createEl("button", { text: "上移", attr: { type: "button" } });
            const down = actions.createEl("button", { text: "下移", attr: { type: "button" } });
            const remove = actions.createEl("button", { text: "删除", attr: { type: "button" } });
            up.disabled = index === 0;
            down.disabled = index === items.length - 1;
            remove.disabled = items.length <= 1;
            up.addEventListener("click", () => move(index, index - 1));
            down.addEventListener("click", () => move(index, index + 1));
            remove.addEventListener("click", () => {
                if (items.length <= 1) {
                    new ObsidianApi.Notice("至少保留一种颜色");
                    return;
                }
                items.splice(index, 1);
                persist(true);
            });
        });
    };
    render();
    const bar = container.createDiv({ cls: "fh-anno-palette-bar" });
    const add = bar.createEl("button", { text: "添加颜色", cls: "mod-cta", attr: { type: "button" } });
    const reset = bar.createEl("button", { text: "恢复默认", attr: { type: "button" } });
    add.addEventListener("click", () => {
        if (items.length >= MAX_COLORS) {
            new ObsidianApi.Notice("最多 24 种颜色");
            return;
        }
        items.push({ id: createPaletteColorId(items), name: "新颜色", hex: nextHex(items) });
        persist(true);
    });
    reset.addEventListener("click", () => {
        items = cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
        persist(true);
    });
}
function armPicker(input, onPicker) {
    if (input.dataset.picking === "1") {
        return;
    }
    input.dataset.picking = "1";
    onPicker === null || onPicker === void 0 ? void 0 : onPicker("open");
    const openedAt = Date.now();
    let finished = false;
    const finish = (evt) => {
        if (evt.type === "blur" && Date.now() - openedAt < 400) {
            input.addEventListener("blur", finish, { once: true });
            return;
        }
        if (finished) {
            return;
        }
        finished = true;
        delete input.dataset.picking;
        onPicker === null || onPicker === void 0 ? void 0 : onPicker("close");
    };
    input.addEventListener("change", finish, { once: true });
    input.addEventListener("blur", finish, { once: true });
}
function pickHex(initial, onPick, onPicker) {
    var _a;
    const input = document.createElement("input");
    input.type = "color";
    document.querySelectorAll("input.fh-anno-color-pop").forEach((el) => el.remove());
    input.className = "fh-anno-color-pop";
    input.value = (_a = normalizeHex(initial)) !== null && _a !== void 0 ? _a : "#ffd000";
    input.tabIndex = -1;
    document.body.appendChild(input);
    const apply = () => {
        const hex = normalizeHex(input.value);
        if (hex) {
            onPick(hex);
        }
    };
    input.addEventListener("input", apply);
    input.addEventListener("change", () => {
        apply();
        input.remove();
    });
    armPicker(input, onPicker);
    input.click();
}
/** 批注框和弹窗里的圆形选色：点选、拖动排序、双击改色、加号自定义 */
function mountAnnoSwatchBar(container, options) {
    let items = cloneAnnoPalette(options.palette);
    let activeId = options.activeId;
    let emitTimer = 0;
    let addLabel = null;
    let draftId = null;
    container.empty();
    const emit = (immediate) => {
        window.clearTimeout(emitTimer);
        const send = () => options.onChange(cloneAnnoPalette(items));
        if (immediate) {
            send();
            return;
        }
        emitTimer = window.setTimeout(send, 80);
    };
    const paintActive = () => {
        container.querySelectorAll(":scope > .fh-anno-swatch").forEach((el) => {
            const on = el.dataset.id === activeId;
            el.toggleClass("is-active", on);
            el.setAttr("aria-pressed", on ? "true" : "false");
        });
    };
    const setActive = (id) => {
        if (!items.some((item) => item.id === id)) {
            return;
        }
        activeId = id;
        paintActive();
        options.onSelect(id);
    };
    const applyHexTo = (id, hex) => {
        const item = items.find((it) => it.id === id);
        if (!item || item.hex === hex) {
            return;
        }
        item.hex = hex;
        const btn = container.querySelector(`:scope > .fh-anno-swatch[data-id="${id}"]`);
        if (btn) {
            paintSwatchFace(btn, hex);
        }
    };
    const removeColor = (id) => {
        var _a;
        if (items.length <= 1) {
            new ObsidianApi.Notice("至少保留一种颜色");
            return;
        }
        const index = items.findIndex((it) => it.id === id);
        if (index < 0) {
            return;
        }
        items.splice(index, 1);
        (_a = container.querySelector(`:scope > .fh-anno-swatch[data-id="${id}"]`)) === null || _a === void 0 ? void 0 : _a.remove();
        if (activeId === id) {
            const fallback = items[Math.max(0, index - 1)];
            if (fallback) {
                setActive(fallback.id);
            }
        }
        emit(true);
    };
    const buildSwatch = (item) => {
        const active = item.id === activeId;
        const btn = container.createEl("button", {
            cls: `fh-anno-swatch${active ? " is-active" : ""}`,
            attr: {
                type: "button",
                "data-id": item.id,
                "data-ink": swatchInk(item.hex),
                "aria-label": item.name,
                "aria-pressed": active ? "true" : "false",
                title: `${item.name}。拖动可调整顺序，双击修改颜色，右键可删除`,
            },
        });
        paintSwatchFace(btn, item.hex);
        appendCheck(btn);
        if (addLabel === null || addLabel === void 0 ? void 0 : addLabel.isConnected) {
            container.insertBefore(btn, addLabel);
        }
        btn.addEventListener("click", () => setActive(item.id));
        btn.addEventListener("dblclick", (evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            const current = items.find((it) => it.id === item.id);
            if (!current) {
                return;
            }
            pickHex(current.hex, (hex) => {
                applyHexTo(item.id, hex);
                emit(false);
            }, options.onPicker);
        });
        btn.addEventListener("contextmenu", (evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            const menu = new ObsidianApi.Menu();
            menu.addItem((entry) => {
                entry.setTitle("修改颜色").onClick(() => {
                    const current = items.find((it) => it.id === item.id);
                    if (!current) {
                        return;
                    }
                    pickHex(current.hex, (hex) => {
                        applyHexTo(item.id, hex);
                        emit(false);
                    }, options.onPicker);
                });
            });
            menu.addItem((entry) => entry.setTitle("删除颜色").onClick(() => removeColor(item.id)));
            menu.showAtMouseEvent(evt);
        });
        bindPointerReorder(btn, {
            row: btn,
            list: container,
            rowSelector: ":scope > .fh-anno-swatch",
            axis: "x",
            tailSelector: ":scope > .fh-anno-swatch-add",
            onCommit: () => {
                const ids = Array.from(container.querySelectorAll(":scope > .fh-anno-swatch")).map((el) => el.dataset.id || "");
                if (ids.length === items.length && ids.every((id, index) => { var _a; return ((_a = items[index]) === null || _a === void 0 ? void 0 : _a.id) === id; })) {
                    return false;
                }
                const next = [];
                for (const id of ids) {
                    const found = items.find((it) => it.id === id);
                    if (found) {
                        next.push(found);
                    }
                }
                if (next.length !== items.length) {
                    return false;
                }
                items = next;
                emit(true);
                return true;
            },
        });
    };
    for (const item of items) {
        buildSwatch(item);
    }
    addLabel = container.createEl("label", {
        cls: "fh-anno-swatch-add",
        attr: { title: "添加自定义颜色" },
    });
    appendPlus(addLabel);
    const addInput = addLabel.createEl("input", {
        type: "color",
        cls: "fh-anno-swatch-add-input",
        attr: { "aria-label": "添加自定义颜色", title: "添加自定义颜色" },
    });
    addInput.value = "#c084fc";
    const ensureDraft = (hex) => {
        if (draftId && items.some((it) => it.id === draftId)) {
            applyHexTo(draftId, hex);
            return;
        }
        if (items.length >= MAX_COLORS) {
            new ObsidianApi.Notice("最多 24 种颜色");
            return;
        }
        const created = {
            id: createPaletteColorId(items),
            name: nextCustomName(items),
            hex,
        };
        draftId = created.id;
        items.push(created);
        buildSwatch(created);
        setActive(created.id);
    };
    addInput.addEventListener("click", () => armPicker(addInput, options.onPicker));
    addInput.addEventListener("input", () => {
        const hex = normalizeHex(addInput.value);
        if (!hex) {
            return;
        }
        ensureDraft(hex);
        emit(false);
    });
    addInput.addEventListener("change", () => {
        const hex = normalizeHex(addInput.value);
        if (hex) {
            ensureDraft(hex);
        }
        draftId = null;
        emit(true);
    });
}

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6];
const HEADING_LABELS = {
    1: "一级标题",
    2: "二级标题",
    3: "三级标题",
    4: "四级标题",
    5: "五级标题",
    6: "六级标题",
};
const DEFAULT_TYPORA_STYLE = {
    contentWidth: 1200,
    lineHeight: 1.6,
    linePadding: 0.15,
    hideSyntax: true,
    headingUnderline: true,
    highlightActiveLine: true,
    headings: {
        1: { size: 1.48, color: "" },
        2: { size: 1.26, color: "" },
        3: { size: 1.12, color: "" },
        4: { size: 1.04, color: "" },
        5: { size: 1.0, color: "" },
        6: { size: 0.95, color: "" },
    },
    backgroundColor: "",
    backgroundColorDark: "",
    textColor: "",
    textColorDark: "",
    textMutedColor: "",
    textMutedColorDark: "",
    boldColor: "",
    quoteColor: "",
    linkColor: "",
    inlineCodeColor: "",
    listMarkerColor: "",
};
const TYPORA_RUNTIME_STYLE_ID = "format-hotkeys-typora-runtime";
const TYPORA_STYLE_KEYS = [
    "--typora-content-width",
    "--typora-line-height",
    "--typora-line-padding",
    "--typora-h1-size",
    "--typora-h2-size",
    "--typora-h3-size",
    "--typora-h4-size",
    "--typora-h5-size",
    "--typora-h6-size",
    "--typora-h1-color",
    "--typora-h2-color",
    "--typora-h3-color",
    "--typora-h4-color",
    "--typora-h5-color",
    "--typora-h6-color",
    "--typora-heading-underline",
    "--typora-quote-color",
    "--typora-link-color",
    "--typora-inline-code-color",
    "--typora-list-marker-color",
    "--list-marker-color",
    "--typora-bold-color",
    "--typora-active-line-bg",
];
function cloneHeading(style) {
    return { size: style.size, color: style.color };
}
function mergeTyporaStyle(raw) {
    const merged = Object.assign(Object.assign(Object.assign({}, DEFAULT_TYPORA_STYLE), (raw !== null && raw !== void 0 ? raw : {})), { headings: {
            1: cloneHeading(DEFAULT_TYPORA_STYLE.headings[1]),
            2: cloneHeading(DEFAULT_TYPORA_STYLE.headings[2]),
            3: cloneHeading(DEFAULT_TYPORA_STYLE.headings[3]),
            4: cloneHeading(DEFAULT_TYPORA_STYLE.headings[4]),
            5: cloneHeading(DEFAULT_TYPORA_STYLE.headings[5]),
            6: cloneHeading(DEFAULT_TYPORA_STYLE.headings[6]),
        } });
    if (raw === null || raw === void 0 ? void 0 : raw.headings) {
        for (const level of HEADING_LEVELS) {
            const incoming = raw.headings[level];
            if (incoming) {
                merged.headings[level] = {
                    size: typeof incoming.size === "number" ? incoming.size : DEFAULT_TYPORA_STYLE.headings[level].size,
                    color: typeof incoming.color === "string" ? incoming.color : "",
                };
            }
        }
    }
    return merged;
}
function cloneTyporaStyle(style) {
    return mergeTyporaStyle(style);
}
/** 未自定义时跟随主题各级标题色（Prime：H1 紫 / H2 青 / H3 绿…） */
function headingColorValue(level, color) {
    if (color) {
        return color;
    }
    return `var(--h${level}-color)`;
}
function writeTyporaVars(el, style) {
    var _a;
    el.style.setProperty("--typora-content-width", `${style.contentWidth}px`);
    el.style.setProperty("--typora-line-height", String(style.lineHeight));
    el.style.setProperty("--typora-line-padding", `${style.linePadding}em`);
    for (const level of HEADING_LEVELS) {
        const heading = style.headings[level];
        el.style.setProperty(`--typora-h${level}-size`, `${heading.size}em`);
        el.style.setProperty(`--typora-h${level}-color`, headingColorValue(level, heading.color));
    }
    el.style.setProperty("--typora-heading-underline", style.headingUnderline ? "1px solid var(--background-modifier-border)" : "none");
    el.style.setProperty("--typora-quote-color", style.quoteColor || "var(--text-muted)");
    el.style.setProperty("--typora-link-color", style.linkColor || "var(--link-color)");
    el.style.setProperty("--typora-inline-code-color", style.inlineCodeColor || "var(--code-normal, var(--text-normal))");
    const markerColor = (_a = style.listMarkerColor) === null || _a === void 0 ? void 0 : _a.trim();
    el.style.setProperty("--typora-list-marker-color", markerColor || "var(--list-marker-color, var(--text-muted))");
    // 自定义时覆盖 Obsidian 原生的 --list-marker-color；未填写则跟随主题圆点色。
    if (markerColor) {
        el.style.setProperty("--list-marker-color", markerColor);
        document.documentElement.style.setProperty("--list-marker-color", markerColor);
    }
    else {
        el.style.removeProperty("--list-marker-color");
        document.documentElement.style.removeProperty("--list-marker-color");
    }
    el.style.setProperty("--typora-bold-color", style.boldColor || "var(--bold-color, var(--text-normal))");
    el.style.setProperty("--typora-active-line-bg", style.highlightActiveLine ? "rgba(135, 131, 120, 0.05)" : "transparent");
}
function headingColorOverrideCss(style) {
    return HEADING_LEVELS.map((level) => {
        const custom = style.headings[level].color;
        if (!custom) {
            return `
.format-hotkeys-typora-preview-h${level} {
    color: var(--h${level}-color);
}`;
        }
        return `
body.typora-mode-active .markdown-source-view.mod-cm6 {
    --h${level}-color: ${custom} !important;
}
body.typora-mode-active .markdown-source-view.mod-cm6 .HyperMD-header-${level},
body.typora-mode-active .markdown-source-view.mod-cm6 .HyperMD-header-${level} .cm-header,
body.typora-mode-active .markdown-source-view.mod-cm6 .cm-header.cm-header-${level} {
    color: ${custom} !important;
}
.format-hotkeys-typora-preview-h${level} {
    color: ${custom} !important;
}`;
    }).join("\n");
}
/** 浅色 / 深色：背景 + 正文 / 次要文字 */
function surfaceOverrideCss(style) {
    var _a, _b, _c, _d, _e, _f, _g;
    const parts = [];
    const lightBg = (_a = style.backgroundColor) === null || _a === void 0 ? void 0 : _a.trim();
    const darkBg = (_b = style.backgroundColorDark) === null || _b === void 0 ? void 0 : _b.trim();
    const lightText = (_c = style.textColor) === null || _c === void 0 ? void 0 : _c.trim();
    const darkText = (_d = style.textColorDark) === null || _d === void 0 ? void 0 : _d.trim();
    const lightMuted = (_e = style.textMutedColor) === null || _e === void 0 ? void 0 : _e.trim();
    const darkMuted = (_f = style.textMutedColorDark) === null || _f === void 0 ? void 0 : _f.trim();
    const bold = (_g = style.boldColor) === null || _g === void 0 ? void 0 : _g.trim();
    if (lightBg || lightText || lightMuted) {
        const rules = [];
        if (lightBg) {
            rules.push(`--background-primary: ${lightBg} !important;`, `--background-primary-alt: color-mix(in srgb, ${lightBg} 92%, #000 8%) !important;`, `--background-secondary: color-mix(in srgb, ${lightBg} 86%, #000 14%) !important;`, `--background-secondary-alt: color-mix(in srgb, ${lightBg} 80%, #000 20%) !important;`, `--titlebar-background: ${lightBg} !important;`, `--titlebar-background-focused: ${lightBg} !important;`, `--modal-background: ${lightBg} !important;`);
        }
        if (lightText) {
            rules.push(`--text-normal: ${lightText} !important;`, `--text-muted: ${lightMuted || `color-mix(in srgb, ${lightText} 72%, transparent)`} !important;`, `--text-faint: color-mix(in srgb, ${lightText} 45%, transparent) !important;`);
        }
        else if (lightMuted) {
            rules.push(`--text-muted: ${lightMuted} !important;`);
        }
        parts.push(`body.theme-light {\n${rules.map((r) => `    ${r}`).join("\n")}\n}`);
        if (lightBg) {
            parts.push(`.format-hotkeys-typora-preview { background: ${lightBg} !important; }`);
        }
        if (lightText) {
            parts.push(`.format-hotkeys-typora-preview { color: ${lightText} !important; }`);
        }
    }
    if (darkBg || darkText || darkMuted) {
        const rules = [];
        if (darkBg) {
            rules.push(`--background-primary: ${darkBg} !important;`, `--background-primary-alt: color-mix(in srgb, ${darkBg} 88%, #fff 12%) !important;`, `--background-secondary: color-mix(in srgb, ${darkBg} 82%, #fff 18%) !important;`, `--background-secondary-alt: color-mix(in srgb, ${darkBg} 76%, #fff 24%) !important;`, `--titlebar-background: ${darkBg} !important;`, `--titlebar-background-focused: ${darkBg} !important;`, `--modal-background: ${darkBg} !important;`);
        }
        if (darkText) {
            rules.push(`--text-normal: ${darkText} !important;`, `--text-muted: ${darkMuted || `color-mix(in srgb, ${darkText} 72%, transparent)`} !important;`, `--text-faint: color-mix(in srgb, ${darkText} 45%, transparent) !important;`);
        }
        else if (darkMuted) {
            rules.push(`--text-muted: ${darkMuted} !important;`);
        }
        parts.push(`body.theme-dark {\n${rules.map((r) => `    ${r}`).join("\n")}\n}`);
    }
    if (bold) {
        parts.push(`
body.typora-mode-active .markdown-source-view.mod-cm6 {
    --bold-color: ${bold} !important;
    --typora-bold-color: ${bold} !important;
}
body.typora-mode-active .markdown-source-view.mod-cm6 .cm-strong {
    color: ${bold} !important;
}`);
    }
    return parts.join("\n");
}
function applyTyporaStyleVars(el, style) {
    writeTyporaVars(el, style);
    if (document.documentElement !== el) {
        writeTyporaVars(document.documentElement, style);
    }
    let tag = document.getElementById(TYPORA_RUNTIME_STYLE_ID);
    if (!tag) {
        tag = document.createElement("style");
        tag.id = TYPORA_RUNTIME_STYLE_ID;
        document.head.appendChild(tag);
    }
    tag.textContent = [surfaceOverrideCss(style), headingColorOverrideCss(style)].join("\n");
}
function clearTyporaStyleVars(el) {
    var _a;
    for (const key of TYPORA_STYLE_KEYS) {
        el.style.removeProperty(key);
        document.documentElement.style.removeProperty(key);
    }
    (_a = document.getElementById(TYPORA_RUNTIME_STYLE_ID)) === null || _a === void 0 ? void 0 : _a.remove();
}
function cssColorToHex(color) {
    const value = color.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
        return value.toLowerCase();
    }
    if (/^#[0-9a-fA-F]{3}$/.test(value)) {
        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`.toLowerCase();
    }
    const probe = document.createElement("canvas");
    const ctx = probe.getContext("2d");
    if (ctx) {
        ctx.fillStyle = "#808080";
        ctx.fillStyle = value;
        const normalized = String(ctx.fillStyle);
        if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
            return normalized.toLowerCase();
        }
    }
    const rgb = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (rgb) {
        const hex = [rgb[1], rgb[2], rgb[3]]
            .map((part) => Number(part).toString(16).padStart(2, "0"))
            .join("");
        return `#${hex}`;
    }
    return "#808080";
}
function themeColorHex(cssVar = "--text-normal") {
    const probe = document.createElement("div");
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.pointerEvents = "none";
    probe.style.color = `var(${cssVar})`;
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    if (computed) {
        return cssColorToHex(computed);
    }
    return cssColorToHex(getComputedStyle(document.body).color);
}
/** 读取当前主题的各级标题色（Prime：H1 紫 / H2 青 / H3 绿 / H4 黄 / H5 橙 / H6 粉） */
function headingThemeColorHex(level) {
    const heading = themeColorHex(`--h${level}-color`);
    const normal = themeColorHex("--text-normal");
    if (heading && heading !== normal && heading !== "#808080") {
        return heading;
    }
    const palette = {
        1: "--color-purple",
        2: "--color-blue",
        3: "--color-green",
        4: "--color-yellow",
        5: "--color-orange",
        6: "--color-pink",
    };
    const fromPalette = themeColorHex(palette[level]);
    if (fromPalette && fromPalette !== "#808080" && fromPalette !== normal) {
        return fromPalette;
    }
    return heading || themeColorHex("--text-accent");
}

class TyporaSettingsPanel {
    constructor(plugin, containerEl, onRerender) {
        this.plugin = plugin;
        this.containerEl = containerEl;
        this.onRerender = onRerender;
    }
    render() {
        const { containerEl } = this;
        containerEl.createEl("p", {
            text: "默认跟随当前主题的标题色（Prime 主题：H1 紫、H2 青、H3 绿、H4 黄、H5 橙、H6 粉）。改色后即时生效。",
            cls: "setting-item-description format-hotkeys-typora-intro",
        });
        new ObsidianApi.Setting(containerEl)
            .setName("启用 Typora 显示模式")
            .setDesc("隐藏 Markdown 语法符号并套用下方排版。也可从编辑器工具栏开关。")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.typoraMode).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.typoraMode = value;
            yield this.plugin.saveSettings();
            this.plugin.applyTyporaMode();
        })));
        this.renderPreview(containerEl);
        containerEl.createEl("h4", { text: "排版", cls: "format-hotkeys-typora-subtitle" });
        this.addSliderSetting(containerEl, {
            name: "内容宽度",
            desc: "编辑区域最大宽度",
            min: 720,
            max: 1600,
            step: 20,
            getValue: () => this.plugin.settings.typora.contentWidth,
            setValue: (value) => {
                this.plugin.settings.typora.contentWidth = value;
            },
            format: (value) => `${value}px`,
        });
        this.addSliderSetting(containerEl, {
            name: "行高",
            desc: "正文行距，Typora GitHub 主题约为 1.6",
            min: 1.2,
            max: 2.2,
            step: 0.05,
            getValue: () => this.plugin.settings.typora.lineHeight,
            setValue: (value) => {
                this.plugin.settings.typora.lineHeight = value;
            },
            format: (value) => value.toFixed(2),
        });
        this.addSliderSetting(containerEl, {
            name: "段落行间距",
            desc: "每一行上下的额外空隙",
            min: 0,
            max: 0.45,
            step: 0.01,
            getValue: () => this.plugin.settings.typora.linePadding,
            setValue: (value) => {
                this.plugin.settings.typora.linePadding = value;
            },
            format: (value) => `${value.toFixed(2)}em`,
        });
        new ObsidianApi.Setting(containerEl)
            .setName("隐藏 Markdown 语法")
            .setDesc("非编辑行隐藏 #、**、`、> 等符号；有序列表的 1. 2. 始终保留")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.typora.hideSyntax).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.typora.hideSyntax = value;
            yield this.persist();
        })));
        new ObsidianApi.Setting(containerEl)
            .setName("一级 / 二级标题下划线")
            .setDesc("对齐 Typora GitHub 主题的标题底部分隔线")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.typora.headingUnderline).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.typora.headingUnderline = value;
            yield this.persist();
        })));
        new ObsidianApi.Setting(containerEl)
            .setName("高亮当前编辑行")
            .setDesc("光标所在行显示淡底，便于对照语法")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.typora.highlightActiveLine).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.typora.highlightActiveLine = value;
            yield this.persist();
        })));
        containerEl.createEl("h4", { text: "标题字号与颜色", cls: "format-hotkeys-typora-subtitle" });
        containerEl.createEl("p", {
            text: "默认写入当前主题的各级标题色。H1 紫、H2 青。点色块可改，重置则回到主题色。",
            cls: "setting-item-description",
        });
        for (const level of HEADING_LEVELS) {
            this.addHeadingStyleSetting(containerEl, level);
        }
        containerEl.createEl("h4", { text: "界面与颜色", cls: "format-hotkeys-typora-subtitle" });
        containerEl.createEl("p", {
            text: "背景 / 正文可分别设置浅色与深色。空值跟随当前主题；点重置恢复主题色。",
            cls: "setting-item-description",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "浅色模式背景",
            desc: "覆盖浅色模式下整站背景（编辑区、侧栏、标题栏）",
            getValue: () => this.plugin.settings.typora.backgroundColor,
            setValue: (value) => {
                this.plugin.settings.typora.backgroundColor = value;
            },
            fallbackVar: "--background-primary",
            fallbackHex: "#ffffff",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "深色模式背景",
            desc: "覆盖深色模式下整站背景；浅色模式不受影响",
            getValue: () => this.plugin.settings.typora.backgroundColorDark,
            setValue: (value) => {
                this.plugin.settings.typora.backgroundColorDark = value;
            },
            fallbackVar: "--background-primary",
            fallbackHex: "#1e1e1e",
            preferDarkFallback: true,
        });
        this.addOptionalColorSetting(containerEl, {
            name: "浅色模式正文",
            desc: "浅色模式下正文 / 段落文字颜色",
            getValue: () => this.plugin.settings.typora.textColor,
            setValue: (value) => {
                this.plugin.settings.typora.textColor = value;
            },
            fallbackVar: "--text-normal",
            fallbackHex: "#2e3338",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "深色模式正文",
            desc: "深色模式下正文 / 段落文字颜色",
            getValue: () => this.plugin.settings.typora.textColorDark,
            setValue: (value) => {
                this.plugin.settings.typora.textColorDark = value;
            },
            fallbackVar: "--text-normal",
            fallbackHex: "#dcddde",
            preferDarkFallback: true,
        });
        this.addOptionalColorSetting(containerEl, {
            name: "浅色次要文字",
            desc: "浅色模式下弱化文字（muted）",
            getValue: () => this.plugin.settings.typora.textMutedColor,
            setValue: (value) => {
                this.plugin.settings.typora.textMutedColor = value;
            },
            fallbackVar: "--text-muted",
            fallbackHex: "#6c6f73",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "深色次要文字",
            desc: "深色模式下弱化文字（muted）",
            getValue: () => this.plugin.settings.typora.textMutedColorDark,
            setValue: (value) => {
                this.plugin.settings.typora.textMutedColorDark = value;
            },
            fallbackVar: "--text-muted",
            fallbackHex: "#999999",
            preferDarkFallback: true,
        });
        this.addOptionalColorSetting(containerEl, {
            name: "粗体颜色",
            desc: "加粗文字颜色（空则跟随正文）",
            getValue: () => this.plugin.settings.typora.boldColor,
            setValue: (value) => {
                this.plugin.settings.typora.boldColor = value;
            },
            fallbackVar: "--text-normal",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "引用文字颜色",
            desc: "块引用 > 的文字颜色",
            getValue: () => this.plugin.settings.typora.quoteColor,
            setValue: (value) => {
                this.plugin.settings.typora.quoteColor = value;
            },
            fallbackVar: "--text-muted",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "链接颜色",
            desc: "链接文字颜色",
            getValue: () => this.plugin.settings.typora.linkColor,
            setValue: (value) => {
                this.plugin.settings.typora.linkColor = value;
            },
            fallbackVar: "--link-color",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "行内代码颜色",
            desc: "行内 `code` 的文字颜色",
            getValue: () => this.plugin.settings.typora.inlineCodeColor,
            setValue: (value) => {
                this.plugin.settings.typora.inlineCodeColor = value;
            },
            fallbackVar: "--code-normal",
        });
        this.addOptionalColorSetting(containerEl, {
            name: "列表标记颜色",
            desc: "无序列表圆点颜色",
            getValue: () => this.plugin.settings.typora.listMarkerColor,
            setValue: (value) => {
                this.plugin.settings.typora.listMarkerColor = value;
            },
            fallbackVar: "--text-normal",
        });
        new ObsidianApi.Setting(containerEl)
            .setName("恢复默认样式")
            .setDesc("还原为当前主题的标题色（H1 紫、H2 青等）和默认排版")
            .addButton((btn) => btn.setButtonText("恢复默认").onClick(() => __awaiter(this, void 0, void 0, function* () {
            const enabled = this.plugin.settings.typoraMode;
            this.plugin.settings.typora = cloneTyporaStyle(DEFAULT_TYPORA_STYLE);
            this.plugin.settings.typoraMode = enabled;
            yield this.persist();
            this.onRerender();
        })));
    }
    renderPreview(containerEl) {
        const preview = containerEl.createDiv({ cls: "format-hotkeys-typora-preview" });
        preview.createDiv({ cls: "format-hotkeys-typora-preview-label", text: "样式预览" });
        for (const level of HEADING_LEVELS) {
            preview.createDiv({
                cls: `format-hotkeys-typora-preview-h format-hotkeys-typora-preview-h${level}`,
                text: `${"#".repeat(level)} ${HEADING_LABELS[level]}`,
            });
        }
        preview.createDiv({
            cls: "format-hotkeys-typora-preview-quote",
            text: "引用：这是一段块引用文字的预览。",
        });
        const body = preview.createDiv({ cls: "format-hotkeys-typora-preview-body" });
        body.appendText("正文预览：");
        body.createEl("code", { text: "inline code" });
        body.appendText(" 与 ");
        body.createEl("a", { text: "链接文字", href: "#" });
        body.appendText("。");
        const table = preview.createEl("table");
        const headRow = table.createEl("thead").createEl("tr");
        for (const label of ["字段", "值", "说明"]) {
            headRow.createEl("th", { text: label });
        }
        const tbody = table.createEl("tbody");
        const rowA = tbody.createEl("tr");
        rowA.createEl("td", { text: "mod" });
        rowA.createEl("td", { text: "01" });
        rowA.createEl("td", { text: "奇数行" });
        const rowB = tbody.createEl("tr");
        rowB.createEl("td", { text: "r/m" });
        rowB.createEl("td", { text: "001" });
        rowB.createEl("td", { text: "偶数行灰底" });
    }
    addHeadingStyleSetting(containerEl, level) {
        const heading = this.plugin.settings.typora.headings[level];
        const setting = new ObsidianApi.Setting(containerEl)
            .setName(HEADING_LABELS[level])
            .setDesc(level === 1 ? "H1 默认紫色" : level === 2 ? "H2 默认青色" : `H${level} 字号与颜色`);
        setting.addSlider((slider) => slider
            .setLimits(0.8, 2.8, 0.02)
            .setValue(heading.size)
            .setDynamicTooltip()
            .onChange((value) => __awaiter(this, void 0, void 0, function* () {
            heading.size = Number(value.toFixed(2));
            valueEl.setText(`${heading.size.toFixed(2)}em`);
            yield this.persist();
        })));
        const valueEl = setting.controlEl.createSpan({
            cls: "format-hotkeys-typora-value",
            text: `${heading.size.toFixed(2)}em`,
        });
        this.attachColorPicker(setting, {
            getValue: () => heading.color,
            setValue: (value) => {
                heading.color = value;
            },
            resolveFallback: () => headingThemeColorHex(level),
        });
    }
    addSliderSetting(containerEl, options) {
        const setting = new ObsidianApi.Setting(containerEl).setName(options.name).setDesc(options.desc);
        setting.addSlider((slider) => slider
            .setLimits(options.min, options.max, options.step)
            .setValue(options.getValue())
            .setDynamicTooltip()
            .onChange((value) => __awaiter(this, void 0, void 0, function* () {
            options.setValue(value);
            valueEl.setText(options.format(value));
            yield this.persist();
        })));
        const valueEl = setting.controlEl.createSpan({
            cls: "format-hotkeys-typora-value",
            text: options.format(options.getValue()),
        });
    }
    addOptionalColorSetting(containerEl, options) {
        const setting = new ObsidianApi.Setting(containerEl).setName(options.name).setDesc(options.desc);
        this.attachColorPicker(setting, {
            getValue: options.getValue,
            setValue: options.setValue,
            resolveFallback: () => {
                const isDark = document.body.classList.contains("theme-dark");
                if (options.preferDarkFallback && !isDark && options.fallbackHex) {
                    return options.fallbackHex;
                }
                if (!options.preferDarkFallback && isDark && options.fallbackHex && options.fallbackVar === "--background-primary") {
                    // 浅色项在深色主题下也尽量给出合理示意色
                    return options.fallbackHex;
                }
                return themeColorHex(options.fallbackVar);
            },
        });
    }
    attachColorPicker(setting, options) {
        let picker;
        let ignoreChange = false;
        setting.addColorPicker((component) => {
            picker = component;
            ignoreChange = true;
            component.setValue(options.getValue() || options.resolveFallback());
            window.setTimeout(() => {
                ignoreChange = false;
            }, 0);
            component.onChange((value) => __awaiter(this, void 0, void 0, function* () {
                if (ignoreChange) {
                    return;
                }
                options.setValue(value);
                yield this.persist();
            }));
        });
        setting.addExtraButton((btn) => btn
            .setIcon("reset")
            .setTooltip("恢复 Obsidian 默认色")
            .onClick(() => __awaiter(this, void 0, void 0, function* () {
            ignoreChange = true;
            options.setValue("");
            picker.setValue(options.resolveFallback());
            ignoreChange = false;
            yield this.persist();
        })));
    }
    persist() {
        return __awaiter(this, void 0, void 0, function* () {
            this.plugin.applyTyporaMode();
            yield this.plugin.saveTyporaSettings();
        });
    }
}

/** 全部可配置到工具栏的按钮（不含已改快捷键的「、」） */
const ALL_TOOLBAR_BUTTONS = [
    "typora-mode",
    "exam-practice",
    "typora-config",
    "code-language",
    "callout",
    "annotate",
    "break-sentences",
    "remove-callout",
    "bold",
    "flatten-to-bold",
    "remove-red",
    "red-underline",
    "red-wavy",
    "table-to-md",
    "remove-blank-lines",
    "block-math-to-inline",
    "block-math-to-inline-join",
    "normalize-punctuation",
    "to-fraction",
];
/** 当前布局版本：有快捷键的按钮移出工具栏，默认只保留常用项 */
const TOOLBAR_LAYOUT_VERSION = 6;
const DEFAULT_SETTINGS = {
    defaultCodeLanguage: "",
    codeLanguages: ["java", "python", "javascript", "typescript", "bash", "sql", "jsp", ""],
    // 默认精简：模式 / 配置 / 语言 / 提示 / 常用样式与转换；其余进「更多」
    toolbarButtonOrder: [
        "typora-mode",
        "exam-practice",
        "typora-config",
        "code-language",
        "callout",
        "annotate",
        "break-sentences",
        "flatten-to-bold",
        "red-underline",
        "table-to-md",
        "to-fraction",
    ],
    toolbarLayoutVersion: TOOLBAR_LAYOUT_VERSION,
    typoraMode: false,
    examPracticeMode: false,
    typora: cloneTyporaStyle(DEFAULT_TYPORA_STYLE),
    restoreEditorPosition: true,
    tableWidthStable: true,
    annoPalette: cloneAnnoPalette(DEFAULT_ANNO_PALETTE),
};
const TOOLBAR_BUTTON_LABELS = {
    "remove-blank-lines": "去除空格行",
    "code-language": "代码语言",
    "block-math-to-inline": "公式转行内",
    "block-math-to-inline-join": "公式转行内换行",
    "normalize-punctuation": "符号格式化",
    "typora-mode": "Typora 模式",
    "exam-practice": "做题模式",
    "typora-config": "Typora配置",
    bold: "加粗",
    "flatten-to-bold": "变化改加粗",
    "remove-red": "取消变红",
    "red-underline": "红+下划线",
    "red-wavy": "红+波浪线",
    callout: "提示",
    annotate: "批注",
    "break-sentences": "按句换行",
    "remove-callout": "取消提示",
    "table-to-md": "表格转MD",
    "to-fraction": "转分数",
};
function formatLanguageLabel(language) {
    return language.trim() === "" ? "无" : language;
}
class FormatHotkeysSettingTab extends ObsidianApi.PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }
    display() {
        const { containerEl } = this;
        containerEl.empty();
        containerEl.createEl("h2", { text: "Obsidian_Editor 设置" });
        containerEl.createEl("p", {
            cls: "setting-item-description",
            text: "滚轮缩放图片和思维导图已经做进本插件。Mousewheel Image zoom 与 gogoga Mind Map 还开着时，继续用原来的插件；关掉之后由这里接手，原来的设置会带过来。",
        });
        containerEl.createEl("h3", { text: "Typora 模式" });
        new TyporaSettingsPanel(this.plugin, containerEl, () => this.display()).render();
        new ObsidianApi.Setting(containerEl)
            .setName("恢复上次编辑位置")
            .setDesc("切换文件或关闭重开后，恢复到上次的光标、滚动与选区位置（按文件记忆）")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.restoreEditorPosition).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.restoreEditorPosition = value;
            yield this.plugin.saveSettings();
        })));
        new ObsidianApi.Setting(containerEl)
            .setName("表格编辑宽度稳定")
            .setDesc("统一编辑态与预览态的表格宽度，避免点击表格编辑时列宽跳动")
            .addToggle((toggle) => toggle.setValue(this.plugin.settings.tableWidthStable).onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.tableWidthStable = value;
            yield this.plugin.saveSettings();
            this.plugin.applyTableStable();
        })));
        mountAnnoPaletteEditor(containerEl.createDiv(), this.plugin.settings.annoPalette, (next) => {
            this.plugin.setAnnoPalette(next);
        });
        new ObsidianApi.Setting(containerEl)
            .setName("默认代码语言")
            .setDesc("Ctrl+Alt+D 创建代码块时使用的语言标识")
            .addText((text) => text
            .setPlaceholder("例如 java")
            .setValue(this.plugin.settings.defaultCodeLanguage)
            .onChange((value) => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.defaultCodeLanguage = value.trim();
            yield this.plugin.saveSettings();
        })));
        containerEl.createEl("h3", { text: "代码语言列表" });
        containerEl.createEl("p", {
            text: "工具栏「代码语言」按钮中显示的可选语言。留空表示无语言标识。",
            cls: "setting-item-description",
        });
        this.plugin.settings.codeLanguages.forEach((lang, index) => {
            new ObsidianApi.Setting(containerEl)
                .setName(formatLanguageLabel(lang))
                .addText((text) => text.setValue(lang).onChange((value) => __awaiter(this, void 0, void 0, function* () {
                this.plugin.settings.codeLanguages[index] = value.trim();
                if (this.plugin.settings.defaultCodeLanguage === lang) {
                    this.plugin.settings.defaultCodeLanguage = value.trim();
                }
                yield this.plugin.saveSettings();
                this.display();
            })))
                .addExtraButton((btn) => btn
                .setIcon("trash")
                .setTooltip("删除")
                .onClick(() => __awaiter(this, void 0, void 0, function* () {
                var _a;
                const removed = this.plugin.settings.codeLanguages[index];
                this.plugin.settings.codeLanguages.splice(index, 1);
                if (this.plugin.settings.defaultCodeLanguage === removed) {
                    this.plugin.settings.defaultCodeLanguage =
                        (_a = this.plugin.settings.codeLanguages[0]) !== null && _a !== void 0 ? _a : "";
                }
                yield this.plugin.saveSettings();
                this.display();
            })));
        });
        new ObsidianApi.Setting(containerEl).addButton((btn) => btn
            .setButtonText("添加语言")
            .setCta()
            .onClick(() => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.codeLanguages.push("");
            yield this.plugin.saveSettings();
            this.display();
        })));
    }
}

/** 高亮两端的紫色光标：每一端只占它所在的那一行，不把换行后的整块外框拉进来。 */
function heightOf(box) {
    return box.bottom - box.top;
}
/**
 * 丢掉包住好几行的外框。换行后的 span 有时会混进一个从第一行顶到最后一行底的矩形，
 * 用它来画光标就会又偏又有两行高。
 */
function lineFragments(rects) {
    const usable = rects.filter((rect) => rect.right - rect.left >= 0.5 && heightOf(rect) >= 1);
    if (usable.length <= 1) {
        return usable;
    }
    const heights = usable.map(heightOf).sort((a, b) => a - b);
    const typical = heights[Math.floor((heights.length - 1) / 2)];
    const lines = usable.filter((rect) => heightOf(rect) <= typical * 1.65);
    return lines.length ? lines : usable;
}
function edgeOf(rects, edge) {
    const top = Math.min(...rects.map((rect) => rect.top));
    const heights = rects.map(heightOf).sort((a, b) => a - b);
    const bottom = top + heights[Math.floor((heights.length - 1) / 2)];
    if (edge === "start") {
        const left = Math.min(...rects.map((rect) => rect.left));
        return { left, right: left, top, bottom };
    }
    const right = Math.max(...rects.map((rect) => rect.right));
    return { left: right, right, top, bottom };
}
/** 第一行的左缘是起点，最后一行的右缘是终点。终点在起点左边是正常换行，不能当成测量失败。 */
function gripEdges(rects) {
    const parts = lineFragments(rects);
    if (!parts.length) {
        return null;
    }
    const sorted = [...parts].sort((a, b) => a.top - b.top || a.left - b.left);
    const lines = [];
    for (const rect of sorted) {
        const mid = (rect.top + rect.bottom) / 2;
        const group = lines[lines.length - 1];
        if (!group) {
            lines.push([rect]);
            continue;
        }
        const band = group.reduce((sum, item) => sum + (item.top + item.bottom) / 2, 0) / group.length;
        const bandH = Math.max(...group.map(heightOf));
        if (Math.abs(mid - band) <= Math.max(4, bandH * 0.45)) {
            group.push(rect);
        }
        else {
            lines.push([rect]);
        }
    }
    const start = edgeOf(lines[0], "start");
    const end = edgeOf(lines[lines.length - 1], "end");
    if (lines.length === 1 && end.right - start.left < 2) {
        return null;
    }
    return { start, end };
}

/** 高亮范围拖动用的纯偏移计算。文档坐标含 span 标签，展开坐标是拿掉这一对标签之后的位置。 */
function openLen(ann) {
    return ann.innerFrom - ann.from;
}
function closeLen(ann) {
    return ann.to - ann.innerTo;
}
function innerLen(ann) {
    return ann.innerTo - ann.innerFrom;
}
/** 把当前文档位置换成「去掉这对标签之后」的位置 */
function unwrapPos(ann, pos) {
    const open = openLen(ann);
    const close = closeLen(ann);
    const inner = innerLen(ann);
    if (pos <= ann.from) {
        return pos;
    }
    if (pos >= ann.to) {
        return pos - open - close;
    }
    if (pos < ann.innerFrom) {
        return ann.from;
    }
    if (pos <= ann.innerTo) {
        return ann.from + (pos - ann.innerFrom);
    }
    return ann.from + inner;
}
/**
 * 拖动后要替换的文档区间。
 * 扩进去的文字从原处拿掉，收出去的文字留在高亮外面，不会复制一份。
 */
function resizeReplacement(doc, ann, ns, ne) {
    if (ann.innerFrom < ann.from || ann.innerTo < ann.innerFrom || ann.to < ann.innerTo) {
        return null;
    }
    const inner = doc.slice(ann.innerFrom, ann.innerTo);
    const originNs = ann.from;
    const originNe = originNs + inner.length;
    const unwrapped = doc.slice(0, ann.from) + inner + doc.slice(ann.to);
    if (ns < 0 || ne > unwrapped.length || ne <= ns) {
        return null;
    }
    const fromU = Math.min(ns, originNs);
    const toU = Math.max(ne, originNe);
    const docFrom = fromU < originNs ? fromU : ann.from;
    const docTo = toU > originNe ? ann.to + (toU - originNe) : ann.to;
    const middle = unwrapped.slice(fromU, toU);
    const relNs = ns - fromU;
    const relNe = ne - fromU;
    return {
        from: docFrom,
        to: docTo,
        before: middle.slice(0, relNs),
        inner: middle.slice(relNs, relNe),
        after: middle.slice(relNe),
    };
}
/** 拖动过程中，相对原高亮多出来和被裁掉的当前文档区间 */
function previewSegments(ann, ns, ne) {
    const originNs = ann.from;
    const originNe = ann.from + innerLen(ann);
    const add = [];
    const cut = [];
    if (ns < originNs) {
        add.push([ns, originNs]);
    }
    else if (ns > originNs) {
        cut.push([ann.innerFrom, ann.innerFrom + (ns - originNs)]);
    }
    if (ne > originNe) {
        add.push([ann.to, ann.to + (ne - originNe)]);
    }
    else if (ne < originNe) {
        cut.push([ann.innerTo - (originNe - ne), ann.innerTo]);
    }
    return { add, cut };
}
function unwrappedIndexToDoc(ann, index) {
    const inner = innerLen(ann);
    if (index < ann.from) {
        return index;
    }
    if (index < ann.from + inner) {
        return ann.innerFrom + (index - ann.from);
    }
    return ann.to + (index - ann.from - inner);
}
/** 避免把一个代理对从中间切开 */
function snapUnwrappedIndex(doc, ann, index, edge) {
    const len = doc.length - openLen(ann) - closeLen(ann);
    if (index <= 0 || index >= len) {
        return Math.max(0, Math.min(len, index));
    }
    const curr = doc.charCodeAt(unwrappedIndexToDoc(ann, index));
    const prev = doc.charCodeAt(unwrappedIndexToDoc(ann, index - 1));
    if (prev >= 0xd800 && prev <= 0xdbff && curr >= 0xdc00 && curr <= 0xdfff) {
        return edge === "start" ? index - 1 : index + 1;
    }
    return index;
}
/**
 * 拖动不能穿过的区间（其它批注、代码块），坐标是当前文档。
 * 另外停在空行处，避免一下扫进下一段。
 */
function limitsFromBlocks(doc, ann, outside) {
    const open = openLen(ann);
    const close = closeLen(ann);
    const inner = doc.slice(ann.innerFrom, ann.innerTo);
    const originNs = ann.from;
    const originNe = originNs + inner.length;
    const unwrappedLen = doc.length - open - close;
    let minNs = 0;
    let maxNe = unwrappedLen;
    for (const [from, to] of outside) {
        if (to <= ann.from) {
            minNs = Math.max(minNs, to);
        }
        else if (from >= ann.to) {
            maxNe = Math.min(maxNe, from - open - close);
        }
    }
    const unwrapped = doc.slice(0, ann.from) + inner + doc.slice(ann.to);
    const blank = /\n[ \t]*\n/g;
    let match;
    while ((match = blank.exec(unwrapped))) {
        const after = match.index + match[0].length;
        if (after <= originNs) {
            minNs = Math.max(minNs, after);
        }
        else if (match.index >= originNe) {
            maxNe = Math.min(maxNe, match.index);
            break;
        }
    }
    if (minNs > originNs) {
        minNs = originNs;
    }
    if (maxNe < originNe) {
        maxNe = originNe;
    }
    if (minNs < 0) {
        minNs = 0;
    }
    if (maxNe > unwrappedLen) {
        maxNe = unwrappedLen;
    }
    return { minNs, maxNe };
}

/**
 * 实时预览里，光标不在 callout 内时，整块会被渲染成预览。
 * 这时选中的是预览里的文字，编辑器选区仍是空的，Ctrl+Q 会误报「请先选中」。
 * 这里把预览选区对回 callout 原文，直接套上高亮，不必先点「编辑当前区块」。
 */
const CACHE_MS = 10 * 60 * 1000;
let cache = null;
/** 点进别处或按了普通键之后，之前在 callout 里的选区就不再算数 */
function clearCalloutSelectionCache() {
    cache = null;
}
/** 选区还在预览 callout 里时记下来。快捷键有时会先清掉选区，命令里再读就晚了。 */
function noteCalloutDomSelection() {
    const found = inspectSelection();
    if (!found) {
        return;
    }
    cache = Object.assign(Object.assign({}, found), { at: Date.now() });
}
function takeRenderedCalloutSnap(contains, posAt) {
    const live = inspectSelection();
    if (live && contains(live.callout)) {
        cache = Object.assign(Object.assign({}, live), { at: Date.now() });
        return { live: true, snap: toSnap(live, posAt(live.callout)) };
    }
    if (!cache || Date.now() - cache.at > CACHE_MS) {
        return null;
    }
    if (!cache.callout.isConnected || !contains(cache.callout)) {
        return null;
    }
    return { live: false, snap: toSnap(cache, posAt(cache.callout)) };
}
function locateCalloutText(doc, snap) {
    const needle = collapseText(snap.needle);
    if (!needle) {
        return null;
    }
    const { lines, blocks } = parseCallouts(doc);
    const block = chooseBlock(doc, lines, blocks, snap, needle);
    if (!block) {
        return null;
    }
    const chars = projectRegion(doc, lines, blocks, block, snap.part);
    const hit = matchNeedle(chars, needle, snap.before);
    if (!hit) {
        return null;
    }
    const balanced = balanceMarkers(doc, hit.from, hit.to, block.from, block.to);
    if (balanced.to <= balanced.from) {
        return null;
    }
    if (!doc.slice(balanced.from, balanced.to).trim()) {
        return null;
    }
    return balanced;
}
function selectionFromSnap(doc, snap) {
    const hit = locateCalloutText(doc, snap);
    if (!hit) {
        return null;
    }
    return { from: hit.from, to: hit.to, slice: doc.slice(hit.from, hit.to) };
}
/** 文档若在定位之后被改过，按原文片段找回同一段 */
function rebaseRenderedSelection(doc, sel) {
    if (!sel.slice) {
        return null;
    }
    if (sel.from >= 0 && sel.to <= doc.length && doc.slice(sel.from, sel.to) === sel.slice) {
        return { from: sel.from, to: sel.to };
    }
    let best = -1;
    let start = 0;
    while (start <= doc.length) {
        const at = doc.indexOf(sel.slice, start);
        if (at < 0) {
            break;
        }
        if (best < 0 || Math.abs(at - sel.from) < Math.abs(best - sel.from)) {
            best = at;
        }
        start = at + 1;
    }
    if (best < 0) {
        return null;
    }
    return { from: best, to: best + sel.slice.length };
}
function sameVisibleText(a, b) {
    const left = collapseText(a);
    const right = collapseText(b);
    return left.length > 0 && left === right;
}
/**
 * 光标放进 callout 会让实时预览切回「编辑当前区块」。
 * 高亮写完后把光标挪到最外层 callout 外面，预览块保持渲染。
 */
function offsetOutsideCallout(doc, inside) {
    const { blocks } = parseCallouts(doc);
    const block = outermostContaining(blocks, inside);
    if (!block) {
        return null;
    }
    const after = block.to < doc.length ? (doc.charAt(block.to) === "\n" ? block.to + 1 : block.to) : null;
    const before = block.from > 0 ? block.from - 1 : null;
    if (after != null && !insideOther(blocks, after, block)) {
        return after;
    }
    if (before != null && !insideOther(blocks, before, block)) {
        return before;
    }
    return after !== null && after !== void 0 ? after : before;
}
function toSnap(entry, pos) {
    return {
        needle: entry.needle,
        before: entry.before,
        part: entry.part,
        calloutText: entry.calloutText,
        pos,
    };
}
function inspectSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        return null;
    }
    const range = sel.getRangeAt(0);
    const base = range.commonAncestorContainer;
    const el = base instanceof Element ? base : base.parentElement;
    if (!el || el.closest(".fh-anno-tip, .fh-anno-modal")) {
        return null;
    }
    const callout = el.closest(".callout");
    if (!(callout instanceof HTMLElement) || !callout.getAttribute("data-callout")) {
        return null;
    }
    if (callout.closest(".internal-embed, .markdown-embed, .popover, .hover-popover")) {
        return null;
    }
    const needle = sel.toString();
    if (!needle.trim()) {
        return null;
    }
    const part = partOf(range, callout);
    const root = rootOf(part, callout, range);
    return {
        needle,
        before: textBefore(root, range),
        part,
        calloutText: callout.innerText || callout.textContent || "",
        callout,
        at: Date.now(),
    };
}
function partOf(range, callout) {
    const title = callout.querySelector(":scope > .callout-title");
    const content = callout.querySelector(":scope > .callout-content");
    const start = elementOf(range.startContainer);
    const end = elementOf(range.endContainer);
    const inTitle = (node) => !!(title && node && title.contains(node));
    const inBody = (node) => !!(content && node && content.contains(node));
    if (inTitle(start) && inTitle(end)) {
        return "title";
    }
    if (inBody(start) && inBody(end)) {
        return "body";
    }
    return "all";
}
function rootOf(part, callout, range) {
    if (part === "title") {
        const inner = callout.querySelector(":scope > .callout-title .callout-title-inner");
        const start = elementOf(range.startContainer);
        if (inner instanceof HTMLElement && start && inner.contains(start)) {
            return inner;
        }
        const title = callout.querySelector(":scope > .callout-title");
        return title instanceof HTMLElement ? title : callout;
    }
    if (part === "body") {
        const content = callout.querySelector(":scope > .callout-content");
        return content instanceof HTMLElement ? content : callout;
    }
    return callout;
}
function elementOf(node) {
    return node instanceof Element ? node : node.parentElement;
}
function textBefore(root, range) {
    try {
        const pre = range.cloneRange();
        pre.selectNodeContents(root);
        pre.setEnd(range.startContainer, range.startOffset);
        return pre.toString();
    }
    catch (_a) {
        return "";
    }
}
function collapseText(value) {
    return value.replace(/\s+/g, " ").trim();
}
function collapseKeep(value) {
    return value.replace(/\s+/g, " ");
}
function parseCallouts(doc) {
    const lines = splitDoc(doc);
    const fenced = fenceMask(lines);
    const blocks = [];
    for (let i = 0; i < lines.length; i++) {
        if (fenced[i] || lines[i].depth < 1) {
            continue;
        }
        const header = headerTitle(lines[i].content);
        if (!header) {
            continue;
        }
        let j = i + 1;
        while (j < lines.length && !fenced[j] && lines[j].depth >= lines[i].depth) {
            j++;
        }
        const last = lines[j - 1];
        blocks.push({
            from: lines[i].start,
            to: last.end,
            depth: lines[i].depth,
            headerLine: i,
            endLine: j - 1,
            titleStart: lines[i].contentStart + header.titleStart,
            titleEnd: lines[i].contentStart + header.titleEnd,
        });
    }
    return { lines, blocks };
}
function splitDoc(doc) {
    const lines = [];
    let start = 0;
    for (let i = 0; i <= doc.length; i++) {
        if (i !== doc.length && doc.charAt(i) !== "\n") {
            continue;
        }
        let text = doc.slice(start, i);
        if (text.endsWith("\r")) {
            text = text.slice(0, -1);
        }
        const prefix = parseQuotePrefix(text);
        lines.push({
            start,
            end: start + text.length,
            nl: i < doc.length ? i : -1,
            text,
            depth: prefix.depth,
            contentStart: start + prefix.contentStart,
            content: text.slice(prefix.contentStart),
        });
        start = i + 1;
    }
    return lines;
}
function parseQuotePrefix(line) {
    let i = 0;
    let depth = 0;
    while (i < line.length) {
        let j = i;
        let spaces = 0;
        while (j < line.length && line.charAt(j) === " " && spaces < 3) {
            j++;
            spaces++;
        }
        if (line.charAt(j) !== ">") {
            break;
        }
        depth++;
        i = j + 1;
        if (line.charAt(i) === " " || line.charAt(i) === "\t") {
            i++;
        }
    }
    return { depth, contentStart: i };
}
function headerTitle(content) {
    const lead = content.length - content.trimStart().length;
    const body = content.slice(lead);
    const match = /^\[![\w-]+\][+-]?/.exec(body);
    if (!match) {
        return null;
    }
    let i = lead + match[0].length;
    while (content.charAt(i) === " " || content.charAt(i) === "\t") {
        i++;
    }
    let end = content.length;
    while (end > i && (content.charAt(end - 1) === " " || content.charAt(end - 1) === "\t")) {
        end--;
    }
    return { titleStart: i, titleEnd: end };
}
function fenceMask(lines) {
    var _a;
    const mask = lines.map(() => false);
    let open = null;
    for (let i = 0; i < lines.length; i++) {
        const match = /^[ \t]{0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i].text);
        if (!open) {
            if (match) {
                open = { char: match[1].charAt(0), len: match[1].length };
                mask[i] = true;
            }
            continue;
        }
        mask[i] = true;
        const info = ((_a = match === null || match === void 0 ? void 0 : match[2]) !== null && _a !== void 0 ? _a : "").trim();
        if (match && info === "" && match[1].charAt(0) === open.char && match[1].length >= open.len) {
            open = null;
        }
    }
    return mask;
}
function chooseBlock(doc, lines, blocks, snap, needle) {
    const dom = collapseText(snap.calloutText);
    let best = null;
    for (const block of blocks) {
        const region = collapseChars(projectRegion(doc, lines, blocks, block, snap.part)).text;
        if (!region.includes(needle)) {
            continue;
        }
        const all = collapseChars(projectRegion(doc, lines, blocks, block, "all")).text;
        const score = textNear(all, dom);
        const posDist = snap.pos == null ? 0 : distanceTo(snap.pos, block);
        const size = block.to - block.from;
        const better = !best ||
            score < best.score - 1 ||
            (Math.abs(score - best.score) <= 1 && posDist < best.posDist) ||
            (score === best.score && posDist === best.posDist && size < best.size);
        if (better) {
            best = { block, score, posDist, size };
        }
    }
    return best ? best.block : null;
}
function textNear(visible, dom) {
    const left = collapseText(visible);
    const right = collapseText(dom);
    if (!right || left === right) {
        return 0;
    }
    if (right.endsWith(left) || left.endsWith(right)) {
        return Math.abs(left.length - right.length);
    }
    if (right.includes(left) || left.includes(right)) {
        return Math.abs(left.length - right.length) + 5;
    }
    return Math.abs(left.length - right.length) + 1000;
}
function distanceTo(pos, block) {
    if (pos >= block.from && pos < block.to) {
        return 0;
    }
    return Math.min(Math.abs(pos - block.from), Math.abs(pos - block.to));
}
function projectRegion(doc, lines, blocks, block, part) {
    const out = [];
    if (part === "title" || part === "all") {
        projectSpan(doc, block.titleStart, block.titleEnd, out);
    }
    const hasBody = block.endLine > block.headerLine;
    if (part === "all" && out.length > 0 && hasBody) {
        pushNewline(lines[block.headerLine], out);
    }
    if (part === "body" || part === "all") {
        projectBody(doc, lines, blocks, block, out);
    }
    return out;
}
function projectBody(doc, lines, blocks, block, out) {
    let k = block.headerLine + 1;
    let started = false;
    while (k <= block.endLine) {
        const child = blocks.find((item) => item.headerLine === k && item.depth > block.depth && item.from >= block.from && item.to <= block.to);
        if (child) {
            if (started) {
                pushNewline(lines[k - 1], out);
            }
            const before = out.length;
            projectSpan(doc, child.titleStart, child.titleEnd, out);
            if (out.length > before && child.endLine > child.headerLine) {
                pushNewline(lines[child.headerLine], out);
            }
            projectBody(doc, lines, blocks, child, out);
            started = out.length > 0;
            k = child.endLine + 1;
            continue;
        }
        if (started) {
            pushNewline(lines[k - 1], out);
        }
        const line = lines[k];
        projectLine(line.content, line.contentStart, out);
        started = true;
        k++;
    }
}
function projectSpan(doc, from, to, out) {
    if (to <= from) {
        return;
    }
    projectLine(doc.slice(from, to), from, out);
}
function pushNewline(line, out) {
    out.push({ ch: "\n", src: line.nl >= 0 ? line.nl : line.end });
}
function projectLine(text, base, out) {
    if (!text) {
        return;
    }
    const skip = new Uint8Array(text.length);
    const literal = new Uint8Array(text.length);
    const br = new Uint8Array(text.length);
    markSyntax(text, skip, literal, br);
    let i = 0;
    while (i < text.length) {
        if (br[i]) {
            const match = /^<br\s*\/?\s*>/i.exec(text.slice(i));
            out.push({ ch: "\n", src: base + i });
            i += match ? match[0].length : 4;
            continue;
        }
        if (skip[i]) {
            i++;
            continue;
        }
        const ch = text.charAt(i);
        out.push({ ch: ch === "|" ? " " : ch, src: base + i });
        i++;
    }
}
function markSyntax(text, skip, literal, br) {
    if (isSeparatorRow(text)) {
        markRange(skip, 0, text.length);
        return;
    }
    const heading = /^(#{1,6})[ \t]+/.exec(text);
    if (heading) {
        markRange(skip, 0, heading[0].length);
    }
    else {
        const list = /^(?:[-+*]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/.exec(text);
        if (list) {
            markRange(skip, 0, list[0].length);
        }
        else {
            const quote = /^>[ \t]?/.exec(text);
            if (quote) {
                markRange(skip, 0, quote[0].length);
            }
        }
    }
    markCodeSpans(text, skip, literal);
    markEscapes(text, skip, literal);
    markTags(text, skip, literal, br);
    markLinks(text, skip, literal);
    markEmphasis(text, skip, literal);
}
function isSeparatorRow(text) {
    const trimmed = text.trim();
    if (!trimmed.includes("|") || !trimmed.includes("-")) {
        return false;
    }
    return /^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}
function markRange(skip, from, to) {
    const end = Math.min(skip.length, to);
    for (let i = Math.max(0, from); i < end; i++) {
        skip[i] = 1;
    }
}
function markCodeSpans(text, skip, literal) {
    for (let i = 0; i < text.length; i++) {
        if (skip[i] || literal[i] || text.charAt(i) !== "`") {
            continue;
        }
        let n = 0;
        while (i + n < text.length && text.charAt(i + n) === "`") {
            n++;
        }
        const marker = "`".repeat(n);
        let found = -1;
        for (let j = i + n; j <= text.length - n; j++) {
            if (text.startsWith(marker, j) && text.charAt(j + n) !== "`") {
                found = j;
                break;
            }
        }
        if (found < 0) {
            i += n - 1;
            continue;
        }
        markRange(skip, i, i + n);
        markRange(skip, found, found + n);
        for (let k = i + n; k < found; k++) {
            literal[k] = 1;
        }
        i = found + n - 1;
    }
}
function markEscapes(text, skip, literal) {
    for (let i = 0; i < text.length - 1; i++) {
        if (skip[i] || literal[i] || text.charAt(i) !== "\\") {
            continue;
        }
        const next = text.charAt(i + 1);
        if (!/[\\`*_{}[\]()#+\-.!~=|]/.test(next)) {
            continue;
        }
        skip[i] = 1;
        literal[i + 1] = 1;
        i++;
    }
}
function markTags(text, skip, literal, br) {
    const re = /<\/?[^>\n]+>/g;
    let match;
    while ((match = re.exec(text))) {
        const from = match.index;
        const to = from + match[0].length;
        let inLiteral = false;
        for (let i = from; i < to; i++) {
            if (literal[i]) {
                inLiteral = true;
                break;
            }
        }
        if (inLiteral) {
            continue;
        }
        markRange(skip, from, to);
        if (/^<br\s*\/?\s*>$/i.test(match[0])) {
            br[from] = 1;
        }
    }
}
function markLinks(text, skip, literal) {
    for (let i = 0; i < text.length; i++) {
        if (skip[i] || literal[i]) {
            continue;
        }
        if (text.startsWith("[[", i)) {
            const end = text.indexOf("]]", i + 2);
            if (end < 0) {
                continue;
            }
            const inner = text.slice(i + 2, end);
            const pipe = inner.lastIndexOf("|");
            markRange(skip, i, i + 2);
            if (pipe >= 0) {
                markRange(skip, i + 2, i + 2 + pipe + 1);
            }
            markRange(skip, end, end + 2);
            i = end + 1;
            continue;
        }
        const image = text.charAt(i) === "!" && text.charAt(i + 1) === "[";
        if (text.charAt(i) !== "[" && !image) {
            continue;
        }
        const open = image ? i + 1 : i;
        const close = findClosing(text, open, "[", "]");
        if (close < 0) {
            continue;
        }
        const after = close + 1;
        if (text.charAt(after) === "(") {
            const paren = findClosing(text, after, "(", ")");
            if (paren < 0) {
                continue;
            }
            if (image) {
                markRange(skip, i, paren + 1);
            }
            else {
                markRange(skip, open, open + 1);
                markRange(skip, close, paren + 1);
            }
            i = paren;
            continue;
        }
        if (text.charAt(after) === "[") {
            const idEnd = text.indexOf("]", after + 1);
            if (idEnd < 0) {
                continue;
            }
            if (image) {
                markRange(skip, i, idEnd + 1);
            }
            else {
                markRange(skip, open, open + 1);
                markRange(skip, close, idEnd + 1);
            }
            i = idEnd;
        }
    }
}
function findClosing(text, openIndex, open, close) {
    let depth = 0;
    for (let i = openIndex; i < text.length; i++) {
        if (text.charAt(i) === "\\") {
            i++;
            continue;
        }
        if (text.charAt(i) === open) {
            depth++;
        }
        else if (text.charAt(i) === close) {
            depth--;
            if (depth === 0) {
                return i;
            }
        }
    }
    return -1;
}
function markEmphasis(text, skip, literal) {
    for (const marker of ["**", "__", "~~", "==", "*", "_"]) {
        pairMarker(text, skip, literal, marker);
    }
}
function pairMarker(text, skip, literal, marker) {
    const positions = [];
    for (let i = 0; i <= text.length - marker.length; i++) {
        if (skip[i] || literal[i] || !text.startsWith(marker, i)) {
            continue;
        }
        if ((marker === "*" || marker === "_") && flankedByWord(text, i, marker.length)) {
            continue;
        }
        positions.push(i);
        i += marker.length - 1;
    }
    for (let p = 0; p + 1 < positions.length; p += 2) {
        const open = positions[p];
        const close = positions[p + 1];
        if (close <= open + marker.length) {
            continue;
        }
        markRange(skip, open, open + marker.length);
        markRange(skip, close, close + marker.length);
    }
}
function flankedByWord(text, index, len) {
    const prev = index > 0 ? text.charAt(index - 1) : "";
    const next = index + len < text.length ? text.charAt(index + len) : "";
    return /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next);
}
function collapseChars(chars) {
    const map = [];
    let text = "";
    let pending = null;
    for (const item of chars) {
        if (/\s/.test(item.ch)) {
            if (pending == null) {
                pending = item.src;
            }
            continue;
        }
        if (pending != null && text.length > 0) {
            text += " ";
            map.push(pending);
        }
        pending = null;
        text += item.ch;
        map.push(item.src);
    }
    return { text, map };
}
function matchNeedle(chars, needle, beforeRaw) {
    const collapsed = collapseChars(chars);
    if (collapsed.text.length < needle.length) {
        return null;
    }
    const beforeC = collapseKeep(beforeRaw);
    const beforeTrim = collapseText(beforeRaw);
    const beforeCut = beforeC.replace(/ $/, "").length;
    let bestAt = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    let from = 0;
    while (from <= collapsed.text.length - needle.length) {
        const at = collapsed.text.indexOf(needle, from);
        if (at < 0) {
            break;
        }
        const dist = Math.min(Math.abs(at - beforeC.length), Math.abs(at - beforeTrim.length), Math.abs(at - beforeCut));
        if (dist < bestDist) {
            bestDist = dist;
            bestAt = at;
        }
        from = at + 1;
    }
    if (bestAt < 0) {
        return null;
    }
    const start = collapsed.map[bestAt];
    const end = collapsed.map[bestAt + needle.length - 1];
    if (start == null || end == null || end < start) {
        return null;
    }
    return { from: start, to: end + 1 };
}
function balanceMarkers(doc, from, to, min, max) {
    let guard = 0;
    while (guard++ < 6) {
        let changed = false;
        for (const marker of ["**", "__", "~~", "==", "`", "*", "_"]) {
            if (!oddMarker(doc.slice(from, to), marker)) {
                continue;
            }
            if (to + marker.length <= max && doc.startsWith(marker, to)) {
                to += marker.length;
                changed = true;
                break;
            }
            if (from - marker.length >= min && doc.slice(from - marker.length, from) === marker) {
                from -= marker.length;
                changed = true;
                break;
            }
        }
        if (!changed) {
            break;
        }
    }
    return { from, to };
}
function oddMarker(slice, marker) {
    let text = slice;
    if (marker === "*") {
        text = text.replace(/\*\*/g, "");
    }
    else if (marker === "_") {
        text = text.replace(/__/g, "");
    }
    let count = 0;
    for (let i = 0; i <= text.length - marker.length;) {
        if (text.startsWith(marker, i)) {
            count++;
            i += marker.length;
        }
        else {
            i++;
        }
    }
    return count % 2 === 1;
}
function outermostContaining(blocks, pos) {
    let best = null;
    for (const block of blocks) {
        if (pos < block.from || pos >= block.to) {
            continue;
        }
        if (!best || block.to - block.from > best.to - best.from) {
            best = block;
        }
    }
    return best;
}
function insideOther(blocks, pos, except) {
    return blocks.some((block) => block !== except && pos >= block.from && pos < block.to);
}

const COLOR_ID = /^[a-z][a-z0-9]{0,15}$/;
let readPalette = () => cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
let writePalette = () => undefined;
/** 取色器还开着时，外面的点击不要把批注框收掉 */
let palettePickerOpen = 0;
let suppressOutsideUntil = 0;
function bindAnnoPalette(get, set) {
    readPalette = () => {
        const list = get();
        return list.length ? list : cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
    };
    if (set) {
        writePalette = set;
    }
}
function commitPalette(next) {
    writePalette(cloneAnnoPalette(next));
}
function onPalettePicker(phase) {
    if (session) {
        session.engaged = true;
        cancelHide();
    }
    if (phase === "open") {
        palettePickerOpen++;
        return;
    }
    palettePickerOpen = Math.max(0, palettePickerOpen - 1);
    suppressOutsideUntil = Date.now() + 800;
}
function blockOutsideClose() {
    if (palettePickerOpen > 0) {
        const active = document.activeElement;
        const picking = active instanceof HTMLInputElement && active.type === "color";
        if (picking) {
            return true;
        }
        palettePickerOpen = 0;
        suppressOutsideUntil = Date.now() + 800;
        return true;
    }
    return Date.now() < suppressOutsideUntil;
}
function palette() {
    return readPalette();
}
function fallbackColor() {
    return defaultAnnoColorId(palette());
}
/**
 * 标签用替换装饰藏起来，不要用 display:none。
 * display:none 没有盒模型，posAtCoords 会落到文档开头，向里收也读不到正文位置。
 */
const hideTag = view.Decoration.replace({ inclusive: false });
function encodeAttr(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\r\n|\r|\n/g, "&#10;");
}
function decodeAttr(text) {
    return text
        .replace(/&#10;/g, "\n")
        .replace(/&#13;/g, "")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}
function readAttr(attrs, name) {
    const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i");
    const match = attrs.match(re);
    if (!match) {
        return null;
    }
    return decodeAttr(match[2]);
}
function parseAnnoAttrs(attrs) {
    var _a, _b, _c, _d;
    const className = readAttr(attrs, "class");
    if (!className || !className.split(/\s+/).includes("fh-anno")) {
        return null;
    }
    const colorRaw = (_a = readAttr(attrs, "data-color")) !== null && _a !== void 0 ? _a : "";
    const color = COLOR_ID.test(colorRaw.trim().toLowerCase()) ? colorRaw.trim().toLowerCase() : fallbackColor();
    const comment = ((_c = (_b = readAttr(attrs, "data-comment")) !== null && _b !== void 0 ? _b : readAttr(attrs, "title")) !== null && _c !== void 0 ? _c : "").trim();
    const idRaw = (_d = readAttr(attrs, "data-fh-id")) !== null && _d !== void 0 ? _d : "";
    const id = /^[a-z0-9]{4,16}$/.test(idRaw) ? idRaw : "";
    return { color, comment, id };
}
function fenceRanges$1(doc) {
    var _a;
    const ranges = [];
    const re = /^[ \t]{0,3}(`{3,}|~{3,})(.*)$/gm;
    let open = null;
    let match;
    while ((match = re.exec(doc))) {
        const marker = match[1];
        const info = ((_a = match[2]) !== null && _a !== void 0 ? _a : "").trim();
        if (!open) {
            open = { index: match.index, char: marker[0], len: marker.length };
            continue;
        }
        if (info === "" && marker[0] === open.char && marker.length >= open.len) {
            ranges.push([open.index, match.index + match[0].length]);
            open = null;
        }
    }
    if (open) {
        ranges.push([open.index, doc.length]);
    }
    return ranges;
}
function insideRange(pos, ranges) {
    return ranges.some(([from, to]) => pos >= from && pos < to);
}
function findAnnotations(doc) {
    var _a;
    const blocked = fenceRanges$1(doc);
    const out = [];
    const re = /<span\b([^>]*)>/gi;
    let match;
    while ((match = re.exec(doc))) {
        const parsed = parseAnnoAttrs((_a = match[1]) !== null && _a !== void 0 ? _a : "");
        if (!parsed) {
            continue;
        }
        const openAt = match.index;
        if (insideRange(openAt, blocked)) {
            continue;
        }
        const innerFrom = openAt + match[0].length;
        const close = doc.indexOf("</span>", innerFrom);
        if (close < 0) {
            continue;
        }
        const to = close + "</span>".length;
        out.push({
            from: openAt,
            to,
            innerFrom,
            innerTo: close,
            inner: doc.slice(innerFrom, close),
            color: parsed.color,
            comment: parsed.comment,
            id: parsed.id,
        });
        re.lastIndex = to;
    }
    return out;
}
/** 批注正文在阅读视图里的样子：续行的引用符不算进文字 */
function annoVisibleText(inner) {
    return inner
        .split(/\r?\n/)
        .map((line, index) => (index === 0 ? line : line.replace(/^[ \t]*>[ \t]?/, "")))
        .join(" ")
        .replace(/[*_~`]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
}
function buildAnnotation(inner, color, comment, id) {
    const safeColor = sanitizeColorId(color, fallbackColor());
    const safeId = /^[a-z0-9]{4,16}$/.test(id) ? id : "anno00";
    const parts = [`class="fh-anno"`, `data-color="${safeColor}"`, `data-fh-id="${safeId}"`];
    const text = comment.trim();
    if (text) {
        const encoded = encodeAttr(text);
        // title 留给阅读视图：有的净化规则会丢掉 data-comment，点状下划线由样式关掉
        parts.push(`data-comment="${encoded}"`, `title="${encoded}"`);
    }
    return `<span ${parts.join(" ")}>${inner}</span>`;
}
function createId(doc) {
    const used = new Set(findAnnotations(doc).map((ann) => ann.id).filter(Boolean));
    for (let n = 0; n < 6; n++) {
        const id = Math.random().toString(36).slice(2, 8).padEnd(6, "0");
        if (!used.has(id)) {
            return id;
        }
    }
    return Date.now().toString(36).slice(-8);
}
function posToOffset(doc, pos) {
    let line = 0;
    let i = 0;
    while (i < doc.length && line < pos.line) {
        if (doc.charCodeAt(i) === 10) {
            line++;
        }
        i++;
    }
    return Math.min(doc.length, i + Math.max(0, pos.ch));
}
function offsetToPos(doc, offset) {
    let line = 0;
    let start = 0;
    const end = Math.max(0, Math.min(offset, doc.length));
    for (let i = 0; i < end; i++) {
        if (doc.charCodeAt(i) === 10) {
            line++;
            start = i + 1;
        }
    }
    return { line, ch: end - start };
}
function askAnnotation(app, initial, title, allowRemove) {
    return new AnnotationModal(app, initial, title, allowRemove).openAndWait();
}
/** 回车保存，Shift+回车换行。输入法用回车上屏时不保存。 */
function onAnnoEnterSave(input, save) {
    let composing = false;
    input.addEventListener("compositionstart", () => {
        composing = true;
    });
    input.addEventListener("compositionend", () => {
        window.setTimeout(() => {
            composing = false;
        }, 0);
    });
    input.addEventListener("keydown", (ev) => {
        if (ev.key !== "Enter" || ev.shiftKey || ev.isComposing || composing || ev.keyCode === 229) {
            return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        save();
    });
}
class AnnotationModal extends ObsidianApi.Modal {
    constructor(app, initial, titleText, allowRemove) {
        super(app);
        this.initial = initial;
        this.titleText = titleText;
        this.allowRemove = allowRemove;
        this.settled = false;
        this.color = initial.color;
        this.resolve = () => undefined;
    }
    openAndWait() {
        return new Promise((resolve) => {
            this.resolve = resolve;
            this.open();
        });
    }
    onOpen() {
        const { contentEl, titleEl } = this;
        contentEl.addClass("fh-anno-modal");
        titleEl.setText(this.titleText);
        contentEl.createEl("p", {
            text: "高亮会留在原文上。注释写在批注框里，可以留空，只保留高亮。鼠标在高亮上停一会儿会弹出批注框，移开就收起；点进去即可修改。源码模式里，高亮开头和结尾各有一条紫线，可以分别拖动调整范围。",
            cls: "fh-anno-modal-desc",
        });
        contentEl.createEl("p", {
            text: "拖动圆点调整顺序。双击修改颜色，右侧加号添加自定义颜色，右键可删除。",
            cls: "fh-anno-color-hint",
        });
        const colors = contentEl.createDiv({ cls: "fh-anno-colors" });
        mountAnnoSwatchBar(colors, {
            palette: palette(),
            activeId: this.color,
            onSelect: (id) => {
                this.color = id;
            },
            onChange: (next) => commitPalette(next),
            onPicker: onPalettePicker,
        });
        const input = contentEl.createEl("textarea", {
            cls: "fh-anno-input",
            attr: {
                placeholder: "解释或评论，可留空",
                rows: "5",
                title: "Enter 保存，Shift+Enter 换行",
            },
        });
        input.value = this.initial.comment;
        const row = contentEl.createDiv({ cls: "fh-anno-modal-actions" });
        if (this.allowRemove) {
            const removeBtn = row.createEl("button", { text: "移除" });
            removeBtn.addEventListener("click", () => {
                this.finish({ comment: input.value, color: this.color, action: "remove" });
            });
        }
        const right = row.createDiv({ cls: "fh-anno-modal-actions-right" });
        right.createEl("button", { text: "取消" }).addEventListener("click", () => {
            this.finish(null);
        });
        const save = right.createEl("button", {
            text: "保存",
            cls: "mod-cta",
            attr: { type: "button", title: "Enter" },
        });
        const commit = () => {
            this.finish({ comment: input.value, color: this.color, action: "save" });
        };
        save.addEventListener("click", commit);
        onAnnoEnterSave(input, commit);
        window.setTimeout(() => input.focus(), 0);
    }
    finish(value) {
        if (this.settled) {
            return;
        }
        this.settled = true;
        this.resolve(value);
        this.close();
    }
    onClose() {
        if (!this.settled) {
            this.settled = true;
            this.resolve(null);
        }
        this.contentEl.empty();
    }
}
function annotationTouching(doc, from, to) {
    var _a, _b;
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    const anns = findAnnotations(doc);
    if (start === end) {
        return (_a = anns.find((ann) => start >= ann.from && start <= ann.to)) !== null && _a !== void 0 ? _a : null;
    }
    return (_b = anns.find((ann) => start < ann.to && end > ann.from)) !== null && _b !== void 0 ? _b : null;
}
/** 按 id 找回批注；id 被复制成多条时改用原来的位置，避免改到另一条 */
function resolveAnnotation(doc, ann) {
    var _a, _b;
    const anns = findAnnotations(doc);
    const sameId = ann.id ? anns.filter((item) => item.id === ann.id) : [];
    if (sameId.length === 1) {
        return sameId[0];
    }
    const pool = sameId.length > 1 ? sameId : anns;
    return ((_b = (_a = pool.find((item) => item.from === ann.from && item.to === ann.to)) !== null && _a !== void 0 ? _a : pool.find((item) => item.from === ann.from && item.inner === ann.inner)) !== null && _b !== void 0 ? _b : null);
}
function replaceSpan(editor, ann, next) {
    var _a;
    const doc = editor.getValue();
    const target = (_a = resolveAnnotation(doc, ann)) !== null && _a !== void 0 ? _a : ann;
    if (!doc.slice(target.from, target.to).startsWith("<span")) {
        new ObsidianApi.Notice("批注位置已变化，请重试");
        return;
    }
    editor.replaceRange(next, offsetToPos(doc, target.from), offsetToPos(doc, target.to));
}
function placeCursor(editor, offset) {
    editor.setCursor(offsetToPos(editor.getValue(), offset));
}
/** 选中文字直接高亮，并打开批注框。光标或选区已在高亮内时取消这一段。 */
function promptAnnotation(app, editor) {
    // 渲染中的 callout 不占编辑器选区，必须在 await 之前把页面选区对回原文
    const rendered = captureRenderedCallout(editor);
    void runPromptAnnotation(app, editor, rendered);
}
function captureRenderedCallout(editor) {
    const cm = cmOf(editor);
    if (!cm) {
        return null;
    }
    const taken = takeRenderedCalloutSnap((el) => cm.dom.contains(el), (el) => {
        try {
            return cm.posAtDOM(el, 0);
        }
        catch (_a) {
            return null;
        }
    });
    if (!taken) {
        return null;
    }
    let doc = "";
    try {
        doc = editor.getValue();
    }
    catch (_a) {
        return null;
    }
    const located = selectionFromSnap(doc, taken.snap);
    if (!located) {
        return {
            from: -1,
            to: -1,
            slice: "",
            needle: taken.snap.needle,
            live: taken.live,
            located: false,
        };
    }
    return {
        from: located.from,
        to: located.to,
        slice: located.slice,
        needle: taken.snap.needle,
        live: taken.live,
        located: true,
    };
}
/** 改文和移开光标放在同一次更新里，避免 callout 先被点进编辑再跳出来 */
function commitRenderedEdit(editor, doc, from, to, insert, inside, fallback) {
    const next = doc.slice(0, from) + insert + doc.slice(to);
    const outside = offsetOutsideCallout(next, inside);
    const cursor = Math.max(0, Math.min(outside == null ? fallback : outside, next.length));
    const cm = cmOf(editor);
    if (!cm) {
        editor.replaceRange(insert, offsetToPos(doc, from), offsetToPos(doc, to));
        placeCursor(editor, cursor);
        return;
    }
    cm.dispatch({
        changes: { from, to, insert },
        selection: state.EditorSelection.cursor(cursor),
        userEvent: "input",
    });
}
function runPromptAnnotation(app, editor, rendered) {
    var _a;
    return __awaiter(this, void 0, void 0, function* () {
        if (session === null || session === void 0 ? void 0 : session.resize) {
            endResize(true);
        }
        if (session) {
            yield finishSession("save-if-dirty");
        }
        let doc;
        try {
            doc = editor.getValue();
        }
        catch (_b) {
            return;
        }
        const rawFrom = posToOffset(doc, editor.getCursor("from"));
        const rawTo = posToOffset(doc, editor.getCursor("to"));
        let from = Math.min(rawFrom, rawTo);
        let to = Math.max(rawFrom, rawTo);
        let usedRendered = false;
        let renderedMiss = false;
        if (rendered) {
            const editorText = doc.slice(from, to);
            const editorEmpty = from === to || !editorText.trim();
            const preferRendered = editorEmpty || (rendered.live && !sameVisibleText(editorText, rendered.needle));
            if (preferRendered) {
                const loc = rendered.located ? rebaseRenderedSelection(doc, rendered) : null;
                if (loc) {
                    from = loc.from;
                    to = loc.to;
                    usedRendered = true;
                }
                else if (editorEmpty) {
                    renderedMiss = true;
                }
            }
        }
        const emptyNotice = () => {
            new ObsidianApi.Notice(renderedMiss ? "选中的文字没能对应到原文" : "请先选中要高亮的文字");
        };
        const hit = annotationTouching(doc, from, to);
        if (hit && from >= hit.innerFrom && to <= hit.innerTo) {
            const target = (_a = resolveAnnotation(doc, hit)) !== null && _a !== void 0 ? _a : hit;
            if (!doc.slice(target.from, target.to).startsWith("<span")) {
                new ObsidianApi.Notice("批注位置已变化，请重试");
                return;
            }
            const openLen = target.innerFrom - target.from;
            const cursor = from === to ? from : to;
            const shifted = cursor >= target.innerFrom && cursor <= target.innerTo ? cursor - openLen : target.from;
            const clamped = Math.max(target.from, Math.min(shifted, target.from + target.inner.length));
            if (usedRendered) {
                commitRenderedEdit(editor, doc, target.from, target.to, target.inner, target.from, clamped);
            }
            else {
                editor.replaceRange(target.inner, offsetToPos(doc, target.from), offsetToPos(doc, target.to));
                placeCursor(editor, clamped);
            }
            return;
        }
        if (from === to) {
            emptyNotice();
            return;
        }
        if (hit) {
            new ObsidianApi.Notice("选区与已有批注重叠");
            return;
        }
        if (fenceRanges$1(doc).some(([a, b]) => from < b && to > a)) {
            new ObsidianApi.Notice("代码块里不能添加批注");
            return;
        }
        const selected = doc.slice(from, to);
        if (!selected.trim()) {
            emptyNotice();
            return;
        }
        if (/<\/?span\b/i.test(selected)) {
            new ObsidianApi.Notice("选区里已有 span 标签，请换一段文字");
            return;
        }
        const id = createId(doc);
        const built = buildAnnotation(selected, fallbackColor(), "", id);
        const innerEnd = built.indexOf(">") + 1 + selected.length;
        if (usedRendered) {
            commitRenderedEdit(editor, doc, from, to, built, from, from + innerEnd);
        }
        else {
            editor.replaceRange(built, offsetToPos(doc, from), offsetToPos(doc, to));
            placeCursor(editor, from + innerEnd);
        }
        openCommentAfterHighlight(app, editor, id, usedRendered ? 24 : 8);
    });
}
function editAnnotation(app, editor, ann) {
    var _a;
    return __awaiter(this, void 0, void 0, function* () {
        const result = yield askAnnotation(app, { comment: ann.comment, color: ann.color }, "编辑批注", true);
        if (!result) {
            return;
        }
        const docNow = editor.getValue();
        const freshNow = (_a = resolveAnnotation(docNow, ann)) !== null && _a !== void 0 ? _a : ann;
        if (result.action === "remove") {
            replaceSpan(editor, freshNow, freshNow.inner);
            return;
        }
        const id = freshNow.id || createId(docNow);
        replaceSpan(editor, freshNow, buildAnnotation(freshNow.inner, result.color, result.comment, id));
    });
}
function editAnnotationAtCursor(app, editor) {
    const doc = editor.getValue();
    const pos = posToOffset(doc, editor.getCursor("from"));
    const hit = annotationTouching(doc, pos, pos);
    if (!hit) {
        new ObsidianApi.Notice("光标不在批注上");
        return;
    }
    void editAnnotation(app, editor, hit);
}
function removeAnnotationAtCursor(editor) {
    const doc = editor.getValue();
    const from = posToOffset(doc, editor.getCursor("from"));
    const to = posToOffset(doc, editor.getCursor("to"));
    const hit = annotationTouching(doc, from, to);
    if (!hit) {
        new ObsidianApi.Notice("光标不在批注上");
        return;
    }
    replaceSpan(editor, hit, hit.inner);
}
function addAnnotationMenuItems(menu, app, editor) {
    menu.addItem((item) => {
        item.setTitle("高亮标注");
        item.onClick(() => promptAnnotation(app, editor));
    });
    const doc = editor.getValue();
    const pos = posToOffset(doc, editor.getCursor("from"));
    const hit = annotationTouching(doc, pos, pos);
    if (!hit) {
        return;
    }
    menu.addItem((item) => {
        item.setTitle("编辑批注");
        item.onClick(() => void editAnnotation(app, editor, hit));
    });
    menu.addItem((item) => {
        item.setTitle("移除批注");
        item.onClick(() => replaceSpan(editor, hit, hit.inner));
    });
}
function revealsSource(view, ann) {
    for (const range of view.state.selection.ranges) {
        const start = Math.min(range.from, range.to);
        const end = Math.max(range.from, range.to);
        if (start === end) {
            if (start > ann.from && start < ann.innerFrom) {
                return true;
            }
            if (start > ann.innerTo && start < ann.to) {
                return true;
            }
            continue;
        }
        const touchesOpen = start < ann.innerFrom && end > ann.from;
        const touchesClose = start < ann.to && end > ann.innerTo;
        if (touchesOpen || touchesClose) {
            return true;
        }
    }
    return false;
}
function markFor(ann) {
    const attributes = {
        "data-color": ann.color,
    };
    if (ann.id) {
        attributes["data-fh-id"] = ann.id;
    }
    if (ann.comment) {
        attributes["data-comment"] = ann.comment;
    }
    return view.Decoration.mark({ class: "fh-anno", attributes });
}
function buildAnnotationDecorations(view) {
    const builder = new state.RangeSetBuilder();
    const doc = view.state.doc.toString();
    let cursor = 0;
    for (const ann of findAnnotations(doc)) {
        if (ann.from < cursor || ann.to < ann.from) {
            continue;
        }
        const showSource = revealsSource(view, ann);
        if (!showSource && ann.innerFrom > ann.from) {
            builder.add(ann.from, ann.innerFrom, hideTag);
        }
        if (ann.innerTo > ann.innerFrom) {
            builder.add(ann.innerFrom, ann.innerTo, markFor(ann));
        }
        if (!showSource && ann.to > ann.innerTo) {
            builder.add(ann.innerTo, ann.to, hideTag);
        }
        cursor = ann.to;
    }
    return builder.finish();
}
/** 光标只在标签上时才需要重画；在正文里点一下不要拆掉高亮节点，否则弹出层会跟着缩回去 */
let noteAnnotationDocChanged = (_view) => {
};
function revealSignature(view) {
    const doc = view.state.doc.toString();
    let key = "";
    for (const ann of findAnnotations(doc)) {
        key += revealsSource(view, ann) ? "1" : "0";
    }
    return key;
}
const annotationPlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildAnnotationDecorations(view);
        this.revealKey = revealSignature(view);
    }
    update(update) {
        if (update.docChanged) {
            this.decorations = buildAnnotationDecorations(update.view);
            this.revealKey = revealSignature(update.view);
            noteAnnotationDocChanged(update.view);
            return;
        }
        if (!update.selectionSet) {
            return;
        }
        const key = revealSignature(update.view);
        if (key !== this.revealKey) {
            this.revealKey = key;
            this.decorations = buildAnnotationDecorations(update.view);
        }
    }
}, {
    decorations: (value) => value.decorations,
});
function createAnnotationExtension() {
    return annotationPlugin;
}
/** 停在高亮上再弹出，避免指针扫过时闪一下 */
const SHOW_DELAY_MS = 500;
/** 离开高亮后尽快收起；短延迟只为了能移进弹出层 */
const HIDE_DELAY_MS = 80;
let hoverApp = null;
let session = null;
let hoverToken = 0;
let lastX = 0;
let lastY = 0;
let placeRaf = 0;
let dragFrame = 0;
let dragMoved = false;
let saving = false;
let showTimer = null;
let showHost = null;
let showPointerY = 0;
/** 刚高亮完要打开的批注框。用户关掉或另一次打开时作废尚未完成的重试 */
let commentOpenToken = 0;
function clampNum(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
function clearPreviews() {
    if (!session) {
        return;
    }
    for (const el of session.previews) {
        el.remove();
    }
    session.previews = [];
}
function cancelShow() {
    if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
    }
    showHost = null;
}
function cancelDragFrame() {
    if (dragFrame) {
        window.cancelAnimationFrame(dragFrame);
        dragFrame = 0;
    }
}
function closeSession() {
    var _a, _b;
    cancelShow();
    cancelDragFrame();
    dragMoved = false;
    if (placeRaf) {
        window.cancelAnimationFrame(placeRaf);
        placeRaf = 0;
    }
    if (!session) {
        return;
    }
    if (session.hideTimer !== null) {
        window.clearTimeout(session.hideTimer);
    }
    (_a = session.tip) === null || _a === void 0 ? void 0 : _a.remove();
    (_b = session.bridge) === null || _b === void 0 ? void 0 : _b.remove();
    for (const grip of session.grips) {
        grip.remove();
    }
    clearPreviews();
    document.body.classList.remove("fh-anno-resizing");
    session = null;
}
function destroyAnnotationTooltip() {
    closeSession();
}
function keepOpen() {
    if (!session) {
        return false;
    }
    if (session.resize || session.engaged || session.dirty) {
        return true;
    }
    const active = document.activeElement;
    return !!(session.tip && active instanceof Node && session.tip.contains(active));
}
function cancelHide() {
    if ((session === null || session === void 0 ? void 0 : session.hideTimer) != null) {
        window.clearTimeout(session.hideTimer);
        session.hideTimer = null;
    }
}
function scheduleHide() {
    if (!session || keepOpen()) {
        return;
    }
    cancelHide();
    session.hideTimer = window.setTimeout(() => {
        if (!session) {
            return;
        }
        session.hideTimer = null;
        if (keepOpen()) {
            return;
        }
        const under = document.elementFromPoint(lastX, lastY);
        if (under && isSessionNode(under)) {
            return;
        }
        closeSession();
    }, HIDE_DELAY_MS);
}
/** 整块 callout / 嵌入块被标成高亮时，盒子是整块的外框，不能拿来定位 */
function isAnnoBlock(el) {
    if (el.classList.contains("callout") ||
        el.classList.contains("cm-callout") ||
        el.classList.contains("cm-embed-block")) {
        return true;
    }
    return !!el.querySelector(":scope > .callout, :scope > .callout-content, :scope > .cm-callout");
}
function annoSearchRoot(hint) {
    return (hint.closest(".callout") ||
        hint.closest(".markdown-preview-view, .markdown-rendered, .markdown-reading-view, .cm-editor") ||
        hint.parentElement ||
        document.body);
}
function coversCallout(node, callout) {
    const block = callout.getBoundingClientRect();
    const rect = node.getBoundingClientRect();
    if (block.width < 8 || block.height < 8 || rect.width < 1 || rect.height < 1) {
        return false;
    }
    return rect.width > block.width * 0.92 && rect.height > block.height * 0.75;
}
function renderedAnnoNodes(ann, hint) {
    const callout = hint.closest(".callout");
    const nodes = Array.from(annoSearchRoot(hint).querySelectorAll(".fh-anno")).filter((node) => {
        if (isAnnoBlock(node)) {
            return false;
        }
        return !(callout instanceof HTMLElement && coversCallout(node, callout));
    });
    const id = (ann.id || hint.getAttribute("data-fh-id") || "").trim();
    if (id) {
        const byId = nodes.filter((node) => { var _a; return ((_a = node.getAttribute("data-fh-id")) !== null && _a !== void 0 ? _a : "") === id; });
        if (byId.length) {
            return byId;
        }
    }
    if (!isAnnoBlock(hint) &&
        hint.classList.contains("fh-anno") &&
        !(callout instanceof HTMLElement && coversCallout(hint, callout))) {
        return [hint];
    }
    const text = annoVisibleText(ann.inner);
    if (!text) {
        return [];
    }
    return nodes.filter((node) => { var _a; return ((_a = node.textContent) !== null && _a !== void 0 ? _a : "").replace(/\s+/g, " ").trim() === text; });
}
function annoHostOf(node) {
    const el = node instanceof Element ? node : node.parentElement;
    if (!el) {
        return null;
    }
    const host = el.closest(".fh-anno");
    if (!(host instanceof HTMLElement)) {
        return null;
    }
    if (!isAnnoBlock(host)) {
        return host;
    }
    const stack = document.elementsFromPoint(lastX, lastY);
    for (const item of stack) {
        if (!(item instanceof HTMLElement) || isAnnoBlock(item)) {
            continue;
        }
        if (item.classList.contains("fh-anno") && (item === host || host.contains(item))) {
            return item;
        }
    }
    return null;
}
function hostsMatch(a, b) {
    var _a, _b;
    if (a === b) {
        return true;
    }
    const ida = (_a = a.getAttribute("data-fh-id")) !== null && _a !== void 0 ? _a : "";
    const idb = (_b = b.getAttribute("data-fh-id")) !== null && _b !== void 0 ? _b : "";
    if (ida || idb) {
        return ida !== "" && ida === idb;
    }
    const cm = view.EditorView.findFromDOM(a);
    if (!cm || view.EditorView.findFromDOM(b) !== cm) {
        return false;
    }
    try {
        const pa = cm.posAtDOM(a, 1);
        const pb = cm.posAtDOM(b, 1);
        for (const ann of findAnnotations(cm.state.doc.toString())) {
            const inside = (pos) => pos >= ann.innerFrom && pos < ann.innerTo;
            if (inside(pa) && inside(pb)) {
                return true;
            }
        }
    }
    catch (_c) {
        return false;
    }
    return false;
}
function pointerOnHost(host) {
    const under = document.elementFromPoint(lastX, lastY);
    if (!(under instanceof Node)) {
        return false;
    }
    const current = annoHostOf(under);
    return !!current && hostsMatch(current, host);
}
function pointerStillOnHost(host, related, x, y) {
    if (related instanceof Node) {
        const next = annoHostOf(related);
        if (next && hostsMatch(next, host)) {
            return true;
        }
        return related instanceof Element && (host === related || host.contains(related));
    }
    const under = document.elementFromPoint(x, y);
    if (!(under instanceof Node)) {
        return false;
    }
    const next = annoHostOf(under);
    return !!next && hostsMatch(next, host);
}
function scheduleShow(host, pointerY) {
    showPointerY = pointerY;
    if (showHost && hostsMatch(showHost, host)) {
        showHost = host;
        return;
    }
    cancelShow();
    showHost = host;
    showTimer = window.setTimeout(() => {
        showTimer = null;
        const pending = showHost;
        const y = showPointerY;
        showHost = null;
        if (!pending || !pending.isConnected || !pointerOnHost(pending)) {
            return;
        }
        openFromHost(pending, y);
    }, SHOW_DELAY_MS);
}
function quickSame(host) {
    var _a, _b, _c;
    if (!session) {
        return false;
    }
    if (host === session.host) {
        return true;
    }
    if (session.cm) {
        try {
            const pos = session.cm.posAtDOM(host, 0);
            return pos >= session.ann.innerFrom && pos <= session.ann.innerTo;
        }
        catch (_d) {
            return false;
        }
    }
    const id = (_a = host.getAttribute("data-fh-id")) !== null && _a !== void 0 ? _a : "";
    if (id && session.ann.id && id === session.ann.id) {
        return true;
    }
    const comment = (_b = host.getAttribute("data-comment")) !== null && _b !== void 0 ? _b : "";
    return comment === session.ann.comment && ((_c = host.textContent) !== null && _c !== void 0 ? _c : "") === session.ann.inner;
}
function isSessionNode(node) {
    if (!session) {
        return false;
    }
    if (session.tip && (node === session.tip || session.tip.contains(node))) {
        return true;
    }
    if (session.bridge && (node === session.bridge || session.bridge.contains(node))) {
        return true;
    }
    for (const grip of session.grips) {
        if (node === grip || grip.contains(node)) {
            return true;
        }
    }
    const host = annoHostOf(node);
    return !!host && quickSame(host);
}
function pointerInTipBox() {
    if (!(session === null || session === void 0 ? void 0 : session.tip)) {
        return false;
    }
    const rect = session.tip.getBoundingClientRect();
    return lastX >= rect.left && lastX <= rect.right && lastY >= rect.top && lastY <= rect.bottom;
}
function viewContaining(app, el) {
    let found = null;
    app.workspace.iterateAllLeaves((leaf) => {
        if (found) {
            return;
        }
        const view = leaf.view;
        if (view instanceof ObsidianApi.MarkdownView && view.containerEl.contains(el)) {
            found = view;
        }
    });
    return found;
}
function cmOf(editor) {
    const cm = editor.cm;
    return cm !== null && cm !== void 0 ? cm : null;
}
function locate(data, view, host) {
    var _a, _b, _c, _d, _e, _f;
    const anns = findAnnotations(data);
    const id = (_a = host.getAttribute("data-fh-id")) !== null && _a !== void 0 ? _a : "";
    const sameId = id ? anns.filter((ann) => ann.id === id) : [];
    // 复制粘贴会带出相同 id，只有唯一一条时才按 id 命中
    if (sameId.length === 1) {
        return sameId[0];
    }
    const narrowed = sameId.length > 1 ? sameId : anns;
    if (view.getMode() === "source") {
        const cm = cmOf(view.editor);
        if (cm) {
            try {
                const pos = cm.posAtDOM(host, 0);
                const byPos = narrowed.find((ann) => pos >= ann.innerFrom && pos <= ann.innerTo);
                if (byPos) {
                    return byPos;
                }
            }
            catch (_g) {
                // 节点已经不在编辑器里
            }
        }
    }
    const comment = (_c = (_b = host.getAttribute("data-comment")) !== null && _b !== void 0 ? _b : host.getAttribute("title")) !== null && _c !== void 0 ? _c : "";
    const inner = (_d = host.textContent) !== null && _d !== void 0 ? _d : "";
    return ((_e = narrowed.find((ann) => ann.comment === comment && ann.inner === inner)) !== null && _e !== void 0 ? _e : (inner ? (_f = narrowed.find((ann) => ann.inner === inner)) !== null && _f !== void 0 ? _f : null : null));
}
function readNote(view) {
    return __awaiter(this, void 0, void 0, function* () {
        if (view.getMode() === "source") {
            try {
                return view.editor.getValue();
            }
            catch (_a) {
                return null;
            }
        }
        if (view.file) {
            try {
                return yield view.app.vault.cachedRead(view.file);
            }
            catch (_b) {
                return null;
            }
        }
        return null;
    });
}
function applyHoverEdit(view, ann, build) {
    return __awaiter(this, void 0, void 0, function* () {
        const resolve = (data) => resolveAnnotation(data, ann);
        if (view.getMode() === "source") {
            const fresh = resolve(view.editor.getValue());
            if (!fresh) {
                new ObsidianApi.Notice("找不到这条批注");
                return;
            }
            replaceSpan(view.editor, fresh, build(fresh));
            return;
        }
        const file = view.file;
        if (!file) {
            new ObsidianApi.Notice("当前笔记无法修改");
            return;
        }
        const data = yield view.app.vault.read(file);
        const fresh = resolve(data);
        if (!fresh) {
            new ObsidianApi.Notice("找不到这条批注");
            return;
        }
        const built = build(fresh);
        yield view.app.vault.modify(file, data.slice(0, fresh.from) + built + data.slice(fresh.to));
    });
}
function commentFromHost(host) {
    const data = host.getAttribute("data-comment");
    if (data && data.trim()) {
        host.removeAttribute("title");
        return;
    }
    const title = host.getAttribute("title");
    if (title && title.trim()) {
        host.setAttribute("data-comment", title);
        host.removeAttribute("title");
    }
}
function outsideBlocks(doc, ann) {
    const blocks = [];
    for (const [from, to] of fenceRanges$1(doc)) {
        if (to <= ann.from || from >= ann.to) {
            blocks.push([from, to]);
        }
    }
    for (const other of findAnnotations(doc)) {
        if (other.from === ann.from && other.to === ann.to) {
            continue;
        }
        if (other.to <= ann.from || other.from >= ann.to) {
            blocks.push([other.from, other.to]);
        }
    }
    return blocks;
}
function boxesBetween(view, from, to) {
    if (to <= from) {
        return [];
    }
    let start;
    let end;
    try {
        start = view.domAtPos(from, 1);
        end = view.domAtPos(to, -1);
    }
    catch (_a) {
        return [];
    }
    const range = document.createRange();
    try {
        range.setStart(start.node, start.offset);
        range.setEnd(end.node, end.offset);
    }
    catch (_b) {
        return [];
    }
    const boxes = [];
    for (const rect of Array.from(range.getClientRects())) {
        if (rect.width < 0.5 || rect.height < 0.5) {
            continue;
        }
        boxes.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
    return lineFragments(boxes);
}
function nearestBox(boxes, y) {
    let best = boxes[0];
    let bestDist = Infinity;
    for (const box of boxes) {
        const mid = (box.top + box.bottom) / 2;
        const dist = Math.abs(mid - y);
        if (dist < bestDist) {
            best = box;
            bestDist = dist;
        }
    }
    return best;
}
function boxesOfNodes(nodes) {
    const rects = [];
    for (const node of nodes) {
        pushRects(rects, node);
    }
    return lineFragments(rects);
}
function anchorBox() {
    if (!session) {
        return null;
    }
    // 阅读视图和 callout 渲染块里，按高亮文字自己的盒子定位，不用整块 callout 的外框
    const painted = boxesOfNodes(renderedAnnoNodes(session.ann, session.host));
    if (painted.length) {
        return nearestBox(painted, session.pointerY);
    }
    if (session.cm && !session.host.closest(".callout")) {
        const boxes = boxesBetween(session.cm, session.ann.innerFrom, session.ann.innerTo);
        if (boxes.length) {
            return nearestBox(boxes, session.pointerY);
        }
        const caret = session.cm.coordsAtPos(session.ann.innerFrom, 1);
        if (!caret) {
            return null;
        }
        return { left: caret.left, right: caret.right, top: caret.top, bottom: caret.bottom };
    }
    return null;
}
function placeTip(tip, box) {
    var _a;
    tip.style.visibility = "hidden";
    tip.style.display = "block";
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const pointerY = (_a = session === null || session === void 0 ? void 0 : session.pointerY) !== null && _a !== void 0 ? _a : box.top;
    const lineTop = Math.min(box.bottom, Math.max(box.top, pointerY));
    let top = lineTop - height - 8;
    let left = box.left;
    if (top < 8) {
        top = Math.min(box.bottom, lineTop) + 8;
    }
    if (left + width > window.innerWidth - 8) {
        left = window.innerWidth - width - 8;
    }
    if (left < 8) {
        left = 8;
    }
    if (top + height > window.innerHeight - 8) {
        top = Math.max(8, window.innerHeight - height - 8);
    }
    const coversPointer = lastX >= left && lastX <= left + width && lastY >= top && lastY <= top + height;
    if (coversPointer) {
        const below = lastY + 18;
        if (below + height <= window.innerHeight - 8) {
            top = below;
        }
        else {
            top = Math.max(8, lastY - height - 18);
        }
    }
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.style.visibility = "visible";
}
function placeBridge(bridge, box, tip) {
    const tipRect = tip.getBoundingClientRect();
    const above = tipRect.bottom <= box.top + 2;
    const below = tipRect.top >= box.bottom - 2;
    if (!above && !below) {
        bridge.style.display = "none";
        return;
    }
    const top = above ? tipRect.bottom - 10 : box.bottom - 10;
    const rawHeight = above ? box.top - tipRect.bottom + 20 : tipRect.top - box.bottom + 20;
    const height = Math.max(12, Math.min(40, rawHeight));
    const left = Math.min(tipRect.left, box.left);
    const right = Math.max(tipRect.right, box.right);
    bridge.style.display = "block";
    bridge.style.left = `${Math.round(left)}px`;
    bridge.style.top = `${Math.round(top)}px`;
    bridge.style.width = `${Math.max(24, Math.round(right - left))}px`;
    bridge.style.height = `${Math.round(height)}px`;
}
function caretBox(view, pos, side) {
    const caret = view.coordsAtPos(pos, side);
    if (!caret) {
        return null;
    }
    return { left: caret.left, right: caret.right, top: caret.top, bottom: caret.bottom };
}
function placeGripElement(el, box, edge) {
    if (!box) {
        el.style.display = "none";
        return;
    }
    const height = box.bottom - box.top;
    if (height < 1) {
        el.style.display = "none";
        return;
    }
    const line = 3;
    const boundary = edge === "start" ? box.left : Math.max(box.left, box.right);
    // 整条线贴着这一行的边缘，高度就是这一行，不向下一行延伸
    const x = edge === "start" ? boundary - line : boundary;
    el.style.display = "block";
    el.style.width = `${line}px`;
    el.style.height = `${Math.round(height)}px`;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(box.top)}px`;
}
function pushRects(rects, node) {
    for (const rect of Array.from(node.getClientRects())) {
        if (rect.width < 1 || rect.height < 1) {
            continue;
        }
        rects.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
}
/**
 * 量高亮色块自己的每一行。起点贴第一行左缘，终点贴最后一行右缘。
 * 换行后终点常常跑到起点左边，这不是测量失败，不能改用包住两行的外框。
 */
function highlightEdges(cm, ann, host) {
    const nodes = [];
    const seen = new Set();
    const add = (node) => {
        if (seen.has(node) || !node.isConnected || isAnnoBlock(node)) {
            return;
        }
        seen.add(node);
        nodes.push(node);
    };
    if (host.classList.contains("fh-anno")) {
        add(host);
    }
    for (const node of renderedAnnoNodes(ann, host)) {
        add(node);
    }
    const id = (ann.id || host.getAttribute("data-fh-id") || "").trim();
    if (id) {
        cm.contentDOM.querySelectorAll(".fh-anno").forEach((node) => {
            if (node.getAttribute("data-fh-id") !== id) {
                return;
            }
            add(node);
        });
    }
    const rects = [];
    for (const node of nodes) {
        pushRects(rects, node);
    }
    return gripEdges(rects);
}
function caretEdge(view, pos, edge) {
    const caret = caretBox(view, pos, edge === "start" ? 1 : -1);
    if (!caret) {
        return null;
    }
    const x = edge === "start" ? caret.left : Math.max(caret.left, caret.right);
    return { left: x, right: x, top: caret.top, bottom: caret.bottom };
}
function placeGrips() {
    var _a, _b;
    if (!session || session.grips.length < 2 || !session.cm || session.resize) {
        return;
    }
    const cm = session.cm;
    const ann = session.ann;
    const visual = highlightEdges(cm, ann, session.host);
    const endPos = ann.innerTo > ann.innerFrom ? ann.innerTo : ann.innerFrom;
    const start = (_a = visual === null || visual === void 0 ? void 0 : visual.start) !== null && _a !== void 0 ? _a : caretEdge(cm, ann.innerFrom, "start");
    const end = (_b = visual === null || visual === void 0 ? void 0 : visual.end) !== null && _b !== void 0 ? _b : caretEdge(cm, endPos, "end");
    placeGripElement(session.grips[0], start, "start");
    placeGripElement(session.grips[1], end, "end");
}
function placeAll() {
    if (!session || session.resize) {
        return;
    }
    placeGrips();
    if (!session.tip) {
        return;
    }
    const box = anchorBox();
    if (!box) {
        return;
    }
    placeTip(session.tip, box);
    if (session.bridge) {
        placeBridge(session.bridge, box, session.tip);
    }
}
function fitTextarea(input) {
    input.style.height = "0px";
    const next = Math.min(220, Math.max(52, input.scrollHeight));
    input.style.height = `${next}px`;
}
function paintSwatches(colors, s) {
    mountAnnoSwatchBar(colors, {
        palette: palette(),
        activeId: s.color,
        onSelect: (id) => {
            var _a, _b;
            if (!session) {
                return;
            }
            session.color = id;
            session.engaged = true;
            const text = (_b = (_a = session.textarea) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : session.ann.comment;
            session.dirty = id !== session.ann.color || text.trim() !== session.ann.comment;
            if (session.tip) {
                session.tip.dataset.color = id;
            }
        },
        onChange: (next) => commitPalette(next),
        onPicker: onPalettePicker,
    });
}
function buildTip(s) {
    const tip = document.body.createDiv({ cls: "fh-anno-tip" });
    tip.style.visibility = "hidden";
    tip.dataset.color = s.color;
    const label = tip.createDiv({ cls: "fh-anno-tip-label", text: "批注" });
    label.title = "在外面点一下，或按 Esc 收起";
    const colors = tip.createDiv({ cls: "fh-anno-colors" });
    paintSwatches(colors, s);
    const input = tip.createEl("textarea", {
        cls: "fh-anno-tip-input",
        attr: { rows: "2", placeholder: "写注释，可留空", title: "Enter 保存，Shift+Enter 换行" },
    });
    input.value = s.ann.comment;
    input.addEventListener("input", () => {
        if (!session) {
            return;
        }
        session.engaged = true;
        session.dirty = input.value.trim() !== session.ann.comment || session.color !== session.ann.color;
        fitTextarea(input);
    });
    input.addEventListener("pointerdown", () => {
        if (session) {
            session.engaged = true;
            cancelHide();
        }
        window.setTimeout(() => input.focus(), 0);
    });
    onAnnoEnterSave(input, () => void finishSession("save"));
    tip.addEventListener("pointerdown", (ev) => {
        if (session) {
            session.engaged = true;
            cancelHide();
        }
        ev.stopPropagation();
    });
    tip.addEventListener("focusin", () => {
        if (!session) {
            return;
        }
        session.engaged = true;
        cancelHide();
    });
    const actions = tip.createDiv({ cls: "fh-anno-tip-actions" });
    const saveBtn = actions.createEl("button", {
        text: "保存",
        cls: "fh-anno-tip-btn mod-cta",
        attr: { type: "button", title: "Enter" },
    });
    const removeBtn = actions.createEl("button", { text: "移除", cls: "fh-anno-tip-btn", attr: { type: "button" } });
    saveBtn.addEventListener("click", () => void finishSession("save"));
    removeBtn.addEventListener("click", () => void finishSession("remove"));
    s.tip = tip;
    s.textarea = input;
    s.bridge = document.body.createDiv({ cls: "fh-anno-bridge" });
    fitTextarea(input);
}
function buildGrips(s) {
    const start = document.body.createDiv({
        cls: "fh-anno-grip",
        attr: { "data-edge": "start", "aria-label": "拖动调整高亮起点" },
    });
    const end = document.body.createDiv({
        cls: "fh-anno-grip",
        attr: { "data-edge": "end", "aria-label": "拖动调整高亮终点" },
    });
    start.addEventListener("pointerdown", (ev) => beginResize(ev, "start"));
    end.addEventListener("pointerdown", (ev) => beginResize(ev, "end"));
    s.grips = [start, end];
}
function sameHit(hit) {
    if (!session) {
        return false;
    }
    if (session.ann.id && hit.ann.id === session.ann.id) {
        const copies = findAnnotations(hit.doc).filter((item) => item.id === session.ann.id);
        const fresh = resolveAnnotation(hit.doc, session.ann);
        if (copies.length === 1 && fresh) {
            return fresh.from === hit.ann.from && fresh.to === hit.ann.to;
        }
        if (fresh && fresh.from === hit.ann.from && fresh.to === hit.ann.to) {
            return true;
        }
    }
    return hit.ann.from === session.ann.from && hit.ann.to === session.ann.to;
}
function adopt(hit, host, pointerY) {
    var _a;
    if (session && sameHit(hit)) {
        const moved = session.ann.from !== hit.ann.from || session.ann.to !== hit.ann.to || session.ann.inner !== hit.ann.inner;
        session.ann = hit.ann;
        session.doc = hit.doc;
        session.host = host;
        session.md = hit.md;
        session.cm = (_a = hit.cm) !== null && _a !== void 0 ? _a : session.cm;
        if (!session.engaged && !session.dirty) {
            session.pointerY = pointerY;
        }
        cancelHide();
        if (moved) {
            placeAll();
        }
        if (session.cm && session.md.getMode() === "source" && session.grips.length === 0) {
            buildGrips(session);
            placeGrips();
        }
        return;
    }
    if ((session === null || session === void 0 ? void 0 : session.engaged) || (session === null || session === void 0 ? void 0 : session.dirty) || (session === null || session === void 0 ? void 0 : session.resize)) {
        return;
    }
    closeSession();
    const next = {
        host,
        md: hit.md,
        cm: hit.cm,
        ann: hit.ann,
        doc: hit.doc,
        pointerY,
        tip: null,
        bridge: null,
        textarea: null,
        grips: [],
        previews: [],
        color: hit.ann.color,
        engaged: false,
        dirty: false,
        applying: false,
        hideTimer: null,
        resize: null,
    };
    session = next;
    buildTip(next);
    if (hit.cm && hit.md.getMode() === "source") {
        buildGrips(next);
    }
    placeAll();
}
function editorMarkdownView(app, editor) {
    const cm = cmOf(editor);
    let found = null;
    app.workspace.iterateAllLeaves((leaf) => {
        if (found) {
            return;
        }
        const view = leaf.view;
        if (!(view instanceof ObsidianApi.MarkdownView)) {
            return;
        }
        if (view.editor === editor || (cm !== null && cmOf(view.editor) === cm)) {
            found = view;
        }
    });
    if (found) {
        return found;
    }
    const active = app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
    if (!active || active.getMode() !== "source") {
        return null;
    }
    if (active.editor === editor || (cm !== null && cmOf(active.editor) === cm)) {
        return active;
    }
    return null;
}
function hostForAnnotation(cm, ann) {
    const id = ann.id.trim();
    if (!id) {
        return null;
    }
    const nodes = cm.contentDOM.querySelectorAll(".fh-anno");
    for (const node of Array.from(nodes)) {
        if (node.getAttribute("data-fh-id") === id) {
            return node;
        }
    }
    return null;
}
function focusAnnoInput(input) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== input) {
        active.blur();
    }
    input.focus();
    const end = input.value.length;
    try {
        input.setSelectionRange(end, end);
    }
    catch (_a) {
        // 输入框还没排好版时，选区可能设不上
    }
}
/** 编辑器会在命令结束后把焦点抢回去，短时间内拉回批注框，中文输入法才能打在注释里 */
function holdAnnoFocus(input, token) {
    const until = Date.now() + 420;
    const pull = () => {
        var _a;
        if (Date.now() > until || token !== commentOpenToken || !session || session.textarea !== input) {
            return;
        }
        if (document.activeElement === input) {
            return;
        }
        const active = document.activeElement;
        if (active instanceof Node && ((_a = session.tip) === null || _a === void 0 ? void 0 : _a.contains(active))) {
            return;
        }
        focusAnnoInput(input);
    };
    pull();
    window.requestAnimationFrame(pull);
    window.setTimeout(pull, 30);
    window.setTimeout(pull, 80);
    window.setTimeout(pull, 160);
    window.setTimeout(pull, 280);
    window.setTimeout(pull, 400);
}
function mountCommentEditor(app, editor, id) {
    var _a;
    const md = editorMarkdownView(app, editor);
    const cm = (_a = cmOf(editor)) !== null && _a !== void 0 ? _a : (md ? cmOf(md.editor) : null);
    if (!md || !cm) {
        return false;
    }
    let doc = "";
    try {
        doc = md.editor.getValue();
    }
    catch (_b) {
        return false;
    }
    const ann = findAnnotations(doc).find((item) => item.id === id);
    if (!ann) {
        return false;
    }
    const host = hostForAnnotation(cm, ann);
    if (!host) {
        return false;
    }
    const rect = host.getBoundingClientRect();
    if (rect.width < 1 && rect.height < 1) {
        return false;
    }
    if (session && session.ann.id !== id) {
        closeSession();
    }
    if (!session || session.ann.id !== id) {
        const next = {
            host,
            md,
            cm,
            ann,
            doc,
            pointerY: rect.top + Math.min(12, rect.height / 2),
            tip: null,
            bridge: null,
            textarea: null,
            grips: [],
            previews: [],
            color: ann.color,
            engaged: true,
            dirty: false,
            applying: false,
            hideTimer: null,
            resize: null,
        };
        session = next;
        buildTip(next);
        if (md.getMode() === "source") {
            buildGrips(next);
        }
    }
    else {
        session.host = host;
        session.md = md;
        session.cm = cm;
        session.ann = ann;
        session.doc = doc;
        session.engaged = true;
        if (!session.tip) {
            buildTip(session);
        }
        if (md.getMode() === "source" && session.grips.length === 0) {
            buildGrips(session);
        }
    }
    placeAll();
    const tip = session === null || session === void 0 ? void 0 : session.tip;
    const input = session === null || session === void 0 ? void 0 : session.textarea;
    if (!tip || !input || tip.style.visibility !== "visible") {
        return false;
    }
    holdAnnoFocus(input, commentOpenToken);
    return true;
}
function openCommentAfterHighlight(app, editor, id, tries = 8) {
    cancelShow();
    const token = ++commentOpenToken;
    const attempt = (left) => {
        if (token !== commentOpenToken) {
            return;
        }
        if (mountCommentEditor(app, editor, id)) {
            return;
        }
        if (left > 0) {
            window.setTimeout(() => attempt(left - 1), 32);
            return;
        }
        if ((session === null || session === void 0 ? void 0 : session.ann.id) === id && session.tip && session.textarea) {
            session.tip.style.visibility = "visible";
            if (!session.tip.style.left) {
                session.tip.style.left = "24px";
                session.tip.style.top = "24px";
            }
            holdAnnoFocus(session.textarea, token);
            return;
        }
        void editCommentById(app, editor, id);
    };
    attempt(tries);
}
/** 悬浮框没挂上时仍打开输入窗口，避免高亮之后没法写注释 */
function editCommentById(app, editor, id) {
    return __awaiter(this, void 0, void 0, function* () {
        let doc = "";
        try {
            doc = editor.getValue();
        }
        catch (_a) {
            return;
        }
        const ann = findAnnotations(doc).find((item) => item.id === id);
        if (!ann || ((session === null || session === void 0 ? void 0 : session.ann.id) === id && session.textarea)) {
            return;
        }
        if (session) {
            closeSession();
        }
        yield editAnnotation(app, editor, ann);
    });
}
function openFromHost(host, pointerY) {
    var _a;
    const app = hoverApp;
    if (!app) {
        return;
    }
    const md = viewContaining(app, host);
    if (!md) {
        return;
    }
    commentFromHost(host);
    if (md.getMode() === "source") {
        hoverToken++;
        let doc;
        try {
            doc = md.editor.getValue();
        }
        catch (_b) {
            return;
        }
        const ann = locate(doc, md, host);
        if (!ann) {
            return;
        }
        const cm = (_a = view.EditorView.findFromDOM(host)) !== null && _a !== void 0 ? _a : cmOf(md.editor);
        adopt({ md, cm, ann, doc }, host, pointerY);
        return;
    }
    const token = ++hoverToken;
    void readNote(md).then((data) => {
        if (token !== hoverToken || data === null) {
            return;
        }
        if (!host.isConnected || !host.matches(":hover")) {
            return;
        }
        const ann = locate(data, md, host);
        if (!ann) {
            return;
        }
        adopt({ md, cm: null, ann, doc: data }, host, pointerY);
    });
}
function paintBoxes(cm, from, to, kind, color) {
    if (!session) {
        return;
    }
    for (const box of boxesBetween(cm, from, to)) {
        const el = document.body.createDiv({ cls: `fh-anno-preview is-${kind}` });
        el.dataset.color = color;
        el.style.left = `${box.left}px`;
        el.style.top = `${box.top}px`;
        el.style.width = `${Math.max(2, box.right - box.left)}px`;
        el.style.height = `${Math.max(2, box.bottom - box.top)}px`;
        session.previews.push(el);
    }
}
function paintDrag() {
    if (!(session === null || session === void 0 ? void 0 : session.resize) || !session.cm) {
        return;
    }
    const drag = session.resize;
    const cm = session.cm;
    clearPreviews();
    const parts = previewSegments(drag.ann, drag.ns, drag.ne);
    for (const [from, to] of parts.add) {
        paintBoxes(cm, from, to, "add", drag.ann.color);
    }
    for (const [from, to] of parts.cut) {
        paintBoxes(cm, from, to, "cut", drag.ann.color);
    }
}
function beginResize(ev, edge) {
    if (!(session === null || session === void 0 ? void 0 : session.cm) || session.resize) {
        return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    const cm = session.cm;
    const doc = cm.state.doc.toString();
    const fresh = resolveAnnotation(doc, session.ann);
    if (!fresh) {
        new ObsidianApi.Notice("找不到这条批注");
        return;
    }
    session.ann = fresh;
    session.doc = doc;
    const limits = limitsFromBlocks(doc, fresh, outsideBlocks(doc, fresh));
    const originNs = fresh.from;
    const originNe = fresh.from + (fresh.innerTo - fresh.innerFrom);
    session.resize = {
        ann: fresh,
        doc,
        edge,
        ns: originNs,
        ne: originNe,
        originNs,
        originNe,
        minNs: Math.min(limits.minNs, originNs),
        maxNe: Math.max(limits.maxNe, originNe),
        stops: [],
        stopsKey: "",
    };
    dragMoved = false;
    session.engaged = true;
    for (const grip of session.grips) {
        // 把手是 fixed 层，挡着指针时 caret 命中的是把手而不是正文
        grip.style.pointerEvents = "none";
    }
    const grip = ev.currentTarget;
    if (grip instanceof HTMLElement) {
        grip.classList.add("is-dragging");
        try {
            grip.setPointerCapture(ev.pointerId);
        }
        catch (_a) {
            // 捕获失败时仍靠 window 上的 pointerup
        }
    }
    document.body.classList.add("fh-anno-resizing");
    if (session.tip) {
        session.tip.style.visibility = "hidden";
    }
    if (session.bridge) {
        session.bridge.style.display = "none";
    }
}
function reattachHost() {
    if (!(session === null || session === void 0 ? void 0 : session.cm)) {
        return;
    }
    const pos = session.ann.innerFrom < session.ann.innerTo ? session.ann.innerFrom : session.ann.from;
    let dom;
    try {
        dom = session.cm.domAtPos(pos, 1);
    }
    catch (_a) {
        return;
    }
    const base = dom.node instanceof Element ? dom.node : dom.node.parentElement;
    const host = base === null || base === void 0 ? void 0 : base.closest(".fh-anno");
    if (host instanceof HTMLElement) {
        session.host = host;
    }
}
function endResize(commit) {
    var _a, _b, _c;
    // 第二步：松开后才按光标记下的范围改高亮文本
    const drag = session === null || session === void 0 ? void 0 : session.resize;
    if (!drag || !session) {
        return;
    }
    session.resize = null;
    clearPreviews();
    document.body.classList.remove("fh-anno-resizing");
    for (const grip of session.grips) {
        grip.classList.remove("is-dragging");
        grip.style.pointerEvents = "";
    }
    const showTip = () => {
        if (session === null || session === void 0 ? void 0 : session.tip) {
            session.tip.style.visibility = "visible";
        }
        placeAll();
    };
    const changed = drag.ns !== drag.originNs || drag.ne !== drag.originNe;
    if (!commit || !changed || !session.cm) {
        showTip();
        return;
    }
    const cm = session.cm;
    const md = session.md;
    const doc = cm.state.doc.toString();
    if (doc !== drag.doc) {
        new ObsidianApi.Notice("笔记已变化，请重试");
        showTip();
        return;
    }
    const fresh = resolveAnnotation(doc, drag.ann);
    if (!fresh) {
        new ObsidianApi.Notice("找不到这条批注");
        closeSession();
        return;
    }
    let ns = snapUnwrappedIndex(doc, fresh, drag.ns, "start");
    let ne = snapUnwrappedIndex(doc, fresh, drag.ne, "end");
    if (ne <= ns) {
        showTip();
        return;
    }
    ns = clampNum(ns, drag.minNs, ne - 1);
    ne = clampNum(ne, ns + 1, drag.maxNe);
    const edit = resizeReplacement(doc, fresh, ns, ne);
    if (!edit || (edit.before === "" && edit.after === "" && edit.inner === fresh.inner)) {
        showTip();
        return;
    }
    if (/<\/?span\b/i.test(edit.before + edit.inner + edit.after)) {
        new ObsidianApi.Notice("这里不能扩展高亮");
        showTip();
        return;
    }
    const comment = (_b = (_a = session.textarea) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : fresh.comment;
    const color = session.color;
    const id = fresh.id || createId(doc);
    const built = buildAnnotation(edit.inner, color, comment, id);
    const next = edit.before + built + edit.after;
    session.applying = true;
    try {
        md.editor.replaceRange(next, offsetToPos(doc, edit.from), offsetToPos(doc, edit.to));
    }
    finally {
        session.applying = false;
    }
    const after = md.editor.getValue();
    if (after === doc) {
        showTip();
        return;
    }
    session.dirty = false;
    const updated = (_c = findAnnotations(after)
        .filter((item) => item.id === id && item.inner === edit.inner)
        .sort((a, b) => Math.abs(a.from - fresh.from) - Math.abs(b.from - fresh.from))[0]) !== null && _c !== void 0 ? _c : null;
    if (updated && session) {
        session.ann = updated;
        session.doc = after;
        session.color = updated.color;
        if (session.textarea) {
            session.textarea.value = updated.comment;
        }
        if (session.tip) {
            session.tip.dataset.color = updated.color;
        }
    }
    window.requestAnimationFrame(() => {
        if (!session) {
            return;
        }
        reattachHost();
        showTip();
    });
}
function finishSession(mode) {
    var _a, _b;
    return __awaiter(this, void 0, void 0, function* () {
        const current = session;
        if (!current || saving) {
            return;
        }
        commentOpenToken++;
        const ann = current.ann;
        const md = current.md;
        const color = current.color;
        const idDoc = current.doc;
        const comment = (_b = (_a = current.textarea) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : ann.comment;
        const changed = comment.trim() !== ann.comment || color !== ann.color;
        if (mode !== "remove" && !changed) {
            closeSession();
            return;
        }
        closeSession();
        saving = true;
        try {
            if (mode === "remove") {
                yield applyHoverEdit(md, ann, (fresh) => fresh.inner);
                return;
            }
            yield applyHoverEdit(md, ann, (fresh) => buildAnnotation(fresh.inner, color, comment, fresh.id || createId(idDoc)));
        }
        finally {
            saving = false;
        }
    });
}
function onMouseOver(evt) {
    lastX = evt.clientX;
    lastY = evt.clientY;
    const target = evt.target;
    if (!(target instanceof Node) || (session === null || session === void 0 ? void 0 : session.resize)) {
        return;
    }
    if ((session === null || session === void 0 ? void 0 : session.tip) && (target === session.tip || session.tip.contains(target))) {
        cancelHide();
        if (pointerInTipBox()) {
            session.engaged = true;
        }
        return;
    }
    if ((session === null || session === void 0 ? void 0 : session.bridge) && (target === session.bridge || session.bridge.contains(target))) {
        cancelHide();
        return;
    }
    if (session && session.grips.some((grip) => grip === target || grip.contains(target))) {
        cancelHide();
        return;
    }
    const host = annoHostOf(target);
    if (!host) {
        return;
    }
    commentFromHost(host);
    if (session && quickSame(host)) {
        session.host = host;
        cancelShow();
        cancelHide();
        return;
    }
    if ((session === null || session === void 0 ? void 0 : session.engaged) || (session === null || session === void 0 ? void 0 : session.dirty) || (session === null || session === void 0 ? void 0 : session.resize)) {
        return;
    }
    if (session) {
        closeSession();
    }
    scheduleShow(host, evt.clientY);
}
function onMouseOut(evt) {
    lastX = evt.clientX;
    lastY = evt.clientY;
    const target = evt.target;
    if (!(target instanceof Node)) {
        return;
    }
    if (showHost) {
        const from = annoHostOf(target);
        if (from && hostsMatch(from, showHost) && !pointerStillOnHost(showHost, evt.relatedTarget, evt.clientX, evt.clientY)) {
            cancelShow();
        }
    }
    if (!session || session.resize) {
        return;
    }
    if (!isSessionNode(target)) {
        return;
    }
    const related = evt.relatedTarget;
    if (related instanceof Node && isSessionNode(related)) {
        return;
    }
    if (related == null) {
        const under = document.elementFromPoint(evt.clientX, evt.clientY);
        if (under && isSessionNode(under)) {
            return;
        }
    }
    if (keepOpen()) {
        return;
    }
    scheduleHide();
}
function onPointerDown(ev) {
    if (!session || session.resize) {
        return;
    }
    const target = ev.target;
    if (!(target instanceof Node)) {
        return;
    }
    if (session.tip && session.tip.contains(target)) {
        session.engaged = true;
        cancelHide();
        return;
    }
    if (blockOutsideClose()) {
        return;
    }
    if (session.grips.some((grip) => grip.contains(target))) {
        return;
    }
    if (session.bridge && session.bridge.contains(target)) {
        return;
    }
    if (session.engaged || session.dirty) {
        void finishSession("save-if-dirty");
        return;
    }
    commentOpenToken++;
    closeSession();
}
function onKeyDown(ev) {
    // 带修饰键的快捷键可能马上清掉预览选区，先把 callout 里的选区记下来
    if (ev.ctrlKey || ev.metaKey || ev.altKey) {
        noteCalloutDomSelection();
    }
    else if (!ev.shiftKey && ev.key !== "Shift" && ev.key !== "Control" && ev.key !== "Alt" && ev.key !== "Meta") {
        clearCalloutSelectionCache();
    }
    if (ev.key !== "Escape" || (!session && !showHost)) {
        return;
    }
    if (palettePickerOpen > 0) {
        return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    commentOpenToken++;
    closeSession();
}
function rectOnRow(rect, y) {
    return y >= rect.top - 8 && y <= rect.bottom + 8;
}
function lineHoldsPointer(line, y) {
    const box = line.getBoundingClientRect();
    return y >= box.top - 12 && y <= box.bottom + 12;
}
function lineUnderPointer(view, x, y) {
    const stack = document.elementsFromPoint(x, y);
    for (const el of stack) {
        if (!(el instanceof Element) || !view.dom.contains(el)) {
            continue;
        }
        const line = el.closest(".cm-line");
        if (line instanceof HTMLElement && view.contentDOM.contains(line) && lineHoldsPointer(line, y)) {
            return line;
        }
    }
    const rough = view.posAtCoords({ x, y }, false);
    if (rough == null) {
        return null;
    }
    try {
        const dom = view.domAtPos(rough, 1);
        const base = dom.node instanceof Element ? dom.node : dom.node.parentElement;
        const line = base === null || base === void 0 ? void 0 : base.closest(".cm-line");
        if (line instanceof HTMLElement && view.contentDOM.contains(line) && lineHoldsPointer(line, y)) {
            return line;
        }
    }
    catch (_a) {
        return null;
    }
    return null;
}
/**
 * 高亮里面的字按「第几个可见字」对回正文，包含换行后拆开的同一段高亮。
 * 文档偏移在藏掉的标签上没有字形，向里收会一直停在原来的边上。
 */
function posInHighlight(ann, text, offset) {
    var _a, _b, _c, _d, _e;
    const host = (_a = text.parentElement) === null || _a === void 0 ? void 0 : _a.closest(".fh-anno");
    if (!(host instanceof HTMLElement)) {
        return null;
    }
    const id = (_b = host.getAttribute("data-fh-id")) !== null && _b !== void 0 ? _b : "";
    if (ann.id && id && id !== ann.id) {
        return null;
    }
    const root = (_c = host.closest(".cm-content")) !== null && _c !== void 0 ? _c : host;
    const hosts = ann.id && id === ann.id
        ? Array.from(root.querySelectorAll(`.fh-anno[data-fh-id="${id}"]`))
        : [host];
    let index = 0;
    let prevLine = null;
    for (const el of hosts) {
        const line = el.closest(".cm-line");
        if (prevLine && line && line !== prevLine) {
            index += 1;
        }
        if (line) {
            prevLine = line;
        }
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let current = walker.nextNode();
        while (current) {
            if (current === text) {
                const at = ann.innerFrom + index + Math.max(0, Math.min(offset, text.data.length));
                return Math.max(ann.innerFrom, Math.min(ann.innerTo, at));
            }
            index += (_e = (_d = current.textContent) === null || _d === void 0 ? void 0 : _d.length) !== null && _e !== void 0 ? _e : 0;
            current = walker.nextNode();
        }
    }
    return null;
}
function docPosOf(view, ann, text, offset) {
    const inside = posInHighlight(ann, text, offset);
    if (inside != null) {
        return inside;
    }
    try {
        return view.posAtDOM(text, offset);
    }
    catch (_a) {
        return null;
    }
}
function pushStop(stops, pos, x, top, bottom) {
    const prev = stops[stops.length - 1];
    if (prev && Math.abs(prev.x - x) < 0.5) {
        return;
    }
    stops.push({ pos, x, top, bottom });
}
/** 这一视觉行上每个可见字的左缘。高亮内部的字也算，这样向里收才有落点。 */
function stopsOnLine(view, ann, lineEl, y) {
    const stops = [];
    const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
        if (!(node instanceof Text) || node.data.length === 0) {
            node = walker.nextNode();
            continue;
        }
        const text = node;
        let last = null;
        for (let i = 0; i < text.data.length; i++) {
            const range = document.createRange();
            try {
                range.setStart(text, i);
                range.setEnd(text, i + 1);
            }
            catch (_a) {
                continue;
            }
            let rect = null;
            for (const item of Array.from(range.getClientRects())) {
                if (item.width < 0.4 || item.height < 1) {
                    continue;
                }
                rect = item;
                break;
            }
            if (!rect || !rectOnRow(rect, y)) {
                continue;
            }
            const pos = docPosOf(view, ann, text, i);
            if (pos == null) {
                continue;
            }
            pushStop(stops, pos, rect.left, rect.top, rect.bottom);
            const after = docPosOf(view, ann, text, i + 1);
            if (after != null) {
                last = { pos: after, right: rect.right, top: rect.top, bottom: rect.bottom };
            }
        }
        if (last) {
            pushStop(stops, last.pos, last.right, last.top, last.bottom);
        }
        node = walker.nextNode();
    }
    return stops;
}
function closestStop(stops, x) {
    let best = null;
    let bestDx = Infinity;
    for (const stop of stops) {
        const dx = Math.abs(stop.x - x);
        if (dx < bestDx) {
            best = stop;
            bestDx = dx;
        }
    }
    return best;
}
/**
 * 第一步：拖动只移动光标，逐字落在可见文字上，并记住范围。
 * 高亮文本要等松开后再改。
 */
function trackDragCursor() {
    const drag = session === null || session === void 0 ? void 0 : session.resize;
    const cm = session === null || session === void 0 ? void 0 : session.cm;
    if (!drag || !cm || !session || session.grips.length < 2) {
        return;
    }
    const onCachedRow = drag.stops.length > 0 &&
        drag.stops.some((stop) => lastY >= stop.top - 8 && lastY <= stop.bottom + 8);
    if (!onCachedRow) {
        const line = lineUnderPointer(cm, lastX, lastY);
        const stops = line ? stopsOnLine(cm, drag.ann, line, lastY) : [];
        if (!stops.length) {
            return;
        }
        drag.stops = stops;
        drag.stopsKey = "row";
    }
    const hit = closestStop(drag.stops, lastX);
    if (!hit) {
        return;
    }
    const next = snapUnwrappedIndex(drag.doc, drag.ann, unwrapPos(drag.ann, hit.pos), drag.edge);
    if (drag.edge === "start") {
        drag.ns = clampNum(next, drag.minNs, drag.ne - 1);
    }
    else {
        drag.ne = clampNum(next, drag.ns + 1, drag.maxNe);
    }
    paintDrag();
    const grip = session.grips[drag.edge === "start" ? 0 : 1];
    placeGripElement(grip, { left: hit.x, right: hit.x, top: hit.top, bottom: hit.bottom }, drag.edge);
}
function onPointerMove(ev) {
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (!(session === null || session === void 0 ? void 0 : session.resize) || !session.cm) {
        return;
    }
    dragMoved = true;
    if (dragFrame) {
        return;
    }
    dragFrame = window.requestAnimationFrame(() => {
        dragFrame = 0;
        trackDragCursor();
    });
}
function onPointerUp() {
    if (!(session === null || session === void 0 ? void 0 : session.resize)) {
        return;
    }
    cancelDragFrame();
    if (dragMoved) {
        trackDragCursor();
    }
    dragMoved = false;
    endResize(true);
}
function onPointerCancel() {
    if (!(session === null || session === void 0 ? void 0 : session.resize)) {
        return;
    }
    cancelDragFrame();
    dragMoved = false;
    endResize(false);
}
function onScroll(ev) {
    var _a;
    if (!session) {
        return;
    }
    const target = ev.target;
    if (target instanceof Node && ((_a = session.tip) === null || _a === void 0 ? void 0 : _a.contains(target))) {
        return;
    }
    if (session.resize) {
        return;
    }
    placeAll();
}
function onWindowResize() {
    if (!session || session.resize) {
        return;
    }
    placeAll();
}
noteAnnotationDocChanged = (view) => {
    if (!session || session.cm !== view) {
        return;
    }
    const doc = view.state.doc.toString();
    const fresh = resolveAnnotation(doc, session.ann);
    if (session.applying) {
        if (fresh) {
            session.ann = fresh;
            session.doc = doc;
        }
        return;
    }
    if (session.resize) {
        cancelDragFrame();
        dragMoved = false;
        session.resize = null;
        clearPreviews();
        document.body.classList.remove("fh-anno-resizing");
        for (const grip of session.grips) {
            grip.classList.remove("is-dragging");
            grip.style.pointerEvents = "";
        }
    }
    if (!fresh) {
        closeSession();
        return;
    }
    session.ann = fresh;
    session.doc = doc;
    if (placeRaf) {
        return;
    }
    placeRaf = window.requestAnimationFrame(() => {
        placeRaf = 0;
        if (!session || session.resize) {
            return;
        }
        placeAll();
    });
};
function renderedCalloutTarget(target) {
    if (!(target instanceof Node)) {
        return null;
    }
    const el = target instanceof Element ? target : target.parentElement;
    if (!el ||
        el.closest("a, .fh-anno-tip, .fh-anno-modal, .edit-block-button, .callout-fold, button, input, textarea, select")) {
        return null;
    }
    const callout = el.closest(".callout");
    if (!(callout instanceof HTMLElement) || !callout.getAttribute("data-callout")) {
        return null;
    }
    if (!callout.closest(".markdown-source-view")) {
        return null;
    }
    if (callout.closest(".internal-embed, .markdown-embed, .popover, .hover-popover")) {
        return null;
    }
    return callout;
}
/** 右键时记下点中的那一块，菜单才能勾上当前 Callout，而不是光标碰巧停着的那一块。 */
function rememberRenderedCalloutMenu(ev) {
    const callout = renderedCalloutTarget(ev.target);
    if (callout) {
        const cm = view.EditorView.findFromDOM(callout);
        if (!cm) {
            clearCalloutMenuHint();
            return;
        }
        try {
            const pos = cm.posAtDOM(callout, 0);
            const line = cm.state.doc.lineAt(pos).number - 1;
            rememberCalloutMenuHint(line, callout.getAttribute("data-callout") || "");
        }
        catch (_a) {
            clearCalloutMenuHint();
        }
        return;
    }
    const el = ev.target instanceof Element ? ev.target : null;
    const lineEl = el === null || el === void 0 ? void 0 : el.closest(".cm-line");
    if (!(lineEl instanceof HTMLElement) || !lineEl.closest(".markdown-source-view")) {
        clearCalloutMenuHint();
        return;
    }
    if (lineEl.closest(".internal-embed, .markdown-embed, .popover, .hover-popover")) {
        clearCalloutMenuHint();
        return;
    }
    const cm = view.EditorView.findFromDOM(lineEl);
    if (!cm) {
        clearCalloutMenuHint();
        return;
    }
    try {
        const pos = cm.posAtDOM(lineEl, 0);
        rememberCalloutMenuHint(cm.state.doc.lineAt(pos).number - 1, "");
    }
    catch (_b) {
        clearCalloutMenuHint();
    }
}
/**
 * 单击、双击渲染中的 callout 只用来选文字，不把光标放进区块。
 * 事件不到编辑器，实时预览就不会切回编辑；浏览器自己的选词仍然保留。
 */
function keepRenderedCallout(ev) {
    var _a;
    if (ev.button !== 0) {
        return;
    }
    const callout = renderedCalloutTarget(ev.target);
    if (!callout) {
        return;
    }
    const cm = view.EditorView.findFromDOM(callout);
    const previous = (_a = cm === null || cm === void 0 ? void 0 : cm.state.selection) !== null && _a !== void 0 ? _a : null;
    ev.stopPropagation();
    if (!cm || !previous) {
        return;
    }
    window.setTimeout(() => restoreCursorIfEnteredCallout(cm, previous), 0);
}
function restoreCursorIfEnteredCallout(cm, previous) {
    let doc = "";
    try {
        doc = cm.state.doc.toString();
    }
    catch (_a) {
        return;
    }
    const head = cm.state.selection.main.head;
    if (offsetOutsideCallout(doc, head) == null) {
        return;
    }
    const prevHead = Math.min(previous.main.head, doc.length);
    if (offsetOutsideCallout(doc, prevHead) == null) {
        cm.dispatch({ selection: previous, userEvent: "select" });
        return;
    }
    const outside = offsetOutsideCallout(doc, head);
    if (outside == null) {
        return;
    }
    cm.dispatch({
        selection: state.EditorSelection.cursor(outside),
        userEvent: "select",
    });
}
function installAnnotationHover(plugin) {
    hoverApp = plugin.app;
    plugin.registerDomEvent(document, "mouseover", onMouseOver);
    plugin.registerDomEvent(document, "mouseout", onMouseOut);
    plugin.registerDomEvent(document, "pointerdown", onPointerDown);
    plugin.registerDomEvent(document, "keydown", onKeyDown, true);
    plugin.registerDomEvent(document, "selectionchange", () => noteCalloutDomSelection());
    plugin.registerDomEvent(document, "pointerdown", () => clearCalloutSelectionCache(), true);
    plugin.registerDomEvent(document, "contextmenu", rememberRenderedCalloutMenu, true);
    plugin.registerDomEvent(document, "pointerdown", keepRenderedCallout, true);
    plugin.registerDomEvent(document, "mousedown", keepRenderedCallout, true);
    plugin.registerDomEvent(document, "click", keepRenderedCallout, true);
    plugin.registerDomEvent(document, "dblclick", keepRenderedCallout, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    plugin.register(() => {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onWindowResize);
        window.removeEventListener("pointermove", onPointerMove, true);
        window.removeEventListener("pointerup", onPointerUp, true);
        window.removeEventListener("pointercancel", onPointerCancel, true);
        closeSession();
    });
}

class LanguageInputModal extends ObsidianApi.Modal {
    constructor(app) {
        super(app);
        this.settled = false;
        this.resolve = () => undefined;
    }
    openAndGetValue() {
        return new Promise((resolve) => {
            this.resolve = resolve;
            this.open();
        });
    }
    onOpen() {
        const { contentEl, titleEl } = this;
        titleEl.setText("添加代码语言");
        contentEl.createEl("p", { text: "例如：java、python、typescript" });
        const input = contentEl.createEl("input", {
            type: "text",
            cls: "format-hotkeys-lang-input",
        });
        input.placeholder = "java";
        input.focus();
        const row = contentEl.createDiv({ cls: "format-hotkeys-lang-actions" });
        row.createEl("button", { text: "确定", cls: "mod-cta" }).addEventListener("click", () => {
            this.closeWith(input.value.trim());
        });
        row.createEl("button", { text: "取消" }).addEventListener("click", () => {
            this.closeWith(null);
        });
        input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") {
                this.closeWith(input.value.trim());
            }
            if (ev.key === "Escape") {
                this.closeWith(null);
            }
        });
    }
    closeWith(value) {
        if (this.settled)
            return;
        this.settled = true;
        this.resolve(value);
        this.close();
    }
    onClose() {
        if (!this.settled) {
            this.settled = true;
            this.resolve(null);
        }
        this.contentEl.empty();
    }
}

class ToolbarOrderModal extends ObsidianApi.Modal {
    constructor(app, plugin) {
        super(app);
        this.plugin = plugin;
        /** 正在拖拽的行对应的 visible 下标 */
        this.dragIndex = null;
        this.visible = [...plugin.settings.toolbarButtonOrder];
    }
    onOpen() {
        const { contentEl, titleEl } = this;
        titleEl.setText("整理工具栏");
        contentEl.createEl("p", {
            text: "勾选显示在工具栏上的按钮，按住行拖拽可调整顺序；未勾选的会出现在「更多」菜单里。顿号「、」已改用 Alt+`，不再占用按钮。",
            cls: "format-hotkeys-order-desc",
        });
        const listEl = contentEl.createDiv({ cls: "format-hotkeys-order-list" });
        this.renderList(listEl);
        new ObsidianApi.Setting(contentEl)
            .addButton((btn) => btn.setButtonText("恢复默认").onClick(() => {
            this.visible = [...DEFAULT_SETTINGS.toolbarButtonOrder];
            this.renderList(listEl);
        }))
            .addButton((btn) => btn
            .setButtonText("完成")
            .setCta()
            .onClick(() => __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.toolbarButtonOrder = [...this.visible];
            yield this.plugin.saveSettings();
            this.close();
        })));
    }
    renderList(container) {
        container.empty();
        const hidden = ALL_TOOLBAR_BUTTONS.filter((id) => !this.visible.includes(id));
        const rows = [
            ...this.visible.map((id) => ({ id, shown: true })),
            ...hidden.map((id) => ({ id, shown: false })),
        ];
        rows.forEach((row) => {
            const el = container.createDiv({ cls: "format-hotkeys-order-row" });
            const check = el.createEl("input", { type: "checkbox", cls: "format-hotkeys-order-check" });
            check.checked = row.shown;
            check.addEventListener("change", () => {
                if (check.checked) {
                    if (!this.visible.includes(row.id))
                        this.visible.push(row.id);
                }
                else {
                    this.visible = this.visible.filter((id) => id !== row.id);
                }
                this.renderList(container);
            });
            el.createSpan({ text: TOOLBAR_BUTTON_LABELS[row.id], cls: "format-hotkeys-order-label" });
            if (!row.shown) {
                el.createSpan({ text: "更多", cls: "format-hotkeys-order-badge" });
                return;
            }
            const visibleIndex = this.visible.indexOf(row.id);
            // 拖拽把手：整行都可拖，把手只是视觉提示
            const grip = el.createSpan({ text: "≡", cls: "format-hotkeys-order-grip" });
            grip.setAttr("aria-hidden", "true");
            grip.setAttr("title", "拖拽调整顺序");
            el.addClass("is-draggable");
            el.draggable = true;
            el.addEventListener("dragstart", (evt) => {
                this.dragIndex = visibleIndex;
                el.addClass("is-dragging");
                if (evt.dataTransfer) {
                    evt.dataTransfer.effectAllowed = "move";
                    // 某些平台必须写点数据才会触发 drop
                    evt.dataTransfer.setData("text/plain", row.id);
                }
            });
            el.addEventListener("dragend", () => {
                this.dragIndex = null;
                el.removeClass("is-dragging");
                this.clearDropMarks(container);
            });
            el.addEventListener("dragover", (evt) => {
                if (this.dragIndex === null || this.dragIndex === visibleIndex)
                    return;
                evt.preventDefault();
                if (evt.dataTransfer)
                    evt.dataTransfer.dropEffect = "move";
                const rect = el.getBoundingClientRect();
                const after = evt.clientY > rect.top + rect.height / 2;
                this.clearDropMarks(container);
                el.addClass(after ? "drop-after" : "drop-before");
            });
            el.addEventListener("drop", (evt) => {
                evt.preventDefault();
                const from = this.dragIndex;
                const rect = el.getBoundingClientRect();
                const after = evt.clientY > rect.top + rect.height / 2;
                this.clearDropMarks(container);
                this.dragIndex = null;
                if (from === null || from === visibleIndex)
                    return;
                // 先把“插入到目标行前/后”的位置换算成移除源行之后的下标
                let insertAt = visibleIndex + (after ? 1 : 0);
                if (from < insertAt)
                    insertAt -= 1;
                const moved = this.visible.splice(from, 1)[0];
                this.visible.splice(insertAt, 0, moved);
                this.renderList(container);
            });
        });
    }
    clearDropMarks(container) {
        container.querySelectorAll(".drop-before, .drop-after").forEach((el) => {
            el.removeClass("drop-before");
            el.removeClass("drop-after");
        });
    }
    onClose() {
        this.contentEl.empty();
    }
}

class TyporaConfigModal extends ObsidianApi.Modal {
    constructor(app, plugin) {
        super(app);
        this.plugin = plugin;
    }
    onOpen() {
        this.modalEl.addClass("format-hotkeys-typora-config-modal");
        this.titleEl.setText("Typora 配置");
        this.renderBody();
    }
    onClose() {
        this.contentEl.empty();
        this.modalEl.removeClass("format-hotkeys-typora-config-modal");
    }
    renderBody() {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass("format-hotkeys-typora-modal");
        new TyporaSettingsPanel(this.plugin, contentEl, () => this.renderBody()).render();
    }
}

const TOOLBAR_CLASS = "format-hotkeys-toolbar";
/** 纯编辑器动作（无额外菜单） */
const EDITOR_ACTIONS = {
    bold: toggleBold,
    "flatten-to-bold": flattenSelectionToBold,
    "remove-red": removeRedInSelection,
    "red-underline": toggleRedUnderline,
    "red-wavy": toggleRedWavy,
    "remove-blank-lines": removeBlankLinesInSelection,
    "block-math-to-inline": convertBlockMathToInline,
    "block-math-to-inline-join": convertBlockMathToInlineAndJoin,
    "normalize-punctuation": normalizePunctuation,
    "remove-callout": removeCallout,
    "table-to-md": convertHtmlTableToMarkdown,
    "to-fraction": convertSelectionToFraction,
    "break-sentences": breakSelectionIntoSentences,
};
class EditorToolbarManager {
    constructor(plugin) {
        this.plugin = plugin;
        this.toolbarEl = null;
        this.attachedView = null;
        this.collapsed = false;
    }
    attach() {
        this.plugin.app.workspace.onLayoutReady(() => this.syncToolbar());
        this.plugin.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.syncToolbar()));
        this.plugin.registerEvent(this.plugin.app.workspace.on("layout-change", () => this.syncToolbar()));
    }
    refresh() {
        const view = this.plugin.app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
        this.detach();
        if (view && view.getMode() === "source") {
            this.attachToView(view);
        }
    }
    syncToolbar() {
        var _a;
        const view = this.plugin.app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
        if (view === this.attachedView && ((_a = this.toolbarEl) === null || _a === void 0 ? void 0 : _a.isConnected)) {
            return;
        }
        this.detach();
        if (!view || view.getMode() !== "source") {
            return;
        }
        this.attachToView(view);
    }
    attachToView(view) {
        const container = view.containerEl.querySelector(".markdown-source-view");
        if (!container) {
            return;
        }
        this.attachedView = view;
        this.toolbarEl = container.createDiv({ cls: TOOLBAR_CLASS });
        this.toolbarEl.toggleClass("is-collapsed", this.collapsed);
        this.addCollapseButton();
        for (const buttonId of this.plugin.settings.toolbarButtonOrder) {
            this.renderButton(view, buttonId);
        }
        this.renderMoreButton(view);
    }
    overflowButtonIds() {
        const visible = new Set(this.plugin.settings.toolbarButtonOrder);
        return ALL_TOOLBAR_BUTTONS.filter((id) => !visible.has(id));
    }
    addCollapseButton() {
        if (!this.toolbarEl)
            return;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn format-hotkeys-toolbar-toggle",
            text: this.collapsed ? "显示" : "隐藏",
        });
        btn.setAttr("aria-label", this.collapsed ? "显示功能按钮" : "隐藏功能按钮");
        btn.setAttr("aria-pressed", this.collapsed ? "true" : "false");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            var _a;
            e.preventDefault();
            this.collapsed = !this.collapsed;
            (_a = this.toolbarEl) === null || _a === void 0 ? void 0 : _a.toggleClass("is-collapsed", this.collapsed);
            btn.setText(this.collapsed ? "显示" : "隐藏");
            btn.setAttr("aria-label", this.collapsed ? "显示功能按钮" : "隐藏功能按钮");
            btn.setAttr("aria-pressed", this.collapsed ? "true" : "false");
        });
    }
    renderButton(view, buttonId) {
        switch (buttonId) {
            case "typora-mode":
                this.addTyporaModeButton();
                return;
            case "exam-practice":
                this.addExamPracticeButton();
                return;
            case "typora-config":
                this.addTyporaConfigButton();
                return;
            case "code-language":
                this.addLanguageButton(view);
                return;
            case "callout":
                this.addCalloutButton(view);
                return;
            case "annotate":
                this.addActionButton(view, "批注", (editor) => promptAnnotation(this.plugin.app, editor));
                return;
            default: {
                const action = EDITOR_ACTIONS[buttonId];
                if (action) {
                    this.addActionButton(view, TOOLBAR_BUTTON_LABELS[buttonId], action);
                }
            }
        }
    }
    runToolbarAction(view, buttonId, anchor) {
        switch (buttonId) {
            case "typora-mode":
                void this.toggleTyporaMode();
                return;
            case "exam-practice":
                void this.plugin.toggleExamPractice();
                return;
            case "typora-config":
                new TyporaConfigModal(this.plugin.app, this.plugin).open();
                return;
            case "code-language":
                if (anchor)
                    this.showLanguageMenu(anchor);
                return;
            case "callout":
                if (anchor)
                    this.showCalloutMenu(anchor, view);
                else
                    wrapCallout(view.editor, "tip");
                return;
            case "annotate":
                promptAnnotation(this.plugin.app, view.editor);
                return;
            default: {
                const action = EDITOR_ACTIONS[buttonId];
                if (action)
                    action(view.editor);
            }
        }
    }
    toggleTyporaMode() {
        return __awaiter(this, void 0, void 0, function* () {
            this.plugin.settings.typoraMode = !this.plugin.settings.typoraMode;
            yield this.plugin.saveSettings();
            this.plugin.applyTyporaMode();
            this.refresh();
        });
    }
    addTyporaModeButton() {
        if (!this.toolbarEl)
            return;
        const isActive = this.plugin.settings.typoraMode;
        const btn = this.toolbarEl.createEl("button", {
            cls: `format-hotkeys-toolbar-btn format-hotkeys-typora-btn${isActive ? " typora-mode-active" : ""}`,
            text: isActive ? "✓ Typora" : "Typora",
        });
        btn.setAttr("aria-label", isActive ? "关闭 Typora 模式" : "启用 Typora 模式");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => __awaiter(this, void 0, void 0, function* () {
            e.preventDefault();
            yield this.toggleTyporaMode();
        }));
    }
    addExamPracticeButton() {
        if (!this.toolbarEl)
            return;
        const isActive = this.plugin.settings.examPracticeMode;
        const btn = this.toolbarEl.createEl("button", {
            cls: `format-hotkeys-toolbar-btn format-hotkeys-exam-practice-btn${isActive ? " exam-practice-active" : ""}`,
            text: isActive ? "✓ 做题模式" : "做题模式",
        });
        btn.setAttr("aria-label", isActive ? "关闭做题模式" : "开启做题模式，一次只看一道题。上下键换题，左右键换横向");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => __awaiter(this, void 0, void 0, function* () {
            e.preventDefault();
            yield this.plugin.toggleExamPractice();
        }));
    }
    addTyporaConfigButton() {
        if (!this.toolbarEl)
            return;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn format-hotkeys-typora-config-btn",
            text: "配置",
        });
        btn.setAttr("aria-label", "打开 Typora 配置");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            e.preventDefault();
            new TyporaConfigModal(this.plugin.app, this.plugin).open();
        });
    }
    addCalloutButton(view) {
        if (!this.toolbarEl)
            return;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn format-hotkeys-callout-btn",
            text: "提示",
        });
        btn.setAttr("aria-label", "添加 Callout：概念、提示等");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            e.preventDefault();
            this.showCalloutMenu(btn, view);
        });
        this.plugin.registerDomEvent(btn, "contextmenu", (e) => {
            e.preventDefault();
            this.showCalloutMenu(btn, view);
        });
    }
    showCalloutMenu(anchor, view) {
        const menu = new ObsidianApi.Menu();
        addCalloutTypeMenuItems(menu, view.editor, "toolbar");
        menu.showAtPosition({
            x: anchor.getBoundingClientRect().left,
            y: anchor.getBoundingClientRect().top - 4,
        });
    }
    addActionButton(view, label, action) {
        if (!this.toolbarEl)
            return;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn",
            text: label,
        });
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            e.preventDefault();
            action(view.editor);
        });
    }
    addLanguageButton(view) {
        if (!this.toolbarEl)
            return;
        const lang = this.plugin.settings.defaultCodeLanguage;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn format-hotkeys-lang-btn",
            text: formatLanguageLabel(lang),
        });
        btn.setAttr("aria-label", "设置代码块默认语言");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            e.preventDefault();
            this.showLanguageMenu(btn);
        });
    }
    showLanguageMenu(anchor) {
        const menu = new ObsidianApi.Menu();
        for (const lang of this.plugin.settings.codeLanguages) {
            const label = formatLanguageLabel(lang);
            const isActive = lang === this.plugin.settings.defaultCodeLanguage;
            menu.addItem((item) => {
                item.setTitle(isActive ? `✓ ${label}` : label);
                item.onClick(() => __awaiter(this, void 0, void 0, function* () {
                    this.plugin.settings.defaultCodeLanguage = lang;
                    yield this.plugin.saveSettings();
                    this.refresh();
                }));
            });
        }
        menu.addSeparator();
        menu.addItem((item) => {
            item.setTitle("添加语言…");
            item.onClick(() => __awaiter(this, void 0, void 0, function* () {
                const value = yield new LanguageInputModal(this.plugin.app).openAndGetValue();
                if (value === null)
                    return;
                if (!this.plugin.settings.codeLanguages.includes(value)) {
                    this.plugin.settings.codeLanguages.push(value);
                }
                this.plugin.settings.defaultCodeLanguage = value;
                yield this.plugin.saveSettings();
                this.refresh();
            }));
        });
        menu.showAtPosition({
            x: anchor.getBoundingClientRect().left,
            y: anchor.getBoundingClientRect().top - 4,
        });
    }
    renderMoreButton(view) {
        if (!this.toolbarEl)
            return;
        const btn = this.toolbarEl.createEl("button", {
            cls: "format-hotkeys-toolbar-btn format-hotkeys-more-btn",
            text: "更多",
        });
        btn.setAttr("aria-label", "更多工具与整理工具栏");
        this.plugin.registerDomEvent(btn, "mousedown", (e) => e.preventDefault());
        this.plugin.registerDomEvent(btn, "click", (e) => {
            e.preventDefault();
            this.showMoreMenu(btn, view);
        });
    }
    showMoreMenu(anchor, view) {
        const menu = new ObsidianApi.Menu();
        const overflow = this.overflowButtonIds();
        if (overflow.length > 0) {
            for (const id of overflow) {
                menu.addItem((item) => {
                    item.setTitle(TOOLBAR_BUTTON_LABELS[id]);
                    item.onClick(() => this.runToolbarAction(view, id, anchor));
                });
            }
            menu.addSeparator();
        }
        menu.addItem((item) => {
            item.setTitle("整理工具栏…");
            item.onClick(() => new ToolbarOrderModal(this.plugin.app, this.plugin).open());
        });
        menu.showAtPosition({
            x: anchor.getBoundingClientRect().left,
            y: anchor.getBoundingClientRect().top - 4,
        });
    }
    detach() {
        var _a;
        (_a = this.toolbarEl) === null || _a === void 0 ? void 0 : _a.remove();
        this.toolbarEl = null;
        this.attachedView = null;
    }
}

function safeEditor(view) {
    var _a;
    try {
        return (_a = view.editor) !== null && _a !== void 0 ? _a : null;
    }
    catch (_b) {
        return null;
    }
}
function currentMode(view) {
    var _a;
    return (_a = view
        .currentMode) !== null && _a !== void 0 ? _a : null;
}
/** 读取当前源码视图的光标与滚动位置（滚动值与 currentMode.getScroll / applyScroll 同一单位） */
function readViewState(view) {
    var _a;
    const state = {};
    const mode = currentMode(view);
    const scroll = (_a = mode === null || mode === void 0 ? void 0 : mode.getScroll) === null || _a === void 0 ? void 0 : _a.call(mode);
    if (scroll !== undefined && !isNaN(scroll)) {
        state.scroll = Number(scroll.toFixed(4));
    }
    const editor = safeEditor(view);
    if (editor) {
        try {
            const from = editor.getCursor("anchor");
            const to = editor.getCursor("head");
            if (from && to) {
                state.cursor = {
                    from: { line: from.line, ch: from.ch },
                    to: { line: to.line, ch: to.ch },
                };
            }
        }
        catch (_b) {
            // 阅读模式没有可读写的光标
        }
    }
    return state;
}
function editorLineCount(view) {
    const editor = safeEditor(view);
    if (!editor)
        return 0;
    try {
        return editor.lineCount();
    }
    catch (_a) {
        return 0;
    }
}
/** 光标在文首且滚动也在顶部：编辑器刚打开、内容还没摆好时的样子 */
function looksLikeDocTop(state) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j;
    const line = (_b = (_a = state.cursor) === null || _a === void 0 ? void 0 : _a.from.line) !== null && _b !== void 0 ? _b : 0;
    const ch = (_d = (_c = state.cursor) === null || _c === void 0 ? void 0 : _c.from.ch) !== null && _d !== void 0 ? _d : 0;
    const toLine = (_f = (_e = state.cursor) === null || _e === void 0 ? void 0 : _e.to.line) !== null && _f !== void 0 ? _f : line;
    const toCh = (_h = (_g = state.cursor) === null || _g === void 0 ? void 0 : _g.to.ch) !== null && _h !== void 0 ? _h : ch;
    const scroll = (_j = state.scroll) !== null && _j !== void 0 ? _j : 0;
    return line === 0 && ch === 0 && toLine === 0 && toCh === 0 && Math.abs(scroll) < 0.05;
}
/**
 * 文档是否已经加载到能放下目标光标。
 * 冷启动时编辑器会先报 1 个空行，这时套位置会把光标钳到文首。
 */
function editorReadyForRestore(view, state) {
    var _a, _b;
    const editor = safeEditor(view);
    const targetLine = state.cursor ? Math.max(state.cursor.from.line, state.cursor.to.line) : 0;
    if (!editor) {
        if (targetLine > 0)
            return false;
        return view.containerEl.clientHeight > 0;
    }
    const count = editorLineCount(view);
    if (count <= 0)
        return false;
    let firstLine = "";
    try {
        firstLine = (_a = editor.getLine(0)) !== null && _a !== void 0 ? _a : "";
    }
    catch (_c) {
        return false;
    }
    if (targetLine > 0 && count === 1 && firstLine === "")
        return false;
    if (targetLine > count + 1)
        return false;
    if (((_b = state.scroll) !== null && _b !== void 0 ? _b : 0) > 80) {
        const scroller = view.containerEl.querySelector(".cm-scroller");
        if (scroller instanceof HTMLElement && scroller.clientHeight > 0) {
            if (scroller.scrollHeight <= scroller.clientHeight + 2)
                return false;
        }
    }
    return true;
}
function lineLanded(want, got, lineCount) {
    if (got === want)
        return true;
    const last = Math.max(0, lineCount - 1);
    // 文件比上次记录短，且已经不是“还在加载的空文档”
    return lineCount > 1 && want > last && got === last;
}
/** 读回来的光标是否已经落在目标行（文件变短时允许钳到最后一行） */
function positionLanded(actual, target, lineCount) {
    var _a, _b;
    if (!target.cursor)
        return true;
    if (!actual.cursor || lineCount <= 0)
        return false;
    const linesOk = lineLanded(target.cursor.from.line, actual.cursor.from.line, lineCount) &&
        lineLanded(target.cursor.to.line, actual.cursor.to.line, lineCount);
    if (!linesOk)
        return false;
    // 光标行对了，但滚动仍贴在文首、记录却明显不在文首：视图还没滚过去
    if (((_a = target.scroll) !== null && _a !== void 0 ? _a : 0) > 1 && Math.abs((_b = actual.scroll) !== null && _b !== void 0 ? _b : 0) < 0.05 && target.cursor.from.line > 3) {
        return false;
    }
    return true;
}
/** 光标行和滚动都已到位，并且光标真的在视野里 */
function restoreSettled(view, target) {
    if (!positionLanded(readViewState(view), target, editorLineCount(view)))
        return false;
    const editor = safeEditor(view);
    if (!editor)
        return true;
    return cursorVisible(editor);
}
/** 把保存的光标位置钳制到当前文档实际范围内 */
function clampPos(editor, pos) {
    var _a;
    const lineCount = editor.lineCount();
    if (lineCount <= 0)
        return { line: 0, ch: 0 };
    const line = Math.max(0, Math.min(pos.line, lineCount - 1));
    const length = ((_a = editor.getLine(line)) !== null && _a !== void 0 ? _a : "").length;
    const ch = Math.max(0, Math.min(pos.ch, length));
    return { line, ch };
}
function applyScroll(view, scroll) {
    var _a;
    const mode = currentMode(view);
    try {
        (_a = mode === null || mode === void 0 ? void 0 : mode.applyScroll) === null || _a === void 0 ? void 0 : _a.call(mode, scroll);
    }
    catch (_b) {
        // 视图还没挂上滚动容器
    }
    try {
        view.setEphemeralState({ scroll });
    }
    catch (_c) {
        // 忽略
    }
}
function cursorVisible(editor) {
    var _a, _b, _c;
    const cm = editor.cm;
    if (!(cm === null || cm === void 0 ? void 0 : cm.scrollDOM) || typeof cm.coordsAtPos !== "function")
        return true;
    const head = (_c = (_b = (_a = cm.state) === null || _a === void 0 ? void 0 : _a.selection) === null || _b === void 0 ? void 0 : _b.main) === null || _c === void 0 ? void 0 : _c.head;
    if (typeof head !== "number")
        return true;
    const coords = cm.coordsAtPos(head);
    // 量不到坐标时不拦恢复：行号和滚动已经对上，就当作到位
    if (!coords)
        return true;
    const box = cm.scrollDOM.getBoundingClientRect();
    if (box.height < 8)
        return false;
    return coords.bottom > box.top + 4 && coords.top < box.bottom - 4;
}
/** 恢复视图状态：先滚动，再放光标；光标仍在视野外时才最小滚动把它拉进来 */
function applyViewState(view, state) {
    const editor = safeEditor(view);
    try {
        if (state.scroll !== undefined && !isNaN(state.scroll)) {
            applyScroll(view, state.scroll);
        }
        if (state.cursor && editor) {
            const from = clampPos(editor, state.cursor.from);
            const to = clampPos(editor, state.cursor.to);
            editor.setSelection(from, to);
            // setSelection 会把光标滚进视野，盖掉刚恢复的滚动，所以再设一次
            if (state.scroll !== undefined && !isNaN(state.scroll)) {
                applyScroll(view, state.scroll);
            }
            if (!cursorVisible(editor)) {
                editor.scrollIntoView({ from, to }, false);
            }
        }
    }
    catch (e) {
        console.warn("Obsidian_Editor: 恢复编辑位置失败", e);
    }
}
/** 两个状态是否相同（用于轮询判断是否需要更新） */
function statesEqual(a, b) {
    if (Boolean(a.cursor) !== Boolean(b.cursor))
        return false;
    if (a.cursor) {
        const ca = a.cursor;
        const cb = b.cursor;
        if (ca.from.line !== cb.from.line || ca.from.ch !== cb.from.ch)
            return false;
        if (ca.to.line !== cb.to.line || ca.to.ch !== cb.to.ch)
            return false;
    }
    if (a.scroll !== b.scroll)
        return false;
    return true;
}

const TERM_HEADER_RE = /^(\s*(?:>\s*)+)\[!(?:term|concept|def)\][+-]?[ \t]*(.*)$/i;
const TERM_PREFIX_RE = /^(\s*(?:>\s*)+\[!(?:term|concept|def)\][+-]?[ \t]*)/i;
function isFence(text) {
    return /^\s*(?:```|~~~)/.test(text);
}
function isQuoteLine(text) {
    return /^\s*>/.test(text);
}
function livePreview(view) {
    var _a;
    return Boolean((_a = view.dom.closest(".markdown-source-view")) === null || _a === void 0 ? void 0 : _a.classList.contains("is-live-preview"));
}
/**
 * 源码模式（非实时预览）下给概念 callout 打上行类。
 * 实时预览由 .callout[data-callout="term"] 的样式负责，这里不再叠一层。
 */
function buildTermDecos(doc) {
    const builder = new state.RangeSetBuilder();
    const title = view.Decoration.line({ class: "fh-term-title" });
    const body = view.Decoration.line({ class: "fh-term-body" });
    const bodyEnd = view.Decoration.line({ class: "fh-term-body fh-term-body-end" });
    const syntax = view.Decoration.mark({ class: "fh-term-syntax" });
    let inFence = false;
    let i = 1;
    while (i <= doc.lines) {
        const line = doc.line(i);
        if (isFence(line.text)) {
            inFence = !inFence;
            i += 1;
            continue;
        }
        if (inFence || !TERM_HEADER_RE.test(line.text)) {
            i += 1;
            continue;
        }
        builder.add(line.from, line.from, title);
        const prefix = TERM_PREFIX_RE.exec(line.text);
        if (prefix && prefix[1].length > 0) {
            builder.add(line.from, line.from + prefix[1].length, syntax);
        }
        let end = i;
        let j = i + 1;
        while (j <= doc.lines) {
            const next = doc.line(j);
            if (!isQuoteLine(next.text) || TERM_HEADER_RE.test(next.text))
                break;
            end = j;
            j += 1;
        }
        for (let k = i + 1; k <= end; k += 1) {
            const bodyLine = doc.line(k);
            builder.add(bodyLine.from, bodyLine.from, k === end ? bodyEnd : body);
        }
        i = Math.max(j, i + 1);
    }
    return builder.finish();
}
function createTermCalloutExtension() {
    return view.ViewPlugin.fromClass(class {
        constructor(view$1) {
            this.live = livePreview(view$1);
            this.deco = this.live ? view.Decoration.none : buildTermDecos(view$1.state.doc);
        }
        update(update) {
            const live = livePreview(update.view);
            if (live) {
                this.live = true;
                if (this.deco.size)
                    this.deco = view.Decoration.none;
                return;
            }
            if (this.live || update.docChanged) {
                this.live = false;
                this.deco = buildTermDecos(update.state.doc);
            }
        }
    }, {
        decorations: (plugin) => plugin.deco,
    });
}

/**
 * 表格编辑宽度/位置稳定：
 * Live Preview 点击单元格时会在格子里挂嵌套 CodeMirror。
 * 若正文边距、列宽策略、widget 外壳不一致，表格会突然变大并移位。
 * 开启时注入 <style>，关闭时移除。
 */
const TABLE_STABLE_STYLE_ID = "format-hotkeys-table-stable";
const TABLE_STABLE_CSS = `
/* 真正作用在 table 上：固定列宽、占满行宽 */
.markdown-source-view.mod-cm6 .cm-table-widget table,
.markdown-source-view.mod-cm6 .cm-embed-block:has(table) table,
.markdown-preview-view table {
    table-layout: fixed !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box;
}

.markdown-source-view.mod-cm6 .cm-table-widget,
.markdown-source-view.mod-cm6 .cm-table-widget .table-wrapper,
.markdown-source-view.mod-cm6.is-readable-line-width .cm-table-widget,
.markdown-preview-view.is-readable-line-width :is(table, .table-wrapper) {
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box;
}

/* 长表格横向滚动，避免挤压列宽 */
.markdown-source-view.mod-cm6 .cm-table-widget .table-wrapper {
    overflow-x: auto;
}

/* 嵌套单元格编辑器：清掉正文边距，避免点击后撑开表格 */
.markdown-source-view.mod-cm6 .cm-table-widget .cm-content,
.markdown-source-view.mod-cm6 .cm-table-widget .cm-scroller,
.markdown-source-view.mod-cm6 .cm-embed-block:has(table) .cm-content,
.markdown-source-view.mod-cm6 .cm-embed-block:has(table) .cm-scroller {
    max-width: none !important;
    width: auto !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
}

.markdown-source-view.mod-cm6 .cm-table-widget .cm-line,
.markdown-source-view.mod-cm6 .cm-embed-block:has(table) .cm-line {
    padding-top: 0 !important;
    padding-bottom: 0 !important;
    width: 100% !important;
    max-width: none !important;
}
`;
function applyTableStableStyle(enabled) {
    let tag = document.getElementById(TABLE_STABLE_STYLE_ID);
    if (!enabled) {
        tag === null || tag === void 0 ? void 0 : tag.remove();
        return;
    }
    if (!tag) {
        tag = document.createElement("style");
        tag.id = TABLE_STABLE_STYLE_ID;
        document.head.appendChild(tag);
    }
    tag.textContent = TABLE_STABLE_CSS;
}

const ASM_LANGS = new Set(["arm", "armasm", "asm", "gas", "nasm", "objdump", "x86asm"]);
const INSTRUCTIONS = new Set([
    "push", "pop", "mov", "movb", "movw", "movl", "movq", "movzbl", "movzwl", "movsbl", "movswl",
    "lea", "leal", "leaq",
    "add", "addl", "addq", "adc", "sub", "subl", "subq", "sbb", "inc", "dec", "neg", "not",
    "mul", "imul", "div", "idiv",
    "and", "or", "xor", "shl", "shr", "sal", "sar", "rol", "ror",
    "cmp", "test", "nop",
    "jmp", "je", "jne", "jz", "jnz", "ja", "jae", "jb", "jbe", "jl", "jle", "jg", "jge", "js", "jns", "call", "ret", "leave",
    "pushl", "popl", "int", "syscall",
    "ldr", "ldrb", "ldrh", "ldp", "str", "strb", "strh", "stp",
    "b", "bl", "bx", "blx", "beq", "bne", "blt", "bgt", "ble", "bge",
    "svc", "mrs", "msr", "cbz", "cbnz",
]);
const REGISTERS = new Set([
    "eax", "ebx", "ecx", "edx", "esi", "edi", "ebp", "esp", "eip",
    "rax", "rbx", "rcx", "rdx", "rsi", "rdi", "rbp", "rsp", "rip",
    "ax", "bx", "cx", "dx", "si", "di", "bp", "sp", "ip",
    "al", "ah", "bl", "bh", "cl", "ch", "dl", "dh",
    "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15",
    "cs", "ds", "es", "fs", "gs", "ss",
    "sp", "lr", "pc", "ip", "fp", "sl",
]);
for (let i = 0; i <= 31; i++) {
    REGISTERS.add(`r${i}`);
    REGISTERS.add(`w${i}`);
    REGISTERS.add(`x${i}`);
}
const decoCache$3 = new Map();
function tokenMark$3(type) {
    let deco = decoCache$3.get(type);
    if (!deco) {
        deco = view.Decoration.mark({ class: `cm-${type}` });
        decoCache$3.set(type, deco);
    }
    return deco;
}
function isAsmLang(info) {
    var _a;
    const lang = (_a = info.trim().toLowerCase().split(/[\s:{]/)[0]) !== null && _a !== void 0 ? _a : "";
    return ASM_LANGS.has(lang);
}
function fenceLang$2(text) {
    const trimmed = text.trimStart();
    if (!trimmed.startsWith("```")) {
        return null;
    }
    return trimmed.slice(3).trim();
}
function tokenizeLine$1(from, text, builder) {
    let i = 0;
    const n = text.length;
    const add = (start, end, type) => {
        if (end > start) {
            builder.add(from + start, from + end, tokenMark$3(type));
        }
    };
    while (i < n) {
        const ch = text[i];
        if (ch === " " || ch === "\t") {
            i++;
            continue;
        }
        if (ch === ";" || (ch === "#" && (i === 0 || text[i - 1] === " " || text[i - 1] === "\t"))) {
            add(i, n, "comment");
            return;
        }
        if (ch === "<") {
            const close = text.indexOf(">", i + 1);
            if (close > i) {
                add(i, close + 1, "def");
                i = close + 1;
                continue;
            }
        }
        const rest = text.slice(i);
        const addr = rest.match(/^[0-9a-fA-F]+:/);
        if (addr) {
            add(i, i + addr[0].length, "number");
            i += addr[0].length;
            continue;
        }
        const ident = rest.match(/^%?[A-Za-z_.][\w.]*/);
        if (ident) {
            const raw = ident[0];
            const core = raw.startsWith("%") ? raw.slice(1).toLowerCase() : raw.toLowerCase();
            if (raw.startsWith("%") || REGISTERS.has(core)) {
                add(i, i + raw.length, "variable-2");
            }
            else if (INSTRUCTIONS.has(core)) {
                add(i, i + raw.length, "keyword");
            }
            else if (/^[0-9a-fA-F]+$/.test(raw)) {
                add(i, i + raw.length, "number");
            }
            else {
                add(i, i + raw.length, "variable");
            }
            i += raw.length;
            continue;
        }
        const num = rest.match(/^\$?(?:0x[0-9a-fA-F]+|\d+)\b/);
        if (num) {
            add(i, i + num[0].length, num[0].startsWith("$") ? "atom" : "number");
            i += num[0].length;
            continue;
        }
        if ("[],()*:+-".includes(ch)) {
            add(i, i + 1, "operator");
            i++;
            continue;
        }
        i++;
    }
}
function buildDecorations$4(view) {
    const builder = new state.RangeSetBuilder();
    const doc = view.state.doc;
    let lang = null;
    for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
        const line = doc.line(lineNo);
        const info = fenceLang$2(line.text);
        if (info !== null) {
            if (lang === null) {
                lang = info;
            }
            else {
                lang = null;
            }
            continue;
        }
        if (lang !== null && isAsmLang(lang)) {
            tokenizeLine$1(line.from, line.text, builder);
        }
    }
    return builder.finish();
}
const refreshAsmHighlightEffect = state.StateEffect.define();
const asmHighlightPlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildDecorations$4(view);
    }
    update(update) {
        const forced = update.transactions.some((tr) => tr.effects.some((e) => e.is(refreshAsmHighlightEffect)));
        if (update.docChanged || update.viewportChanged || forced) {
            this.decorations = buildDecorations$4(update.view);
        }
    }
}, {
    decorations: (v) => v.decorations,
});
function createAsmHighlightExtension() {
    return asmHighlightPlugin;
}
function refreshAsmHighlight(app) {
    app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (!(view instanceof ObsidianApi.MarkdownView) || view.getMode() !== "source") {
            return;
        }
        const cm = view.editor.cm;
        if (cm) {
            cm.dispatch({ effects: refreshAsmHighlightEffect.of(null) });
        }
    });
}
/** 阅读视图：给 Prism 补上 arm/asm 语法 */
function registerAsmPrismLanguages(prism) {
    const grammar = {
        comment: /;[^\n]*/,
        label: {
            pattern: /<[^>]+>/,
            alias: "function",
        },
        address: {
            pattern: /\b[0-9a-fA-F]+:/,
            alias: "number",
        },
        register: {
            pattern: /%(?:[er]?[abcd]x|[er]?[sd]i|[er]?[sb]p|eip|rip|r(?:1[0-5]|\d)|[abcd][lh])\b|\b(?:r|w|x)(?:[12]?\d|3[01])\b|\b(?:sp|lr|pc)\b/i,
            alias: "variable",
        },
        keyword: new RegExp(`\\b(?:${[...INSTRUCTIONS].join("|")})\\b`, "i"),
        number: /\$?(?:0x[0-9a-fA-F]+|\b\d+\b|\b[0-9a-fA-F]{2}\b)/,
        operator: /[[\](),*:+-]/,
    };
    for (const lang of ASM_LANGS) {
        if (!prism.languages[lang]) {
            prism.languages[lang] = grammar;
        }
    }
}

/** c / cpp 家族。阅读视图用同一套 Prism 语法。 */
const CPP_LANGS = new Set(["c", "cpp", "c++", "cc", "cxx", "h", "hpp", "hh", "hxx"]);
/** 控制流、声明说明符。蓝色，和类型、变量分开。 */
const KEYWORDS$1 = new Set(("alignas alignof and and_eq asm bitand bitor break case catch class co_await co_return co_yield " +
    "compl concept const const_cast constexpr consteval constinit continue decltype default delete do " +
    "dynamic_cast else enum explicit export extern for friend goto if import inline module mutable " +
    "namespace new noexcept not not_eq nullptr operator or or_eq private protected public register " +
    "reinterpret_cast requires return sizeof static static_assert static_cast struct switch template " +
    "this thread_local throw try typedef typeid typename union using virtual volatile while xor xor_eq " +
    "true false").split(/\s+/));
/** 内置类型。青色，不跟 if/for 混成同一个蓝。 */
const TYPES$1 = new Set("void bool char wchar_t char8_t char16_t char32_t short int long float double signed unsigned auto _Bool".split(/\s+/));
/** class / struct / enum / union 后面的名字按类型上色。 */
const TYPE_INTRODUCERS = new Set(["class", "struct", "enum", "union"]);
const NUMBER_RE$2 = /^(?:0[xX][0-9a-fA-F]+(?:'[0-9a-fA-F]+)*|0[bB][01]+(?:'[01]+)*|(?:\d+(?:'\d+)*)\.(?:\d+(?:'\d+)*)?(?:[eE][+-]?\d+)?|\.\d+(?:'\d+)*(?:[eE][+-]?\d+)?|\d+(?:'\d+)*(?:[eE][+-]?\d+)?)(?:[uU][lL]{1,2}|[lL]{1,2}[uU]?|[uUlLzZfF])?/;
const OP_RE = /^(?:<<=|>>=|\+\+|--|->|::|<<|>>|<=|>=|==|!=|&&|\|\||\+=|-=|\*=|\/=|%=|&=|\|=|\^=|[+\-*/%&|^~!=<>?:.,;()[\]{}#])/;
const decoCache$2 = new Map();
const cppLine = view.Decoration.line({ class: "fh-cpp" });
function tokenMark$2(cls) {
    let deco = decoCache$2.get(cls);
    if (!deco) {
        deco = view.Decoration.mark({ class: cls });
        decoCache$2.set(cls, deco);
    }
    return deco;
}
function languageId$1(info) {
    var _a;
    let lang = info.trim().toLowerCase();
    const braced = lang.match(/^\{[.#]?([^}\s]+)/);
    if (braced) {
        lang = braced[1];
    }
    else {
        lang = (_a = lang.split(/[\s:]/)[0]) !== null && _a !== void 0 ? _a : "";
    }
    return lang.replace(/^\.+/, "");
}
function isCppLang(info) {
    return CPP_LANGS.has(languageId$1(info));
}
function fenceAt$1(text) {
    const match = /^(?: {0,3}|\t)(```+|~~~+)(.*)$/.exec(text);
    if (!match) {
        return null;
    }
    const marker = match[1];
    const char = marker[0] === "~" ? "~" : "`";
    return { char, lang: match[2].trim() };
}
function skipSpace(text, i) {
    while (i < text.length && (text[i] === " " || text[i] === "\t")) {
        i++;
    }
    return i;
}
function readIdent(text, i) {
    var _a;
    if (!/[A-Za-z_]/.test((_a = text[i]) !== null && _a !== void 0 ? _a : "")) {
        return 0;
    }
    let j = i + 1;
    while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) {
        j++;
    }
    return j - i;
}
function isCall$1(text, i) {
    const j = skipSpace(text, i);
    return text[j] === "(";
}
function matchString(text, i) {
    const slice = text.slice(i);
    const prefixed = /^(?:u8|u|U|L)/.exec(slice);
    const prefixLen = prefixed ? prefixed[0].length : 0;
    const rest = slice.slice(prefixLen);
    if (rest.startsWith('R"')) {
        const delimMatch = /^R"([^()\\\s]{0,16})\(/.exec(rest);
        if (!delimMatch) {
            return null;
        }
        const delim = delimMatch[1];
        const contentStart = i + prefixLen + delimMatch[0].length;
        const endMark = `)${delim}"`;
        const close = text.indexOf(endMark, contentStart);
        if (close < 0) {
            return { end: text.length, rawDelim: delim };
        }
        return { end: close + endMark.length, rawDelim: null };
    }
    if (rest.startsWith('"') || rest.startsWith("'")) {
        const quote = rest[0];
        let j = i + prefixLen + 1;
        while (j < text.length) {
            if (text[j] === "\\") {
                j += 2;
                continue;
            }
            if (text[j] === quote) {
                return { end: j + 1, rawDelim: null };
            }
            j++;
        }
        return { end: text.length, rawDelim: null };
    }
    return null;
}
/**
 * 按 Visual Studio 的词类切一行。
 * 关键字紫红、内置类型青、函数黄、其余标识符浅蓝。
 */
function scanCppLine(text, state) {
    var _a;
    const pieces = [];
    const next = { blockComment: state.blockComment, rawDelim: state.rawDelim };
    let i = 0;
    let expectType = false;
    const push = (from, to, cls) => {
        if (to > from) {
            pieces.push({ from, to, cls });
        }
    };
    if (next.rawDelim !== null) {
        const endMark = `)${next.rawDelim}"`;
        const close = text.indexOf(endMark);
        if (close < 0) {
            push(0, text.length, "fh-cpp-string");
            return { pieces, state: next };
        }
        push(0, close + endMark.length, "fh-cpp-string");
        i = close + endMark.length;
        next.rawDelim = null;
    }
    if (next.blockComment) {
        const close = text.indexOf("*/", i);
        if (close < 0) {
            push(i, text.length, "fh-cpp-comment");
            return { pieces, state: next };
        }
        push(i, close + 2, "fh-cpp-comment");
        i = close + 2;
        next.blockComment = false;
    }
    if (text.slice(0, i).trim() === "") {
        const hash = skipSpace(text, i);
        if (text[hash] === "#") {
            let j = skipSpace(text, hash + 1);
            const len = readIdent(text, j);
            const name = len ? text.slice(j, j + len) : "";
            const end = len ? j + len : hash + 1;
            push(hash, end, "fh-cpp-preproc");
            i = end;
            if (name === "include" || name === "include_next") {
                const angle = skipSpace(text, i);
                if (text[angle] === "<") {
                    const close = text.indexOf(">", angle + 1);
                    const to = close < 0 ? text.length : close + 1;
                    push(angle, to, "fh-cpp-string");
                    i = to;
                }
            }
        }
    }
    while (i < text.length) {
        const ch = text[i];
        if (ch === " " || ch === "\t") {
            i++;
            continue;
        }
        if (ch === "/" && text[i + 1] === "/") {
            push(i, text.length, "fh-cpp-comment");
            break;
        }
        if (ch === "/" && text[i + 1] === "*") {
            const close = text.indexOf("*/", i + 2);
            if (close < 0) {
                push(i, text.length, "fh-cpp-comment");
                next.blockComment = true;
                break;
            }
            push(i, close + 2, "fh-cpp-comment");
            i = close + 2;
            continue;
        }
        const str = matchString(text, i);
        if (str && str.end > i) {
            push(i, str.end, "fh-cpp-string");
            next.rawDelim = str.rawDelim;
            i = str.end;
            expectType = false;
            if (str.rawDelim !== null) {
                break;
            }
            continue;
        }
        if (ch === "." && /\d/.test((_a = text[i + 1]) !== null && _a !== void 0 ? _a : "")) {
            const num = NUMBER_RE$2.exec(text.slice(i));
            if (num) {
                push(i, i + num[0].length, "fh-cpp-number");
                i += num[0].length;
                expectType = false;
                continue;
            }
        }
        if (/\d/.test(ch)) {
            const num = NUMBER_RE$2.exec(text.slice(i));
            if (num) {
                push(i, i + num[0].length, "fh-cpp-number");
                i += num[0].length;
                expectType = false;
                continue;
            }
        }
        const identLen = readIdent(text, i);
        if (identLen) {
            const word = text.slice(i, i + identLen);
            let cls;
            if (TYPES$1.has(word)) {
                cls = "fh-cpp-type";
                expectType = false;
            }
            else if (KEYWORDS$1.has(word)) {
                cls = "fh-cpp-keyword";
                expectType = TYPE_INTRODUCERS.has(word);
            }
            else if (expectType) {
                cls = "fh-cpp-type";
                expectType = false;
            }
            else if (isCall$1(text, i + identLen)) {
                cls = "fh-cpp-func";
            }
            else {
                cls = "fh-cpp-var";
            }
            push(i, i + identLen, cls);
            i += identLen;
            continue;
        }
        const op = OP_RE.exec(text.slice(i));
        if (op) {
            push(i, i + op[0].length, "fh-cpp-plain");
            i += op[0].length;
            expectType = false;
            continue;
        }
        push(i, i + 1, "fh-cpp-plain");
        i++;
        expectType = false;
    }
    return { pieces, state: next };
}
function buildDecorations$3(view) {
    const builder = new state.RangeSetBuilder();
    const doc = view.state.doc;
    let fence = null;
    let scan = { blockComment: false, rawDelim: null };
    for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
        const line = doc.line(lineNo);
        const found = fenceAt$1(line.text);
        if (fence) {
            if (found && found.char === fence.char && found.lang === "") {
                fence = null;
                scan = { blockComment: false, rawDelim: null };
                continue;
            }
            if (!isCppLang(fence.lang)) {
                continue;
            }
            builder.add(line.from, line.from, cppLine);
            const scanned = scanCppLine(line.text, scan);
            scan = scanned.state;
            for (const piece of scanned.pieces) {
                builder.add(line.from + piece.from, line.from + piece.to, tokenMark$2(piece.cls));
            }
            continue;
        }
        if (found) {
            fence = found;
            scan = { blockComment: false, rawDelim: null };
        }
    }
    return builder.finish();
}
const cppHighlightPlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildDecorations$3(view);
    }
    update(update) {
        if (update.docChanged) {
            this.decorations = buildDecorations$3(update.view);
        }
    }
}, {
    decorations: (value) => value.decorations,
});
/** 源码模式：自己切词，避免 Obsidian 把关键字和变量涂成同一个蓝。 */
function createCppHighlightExtension() {
    return cppHighlightPlugin;
}
function wordPattern$1(words) {
    const body = [...words].sort((a, b) => b.length - a.length).join("|");
    return new RegExp(`\\b(?:${body})\\b`);
}
/** 阅读视图：覆盖 Prism 的 cpp，把类型、关键字、函数、变量分开。 */
function registerCppPrismLanguages(prism) {
    const grammar = {
        comment: [
            { pattern: /\/\*[\s\S]*?(?:\*\/|$)/, greedy: true },
            { pattern: /(^|[^\\])\/\/.*/, lookbehind: true, greedy: true },
        ],
        string: {
            pattern: /(?:u8|u|U|L)?(?:R"(?:[^()\\\r\n]{0,16})\([\s\S]*?\)\1"|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*')/,
            greedy: true,
        },
        macro: {
            pattern: /(^[ \t]*)#[ \t]*[a-zA-Z_]\w*/m,
            lookbehind: true,
            alias: "property",
        },
        number: /\b(?:0x[\da-f]+|0b[01]+|(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?|\d+(?:e[+-]?\d+)?)(?:u|l|ll|z|f)?\b/i,
        keyword: wordPattern$1(KEYWORDS$1),
        "class-name": {
            pattern: /(\b(?:class|struct|enum|union)\s+)\w+\b/,
            lookbehind: true,
        },
        type: {
            pattern: wordPattern$1(TYPES$1),
            alias: "class-name",
        },
        function: /\b[A-Za-z_]\w*(?=\s*\()/,
        variable: /\b[A-Za-z_]\w*\b/,
    };
    for (const lang of CPP_LANGS) {
        prism.languages[lang] = grammar;
    }
}

const SQL_LANGS = new Set([
    "sql",
    "mysql",
    "mariadb",
    "pgsql",
    "postgres",
    "postgresql",
    "plsql",
    "tsql",
    "sqlite",
]);
/** SQL / MySQL 过程体常用关键字（含 DELIMITER、控制流） */
const KEYWORDS = new Set([
    "add", "all", "alter", "analyze", "and", "any", "as", "asc", "before", "between",
    "both", "by", "call", "cascade", "case", "change", "check", "collate", "column",
    "comment", "constraint", "contains", "continue", "convert", "create", "cross",
    "current", "current_date", "current_time", "current_timestamp", "current_user",
    "cursor", "database", "databases", "day_hour", "day_microsecond", "day_minute",
    "day_second", "declare", "default", "delayed", "delete", "desc", "describe",
    "deterministic", "distinct", "distinctrow", "div", "do", "drop", "dual", "each",
    "else", "elseif", "enclosed", "end", "escaped", "exists", "exit", "explain",
    "false", "fetch", "for", "force", "foreign", "from", "full", "fulltext",
    "function", "grant", "group", "having", "high_priority", "hour_microsecond",
    "hour_minute", "hour_second", "if", "ignore", "in", "index", "infile", "inner",
    "inout", "insert", "intersect", "into", "is", "iterate", "join", "key", "keys",
    "kill", "leading", "leave", "left", "like", "limit", "linear", "lines", "load",
    "localtime", "localtimestamp", "lock", "loop", "low_priority", "match",
    "minute_microsecond", "minute_second", "mod", "modifies", "natural", "not",
    "no_write_to_binlog", "null", "on", "optimize", "option", "optionally", "or",
    "order", "out", "outer", "outfile", "over", "partition", "precision", "primary",
    "procedure", "purge", "range", "read", "reads", "references", "regexp", "release",
    "rename", "repeat", "replace", "require", "resignal", "restrict", "return",
    "returns", "revoke", "right", "rlike", "schema", "schemas", "second_microsecond",
    "select", "set", "show", "signal", "separator", "sql", "sqlexception", "sqlstate",
    "sqlwarning", "sql_big_result", "sql_calc_found_rows", "sql_small_result",
    "ssl", "starting", "straight_join", "table", "terminated", "then", "to",
    "trailing", "trigger", "true", "undo", "union", "unique", "unlock", "unsigned",
    "update", "usage", "use", "using", "values", "when", "where", "while", "with",
    "write", "xor", "year_month", "zerofill",
    "begin", "delimiter", "handler", "open", "close", "deallocate", "prepare",
    "execute", "temporary", "view", "event", "engine", "charset", "character",
    "collation", "offset", "fetch", "next", "only", "rows", "row", "first", "last",
    "recursive", "lateral", "window", "filter", "within", "excluding", "ties",
    "nulls", "last", "first", "generated", "always", "stored", "virtual", "asensitive",
    "insensitive", "specific", "language", "sqlsecurity", "definer", "invoker",
    "no", "sql", "data", "contains", "reads", "modifies", "deterministic",
    "commit", "rollback", "savepoint", "transaction", "start", "work",
    "exclusive", "share", "mode", "nowait", "wait", "skip", "locked",
    "interval", "ascii", "unicode", "binary", "both", "leading", "trailing",
    "cast", "extract", "trim", "position", "substring", "concat",
].map((k) => k.toLowerCase()));
/** 类型 / 内建类型名 */
const TYPES = new Set([
    "bit", "bool", "boolean", "tinyint", "smallint", "mediumint", "int", "integer",
    "bigint", "decimal", "dec", "numeric", "fixed", "float", "double", "real",
    "date", "datetime", "timestamp", "time", "year",
    "char", "varchar", "binary", "varbinary", "tinyblob", "blob", "mediumblob",
    "longblob", "tinytext", "text", "mediumtext", "longtext", "enum", "set",
    "json", "geometry", "point", "linestring", "polygon", "multipoint",
    "multilinestring", "multipolygon", "geometrycollection",
    "serial", "uuid", "money", "smallmoney", "nchar", "nvarchar", "ntext",
    "uniqueidentifier", "xml", "sql_variant", "hierarchyid", "image",
    "clob", "nclob", "bfile", "raw", "long", "rowid", "urowid", "number",
    "pls_integer", "binary_integer", "varchar2", "nvarchar2",
].map((k) => k.toLowerCase()));
const BUILTINS = new Set([
    "count", "sum", "avg", "min", "max", "coalesce", "nullif", "ifnull", "isnull",
    "nvl", "greatest", "least", "abs", "ceil", "ceiling", "floor", "round", "trunc",
    "mod", "power", "sqrt", "exp", "ln", "log", "sign",
    "length", "char_length", "character_length", "octet_length", "bit_length",
    "lower", "upper", "ucase", "lcase", "trim", "ltrim", "rtrim", "substr",
    "substring", "replace", "reverse", "concat", "concat_ws", "left", "right",
    "mid", "locate", "instr", "position", "find_in_set", "format",
    "now", "curdate", "curtime", "sysdate", "current_date", "current_time",
    "current_timestamp", "date_add", "date_sub", "datediff", "timestampdiff",
    "date_format", "str_to_date", "year", "month", "day", "hour", "minute",
    "second", "week", "weekday", "quarter", "extract",
    "cast", "convert", "ascii", "ord", "char", "hex", "unhex", "bin",
    "md5", "sha1", "sha2", "uuid", "rand", "sleep", "benchmark",
    "row_number", "rank", "dense_rank", "ntile", "lag", "lead",
    "first_value", "last_value", "nth_value",
    "group_concat", "string_agg", "array_agg", "json_object", "json_array",
    "json_extract", "json_unquote", "json_set", "json_insert", "json_replace",
].map((k) => k.toLowerCase()));
const decoCache$1 = new Map();
function tokenMark$1(type) {
    let deco = decoCache$1.get(type);
    if (!deco) {
        deco = view.Decoration.mark({ class: `cm-${type}` });
        decoCache$1.set(type, deco);
    }
    return deco;
}
function isSqlLang(info) {
    var _a;
    const lang = (_a = info.trim().toLowerCase().split(/[\s:{]/)[0]) !== null && _a !== void 0 ? _a : "";
    return SQL_LANGS.has(lang);
}
function fenceLang$1(text) {
    const trimmed = text.trimStart();
    if (!trimmed.startsWith("```")) {
        return null;
    }
    return trimmed.slice(3).trim();
}
/** 标识符：英文/下划线/中文等字母数字 */
const IDENT_RE = /^[\p{L}_][\p{L}\p{N}_$]*/u;
const NUMBER_RE$1 = /^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/;
const DELIMITER_MARK_RE = /^\$\$/;
function tokenizeLine(from, text, builder) {
    var _a;
    let i = 0;
    const n = text.length;
    const add = (start, end, type) => {
        if (end > start) {
            builder.add(from + start, from + end, tokenMark$1(type));
        }
    };
    while (i < n) {
        const ch = text[i];
        if (ch === " " || ch === "\t") {
            i++;
            continue;
        }
        // 行注释 --
        if (ch === "-" && text[i + 1] === "-") {
            add(i, n, "comment");
            return;
        }
        // 井号注释（MySQL）
        if (ch === "#") {
            add(i, n, "comment");
            return;
        }
        // 块注释 /* ... */（单行内）
        if (ch === "/" && text[i + 1] === "*") {
            const close = text.indexOf("*/", i + 2);
            if (close >= 0) {
                add(i, close + 2, "comment");
                i = close + 2;
            }
            else {
                add(i, n, "comment");
                return;
            }
            continue;
        }
        // 单引号 / 双引号字符串（含 '' / "" 转义）
        if (ch === "'" || ch === '"') {
            const quote = ch;
            let j = i + 1;
            while (j < n) {
                if (text[j] === "\\") {
                    j += 2;
                    continue;
                }
                if (text[j] === quote) {
                    if (text[j + 1] === quote) {
                        j += 2;
                        continue;
                    }
                    j++;
                    break;
                }
                j++;
            }
            add(i, j, "string");
            i = j;
            continue;
        }
        // 反引号标识符
        if (ch === "`") {
            let j = i + 1;
            while (j < n && text[j] !== "`") {
                j++;
            }
            if (j < n) {
                j++;
            }
            add(i, j, "variable-2");
            i = j;
            continue;
        }
        // [bracket] 标识符（T-SQL）
        if (ch === "[") {
            const close = text.indexOf("]", i + 1);
            if (close > i) {
                add(i, close + 1, "variable-2");
                i = close + 1;
                continue;
            }
        }
        const rest = text.slice(i);
        // MySQL DELIMITER 常用 $$
        if (DELIMITER_MARK_RE.test(rest)) {
            add(i, i + 2, "meta");
            i += 2;
            continue;
        }
        const num = rest.match(NUMBER_RE$1);
        if (num && (i === 0 || !/[\p{L}_]/u.test((_a = text[i - 1]) !== null && _a !== void 0 ? _a : ""))) {
            // 避免把标识符中间的数字吃掉；前面已用 IDENT 优先
            add(i, i + num[0].length, "number");
            i += num[0].length;
            continue;
        }
        const ident = rest.match(IDENT_RE);
        if (ident) {
            const raw = ident[0];
            const core = raw.toLowerCase();
            if (KEYWORDS.has(core)) {
                add(i, i + raw.length, "keyword");
            }
            else if (TYPES.has(core)) {
                add(i, i + raw.length, "builtin");
            }
            else if (BUILTINS.has(core)) {
                add(i, i + raw.length, "def");
            }
            else {
                add(i, i + raw.length, "variable");
            }
            i += raw.length;
            continue;
        }
        if ("=<>!+-*/%&|^~".includes(ch)) {
            // 双字符运算符
            const two = text.slice(i, i + 2);
            if (["<>", "!=", "<=", ">=", "||", "&&", "<<", ">>", ":="].includes(two)) {
                add(i, i + 2, "operator");
                i += 2;
            }
            else {
                add(i, i + 1, "operator");
                i++;
            }
            continue;
        }
        if ("(),.;:".includes(ch)) {
            add(i, i + 1, "operator");
            i++;
            continue;
        }
        i++;
    }
}
function buildDecorations$2(view) {
    const builder = new state.RangeSetBuilder();
    const doc = view.state.doc;
    let lang = null;
    for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
        const line = doc.line(lineNo);
        const info = fenceLang$1(line.text);
        if (info !== null) {
            if (lang === null) {
                lang = info;
            }
            else {
                lang = null;
            }
            continue;
        }
        if (lang !== null && isSqlLang(lang)) {
            tokenizeLine(line.from, line.text, builder);
        }
    }
    return builder.finish();
}
const refreshSqlHighlightEffect = state.StateEffect.define();
const sqlHighlightPlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildDecorations$2(view);
    }
    update(update) {
        const forced = update.transactions.some((tr) => tr.effects.some((e) => e.is(refreshSqlHighlightEffect)));
        if (update.docChanged || update.viewportChanged || forced) {
            this.decorations = buildDecorations$2(update.view);
        }
    }
}, {
    decorations: (v) => v.decorations,
});
function createSqlHighlightExtension() {
    return sqlHighlightPlugin;
}
function refreshSqlHighlight(app) {
    app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (!(view instanceof ObsidianApi.MarkdownView) || view.getMode() !== "source") {
            return;
        }
        const cm = view.editor.cm;
        if (cm) {
            cm.dispatch({ effects: refreshSqlHighlightEffect.of(null) });
        }
    });
}
/** 阅读视图：给 Prism 补上 sql 方言别名（Obsidian 通常已有 sql） */
function registerSqlPrismLanguages(prism) {
    const existing = prism.languages.sql;
    const grammar = existing !== null && existing !== void 0 ? existing : {
        comment: {
            pattern: /(^|[^\\])(?:\/\*[\s\S]*?\*\/|(?:--|\#).*)/,
            lookbehind: true,
        },
        string: {
            pattern: /'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`/,
            greedy: true,
        },
        keyword: new RegExp(`\\b(?:${[...KEYWORDS].sort((a, b) => b.length - a.length).join("|")})\\b`, "i"),
        boolean: /\b(?:true|false|null)\b/i,
        number: /\b0x[\da-f]+\b|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/i,
        operator: /[-+*/=%^~]|&&?|\|\|?|!=?|<>|<<|>>|<=?|>=?|:=/,
        punctuation: /[;[\](),.]/,
        function: new RegExp(`\\b(?:${[...BUILTINS].sort((a, b) => b.length - a.length).join("|")})(?=\\s*\\()`, "i"),
    };
    for (const lang of SQL_LANGS) {
        if (!prism.languages[lang]) {
            prism.languages[lang] = grammar;
        }
    }
}

/** JSP / JSPX。源码模式自己切词，阅读视图走同一套 Prism 语法。 */
const JSP_LANGS = new Set(["jsp", "jspx"]);
const JAVA_KEYWORDS = new Set(("abstract assert break case catch class const continue default do else enum extends final finally " +
    "for goto if implements import instanceof interface native new package private protected public " +
    "return static strictfp super switch synchronized this throw throws transient try volatile while " +
    "true false null var yield record sealed permits").split(/\s+/));
const JAVA_TYPES = new Set("void boolean byte char short int long float double".split(/\s+/));
/** JSP 隐式对象。按类型色显示，和方法调用分开。 */
const IMPLICIT = new Set("request response session out pageContext application config page exception".split(/\s+/));
const EL_KEYWORDS = new Set("empty not and or eq ne lt gt le ge div mod true false null instanceof new".split(/\s+/));
const NUMBER_BODY = /(?:0[xX][0-9a-fA-F]+[lL]?|0[bB][01]+[lL]?|(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?[fFdD]?|\d+(?:[eE][+-]?\d+)?[lLfFdD]?)/;
const NUMBER_RE = new RegExp("^" + NUMBER_BODY.source);
const ENTITY_BODY = /&(?:#\d+|#x[\da-fA-F]+|[A-Za-z][A-Za-z0-9]+);/;
const ENTITY_RE = new RegExp("^" + ENTITY_BODY.source);
const decoCache = new Map();
const jspLine = view.Decoration.line({ class: "fh-jsp" });
function tokenMark(cls) {
    let deco = decoCache.get(cls);
    if (!deco) {
        deco = view.Decoration.mark({ class: cls });
        decoCache.set(cls, deco);
    }
    return deco;
}
function languageId(info) {
    var _a;
    let lang = info.trim().toLowerCase();
    const braced = lang.match(/^\{[.#]?([^}\s]+)/);
    if (braced) {
        lang = braced[1];
    }
    else {
        lang = (_a = lang.split(/[\s:]/)[0]) !== null && _a !== void 0 ? _a : "";
    }
    return lang.replace(/^\.+/, "");
}
function isJspLang(info) {
    return JSP_LANGS.has(languageId(info));
}
function fenceAt(text) {
    const match = /^(?: {0,3}|\t)(```+|~~~+)(.*)$/.exec(text);
    if (!match) {
        return null;
    }
    const marker = match[1];
    const char = marker[0] === "~" ? "~" : "`";
    return { char, lang: match[2].trim() };
}
function freshState() {
    return { stack: [{ kind: "html" }] };
}
function javaFrame() {
    return { kind: "java", block: false, quote: null };
}
function popFrame(stack) {
    if (stack.length > 1) {
        stack.pop();
    }
}
function isCall(text, i) {
    let j = i;
    while (text[j] === " " || text[j] === "\t") {
        j++;
    }
    return text[j] === "(";
}
function isTagOpen(text, i) {
    var _a;
    if (text[i] !== "<") {
        return false;
    }
    const next = text[i + 1];
    if (next === "/") {
        return /[A-Za-z]/.test((_a = text[i + 2]) !== null && _a !== void 0 ? _a : "");
    }
    return /[A-Za-z]/.test(next !== null && next !== void 0 ? next : "");
}
function htmlBoundary(text, i) {
    if (text.startsWith("<%", i) || text.startsWith("<!--", i) || text.startsWith("<![CDATA[", i) || text.startsWith("<?", i)) {
        return true;
    }
    if (/^<!DOCTYPE/i.test(text.slice(i, i + 10))) {
        return true;
    }
    if ((text.startsWith("${", i) || text.startsWith("#{", i)) && text[i - 1] !== "\\") {
        return true;
    }
    if (isTagOpen(text, i)) {
        return true;
    }
    return text[i] === "&" && ENTITY_RE.test(text.slice(i));
}
function consumeHtmlToken(text, i, stack, push) {
    if (text.startsWith("<%--", i)) {
        push(i, i + 4, "fh-jsp-comment");
        stack.push({ kind: "jsp-comment" });
        return i + 4;
    }
    if (text.startsWith("<%@", i)) {
        push(i, i + 3, "fh-jsp-delim");
        stack.push({ kind: "dir", phase: "name" });
        return i + 3;
    }
    if (text.startsWith("<%!", i)) {
        push(i, i + 3, "fh-jsp-delim");
        stack.push(javaFrame());
        return i + 3;
    }
    if (text.startsWith("<%=", i)) {
        push(i, i + 3, "fh-jsp-delim");
        stack.push(javaFrame());
        return i + 3;
    }
    if (text.startsWith("<%", i)) {
        push(i, i + 2, "fh-jsp-delim");
        stack.push(javaFrame());
        return i + 2;
    }
    if (text.startsWith("<!--", i)) {
        push(i, i + 4, "fh-jsp-comment");
        stack.push({ kind: "html-comment" });
        return i + 4;
    }
    if (text.startsWith("<![CDATA[", i)) {
        push(i, i + 9, "fh-jsp-delim");
        stack.push({ kind: "cdata" });
        return i + 9;
    }
    if (/^<!DOCTYPE/i.test(text.slice(i))) {
        const end = text.indexOf(">", i);
        if (end < 0) {
            push(i, text.length, "fh-jsp-delim");
            return text.length;
        }
        push(i, end + 1, "fh-jsp-delim");
        return end + 1;
    }
    if (text.startsWith("<?", i)) {
        push(i, i + 2, "fh-jsp-delim");
        stack.push({ kind: "pi" });
        return i + 2;
    }
    if ((text.startsWith("${", i) || text.startsWith("#{", i)) && text[i - 1] !== "\\") {
        push(i, i + 2, "fh-jsp-delim");
        stack.push({ kind: "el", depth: 1, quote: null });
        return i + 2;
    }
    if (isTagOpen(text, i)) {
        const len = text[i + 1] === "/" ? 2 : 1;
        push(i, i + len, "fh-jsp-delim");
        stack.push({ kind: "tag", phase: "name" });
        return i + len;
    }
    if (text[i] === "&") {
        const ent = ENTITY_RE.exec(text.slice(i));
        if (ent) {
            push(i, i + ent[0].length, "fh-jsp-string");
            return i + ent[0].length;
        }
    }
    return i;
}
function scanHtml(text, i, stack, push) {
    if (htmlBoundary(text, i)) {
        const next = consumeHtmlToken(text, i, stack, push);
        if (next > i) {
            return next;
        }
    }
    let j = i + 1;
    while (j < text.length && !htmlBoundary(text, j)) {
        j++;
    }
    push(i, j, "fh-jsp-plain");
    return j;
}
function consumeUntil(text, i, marker, cls, stack, push) {
    const at = text.indexOf(marker, i);
    if (at < 0) {
        if (i < text.length) {
            push(i, text.length, cls);
        }
        return text.length;
    }
    push(i, at + marker.length, cls);
    popFrame(stack);
    return at + marker.length;
}
function scanPi(text, i, stack, push) {
    const at = text.indexOf("?>", i);
    if (at < 0) {
        if (i < text.length) {
            push(i, text.length, "fh-jsp-tag");
        }
        return text.length;
    }
    if (at > i) {
        push(i, at, "fh-jsp-tag");
    }
    push(at, at + 2, "fh-jsp-delim");
    popFrame(stack);
    return at + 2;
}
function scanTag(text, i, frame, stack, push) {
    const isDir = frame.kind === "dir";
    if (isDir && text.startsWith("%>", i)) {
        push(i, i + 2, "fh-jsp-delim");
        popFrame(stack);
        return i + 2;
    }
    if (!isDir && text.startsWith("/>", i)) {
        push(i, i + 2, "fh-jsp-delim");
        popFrame(stack);
        return i + 2;
    }
    if (!isDir && text[i] === ">") {
        push(i, i + 1, "fh-jsp-delim");
        popFrame(stack);
        return i + 1;
    }
    if (frame.phase === "name") {
        if (text[i] === " " || text[i] === "\t") {
            let j = i + 1;
            while (text[j] === " " || text[j] === "\t") {
                j++;
            }
            push(i, j, "fh-jsp-plain");
            return j;
        }
        const name = /^[A-Za-z_][\w:.-]*/.exec(text.slice(i));
        if (name && name[0].length > 0) {
            push(i, i + name[0].length, isDir ? "fh-jsp-keyword" : "fh-jsp-tag");
            frame.phase = "after";
            return i + name[0].length;
        }
        frame.phase = "after";
    }
    if (text[i] === " " || text[i] === "\t") {
        let j = i + 1;
        while (text[j] === " " || text[j] === "\t") {
            j++;
        }
        push(i, j, "fh-jsp-plain");
        return j;
    }
    if (text[i] === '"' || text[i] === "'") {
        push(i, i + 1, "fh-jsp-string");
        frame.phase = "after";
        stack.push({ kind: "attr-string", quote: text[i] === "'" ? "'" : '"' });
        return i + 1;
    }
    if (text[i] === "=") {
        push(i, i + 1, "fh-jsp-plain");
        frame.phase = "eq";
        return i + 1;
    }
    let j = i;
    while (j < text.length) {
        const ch = text[j];
        if (ch === " " || ch === "\t" || ch === "=" || ch === "<" || ch === ">" || ch === '"' || ch === "'" || ch === "/") {
            break;
        }
        if (ch === "%" && text[j + 1] === ">") {
            break;
        }
        j++;
    }
    if (j > i) {
        const cls = frame.phase === "eq" ? "fh-jsp-string" : "fh-jsp-attr";
        push(i, j, cls);
        frame.phase = "after";
        return j;
    }
    push(i, i + 1, "fh-jsp-plain");
    return i + 1;
}
function scanAttrString(text, i, frame, stack, push) {
    if (text.startsWith("\\${", i) || text.startsWith("\\#{", i)) {
        push(i, Math.min(text.length, i + 3), "fh-jsp-string");
        return Math.min(text.length, i + 3);
    }
    if ((text.startsWith("${", i) || text.startsWith("#{", i)) && text[i - 1] !== "\\") {
        push(i, i + 2, "fh-jsp-delim");
        stack.push({ kind: "el", depth: 1, quote: null });
        return i + 2;
    }
    if (text[i] === "\\") {
        push(i, Math.min(text.length, i + 2), "fh-jsp-string");
        return Math.min(text.length, i + 2);
    }
    if (text[i] === frame.quote) {
        push(i, i + 1, "fh-jsp-string");
        popFrame(stack);
        return i + 1;
    }
    let j = i + 1;
    while (j < text.length) {
        if (text[j] === frame.quote || text[j] === "\\") {
            break;
        }
        if ((text[j] === "$" || text[j] === "#") && text[j + 1] === "{" && text[j - 1] !== "\\") {
            break;
        }
        j++;
    }
    push(i, j, "fh-jsp-string");
    return j;
}
function scanEl(text, i, frame, stack, push) {
    if (frame.quote) {
        if (text[i] === "\\") {
            push(i, Math.min(text.length, i + 2), "fh-jsp-string");
            return Math.min(text.length, i + 2);
        }
        if (text[i] === frame.quote) {
            push(i, i + 1, "fh-jsp-string");
            frame.quote = null;
            return i + 1;
        }
        let j = i + 1;
        while (j < text.length && text[j] !== frame.quote && text[j] !== "\\") {
            j++;
        }
        push(i, j, "fh-jsp-string");
        return j;
    }
    if (text[i] === '"' || text[i] === "'") {
        frame.quote = text[i] === "'" ? "'" : '"';
        push(i, i + 1, "fh-jsp-string");
        return i + 1;
    }
    if (text.startsWith("${", i) || text.startsWith("#{", i)) {
        push(i, i + 2, "fh-jsp-delim");
        frame.depth++;
        return i + 2;
    }
    if (text[i] === "{") {
        push(i, i + 1, "fh-jsp-plain");
        frame.depth++;
        return i + 1;
    }
    if (text[i] === "}") {
        frame.depth--;
        if (frame.depth <= 0) {
            push(i, i + 1, "fh-jsp-delim");
            popFrame(stack);
        }
        else {
            push(i, i + 1, "fh-jsp-plain");
        }
        return i + 1;
    }
    const ident = /^[A-Za-z_][\w]*/.exec(text.slice(i));
    if (ident && ident[0].length > 0) {
        const word = ident[0];
        let cls = "fh-jsp-el";
        if (EL_KEYWORDS.has(word)) {
            cls = "fh-jsp-keyword";
        }
        else if (isCall(text, i + word.length)) {
            cls = "fh-jsp-func";
        }
        push(i, i + word.length, cls);
        return i + word.length;
    }
    const num = NUMBER_RE.exec(text.slice(i));
    if (num) {
        push(i, i + num[0].length, "fh-jsp-number");
        return i + num[0].length;
    }
    if (text[i] === " " || text[i] === "\t") {
        let j = i + 1;
        while (text[j] === " " || text[j] === "\t") {
            j++;
        }
        push(i, j, "fh-jsp-plain");
        return j;
    }
    push(i, i + 1, "fh-jsp-plain");
    return i + 1;
}
function closeScriptlet(text, i, stack, push) {
    push(i, i + 2, "fh-jsp-delim");
    popFrame(stack);
    return i + 2;
}
function scanJava(text, i, frame, stack, push) {
    var _a, _b;
    if (frame.block) {
        const commentEnd = text.indexOf("*/", i);
        const scriptEnd = text.indexOf("%>", i);
        if (scriptEnd >= 0 && (commentEnd < 0 || scriptEnd < commentEnd)) {
            if (scriptEnd > i) {
                push(i, scriptEnd, "fh-jsp-comment");
            }
            return closeScriptlet(text, scriptEnd, stack, push);
        }
        if (commentEnd < 0) {
            if (i < text.length) {
                push(i, text.length, "fh-jsp-comment");
            }
            return text.length;
        }
        push(i, commentEnd + 2, "fh-jsp-comment");
        frame.block = false;
        return commentEnd + 2;
    }
    if (frame.quote) {
        if (text.startsWith("%\\>", i)) {
            push(i, Math.min(text.length, i + 3), "fh-jsp-string");
            return Math.min(text.length, i + 3);
        }
        if (text.startsWith("%>", i)) {
            return closeScriptlet(text, i, stack, push);
        }
        if (text[i] === "\\") {
            push(i, Math.min(text.length, i + 2), "fh-jsp-string");
            return Math.min(text.length, i + 2);
        }
        if (text[i] === frame.quote) {
            push(i, i + 1, "fh-jsp-string");
            frame.quote = null;
            return i + 1;
        }
        let j = i + 1;
        while (j < text.length && text[j] !== frame.quote && text[j] !== "\\" && !text.startsWith("%>", j)) {
            j++;
        }
        push(i, j, "fh-jsp-string");
        return j;
    }
    if (text.startsWith("%\\>", i)) {
        push(i, Math.min(text.length, i + 3), "fh-jsp-plain");
        return Math.min(text.length, i + 3);
    }
    if (text.startsWith("%>", i)) {
        return closeScriptlet(text, i, stack, push);
    }
    if (text[i] === " " || text[i] === "\t") {
        let j = i + 1;
        while (text[j] === " " || text[j] === "\t") {
            j++;
        }
        push(i, j, "fh-jsp-plain");
        return j;
    }
    if (text.startsWith("//", i)) {
        const scriptEnd = text.indexOf("%>", i);
        if (scriptEnd >= 0) {
            push(i, scriptEnd, "fh-jsp-comment");
            return closeScriptlet(text, scriptEnd, stack, push);
        }
        push(i, text.length, "fh-jsp-comment");
        return text.length;
    }
    if (text.startsWith("/*", i)) {
        frame.block = true;
        push(i, i + 2, "fh-jsp-comment");
        return i + 2;
    }
    if (text[i] === '"' || text[i] === "'") {
        frame.quote = text[i] === "'" ? "'" : '"';
        push(i, i + 1, "fh-jsp-string");
        return i + 1;
    }
    if (text.startsWith("non-sealed", i) && !/[\w$]/.test((_a = text[i + 10]) !== null && _a !== void 0 ? _a : "")) {
        push(i, i + 10, "fh-jsp-keyword");
        return i + 10;
    }
    if (text[i] === "@") {
        const note = /^@[A-Za-z_][\w]*/.exec(text.slice(i));
        if (note) {
            push(i, i + note[0].length, "fh-jsp-delim");
            return i + note[0].length;
        }
    }
    const ident = /^[A-Za-z_$][\w$]*/.exec(text.slice(i));
    if (ident && ident[0].length > 0) {
        const word = ident[0];
        let cls = "fh-jsp-var";
        if (JAVA_TYPES.has(word) || IMPLICIT.has(word) || /^[A-Z]/.test(word)) {
            cls = "fh-jsp-type";
        }
        else if (JAVA_KEYWORDS.has(word)) {
            cls = "fh-jsp-keyword";
        }
        else if (isCall(text, i + word.length)) {
            cls = "fh-jsp-func";
        }
        push(i, i + word.length, cls);
        return i + word.length;
    }
    const num = NUMBER_RE.exec(text.slice(i));
    if (num && !/[A-Za-z_$]/.test((_b = text[i - 1]) !== null && _b !== void 0 ? _b : "")) {
        push(i, i + num[0].length, "fh-jsp-number");
        return i + num[0].length;
    }
    push(i, i + 1, "fh-jsp-plain");
    return i + 1;
}
/** 切一行。state 跨行保持，用来接住没写完的脚本、注释和标签。 */
function scanJspLine(text, state) {
    const stack = state.stack.map((frame) => (Object.assign({}, frame)));
    if (stack.length === 0) {
        stack.push({ kind: "html" });
    }
    const pieces = [];
    const push = (from, to, cls) => {
        if (to <= from) {
            return;
        }
        const prev = pieces[pieces.length - 1];
        if (prev && prev.cls === cls && prev.to === from) {
            prev.to = to;
            return;
        }
        pieces.push({ from, to, cls });
    };
    let i = 0;
    const n = text.length;
    let guard = 0;
    while (i < n && guard <= n + 8) {
        guard++;
        const before = i;
        const frame = stack[stack.length - 1];
        if (frame.kind === "html") {
            i = scanHtml(text, i, stack, push);
        }
        else if (frame.kind === "tag" || frame.kind === "dir") {
            i = scanTag(text, i, frame, stack, push);
        }
        else if (frame.kind === "html-comment") {
            i = consumeUntil(text, i, "-->", "fh-jsp-comment", stack, push);
        }
        else if (frame.kind === "jsp-comment") {
            i = consumeUntil(text, i, "--%>", "fh-jsp-comment", stack, push);
        }
        else if (frame.kind === "cdata") {
            i = consumeUntil(text, i, "]]>", "fh-jsp-string", stack, push);
        }
        else if (frame.kind === "pi") {
            i = scanPi(text, i, stack, push);
        }
        else if (frame.kind === "java") {
            i = scanJava(text, i, frame, stack, push);
        }
        else if (frame.kind === "el") {
            i = scanEl(text, i, frame, stack, push);
        }
        else if (frame.kind === "attr-string") {
            i = scanAttrString(text, i, frame, stack, push);
        }
        if (i <= before) {
            push(before, Math.min(n, before + 1), "fh-jsp-plain");
            i = before + 1;
        }
    }
    return { pieces, state: { stack } };
}
function buildDecorations$1(view) {
    const builder = new state.RangeSetBuilder();
    const doc = view.state.doc;
    let fence = null;
    let state$1 = freshState();
    for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
        const line = doc.line(lineNo);
        const found = fenceAt(line.text);
        if (fence) {
            if (found && found.char === fence.char && found.lang === "") {
                fence = null;
                state$1 = freshState();
                continue;
            }
            if (!isJspLang(fence.lang)) {
                continue;
            }
            builder.add(line.from, line.from, jspLine);
            const scanned = scanJspLine(line.text, state$1);
            state$1 = scanned.state;
            for (const piece of scanned.pieces) {
                builder.add(line.from + piece.from, line.from + piece.to, tokenMark(piece.cls));
            }
            continue;
        }
        if (found) {
            fence = found;
            state$1 = freshState();
        }
    }
    return builder.finish();
}
const jspHighlightPlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildDecorations$1(view);
    }
    update(update) {
        if (update.docChanged) {
            this.decorations = buildDecorations$1(update.view);
        }
    }
}, {
    decorations: (value) => value.decorations,
});
/** 源码模式：JSP 模板、脚本和 EL 分开上色。 */
function createJspHighlightExtension() {
    return jspHighlightPlugin;
}
function wordPattern(words) {
    const body = [...words].sort((a, b) => b.length - a.length).join("|");
    return new RegExp(`\\b(?:${body})\\b`);
}
function minimalJavaGrammar() {
    return {
        comment: [
            { pattern: /\/\*[\s\S]*?(?:\*\/|$)/, greedy: true },
            { pattern: /(^|[^\\])\/\/.*/, lookbehind: true, greedy: true },
        ],
        string: {
            pattern: /"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])'/,
            greedy: true,
        },
        keyword: wordPattern(JAVA_KEYWORDS),
        number: NUMBER_BODY,
        function: /\b[A-Za-z_]\w*(?=\s*\()/,
        "class-name": /\b[A-Z][\w]*/,
    };
}
/** 阅读视图：注册 jsp / jspx。有 Java 语法时嵌进去。 */
function registerJspPrismLanguages(prism) {
    const java = prism.languages.java;
    const javaGrammar = java && typeof java === "object" ? java : minimalJavaGrammar();
    const grammar = {
        comment: [
            { pattern: /<%--[\s\S]*?--%>/, greedy: true },
            { pattern: /<!--[\s\S]*?-->/, greedy: true },
        ],
        directive: {
            pattern: /<%@[\s\S]*?%>/,
            greedy: true,
            inside: {
                punctuation: /<%@|%>/,
                string: { pattern: /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/, greedy: true },
                keyword: /\b(?:page|include|taglib|tag|attribute|variable|tagdir|uri|prefix|language|contentType|pageEncoding|import|session|buffer|autoFlush|isThreadSafe|info|errorPage|isErrorPage|extends)\b/,
                "attr-name": /[^\s=<>"'/]+(?=\s*=)/,
            },
        },
        expression: {
            pattern: /<%=[\s\S]*?%>/,
            greedy: true,
            inside: {
                punctuation: /<%=|%>/,
                rest: javaGrammar,
            },
        },
        declaration: {
            pattern: /<%![\s\S]*?%>/,
            greedy: true,
            inside: {
                punctuation: /<%!|%>/,
                rest: javaGrammar,
            },
        },
        scriptlet: {
            pattern: /<%(?![@=!%-])[\s\S]*?%>/,
            greedy: true,
            inside: {
                punctuation: /<%|%>/,
                rest: javaGrammar,
            },
        },
        el: {
            pattern: /[$]\{[\s\S]*?\}|#\{[\s\S]*?\}/,
            greedy: true,
            inside: {
                string: { pattern: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/, greedy: true },
                keyword: wordPattern(EL_KEYWORDS),
                punctuation: /[()[\].]/,
            },
        },
        cdata: {
            pattern: /<!\[CDATA\[[\s\S]*?\]\]>/,
            greedy: true,
            alias: "string",
        },
        tag: {
            pattern: /<\/?[A-Za-z][\w:.-]*\b/,
            inside: {
                punctuation: /^<\/?/,
                tag: /[\w:.-]+/,
            },
        },
        "attr-value": {
            pattern: /=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/,
            inside: {
                punctuation: /^=/,
                string: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/,
            },
        },
        "attr-name": /[^\s>"'=/]+(?=\s*=)/,
        entity: {
            pattern: ENTITY_BODY,
            alias: "string",
        },
        punctuation: /[<>/]/,
    };
    for (const lang of JSP_LANGS) {
        prism.languages[lang] = grammar;
    }
}

/**
 * 阅读视图和实时预览会把 callout 重新渲染。
 * 高亮若只留在源码装饰上，不编辑时看不见，悬停框也会贴着整块 callout。
 * 渲染之后按原文把高亮补回文字上，弹出层就能挨着高亮。
 */
function registerAnnoCalloutProcessor(plugin) {
    plugin.registerMarkdownPostProcessor((el, ctx) => {
        revealCalloutAnnotations(el, ctx);
    }, 100);
}
function revealCalloutAnnotations(el, ctx) {
    for (const callout of collectCallouts(el)) {
        revealEscapedAnnos(callout);
        const anns = annotationsInCallout(callout, el, ctx);
        if (!anns.length || callout.querySelectorAll(".fh-anno").length >= anns.length) {
            continue;
        }
        const content = callout.querySelector(":scope > .callout-content");
        const title = callout.querySelector(":scope > .callout-title .callout-title-inner, :scope > .callout-title");
        const body = content instanceof HTMLElement ? content : callout;
        for (const ann of anns) {
            if (alreadyWrapped(callout, ann)) {
                continue;
            }
            if (!wrapAnnotation(body, ann) && title instanceof HTMLElement && title !== body) {
                wrapAnnotation(title, ann);
            }
        }
    }
}
function annotationsInCallout(callout, el, ctx) {
    var _a;
    const info = (_a = ctx.getSectionInfo(callout)) !== null && _a !== void 0 ? _a : ctx.getSectionInfo(el);
    if (!info) {
        return [];
    }
    const source = info.text.split("\n").slice(info.lineStart, info.lineEnd + 1).join("\n");
    return findAnnotations(source).filter((ann) => annoVisibleText(ann.inner).length > 0);
}
function collectCallouts(el) {
    const found = [];
    const add = (node) => {
        if (node && !found.includes(node)) {
            found.push(node);
        }
    };
    if (el.classList.contains("callout")) {
        add(el);
    }
    el.querySelectorAll(".callout").forEach((node) => add(node));
    if (el.classList.contains("callout-content")) {
        const parent = el.closest(".callout");
        add(parent instanceof HTMLElement ? parent : null);
    }
    return found;
}
function alreadyWrapped(root, ann) {
    const id = ann.id.trim();
    return id !== "" && !!root.querySelector(`.fh-anno[data-fh-id="${id}"]`);
}
function fillAnnoSpan(span, ann) {
    span.className = "fh-anno";
    span.dataset.color = ann.color;
    if (ann.id) {
        span.dataset.fhId = ann.id;
    }
    if (ann.comment) {
        span.dataset.comment = ann.comment;
    }
}
function revealEscapedAnnos(root) {
    var _a, _b;
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
        if (((_a = current.textContent) !== null && _a !== void 0 ? _a : "").includes("fh-anno")) {
            nodes.push(current);
        }
        current = walker.nextNode();
    }
    for (const text of nodes) {
        if ((_b = text.parentElement) === null || _b === void 0 ? void 0 : _b.closest(".fh-anno")) {
            continue;
        }
        const decoded = text.data.includes("&lt;") ? decodeBasic(text.data) : text.data;
        const anns = decoded.includes("fh-anno") ? findAnnotations(decoded) : [];
        if (!anns.length) {
            continue;
        }
        const frag = document.createDocumentFragment();
        let cursor = 0;
        for (const ann of anns) {
            if (ann.from > cursor) {
                frag.append(decoded.slice(cursor, ann.from));
            }
            const span = document.createElement("span");
            fillAnnoSpan(span, ann);
            span.textContent = ann.inner;
            frag.append(span);
            cursor = ann.to;
        }
        if (cursor < decoded.length) {
            frag.append(decoded.slice(cursor));
        }
        text.replaceWith(frag);
    }
}
function decodeBasic(text) {
    return text
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}
function collectText(root) {
    const pieces = [];
    let raw = "";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
        const text = current;
        const parent = text.parentElement;
        if (parent && !parent.closest(".fh-anno, script, style, code, pre")) {
            pieces.push({ node: text, start: raw.length });
            raw += text.data;
        }
        current = walker.nextNode();
    }
    return { raw, pieces };
}
/** 把空白折成一个空格，并记下每个可见字符在原串里的位置 */
function collapse(value) {
    const map = [];
    let text = "";
    let spaced = false;
    for (let i = 0; i < value.length; i++) {
        if (/\s/.test(value[i])) {
            spaced = text.length > 0;
            continue;
        }
        if (spaced) {
            text += " ";
            map.push(i);
            spaced = false;
        }
        text += value[i];
        map.push(i);
    }
    return { text, map };
}
function boundaryOk(text, at, length) {
    const ascii = /[A-Za-z0-9]/;
    const before = at > 0 ? text.charAt(at - 1) : "";
    const after = text.charAt(at + length);
    if (before && ascii.test(before) && ascii.test(text.charAt(at))) {
        return false;
    }
    if (after && ascii.test(after) && ascii.test(text.charAt(at + length - 1))) {
        return false;
    }
    return true;
}
function wrapAnnotation(root, ann) {
    const needle = annoVisibleText(ann.inner);
    if (!needle) {
        return false;
    }
    const { raw, pieces } = collectText(root);
    const norm = collapse(raw);
    let from = 0;
    while (from <= norm.text.length - needle.length) {
        const at = norm.text.indexOf(needle, from);
        if (at < 0 || norm.map.length < at + needle.length) {
            return false;
        }
        if (!boundaryOk(norm.text, at, needle.length)) {
            from = at + 1;
            continue;
        }
        const rawStart = norm.map[at];
        const rawEnd = norm.map[at + needle.length - 1] + 1;
        return surround(pieces, rawStart, rawEnd, ann);
    }
    return false;
}
function surround(pieces, rawStart, rawEnd, ann) {
    const involved = pieces.filter((piece) => {
        const end = piece.start + piece.node.data.length;
        return end > rawStart && piece.start < rawEnd;
    });
    if (!involved.length) {
        return false;
    }
    const first = involved[0];
    const last = involved[involved.length - 1];
    const firstCut = Math.max(0, rawStart - first.start);
    let startNode = first.node;
    if (firstCut > 0 && firstCut < startNode.data.length) {
        startNode = startNode.splitText(firstCut);
    }
    const endNode = last.node === first.node ? startNode : last.node;
    const endBase = last.node === first.node ? first.start + firstCut : last.start;
    const endCut = rawEnd - endBase;
    if (endCut > 0 && endCut < endNode.data.length) {
        endNode.splitText(endCut);
    }
    const span = document.createElement("span");
    fillAnnoSpan(span, ann);
    const range = document.createRange();
    try {
        range.setStart(startNode, 0);
        range.setEnd(endNode, endNode.data.length);
        try {
            range.surroundContents(span);
        }
        catch (_a) {
            span.appendChild(range.extractContents());
            range.insertNode(span);
        }
        return true;
    }
    catch (_b) {
        return false;
    }
}

const MARK = /^@(stem|answer|analysis|book|h|v)(?:[ \t]+(.*))?$/;
function emptyPiece(label) {
    return { label, stem: "", answer: "", analysis: "", book: "" };
}
function trimBlock(text) {
    return text.replace(/^\n+/, "").replace(/\s+$/, "");
}
const TASK_LINE = /^(\s*(?:[-*+]|\d+[.)])\s*)\[[ xX]\](.*)$/;
/** 单项选择：同一组连续选项里只保留点中的那一项；再点一次则取消。 */
function setStemChoice(stem, optionIndex, on) {
    const lines = stem.split("\n");
    const taskAt = [];
    for (let i = 0; i < lines.length; i++) {
        if (TASK_LINE.test(lines[i]))
            taskAt.push(i);
    }
    if (optionIndex < 0 || optionIndex >= taskAt.length)
        return stem;
    let start = optionIndex;
    let end = optionIndex;
    while (start > 0 && taskAt[start] === taskAt[start - 1] + 1)
        start--;
    while (end + 1 < taskAt.length && taskAt[end + 1] === taskAt[end] + 1)
        end++;
    for (let n = start; n <= end; n++) {
        const checked = on && n === optionIndex;
        lines[taskAt[n]] = lines[taskAt[n]].replace(TASK_LINE, (_m, pre, rest) => `${pre}[${checked ? "x" : " "}]${rest}`);
    }
    return lines.join("\n");
}
function parseExam(source) {
    var _a;
    const base = emptyPiece("原题");
    const horizontal = [];
    const vertical = [];
    let piece = base;
    let field = null;
    let buf = [];
    const flush = () => {
        if (!field) {
            buf = [];
            return;
        }
        const text = trimBlock(buf.join("\n"));
        piece[field] = piece[field] && text ? `${piece[field]}\n${text}` : text || piece[field];
        buf = [];
    };
    for (const line of source.split(/\r?\n/)) {
        const matched = line.match(MARK);
        if (!matched) {
            if (field)
                buf.push(line);
            continue;
        }
        flush();
        const kind = matched[1];
        const label = ((_a = matched[2]) !== null && _a !== void 0 ? _a : "").trim();
        if (kind === "h" || kind === "v") {
            piece = emptyPiece(label);
            (kind === "h" ? horizontal : vertical).push(piece);
            field = null;
            continue;
        }
        field = kind;
    }
    flush();
    return { base, horizontal, vertical };
}
function isInlineExam(source) {
    return /^@(stem|answer|analysis|book|h|v)(?:\s|$)/m.test(source);
}
function cleanField(text) {
    return text.replace(/^\n+/, "").replace(/\s+$/, "");
}
function writePiece(lines, piece, marker) {
    if (marker !== undefined)
        lines.push(marker);
    const fields = ["stem", "answer", "analysis", "book"];
    for (const field of fields) {
        const text = cleanField(piece[field]);
        if (!text)
            continue;
        lines.push("@" + field);
        lines.push(text);
        lines.push("");
    }
}
/** 把内存里的题目写回 @stem / @answer / @analysis / @book 文本。 */
function serializeExam(doc) {
    const lines = [];
    writePiece(lines, doc.base);
    for (const piece of doc.horizontal) {
        writePiece(lines, piece, piece.label ? `@h ${piece.label}` : "@h");
    }
    for (const piece of doc.vertical) {
        writePiece(lines, piece, piece.label ? `@v ${piece.label}` : "@v");
    }
    return lines.join("\n").replace(/\n+$/, "") + "\n";
}
/** 从一份真题笔记里按出现顺序取出每道 ```exam 题。 */
function listExamSlots(markdown) {
    const lines = markdown.split(/\r?\n/);
    let section = "";
    let title = "";
    const slots = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^#\s+/.test(line) && !/^##\s+/.test(line)) {
            section = line.replace(/^#\s+/, "").trim();
        }
        else if (/^##\s+/.test(line)) {
            title = line.replace(/^##\s+/, "").trim();
        }
        if (line.trim() !== "```exam")
            continue;
        const body = [];
        i += 1;
        while (i < lines.length && lines[i].trim() !== "```") {
            body.push(lines[i]);
            i += 1;
        }
        const spec = body.join("\n").trim();
        if (spec)
            slots.push({ spec, title, section });
    }
    return slots;
}
/** 代码块里只写题号时，到当前笔记旁边的隐藏目录里取题。 */
function examFilePath(sourcePath, spec) {
    const name = spec.trim().replace(/^file:\s*/i, "").replace(/\\/g, "/");
    if (!name || name.split("/").some((part) => part === "..")) {
        throw new Error("题目路径不合法");
    }
    const slash = sourcePath.lastIndexOf("/");
    const dir = slash >= 0 ? sourcePath.slice(0, slash + 1) : "";
    const file = slash >= 0 ? sourcePath.slice(slash + 1) : sourcePath;
    const base = file.replace(/\.md$/i, "");
    if (name.includes("/")) {
        return dir + name.replace(/^\.\//, "");
    }
    const md = /\.md$/i.test(name) ? name : `${name}.md`;
    return `${dir}.${base}/${md}`;
}

const PANELS = [
    { id: "answer", text: "答案" },
    { id: "analysis", text: "解析" },
    { id: "book", text: "课本" },
];
/** 横向是左右箭头，纵向是上下箭头，跟按钮文字同色。 */
function paintAxisIcon(btn, kind) {
    btn.textContent = "";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "fh-exam-axis-icon");
    svg.setAttribute("viewBox", "0 0 32 14");
    svg.setAttribute("aria-hidden", "true");
    const commands = kind === "h"
        ? ["M9.2 1.4 2.4 7 9.2 12.6", "M22.8 1.4 29.6 7 22.8 12.6"]
        : ["M1.6 9.2 8 2.6 14.4 9.2", "M17.6 4.8 24 11.4 30.4 4.8"];
    for (const d of commands) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.appendChild(path);
    }
    btn.appendChild(svg);
}
const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|bmp|svg)$/i;
const IMAGE_TOKEN = /!\[\[([^\]\n]+)\]\]|!\[([^\]]*)\]\(([^)\n]+)\)/g;
/** `![[图.jpg|520]]` 里取出路径和宽度。不是图片的嵌入保持原样。 */
function wikiImageTarget(inner) {
    var _a;
    const pipe = inner.indexOf("|");
    const path = (pipe >= 0 ? inner.slice(0, pipe) : inner).split("#")[0].trim();
    if (!IMAGE_EXT.test(path.split("?")[0]))
        return null;
    const alias = pipe >= 0 ? inner.slice(pipe + 1).trim() : "";
    const width = (_a = alias.match(/^(\d+)(?:x\d+)?$/)) === null || _a === void 0 ? void 0 : _a[1];
    return { path, width };
}
function replaceImageMarkers(root, images) {
    var _a, _b;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let current = walker.nextNode();
    while (current) {
        nodes.push(current);
        current = walker.nextNode();
    }
    for (const text of nodes) {
        const value = (_a = text.nodeValue) !== null && _a !== void 0 ? _a : "";
        if (!value.includes("⟦fhimg:"))
            continue;
        const frag = document.createDocumentFragment();
        const re = /⟦fhimg:(\d+)⟧/g;
        let last = 0;
        let matched = false;
        let found = re.exec(value);
        while (found) {
            matched = true;
            if (found.index > last)
                frag.append(value.slice(last, found.index));
            const info = images.get(found[1]);
            if (info) {
                const img = document.createElement("img");
                img.src = info.src;
                img.alt = "";
                if (info.width)
                    img.style.width = `${info.width}px`;
                frag.append(img);
            }
            last = found.index + found[0].length;
            found = re.exec(value);
        }
        if (!matched)
            continue;
        if (last < value.length)
            frag.append(value.slice(last));
        (_b = text.parentNode) === null || _b === void 0 ? void 0 : _b.replaceChild(frag, text);
    }
}
class ExamCardView extends ObsidianApi.MarkdownRenderChild {
    constructor(containerEl, app, source, sourcePath) {
        super(containerEl);
        this.app = app;
        this.source = source;
        this.sourcePath = sourcePath;
        this.doc = null;
        this.axis = "base";
        this.index = 0;
        this.open = { answer: false, analysis: false, book: false };
        this.dead = false;
        this.paintToken = 0;
        this.parts = new Map();
        this.buttons = new Map();
        this.saving = false;
        this.storePath = null;
        this.liveField = null;
        this.liveHost = null;
        this.saveTimer = 0;
        this.skipReload = false;
        this.savedText = "";
        this.saveQueue = Promise.resolve();
        this.onExamSaved = (ev) => {
            const detail = ev.detail;
            if (detail !== this.storePath || this.dead)
                return;
            if (this.skipReload) {
                this.skipReload = false;
                return;
            }
            if (this.liveField || this.saving)
                return;
            void this.reloadFromDisk();
        };
    }
    onload() {
        void this.mount();
    }
    onunload() {
        this.dead = true;
        window.clearTimeout(this.saveTimer);
    }
    mount() {
        return __awaiter(this, void 0, void 0, function* () {
            this.root = this.containerEl.createDiv({ cls: "fh-exam" });
            try {
                if (!isInlineExam(this.source))
                    this.storePath = examFilePath(this.sourcePath, this.source);
                window.addEventListener("fh-exam-saved", this.onExamSaved);
                this.register(() => window.removeEventListener("fh-exam-saved", this.onExamSaved));
                const text = yield this.loadText();
                if (this.dead)
                    return;
                this.doc = parseExam(text);
                this.savedText = serializeExam(this.doc);
            }
            catch (err) {
                this.showError(err instanceof Error ? err.message : "题目没有读出来");
                return;
            }
            if (!this.doc.base.stem && !this.doc.base.answer) {
                this.showError("这道题还没有题干。隐藏目录里的文件需要用 @stem、@answer、@analysis、@book 分段。");
                return;
            }
            this.build();
            yield this.paint();
        });
    }
    loadText() {
        return __awaiter(this, void 0, void 0, function* () {
            if (isInlineExam(this.source))
                return this.source;
            const path = examFilePath(this.sourcePath, this.source);
            const adapter = this.app.vault.adapter;
            if (!(yield adapter.exists(path))) {
                throw new Error(`找不到 ${path}`);
            }
            return adapter.read(path);
        });
    }
    showError(message) {
        this.root.createEl("p", { cls: "fh-exam-error", text: message });
    }
    build() {
        this.root.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        this.root.addEventListener("mousedown", (ev) => ev.stopPropagation());
        this.root.addEventListener("keydown", (ev) => ev.stopPropagation());
        const onBarClick = (ev) => {
            const btn = ev.target.closest("button");
            if (!(btn instanceof HTMLButtonElement) || btn.disabled)
                return;
            ev.preventDefault();
            ev.stopPropagation();
            const act = btn.dataset.act;
            if (act === "answer" || act === "analysis" || act === "book") {
                void this.togglePanel(act);
                return;
            }
            if (act === "h")
                this.stepHorizontal(1);
            else if (act === "base")
                this.step("base");
        };
        const axisBar = this.root.createDiv({ cls: "fh-exam-bar" });
        axisBar.addEventListener("click", onBarClick);
        this.buttons.set("base", axisBar.createEl("button", {
            text: "原题",
            attr: { type: "button", "data-act": "base", "data-kind": "axis", title: "回到这道题本身" },
        }));
        const hBtn = axisBar.createEl("button", {
            attr: {
                type: "button",
                "data-act": "h",
                "data-kind": "axis",
                "aria-label": "横向",
                title: "横向：同一难度，换条件或换成另一种算法",
            },
        });
        paintAxisIcon(hBtn, "h");
        this.buttons.set("h", hBtn);
        this.tagEl = this.root.createDiv({ cls: "fh-exam-tag" });
        this.stemEl = this.root.createDiv({ cls: "fh-exam-stem" });
        this.stemEl.addEventListener("click", (ev) => {
            if (this.pickChoice(ev))
                return;
            this.onSurfaceClick(ev, "stem");
        });
        const actionBar = this.root.createDiv({ cls: "fh-exam-bar fh-exam-actions" });
        actionBar.addEventListener("click", onBarClick);
        for (const panel of PANELS) {
            this.buttons.set(panel.id, actionBar.createEl("button", {
                text: panel.text,
                attr: { type: "button", "data-act": panel.id, "data-kind": "reveal" },
            }));
        }
        this.panelEls = {
            answer: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "answer" } }),
            analysis: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "analysis" } }),
            book: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "book" } }),
        };
        for (const panel of PANELS) {
            this.panelEls[panel.id].addEventListener("click", (ev) => this.onSurfaceClick(ev, panel.id));
        }
    }
    step(act) {
        const doc = this.doc;
        if (!doc || this.saving)
            return;
        const dirty = this.finishLiveSync();
        if (act === "base") {
            this.axis = "base";
            this.index = 0;
        }
        this.open = { answer: false, analysis: false, book: false };
        if (dirty)
            void this.persistCaptured();
        void this.paint();
    }
    /** 左键往前一道横向，右键往后一道；尽头绕回原题。 */
    stepHorizontal(dir) {
        const doc = this.doc;
        if (!doc || this.saving || !doc.horizontal.length)
            return;
        const dirty = this.finishLiveSync();
        if (dir > 0) {
            if (this.axis !== "h") {
                this.axis = "h";
                this.index = 0;
            }
            else if (this.index + 1 < doc.horizontal.length) {
                this.index += 1;
            }
            else {
                this.axis = "base";
                this.index = 0;
            }
        }
        else if (this.axis !== "h") {
            this.axis = "h";
            this.index = doc.horizontal.length - 1;
        }
        else if (this.index > 0) {
            this.index -= 1;
        }
        else {
            this.axis = "base";
            this.index = 0;
        }
        this.open = { answer: false, analysis: false, book: false };
        if (dirty)
            void this.persistCaptured();
        void this.paint();
    }
    current() {
        const doc = this.doc;
        if (this.axis === "h")
            return doc.horizontal[this.index];
        if (this.axis === "v")
            return doc.vertical[this.index];
        return doc.base;
    }
    paint() {
        return __awaiter(this, void 0, void 0, function* () {
            const doc = this.doc;
            if (!doc || this.dead)
                return;
            const token = ++this.paintToken;
            const piece = this.current();
            this.stemEl.hidden = false;
            this.syncButtons(doc, piece);
            const total = this.axis === "h" ? doc.horizontal.length : 0;
            const tag = this.axis === "h"
                ? `横向 ${this.index + 1}/${total}${piece.label ? " · " + piece.label : ""}`
                : "";
            this.tagEl.textContent = tag;
            this.tagEl.toggleAttribute("hidden", tag === "");
            if (this.liveField !== "stem") {
                yield this.fill(this.stemEl, piece.stem || "（这道变式还没有题干）", token);
                if (token !== this.paintToken || this.dead)
                    return;
            }
            for (const panel of PANELS) {
                const el = this.panelEls[panel.id];
                if (this.liveField === panel.id) {
                    el.hidden = false;
                    continue;
                }
                const show = this.open[panel.id];
                el.toggleAttribute("hidden", !show);
                if (show) {
                    yield this.fill(el, piece[panel.id], token);
                }
                else {
                    this.dropPart(el);
                    el.empty();
                }
                if (token !== this.paintToken || this.dead)
                    return;
            }
        });
    }
    syncButtons(doc, piece) {
        const hBtn = this.buttons.get("h");
        const baseBtn = this.buttons.get("base");
        hBtn.disabled = doc.horizontal.length === 0 || this.saving;
        baseBtn.disabled = this.saving;
        paintAxisIcon(hBtn, "h");
        baseBtn.classList.toggle("is-on", this.axis === "base");
        hBtn.classList.toggle("is-on", this.axis === "h");
        baseBtn.setAttribute("aria-pressed", this.axis === "base" ? "true" : "false");
        hBtn.setAttribute("aria-pressed", this.axis === "h" ? "true" : "false");
        for (const panel of PANELS) {
            const btn = this.buttons.get(panel.id);
            const has = !!piece[panel.id].trim();
            btn.classList.toggle("is-on", this.open[panel.id]);
            btn.classList.toggle("is-empty", !has);
            btn.setAttribute("aria-expanded", this.open[panel.id] ? "true" : "false");
        }
    }
    /** 单项选择：点某一项就勾上它，并清掉同一组里的其他勾，写回这道题。 */
    pickChoice(ev) {
        if (this.liveField === "stem" || !this.doc)
            return false;
        const target = ev.target;
        if (!(target instanceof Element))
            return false;
        const item = target.closest(".task-list-item");
        if (!(item instanceof HTMLElement) || !this.stemEl.contains(item))
            return false;
        const box = item.querySelector("input[type='checkbox']");
        if (!(box instanceof HTMLInputElement))
            return false;
        const clickedBox = target instanceof HTMLInputElement || !!target.closest("input[type='checkbox']");
        const selected = window.getSelection();
        if (!clickedBox && selected && !selected.isCollapsed)
            return false;
        const items = Array.from(this.stemEl.querySelectorAll(".task-list-item"));
        const optionIndex = items.indexOf(item);
        if (optionIndex < 0)
            return false;
        const turnOn = clickedBox ? box.checked : !box.checked;
        ev.preventDefault();
        ev.stopPropagation();
        const piece = this.current();
        piece.stem = setStemChoice(piece.stem, optionIndex, turnOn);
        void this.persistCaptured();
        const list = item.parentElement;
        window.setTimeout(() => {
            if (!(list === null || list === void 0 ? void 0 : list.isConnected))
                return;
            for (const el of Array.from(list.querySelectorAll(":scope > .task-list-item"))) {
                if (!(el instanceof HTMLElement))
                    continue;
                const on = el === item && turnOn;
                el.classList.toggle("is-checked", on);
                el.setAttribute("data-task", on ? "x" : " ");
                const input = el.querySelector("input[type='checkbox']");
                if (input instanceof HTMLInputElement)
                    input.checked = on;
            }
        }, 0);
        return true;
    }
    onSurfaceClick(ev, field) {
        if (this.liveField === field)
            return;
        const target = ev.target;
        if (!(target instanceof Element) || target.closest("a, button, textarea, img"))
            return;
        const selected = window.getSelection();
        if (selected && !selected.isCollapsed)
            return;
        ev.preventDefault();
        void this.beginLive(field);
    }
    togglePanel(panel) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.doc)
                return;
            if (this.open[panel]) {
                const dirty = this.liveField === panel && this.finishLiveSync();
                this.open[panel] = false;
                if (dirty)
                    void this.persistCaptured();
                yield this.paint();
                return;
            }
            if (this.liveField) {
                this.finishLiveSync();
                yield this.persistCaptured();
            }
            this.open[panel] = true;
            yield this.paint();
        });
    }
    beginLive(field) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.doc || this.liveField === field)
                return;
            if (this.liveField) {
                this.finishLiveSync();
                yield this.persistCaptured();
                yield this.paint();
            }
            const el = field === "stem" ? this.stemEl : this.panelEls[field];
            if (field !== "stem") {
                this.open[field] = true;
                el.hidden = false;
            }
            this.liveField = field;
            this.mountLive(el, this.current()[field]);
            this.syncButtons(this.doc, this.current());
            window.setTimeout(() => {
                var _a;
                if (this.liveField === field)
                    (_a = el.querySelector("textarea")) === null || _a === void 0 ? void 0 : _a.focus();
            }, 0);
        });
    }
    /** 把正在改的文字收进题目，并退出直接编辑。返回有没有改过。 */
    finishLiveSync() {
        if (!this.liveField || !this.doc)
            return false;
        window.clearTimeout(this.saveTimer);
        this.current()[this.liveField] = this.readLive();
        this.liveField = null;
        this.liveHost = null;
        return true;
    }
    mountLive(el, markdown) {
        this.dropPart(el);
        el.empty();
        el.hidden = false;
        this.liveHost = el;
        const sources = this.imageSources(markdown);
        const segs = segmentField(markdown, (target) => {
            const file = this.findImage(target, sources);
            return file ? this.app.vault.getResourcePath(file) : null;
        });
        for (const seg of segs) {
            if (seg.kind === "image") {
                const img = el.createEl("img");
                img.alt = "";
                img.src = seg.src;
                img.dataset.token = seg.token;
                if (seg.width)
                    img.style.width = `${seg.width}px`;
                continue;
            }
            const area = el.createEl("textarea", { cls: "fh-exam-live" });
            area.value = seg.text;
            area.rows = Math.max(1, seg.text.split("\n").length);
            const fit = () => {
                area.style.height = "auto";
                area.style.height = `${area.scrollHeight}px`;
            };
            fit();
            area.addEventListener("input", () => {
                fit();
                this.queueSave();
            });
            area.addEventListener("blur", () => {
                window.setTimeout(() => this.refreshLiveImages(), 0);
            });
        }
    }
    readLive() {
        var _a;
        const host = this.liveHost;
        if (!host)
            return "";
        let out = "";
        for (const child of Array.from(host.children)) {
            if (child instanceof HTMLTextAreaElement)
                out += child.value;
            else if (child instanceof HTMLImageElement)
                out += (_a = child.dataset.token) !== null && _a !== void 0 ? _a : "";
        }
        return out.replace(/\s+$/, "");
    }
    queueSave() {
        window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => {
            if (!this.liveField || !this.doc)
                return;
            this.current()[this.liveField] = this.readLive();
            void this.persistCaptured();
        }, 500);
    }
    /** 点到外面就存盘，并回到排好的正文，图片留在原来的位置。 */
    refreshLiveImages() {
        if (!this.liveField || !this.liveHost || !this.doc)
            return;
        if (this.liveHost.contains(document.activeElement))
            return;
        window.clearTimeout(this.saveTimer);
        this.current()[this.liveField] = this.readLive();
        this.liveField = null;
        this.liveHost = null;
        void this.persistCaptured();
        void this.paint();
    }
    /** 换题或退出做题模式前，把正在改的内容写回去。 */
    prepareToLeave() {
        return __awaiter(this, void 0, void 0, function* () {
            window.clearTimeout(this.saveTimer);
            const dirty = this.finishLiveSync();
            if (dirty)
                yield this.persistCaptured();
            else
                yield this.saveQueue;
            return true;
        });
    }
    persistCaptured() {
        const doc = this.doc;
        if (!doc || this.dead)
            return Promise.resolve();
        const text = serializeExam(doc);
        if (text === this.savedText)
            return this.saveQueue;
        this.saveQueue = this.saveQueue.then(() => __awaiter(this, void 0, void 0, function* () {
            if (this.dead)
                return;
            this.saving = true;
            this.skipReload = true;
            try {
                if (this.storePath)
                    yield this.writeStore(text);
                else
                    yield this.writeInline(text);
                this.savedText = text;
            }
            catch (err) {
                this.skipReload = false;
                new ObsidianApi.Notice(err instanceof Error ? err.message : "没有写回去");
            }
            finally {
                this.saving = false;
            }
        }));
        return this.saveQueue;
    }
    readStore() {
        return __awaiter(this, void 0, void 0, function* () {
            const path = this.storePath;
            if (!path)
                throw new Error("这道题没有单独的文件");
            const file = this.app.vault.getAbstractFileByPath(path);
            if (file instanceof ObsidianApi.TFile)
                return this.app.vault.read(file);
            if (!(yield this.app.vault.adapter.exists(path)))
                throw new Error(`找不到 ${path}`);
            return this.app.vault.adapter.read(path);
        });
    }
    writeStore(text) {
        return __awaiter(this, void 0, void 0, function* () {
            const path = this.storePath;
            if (!path)
                throw new Error("这道题没有单独的文件");
            const file = this.app.vault.getAbstractFileByPath(path);
            if (file instanceof ObsidianApi.TFile)
                yield this.app.vault.modify(file, text);
            else
                yield this.app.vault.adapter.write(path, text);
            window.dispatchEvent(new CustomEvent("fh-exam-saved", { detail: path }));
        });
    }
    reloadFromDisk() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.storePath || this.liveField || this.saving || this.dead)
                return;
            this.doc = parseExam(yield this.readStore());
            this.savedText = serializeExam(this.doc);
            yield this.paint();
        });
    }
    writeInline(text) {
        return __awaiter(this, void 0, void 0, function* () {
            const file = this.app.vault.getAbstractFileByPath(this.sourcePath);
            if (!(file instanceof ObsidianApi.TFile))
                throw new Error("找不到这道题所在的笔记");
            const note = yield this.app.vault.read(file);
            const body = this.source.replace(/\s+$/, "");
            const pattern = new RegExp("```exam\\r?\\n" + escapeRegExp(body) + "\\r?\\n```");
            if (!pattern.test(note))
                throw new Error("笔记里的题目代码块已经变了，没有写回去");
            const next = text.replace(/\s+$/, "");
            yield this.app.vault.modify(file, note.replace(pattern, "```exam\n" + next + "\n```"));
            this.source = next;
        });
    }
    dropPart(el) {
        const prev = this.parts.get(el);
        if (!prev)
            return;
        this.parts.delete(el);
        prev.unload();
    }
    imageSources(markdown) {
        const paths = [];
        const add = (path) => {
            if (path && !paths.includes(path))
                paths.push(path);
        };
        add(this.sourcePath);
        if (this.storePath && this.app.vault.getAbstractFileByPath(this.storePath))
            add(this.storePath);
        const links = markdown.matchAll(/(?<!!)\[\[([^\]|#\n]+)/g);
        for (const link of links) {
            for (const base of paths.slice()) {
                const dest = this.app.metadataCache.getFirstLinkpathDest(link[1].trim(), base);
                if (dest)
                    add(dest.path);
            }
        }
        return paths;
    }
    /** 先按当前笔记和课本链接解析，找不到再按文件名在整个库里找。 */
    findImage(link, sources) {
        const raw = link.trim().replace(/^<|>$/g, "").split("?")[0].split("#")[0];
        if (!raw || /^https?:\/\//i.test(raw) || !IMAGE_EXT.test(raw))
            return null;
        for (const source of sources) {
            const dest = this.app.metadataCache.getFirstLinkpathDest(raw, source);
            if (dest && IMAGE_EXT.test(dest.name))
                return dest;
            const slash = source.lastIndexOf("/");
            const dir = slash >= 0 ? source.slice(0, slash + 1) : "";
            const file = this.app.vault.getAbstractFileByPath(ObsidianApi.normalizePath(dir + raw.replace(/^\.\//, "")));
            if (file instanceof ObsidianApi.TFile && IMAGE_EXT.test(file.name))
                return file;
        }
        const base = raw.split("/").pop() || raw;
        const hits = this.app.vault.getFiles().filter((file) => file.name === base);
        if (!hits.length)
            return null;
        if (hits.length === 1)
            return hits[0];
        const dirs = sources.map((source) => source.slice(0, Math.max(source.lastIndexOf("/"), 0)));
        hits.sort((a, b) => imageRank(a, dirs) - imageRank(b, dirs) || a.path.length - b.path.length);
        return hits[0];
    }
    fill(el, markdown, token) {
        return __awaiter(this, void 0, void 0, function* () {
            const sources = this.imageSources(markdown);
            const images = new Map();
            let n = 0;
            IMAGE_TOKEN.lastIndex = 0;
            const text = markdown.replace(IMAGE_TOKEN, (full, wikiInner, _alt, url) => {
                const spec = wikiInner
                    ? wikiImageTarget(wikiInner)
                    : url && IMAGE_EXT.test(url.split("?")[0].split("#")[0])
                        ? { path: url.trim(), width: undefined }
                        : null;
                if (!spec || /^https?:\/\//i.test(spec.path))
                    return full;
                const file = this.findImage(spec.path, sources);
                if (!file)
                    return full;
                const id = String(n++);
                images.set(id, { src: this.app.vault.getResourcePath(file), width: spec.width });
                return `⟦fhimg:${id}⟧`;
            });
            this.dropPart(el);
            el.empty();
            const part = new ObsidianApi.Component();
            this.addChild(part);
            yield ObsidianApi.MarkdownRenderer.renderMarkdown(text, el, this.sourcePath, part);
            if (token !== this.paintToken || this.dead) {
                part.unload();
                return;
            }
            replaceImageMarkers(el, images);
            for (const input of Array.from(el.querySelectorAll("input.task-list-item-checkbox"))) {
                if (input instanceof HTMLInputElement)
                    input.disabled = false;
            }
            this.parts.set(el, part);
        });
    }
}
function segmentField(markdown, resolve) {
    var _a, _b;
    const out = [];
    const re = new RegExp(IMAGE_TOKEN.source, "g");
    let last = 0;
    let found = re.exec(markdown);
    while (found) {
        const start = found.index;
        if (start > last)
            out.push({ kind: "text", text: markdown.slice(last, start) });
        const token = found[0];
        const spec = found[1]
            ? wikiImageTarget(found[1])
            : found[3] && IMAGE_EXT.test(found[3].split("?")[0].split("#")[0])
                ? { path: found[3].trim(), width: undefined }
                : null;
        const src = spec && !/^https?:\/\//i.test(spec.path) ? resolve(spec.path) : null;
        if (src && spec)
            out.push({ kind: "image", token, src, width: spec.width });
        else
            out.push({ kind: "text", text: token });
        last = start + token.length;
        found = re.exec(markdown);
    }
    if (last < markdown.length || out.length === 0)
        out.push({ kind: "text", text: markdown.slice(last) });
    if (((_a = out[0]) === null || _a === void 0 ? void 0 : _a.kind) === "image")
        out.unshift({ kind: "text", text: "" });
    if (((_b = out[out.length - 1]) === null || _b === void 0 ? void 0 : _b.kind) === "image")
        out.push({ kind: "text", text: "" });
    return out;
}
function imageRank(file, dirs) {
    for (const dir of dirs) {
        if (!dir)
            continue;
        if (file.path.startsWith(dir + "/images/") || file.path.startsWith(dir + "/"))
            return 0;
    }
    if (file.path.includes("/images/"))
        return 1;
    return 2;
}
function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function registerExamCards(plugin) {
    plugin.registerMarkdownCodeBlockProcessor("exam", (source, el, ctx) => {
        ctx.addChild(new ExamCardView(el, plugin.app, source, ctx.sourcePath));
    });
}

/** 做题模式：一次只显示一道题。↑↓ 换题，←→ 换这道题的横向变式。 */
class ExamPracticeController extends ObsidianApi.Component {
    constructor(plugin) {
        super();
        this.plugin = plugin;
        this.sourceView = null;
        this.editorEl = null;
        this.host = null;
        this.cardHost = null;
        this.sectionEl = null;
        this.titleEl = null;
        this.posEl = null;
        this.card = null;
        this.slots = [];
        this.index = 0;
        this.path = "";
        this.notePath = "";
        this.token = 0;
        /** 按笔记记住上次看到的题目。和光标位置分开存，避免互相覆盖。 */
        this.progress = {};
        this.progressPath = "";
        this.savedJson = "";
        this.flushTimer = 0;
        this.progressReady = Promise.resolve();
        this.onKey = (ev) => {
            var _a, _b, _c, _d;
            if (!((_a = this.host) === null || _a === void 0 ? void 0 : _a.isConnected))
                return;
            const view = this.plugin.app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
            if (!view || ((_b = view.file) === null || _b === void 0 ? void 0 : _b.path) !== this.path)
                return;
            const target = ev.target;
            if (target instanceof HTMLTextAreaElement)
                return;
            if (target instanceof HTMLInputElement && target.type !== "checkbox")
                return;
            if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey)
                return;
            if (ev.key === "ArrowUp") {
                ev.preventDefault();
                ev.stopPropagation();
                void this.leaveAndMove(-1);
            }
            else if (ev.key === "ArrowDown") {
                ev.preventDefault();
                ev.stopPropagation();
                void this.leaveAndMove(1);
            }
            else if (ev.key === "ArrowLeft") {
                ev.preventDefault();
                ev.stopPropagation();
                (_c = this.card) === null || _c === void 0 ? void 0 : _c.stepHorizontal(-1);
            }
            else if (ev.key === "ArrowRight") {
                ev.preventDefault();
                ev.stopPropagation();
                (_d = this.card) === null || _d === void 0 ? void 0 : _d.stepHorizontal(1);
            }
        };
    }
    onload() {
        this.progressPath = `${this.plugin.manifest.dir}/exam-progress.json`;
        this.progressReady = this.loadProgress();
        this.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.sync()));
        this.registerEvent(this.plugin.app.workspace.on("layout-change", () => this.sync()));
        this.registerEvent(this.plugin.app.vault.on("rename", (file, oldPath) => {
            if (file.path === oldPath || !this.progress[oldPath])
                return;
            this.progress[file.path] = this.progress[oldPath];
            delete this.progress[oldPath];
            if (this.path === oldPath)
                this.path = file.path;
            this.scheduleFlush();
        }));
        this.registerEvent(this.plugin.app.vault.on("delete", (file) => {
            if (!this.progress[file.path])
                return;
            delete this.progress[file.path];
            this.scheduleFlush();
        }));
        this.plugin.app.workspace.onLayoutReady(() => this.sync());
    }
    onunload() {
        this.flushProgress(true);
        this.clear();
    }
    sync() {
        void this.render();
    }
    render() {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            yield this.progressReady;
            const token = ++this.token;
            const view = this.plugin.app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
            if (!this.plugin.settings.examPracticeMode || !view || view.getMode() !== "source" || !(view.file instanceof ObsidianApi.TFile)) {
                if (this.card && !(yield this.card.prepareToLeave())) {
                    if (token === this.token)
                        yield this.plugin.ensureExamPracticeOn();
                    return;
                }
                if (token !== this.token)
                    return;
                this.clear();
                return;
            }
            const sourceView = view.containerEl.querySelector(".markdown-source-view");
            if (!(sourceView instanceof HTMLElement)) {
                this.clear();
                return;
            }
            if (this.path === view.file.path && ((_a = this.host) === null || _a === void 0 ? void 0 : _a.isConnected) && this.sourceView === sourceView)
                return;
            const text = yield this.plugin.app.vault.read(view.file);
            if (token !== this.token)
                return;
            const slots = listExamSlots(text);
            if (!slots.length) {
                this.clear();
                return;
            }
            this.mount(view, sourceView, slots);
        });
    }
    mount(view, sourceView, slots) {
        var _a, _b;
        this.clear();
        const file = view.file;
        if (!(file instanceof ObsidianApi.TFile))
            return;
        this.path = file.path;
        this.notePath = file.path;
        this.slots = slots;
        this.index = this.rememberedIndex(file.path, slots);
        this.sourceView = sourceView;
        sourceView.addClass("fh-exam-practice-on");
        this.editorEl = sourceView.querySelector(".cm-editor");
        (_a = this.editorEl) === null || _a === void 0 ? void 0 : _a.setAttribute("inert", "");
        this.host = sourceView.createDiv({ cls: "fh-exam-practice" });
        const sheet = this.host.createDiv({ cls: "fh-exam-practice-sheet" });
        this.sectionEl = sheet.createDiv({ cls: "fh-exam-practice-kicker" });
        this.titleEl = sheet.createDiv({ cls: "fh-exam-practice-title" });
        this.cardHost = sheet.createDiv({ cls: "fh-exam-practice-card" });
        const nav = this.host.createDiv({ cls: "fh-exam-practice-nav" });
        this.posEl = nav.createSpan({ cls: "fh-exam-practice-pos" });
        window.addEventListener("keydown", this.onKey, true);
        const editor = view.editor;
        (_b = editor.blur) === null || _b === void 0 ? void 0 : _b.call(editor);
        this.showCurrent();
    }
    leaveAndMove(delta) {
        return __awaiter(this, void 0, void 0, function* () {
            const next = this.index + delta;
            if (next < 0 || next >= this.slots.length)
                return;
            if (this.card && !(yield this.card.prepareToLeave()))
                return;
            this.index = next;
            this.remember();
            this.showCurrent();
        });
    }
    showCurrent() {
        const slot = this.slots[this.index];
        if (!slot || !this.cardHost || !this.posEl || !this.sectionEl || !this.titleEl)
            return;
        this.posEl.textContent = `${this.index + 1} / ${this.slots.length}`;
        this.sectionEl.textContent = slot.section;
        this.sectionEl.toggleAttribute("hidden", slot.section === "");
        this.titleEl.textContent = slot.title;
        this.titleEl.toggleAttribute("hidden", slot.title === "");
        if (this.card) {
            this.removeChild(this.card);
            this.card = null;
        }
        this.cardHost.empty();
        const card = new ExamCardView(this.cardHost, this.plugin.app, slot.spec, this.notePath);
        this.addChild(card);
        this.card = card;
    }
    rememberedIndex(path, slots) {
        const saved = this.progress[path];
        if (!saved)
            return 0;
        const bySpec = slots.findIndex((slot) => slot.spec.trim() === saved.spec.trim());
        if (bySpec >= 0)
            return bySpec;
        return Math.min(Math.max(saved.index, 0), slots.length - 1);
    }
    remember() {
        const slot = this.slots[this.index];
        if (!this.path || !slot)
            return;
        const prev = this.progress[this.path];
        const spec = slot.spec.trim();
        if (prev && prev.spec === spec && prev.index === this.index)
            return;
        this.progress[this.path] = { spec, index: this.index };
        this.scheduleFlush();
    }
    scheduleFlush() {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = window.setTimeout(() => {
            this.flushTimer = 0;
            this.flushProgress(false);
        }, 300);
    }
    loadProgress() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const adapter = this.plugin.app.vault.adapter;
                if (!(yield adapter.exists(this.progressPath)))
                    return;
                const parsed = JSON.parse(yield adapter.read(this.progressPath));
                if (!parsed || typeof parsed !== "object")
                    return;
                this.progress = parsed;
                this.savedJson = JSON.stringify(this.progress);
            }
            catch (err) {
                console.error("Obsidian_Editor: 读取做题进度失败", err);
            }
        });
    }
    flushProgress(sync) {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = 0;
        const json = JSON.stringify(this.progress);
        if (!this.progressPath || json === this.savedJson)
            return;
        if (sync && this.flushProgressSync(json))
            return;
        void this.flushProgressAsync(json);
    }
    flushProgressSync(json) {
        try {
            const adapter = this.plugin.app.vault.adapter;
            if (!(adapter instanceof ObsidianApi.FileSystemAdapter))
                return false;
            const req = nodeRequire$1();
            if (!req)
                return false;
            const fs = req("fs");
            const pathMod = req("path");
            const full = adapter.getFullPath(this.progressPath);
            const dir = pathMod.dirname(full);
            if (!fs.existsSync(dir))
                fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(full, json, "utf8");
            this.savedJson = json;
            return true;
        }
        catch (err) {
            console.error("Obsidian_Editor: 写入做题进度失败", err);
            return false;
        }
    }
    flushProgressAsync(json) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (json !== JSON.stringify(this.progress) || json === this.savedJson)
                    return;
                const adapter = this.plugin.app.vault.adapter;
                const parent = this.progressPath.substring(0, this.progressPath.lastIndexOf("/"));
                if (parent && !(yield adapter.exists(parent)))
                    yield adapter.mkdir(parent);
                yield adapter.write(this.progressPath, json);
                if (json === JSON.stringify(this.progress))
                    this.savedJson = json;
            }
            catch (err) {
                console.error("Obsidian_Editor: 写入做题进度失败", err);
            }
        });
    }
    clear() {
        var _a, _b, _c;
        window.removeEventListener("keydown", this.onKey, true);
        if (this.card) {
            this.removeChild(this.card);
            this.card = null;
        }
        (_a = this.host) === null || _a === void 0 ? void 0 : _a.remove();
        this.host = null;
        this.cardHost = null;
        (_b = this.editorEl) === null || _b === void 0 ? void 0 : _b.removeAttribute("inert");
        this.editorEl = null;
        (_c = this.sourceView) === null || _c === void 0 ? void 0 : _c.removeClass("fh-exam-practice-on");
        this.sourceView = null;
        this.path = "";
        this.slots = [];
    }
}
function nodeRequire$1() {
    const g = globalThis;
    if (typeof g.require === "function")
        return g.require.bind(g);
    const w = window;
    if (typeof w.require === "function")
        return w.require.bind(w);
    return null;
}

const refreshHtmlStyleEffect = state.StateEffect.define();
const FONT_RE = /<font\b([^>]*)>([\s\S]*?)<\/font>/gi;
const SPAN_RE = /<span\b([^>]*)>([\s\S]*?)<\/span>/gi;
const hideTagDeco = view.Decoration.mark({ class: "typora-html-tag" });
function isTyporaModeOn$1() {
    return document.body.classList.contains("typora-mode-active");
}
function hideSyntaxOn() {
    return document.body.classList.contains("typora-hide-syntax");
}
function colorFromAttrs(attrs) {
    const quoted = attrs.match(/\bcolor\s*=\s*["']([^"']+)["']/i);
    if (quoted) {
        return quoted[1].trim();
    }
    const bare = attrs.match(/\bcolor\s*=\s*([#\w()]+)/i);
    if (bare) {
        return bare[1].trim();
    }
    const style = attrs.match(/\bstyle\s*=\s*["']([^"']+)["']/i);
    if (style) {
        const color = style[1].match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
        if (color) {
            return color[1].trim();
        }
    }
    return null;
}
function hasBoldWeight(attrs) {
    return /font-weight\s*:\s*(bold|[6-9]00)/i.test(attrs);
}
function displayColor(cssColor) {
    return isRedColorValue(cssColor) ? "var(--typora-red)" : cssColor;
}
function innerStyle(attrs) {
    const color = colorFromAttrs(attrs);
    const redUnderline = htmlAttrsHaveClass(attrs, RED_UNDERLINE_CLASS);
    const redWavy = htmlAttrsHaveClass(attrs, RED_WAVY_CLASS) || htmlAttrsHaveClass(attrs, "wavy-underline");
    const parts = [];
    if (color) {
        parts.push(`color: ${displayColor(color)}`);
    }
    else if (redUnderline || redWavy) {
        parts.push("color: var(--typora-red)");
    }
    if (hasBoldWeight(attrs)) {
        parts.push("font-weight: 700");
    }
    if (redWavy) {
        parts.push("text-decoration-line: underline", "text-decoration-style: wavy", "text-decoration-color: var(--typora-red)", "text-underline-offset: 0.12em");
    }
    else if (redUnderline || /text-decoration(?:-line)?\s*:\s*underline/i.test(attrs)) {
        parts.push("text-decoration: underline", "text-underline-offset: 0.12em");
    }
    return parts.join("; ");
}
function collectHits(text, lineFrom) {
    const hits = [];
    const pushAll = (pattern) => {
        var _a, _b;
        const re = new RegExp(pattern.source, pattern.flags);
        let match;
        while ((match = re.exec(text))) {
            const full = match[0];
            const attrs = (_a = match[1]) !== null && _a !== void 0 ? _a : "";
            const inner = (_b = match[2]) !== null && _b !== void 0 ? _b : "";
            const style = innerStyle(attrs);
            if (!style) {
                continue;
            }
            const openLen = full.length - inner.length - closingLength(full);
            const innerFrom = lineFrom + match.index + openLen;
            const innerTo = innerFrom + inner.length;
            hits.push({
                from: lineFrom + match.index,
                to: lineFrom + match.index + full.length,
                innerFrom,
                innerTo,
                style,
            });
        }
    };
    pushAll(FONT_RE);
    pushAll(SPAN_RE);
    hits.sort((a, b) => a.from - b.from || a.to - b.to);
    return hits;
}
function closingLength(full) {
    const close = full.match(/<\/(?:font|span)>$/i);
    return close ? close[0].length : 0;
}
/** 光标/选区是否落在标签字符上（不含内部文字），落在标签上才露出源码便于改色值 */
function selectionTouches(view, from, to) {
    for (const range of view.state.selection.ranges) {
        if (range.from === range.to) {
            if (range.from > from && range.from < to) {
                return true;
            }
        }
        else if (range.from < to && range.to > from) {
            return true;
        }
    }
    return false;
}
function fenceLang(text) {
    return text.trimStart().startsWith("```");
}
function buildDecorations(view$1) {
    const builder = new state.RangeSetBuilder();
    if (!isTyporaModeOn$1()) {
        return view.Decoration.none;
    }
    const hideTags = hideSyntaxOn();
    const doc = view$1.state.doc;
    let inFence = false;
    for (let lineNo = 1; lineNo <= doc.lines; lineNo++) {
        const line = doc.line(lineNo);
        if (fenceLang(line.text)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            continue;
        }
        const hits = collectHits(line.text, line.from);
        let lastTo = -1;
        for (const hit of hits) {
            if (hit.from < lastTo) {
                continue;
            }
            lastTo = hit.to;
            // 光标在红字内部时也隐藏 <font>/<span> 标签，Ctrl+R 后不必再点别处
            if (hideTags && hit.innerFrom > hit.from && !selectionTouches(view$1, hit.from, hit.innerFrom)) {
                builder.add(hit.from, hit.innerFrom, hideTagDeco);
            }
            if (hit.innerTo > hit.innerFrom) {
                builder.add(hit.innerFrom, hit.innerTo, view.Decoration.mark({
                    class: "typora-html-colored",
                    attributes: { style: hit.style },
                }));
            }
            if (hideTags && hit.to > hit.innerTo && !selectionTouches(view$1, hit.innerTo, hit.to)) {
                builder.add(hit.innerTo, hit.to, hideTagDeco);
            }
        }
    }
    return builder.finish();
}
const htmlStylePlugin = view.ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = buildDecorations(view);
    }
    update(update) {
        const forced = update.transactions.some((tr) => tr.effects.some((e) => e.is(refreshHtmlStyleEffect)));
        if (update.docChanged || update.selectionSet || update.viewportChanged || forced) {
            this.decorations = buildDecorations(update.view);
        }
    }
}, {
    decorations: (v) => v.decorations,
});
function createHtmlStyleExtension() {
    return htmlStylePlugin;
}
function refreshHtmlStyleDecorations(app) {
    app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (!(view instanceof ObsidianApi.MarkdownView) || view.getMode() !== "source") {
            return;
        }
        const cm = view.editor.cm;
        if (cm) {
            cm.dispatch({ effects: refreshHtmlStyleEffect.of(null) });
        }
    });
}

const TABLE_ROW_STRIPE_CLASS = "format-hotkeys-table-row-stripe";
const IFRAME_STYLE_ID = "format-hotkeys-table-stripe-css";
const IFRAME_TABLE_CSS = `
table {
    width: 100%;
    border-collapse: collapse;
    border-spacing: 0;
}
th, td {
    border: 1px solid var(--typora-table-border, #dfe2e5);
    padding: 6px 13px;
    font-weight: 400;
    vertical-align: middle;
    background-color: var(--typora-table-base, var(--background-primary, #fff)) !important;
}
tr.${TABLE_ROW_STRIPE_CLASS} > :is(th, td) {
    background-color: var(--typora-table-stripe, #f8f8f8) !important;
}
`;
function isTyporaModeOn() {
    return document.body.classList.contains("typora-mode-active");
}
function readCssVar(name, fallback) {
    const value = getComputedStyle(document.body).getPropertyValue(name).trim();
    return value || fallback;
}
/**
 * Typora / GitHub 斑马规则：
 * - 表头有浅底
 * - 第一行数据无底
 * - 第二行数据有浅底，之后交替
 *
 * Obsidian 管道表通常是 thead+tbody；部分 HTML 表则是全部 tr 平铺。
 */
function stripeRows(table) {
    table.querySelectorAll(`tr.${TABLE_ROW_STRIPE_CLASS}`).forEach((row) => {
        row.classList.remove(TABLE_ROW_STRIPE_CLASS);
    });
    if (!isTyporaModeOn()) {
        return;
    }
    const headRows = table.tHead ? Array.from(table.tHead.rows) : [];
    if (headRows.length > 0) {
        for (const row of headRows) {
            row.classList.add(TABLE_ROW_STRIPE_CLASS);
        }
        const bodyRows = [];
        for (const tbody of Array.from(table.tBodies)) {
            bodyRows.push(...Array.from(tbody.rows));
        }
        bodyRows.forEach((row, index) => {
            // 第 2、4、6… 行数据（1-based even）
            if ((index + 1) % 2 === 0) {
                row.classList.add(TABLE_ROW_STRIPE_CLASS);
            }
        });
        return;
    }
    // 无 thead：第 1、3、5… 行（含表头）上色，等价于「表头 + 偶数数据行」
    Array.from(table.rows).forEach((row, index) => {
        if (index % 2 === 0) {
            row.classList.add(TABLE_ROW_STRIPE_CLASS);
        }
    });
}
function ensureIframeStyles(doc) {
    if (doc.getElementById(IFRAME_STYLE_ID)) {
        return;
    }
    const root = doc.documentElement;
    root.style.setProperty("--typora-table-border", readCssVar("--typora-table-border", "#dfe2e5"));
    root.style.setProperty("--typora-table-stripe", readCssVar("--typora-table-stripe", "#f8f8f8"));
    root.style.setProperty("--typora-table-base", readCssVar("--background-primary", "#ffffff"));
    const style = doc.createElement("style");
    style.id = IFRAME_STYLE_ID;
    style.textContent = IFRAME_TABLE_CSS;
    doc.head.appendChild(style);
}
function stripeRoot(root) {
    root.querySelectorAll("table").forEach((node) => {
        if (node instanceof HTMLTableElement) {
            stripeRows(node);
        }
    });
}
function stripeHtmlEmbedIframes(root = document) {
    root.querySelectorAll(".cm-html-embed iframe, .cm-embed-block iframe").forEach((node) => {
        if (!(node instanceof HTMLIFrameElement)) {
            return;
        }
        try {
            const doc = node.contentDocument;
            if (!doc) {
                return;
            }
            ensureIframeStyles(doc);
            stripeRoot(doc);
        }
        catch (_a) {
            // sandbox / cross-origin
        }
    });
}
function refreshTableStripes(_app, root = document) {
    stripeRoot(root);
    if (isTyporaModeOn()) {
        stripeHtmlEmbedIframes(root);
    }
}
let debounceTimer$1;
function scheduleTableStripeRefresh(app) {
    window.clearTimeout(debounceTimer$1);
    debounceTimer$1 = window.setTimeout(() => {
        refreshTableStripes();
    }, 80);
}
function attachTableStripeObserver(app, root) {
    const observer = new MutationObserver(() => scheduleTableStripeRefresh());
    observer.observe(root, { childList: true, subtree: true });
    return observer;
}

const SRC_ATTR = "data-fh-outline-src";
const MD_RE = /[*_`~$]|\[\[|\]\(|!\[]|~~|==/;
function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}
/** 大纲标题里的常见行内 Markdown，渲染成 HTML。双链/链接只显示可见文字。 */
function renderOutlineMarkdown(src) {
    let text = escapeHtml(src);
    text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
    text = text.replace(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_m, note, alias) => alias || note);
    text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
    text = text.replace(/==([^=\n]+)==/g, "$1");
    text = text.replace(/~~([^~\n]+)~~/g, "<s>$1</s>");
    text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    text = text.replace(/(^|[\s([（])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    text = text.replace(/(^|[\s([（])_([^_\n]+)_/g, "$1<em>$2</em>");
    text = text.replace(/\$([^$\n]+)\$/g, '<span class="fh-outline-math">$1</span>');
    return text;
}
function outlineInners(root = document) {
    return Array.from(root.querySelectorAll('.workspace-leaf-content[data-type="outline"] .tree-item-inner')).filter((node) => node instanceof HTMLElement);
}
function isPlainText(el) {
    var _a;
    return el.childNodes.length === 1 && ((_a = el.firstChild) === null || _a === void 0 ? void 0 : _a.nodeType) === Node.TEXT_NODE;
}
function paint(el) {
    var _a;
    if (!isPlainText(el)) {
        return;
    }
    const src = (_a = el.textContent) !== null && _a !== void 0 ? _a : "";
    if (!MD_RE.test(src)) {
        el.removeAttribute(SRC_ATTR);
        return;
    }
    if (el.getAttribute(SRC_ATTR) === src && !isPlainText(el)) {
        return;
    }
    el.setAttribute(SRC_ATTR, src);
    el.innerHTML = renderOutlineMarkdown(src);
}
function refreshOutlineMarkdown(root = document) {
    for (const el of outlineInners(root)) {
        paint(el);
    }
}
function restoreOutlineMarkdown(root = document) {
    for (const el of outlineInners(root)) {
        const src = el.getAttribute(SRC_ATTR);
        if (src !== null) {
            el.textContent = src;
            el.removeAttribute(SRC_ATTR);
        }
    }
}
let debounceTimer;
function scheduleOutlineMarkdownRefresh() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => refreshOutlineMarkdown(), 40);
}
function attachOutlineMarkdownObserver(_app, root) {
    const observer = new MutationObserver((records) => {
        for (const record of records) {
            const target = record.target instanceof HTMLElement ? record.target : record.target.parentElement;
            if (!(target === null || target === void 0 ? void 0 : target.closest('.workspace-leaf-content[data-type="outline"]'))) {
                continue;
            }
            scheduleOutlineMarkdownRefresh();
            return;
        }
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return observer;
}

/** 右键复制的三种块引用。 */
const BLOCK_ID_ONLY_RE = /^\^([A-Za-z0-9-]+)$/;
const BLOCK_ID_END_RE = /(?:^|\s)\^([A-Za-z0-9-]+)$/;
const HEADING_RE = /^#{1,6}(?:\s|$)/;
const LIST_RE = /^(\s*)(?:[-+*]|\d+[.)])\s+/;
const QUOTE_RE = /^\s*>/;
const FENCE_RE = /^\s*(```|~~~)/;
const HR_RE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const MATH_DELIM_RE = /^\s*\$\$\s*$/;
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
function blockIdAtEnd(line) {
    const trimmed = line.replace(/\s+$/, "");
    const only = trimmed.match(BLOCK_ID_ONLY_RE);
    if (only)
        return only[1];
    const inline = trimmed.match(BLOCK_ID_END_RE);
    return inline ? inline[1] : null;
}
function isOnlyBlockId(line) {
    return BLOCK_ID_ONLY_RE.test(line.trim());
}
function lineWithBlockId(line, id) {
    return `${line.replace(/\s+$/, "")} ^${id}`;
}
function formatBlockLink(note, blockId, mode, alias = "") {
    const target = `${escapeWikiPath(note)}#^${blockId}`;
    if (mode === "embed")
        return `![[${target}]]`;
    if (mode === "alias")
        return `[[${target}|${escapeWikiAlias(alias)}]]`;
    return `[[${target}]]`;
}
function collectBlockIds(lines) {
    const ids = new Set();
    for (const line of lines) {
        const id = blockIdAtEnd(line);
        if (id)
            ids.add(id);
    }
    return ids;
}
function createBlockId(used) {
    for (let attempt = 0; attempt < 40; attempt++) {
        let id = ID_ALPHABET[Math.floor(Math.random() * 26)];
        for (let i = 1; i < 6; i++) {
            id += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
        }
        if (!used.has(id))
            return id;
    }
    let extra = `b${Date.now().toString(36)}`;
    while (used.has(extra))
        extra += "x";
    return extra;
}
function resolveBlock(lines, line, cache) {
    var _a;
    if (line < 0 || line >= lines.length)
        return { ok: false, reason: "empty" };
    if (inClosedFrontmatter(lines, line))
        return { ok: false, reason: "yaml" };
    if (cache && sectionContains(cache, line, (type) => type === "yaml" || type === "frontmatter")) {
        return { ok: false, reason: "yaml" };
    }
    const text = (_a = lines[line]) !== null && _a !== void 0 ? _a : "";
    // 围栏代码和公式里单独一行的 ^id 是正文，不是块锚点。
    const insideLiteralBlock = fenceRangeContaining(lines, line) !== null || mathRangeContaining(lines, line) !== null;
    if (!insideLiteralBlock && isOnlyBlockId(text)) {
        return {
            ok: true,
            target: {
                kind: "id",
                start: line,
                end: line,
                id: blockIdAtEnd(text),
                write: null,
            },
        };
    }
    if (text.trim() === "") {
        const around = blockAroundBlankLine(lines, line, cache);
        if (!around)
            return { ok: false, reason: "empty" };
        return { ok: true, target: around };
    }
    const fromCache = cache ? locateFromCache(lines, line, cache) : null;
    if (fromCache)
        return { ok: true, target: fromCache };
    const manual = locateManual(lines, line);
    if (!manual)
        return { ok: false, reason: "empty" };
    return { ok: true, target: manual };
}
function escapeWikiPath(note) {
    return note.replace(/\|/g, "\\|").replace(/\]/g, "\\]");
}
function escapeWikiAlias(alias) {
    return alias.replace(/\|/g, "\\|").replace(/\]/g, "\\]");
}
function contentEndLine(pos) {
    let end = pos.end.line;
    if (pos.end.col === 0 && end > pos.start.line)
        end -= 1;
    return end;
}
function containsLine(pos, line) {
    const end = contentEndLine(pos);
    return line >= pos.start.line && line <= Math.max(pos.start.line, end);
}
function spanWeight(pos) {
    const end = Math.max(pos.start.line, contentEndLine(pos));
    return (end - pos.start.line) * 10000 + Math.max(0, pos.end.col);
}
function sectionContains(cache, line, accept) {
    var _a;
    return ((_a = cache.sections) !== null && _a !== void 0 ? _a : []).some((section) => accept(section.type) && containsLine(section.position, line));
}
function inClosedFrontmatter(lines, line) {
    var _a;
    if (((_a = lines[0]) !== null && _a !== void 0 ? _a : "").trim() !== "---")
        return false;
    for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim() === "---")
            return line <= i;
    }
    return false;
}
function idOnNextLine(lines, end) {
    const next = lines[end + 1];
    if (next == null || !isOnlyBlockId(next))
        return null;
    return blockIdAtEnd(next);
}
function writeFor(kind, start, end) {
    if (kind === "id")
        return null;
    if (kind === "list")
        return { mode: "inline", line: start };
    if (kind === "paragraph" || kind === "heading")
        return { mode: "inline", line: end };
    return { mode: "after", line: end };
}
function finalize(lines, kind, start, end) {
    var _a;
    let contentEnd = Math.max(start, end);
    if (contentEnd > start && isOnlyBlockId((_a = lines[contentEnd]) !== null && _a !== void 0 ? _a : ""))
        contentEnd -= 1;
    const id = findExistingId(lines, kind, start, contentEnd);
    return {
        kind,
        start,
        end: contentEnd,
        id,
        write: id ? null : writeFor(kind, start, contentEnd),
    };
}
function findExistingId(lines, kind, start, contentEnd) {
    var _a, _b, _c, _d;
    // 围栏和公式内部出现的 ^id 只是正文，块 ID 只能写在块后面单独一行。
    if (kind === "code" || kind === "math")
        return idOnNextLine(lines, contentEnd);
    if (kind === "list") {
        const marker = ((_a = lines[start]) !== null && _a !== void 0 ? _a : "").match(LIST_RE);
        const base = marker ? marker[1].length : 0;
        for (let i = start; i <= contentEnd; i++) {
            if (i !== start) {
                const nested = ((_b = lines[i]) !== null && _b !== void 0 ? _b : "").match(LIST_RE);
                if (nested && nested[1].length > base)
                    break;
            }
            const id = blockIdAtEnd((_c = lines[i]) !== null && _c !== void 0 ? _c : "");
            if (id)
                return id;
        }
        // 单行列表项允许把 ^id 放在下一行；多行时下一行可能属于子项。
        if (contentEnd === start)
            return idOnNextLine(lines, contentEnd);
        return null;
    }
    for (let i = contentEnd; i >= start; i--) {
        const id = blockIdAtEnd((_d = lines[i]) !== null && _d !== void 0 ? _d : "");
        if (id)
            return id;
    }
    return idOnNextLine(lines, contentEnd);
}
function kindFromSection(type) {
    switch (type) {
        case "heading":
            return "heading";
        case "list":
            return "list";
        case "blockquote":
        case "callout":
            return "quote";
        case "code":
            return "code";
        case "math":
            return "math";
        case "table":
            return "table";
        case "thematicBreak":
            return "hr";
        default:
            return type === "paragraph" ? "paragraph" : "html";
    }
}
function locateFromCache(lines, line, cache) {
    var _a, _b;
    const items = ((_a = cache.listItems) !== null && _a !== void 0 ? _a : []).filter((item) => containsLine(item.position, line));
    if (items.length > 0) {
        items.sort((a, b) => spanWeight(a.position) - spanWeight(b.position));
        const item = items[0];
        const start = item.position.start.line;
        const end = Math.max(start, contentEndLine(item.position));
        return finalize(lines, "list", start, end);
    }
    const sections = ((_b = cache.sections) !== null && _b !== void 0 ? _b : []).filter((section) => section.type !== "yaml" &&
        section.type !== "frontmatter" &&
        containsLine(section.position, line));
    if (sections.length === 0)
        return null;
    sections.sort((a, b) => spanWeight(a.position) - spanWeight(b.position));
    const section = sections[0];
    const start = section.position.start.line;
    const end = Math.max(start, contentEndLine(section.position));
    return finalize(lines, kindFromSection(section.type), start, end);
}
function blockAroundBlankLine(lines, line, cache) {
    const fence = fenceRangeContaining(lines, line);
    if (fence)
        return finalize(lines, "code", fence.start, fence.end);
    const math = mathRangeContaining(lines, line);
    if (math)
        return finalize(lines, "math", math.start, math.end);
    if (!cache)
        return null;
    const fromCache = locateFromCache(lines, line, cache);
    if (!fromCache || fromCache.kind === "paragraph" || fromCache.kind === "heading")
        return null;
    return fromCache;
}
function fenceRanges(lines) {
    const ranges = [];
    let open = -1;
    let marker = "";
    for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(FENCE_RE);
        if (!match)
            continue;
        if (open < 0) {
            open = i;
            marker = match[1];
            continue;
        }
        if (match[1] === marker) {
            ranges.push({ start: open, end: i });
            open = -1;
            marker = "";
        }
    }
    if (open >= 0)
        ranges.push({ start: open, end: lines.length - 1 });
    return ranges;
}
function fenceRangeContaining(lines, line) {
    var _a;
    return (_a = fenceRanges(lines).find((range) => line >= range.start && line <= range.end)) !== null && _a !== void 0 ? _a : null;
}
function inFence(lines, line) {
    return fenceRangeContaining(lines, line) !== null;
}
function mathRanges(lines) {
    const ranges = [];
    let open = -1;
    for (let i = 0; i < lines.length; i++) {
        if (inFence(lines, i) || !MATH_DELIM_RE.test(lines[i]))
            continue;
        if (open < 0) {
            open = i;
            continue;
        }
        ranges.push({ start: open, end: i });
        open = -1;
    }
    if (open >= 0)
        ranges.push({ start: open, end: lines.length - 1 });
    return ranges;
}
function mathRangeContaining(lines, line) {
    var _a;
    return (_a = mathRanges(lines).find((range) => line >= range.start && line <= range.end)) !== null && _a !== void 0 ? _a : null;
}
function isSingleLineMath(line) {
    const trimmed = line.trim();
    return trimmed.startsWith("$$") && trimmed.endsWith("$$") && !MATH_DELIM_RE.test(line) && trimmed.length > 4;
}
function isTableLine(line) {
    var _a, _b;
    const trimmed = line.trim();
    if (!trimmed.includes("|"))
        return false;
    if (/^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(trimmed))
        return true;
    const pipes = (_b = (_a = trimmed.match(/\|/g)) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
    return trimmed.startsWith("|") && trimmed.endsWith("|") && pipes >= 2;
}
function leadingSpaces(line) {
    var _a, _b;
    return (_b = (_a = line.match(/^\s*/)) === null || _a === void 0 ? void 0 : _a[0].length) !== null && _b !== void 0 ? _b : 0;
}
function isPlainLine(line) {
    if (line.trim() === "" || isOnlyBlockId(line))
        return false;
    if (HEADING_RE.test(line.trim()))
        return false;
    if (LIST_RE.test(line) || QUOTE_RE.test(line) || FENCE_RE.test(line))
        return false;
    if (HR_RE.test(line) || isTableLine(line) || MATH_DELIM_RE.test(line))
        return false;
    if (isSingleLineMath(line))
        return false;
    return true;
}
function listItemRange(lines, line) {
    var _a, _b, _c, _d, _e, _f;
    let start = line;
    if (!LIST_RE.test((_a = lines[line]) !== null && _a !== void 0 ? _a : "")) {
        const indent = leadingSpaces((_b = lines[line]) !== null && _b !== void 0 ? _b : "");
        for (let i = line - 1; i >= 0; i--) {
            if (((_c = lines[i]) !== null && _c !== void 0 ? _c : "").trim() === "")
                break;
            const marker = ((_d = lines[i]) !== null && _d !== void 0 ? _d : "").match(LIST_RE);
            if (marker && marker[1].length < indent) {
                start = i;
                break;
            }
        }
    }
    const marker = ((_e = lines[start]) !== null && _e !== void 0 ? _e : "").match(LIST_RE);
    const base = marker ? marker[1].length : 0;
    let end = start;
    for (let i = start + 1; i < lines.length; i++) {
        const current = (_f = lines[i]) !== null && _f !== void 0 ? _f : "";
        if (current.trim() === "")
            break;
        const next = current.match(LIST_RE);
        if (next && next[1].length <= base)
            break;
        if (!next && leadingSpaces(current) <= base)
            break;
        end = i;
    }
    return { start, end };
}
function isListContext(lines, line) {
    var _a, _b, _c, _d, _e;
    if (LIST_RE.test((_a = lines[line]) !== null && _a !== void 0 ? _a : ""))
        return true;
    if (((_b = lines[line]) !== null && _b !== void 0 ? _b : "").trim() === "" || leadingSpaces((_c = lines[line]) !== null && _c !== void 0 ? _c : "") === 0)
        return false;
    const indent = leadingSpaces((_d = lines[line]) !== null && _d !== void 0 ? _d : "");
    for (let i = line - 1; i >= 0; i--) {
        const current = (_e = lines[i]) !== null && _e !== void 0 ? _e : "";
        if (current.trim() === "")
            return false;
        const marker = current.match(LIST_RE);
        if (marker && marker[1].length < indent)
            return true;
        if (!marker && leadingSpaces(current) === 0)
            return false;
    }
    return false;
}
function expandWhile(lines, line, accept) {
    let start = line;
    let end = line;
    while (start > 0 && accept(start - 1))
        start--;
    while (end + 1 < lines.length && accept(end + 1))
        end++;
    return { start, end };
}
function locateManual(lines, line) {
    var _a;
    const text = (_a = lines[line]) !== null && _a !== void 0 ? _a : "";
    if (text.trim() === "")
        return null;
    const fence = fenceRangeContaining(lines, line);
    if (fence)
        return finalize(lines, "code", fence.start, fence.end);
    if (isSingleLineMath(text))
        return finalize(lines, "math", line, line);
    const math = mathRangeContaining(lines, line);
    if (math)
        return finalize(lines, "math", math.start, math.end);
    if (isTableLine(text)) {
        const range = expandWhile(lines, line, (index) => { var _a; return isTableLine((_a = lines[index]) !== null && _a !== void 0 ? _a : ""); });
        return finalize(lines, "table", range.start, range.end);
    }
    if (HEADING_RE.test(text.trim()))
        return finalize(lines, "heading", line, line);
    if (HR_RE.test(text))
        return finalize(lines, "hr", line, line);
    if (QUOTE_RE.test(text)) {
        const range = expandWhile(lines, line, (index) => { var _a; return QUOTE_RE.test((_a = lines[index]) !== null && _a !== void 0 ? _a : ""); });
        return finalize(lines, "quote", range.start, range.end);
    }
    if (isListContext(lines, line)) {
        const range = listItemRange(lines, line);
        return finalize(lines, "list", range.start, range.end);
    }
    const range = expandWhile(lines, line, (index) => { var _a; return isPlainLine((_a = lines[index]) !== null && _a !== void 0 ? _a : ""); });
    return finalize(lines, "paragraph", range.start, range.end);
}

const UNDO_ORIGIN = "format-hotkeys";
const MENU_ITEMS = [
    { mode: "link", title: "复制块链接", icon: "link" },
    { mode: "embed", title: "复制嵌入链接", icon: "links-coming-in" },
    { mode: "alias", title: "复制别名链接", icon: "pencil" },
];
/** 编辑器右键：复制跳转链接、嵌入链接、别名链接。 */
function addBlockLinkMenuItems(menu, app, editor, file) {
    menu.addSeparator();
    for (const entry of MENU_ITEMS) {
        menu.addItem((item) => {
            item.setTitle(entry.title);
            item.setIcon(entry.icon);
            item.onClick(() => {
                void copyBlockReference(app, editor, file, entry.mode);
            });
        });
    }
}
function copyBlockReference(app, editor, file, mode) {
    return __awaiter(this, void 0, void 0, function* () {
        const line = anchorLine(editor);
        const initial = readTarget(app, editor, file, line);
        if (!initial.ok) {
            new ObsidianApi.Notice(initial.reason === "yaml" ? "属性区不能复制块链接" : "请把光标放在要引用的段落上");
            return;
        }
        let alias = "";
        if (mode === "alias") {
            const typed = yield new BlockAliasModal(app, suggestAlias(editor), blockSnippet(editor, initial.target)).openAndGetValue();
            if (typed == null)
                return;
            alias = typed;
        }
        const current = readTarget(app, editor, file, line);
        if (!current.ok) {
            new ObsidianApi.Notice(current.reason === "yaml" ? "属性区不能复制块链接" : "请把光标放在要引用的段落上");
            return;
        }
        const lines = readLines(editor);
        const id = ensureBlockId(editor, current.target, collectBlockIds(lines));
        if (!id) {
            new ObsidianApi.Notice("这一段无法添加块链接");
            return;
        }
        const note = noteLinktext(app, file);
        const text = formatBlockLink(note, id, mode, alias);
        const copied = yield copyText(text);
        if (!copied) {
            new ObsidianApi.Notice("复制失败");
            return;
        }
        const label = mode === "embed" ? "已复制嵌入链接" : mode === "alias" ? "已复制别名链接" : "已复制块链接";
        new ObsidianApi.Notice(`${label}：${text}`);
    });
}
function readTarget(app, editor, file, line) {
    const cache = app.metadataCache.getFileCache(file);
    return resolveBlock(readLines(editor), line, cache);
}
function anchorLine(editor) {
    var _a, _b;
    const cursor = editor.getCursor();
    if (((_a = editor.getLine(cursor.line)) !== null && _a !== void 0 ? _a : "").trim() !== "")
        return cursor.line;
    const from = editor.getCursor("from");
    if (from.line !== cursor.line && ((_b = editor.getLine(from.line)) !== null && _b !== void 0 ? _b : "").trim() !== "")
        return from.line;
    return cursor.line;
}
function readLines(editor) {
    const lines = [];
    const count = editor.lineCount();
    for (let i = 0; i < count; i++)
        lines.push(editor.getLine(i));
    return lines;
}
function noteLinktext(app, file) {
    try {
        const text = app.metadataCache.fileToLinktext(file, "", true);
        if (text)
            return text;
    }
    catch (_a) {
        // 退回文件名
    }
    return file.basename;
}
function ensureBlockId(editor, target, used) {
    if (target.id)
        return target.id;
    if (!target.write)
        return null;
    const id = createBlockId(used);
    const cursor = editor.getCursor();
    const { mode, line } = target.write;
    if (line < 0 || line > editor.lastLine())
        return null;
    const current = editor.getLine(line);
    if (mode === "inline") {
        const existing = blockIdAtEnd(current);
        if (existing)
            return existing;
        editor.replaceRange(lineWithBlockId(current, id), { line, ch: 0 }, { line, ch: current.length }, UNDO_ORIGIN);
    }
    else {
        const following = line < editor.lastLine() ? editor.getLine(line + 1) : "";
        if (isOnlyBlockId(following)) {
            const existing = blockIdAtEnd(following);
            if (existing)
                return existing;
        }
        editor.replaceRange(`\n^${id}`, { line, ch: current.length }, undefined, UNDO_ORIGIN);
    }
    const restoredLine = Math.min(cursor.line, editor.lastLine());
    const restoredCh = Math.min(cursor.ch, editor.getLine(restoredLine).length);
    editor.setCursor({ line: restoredLine, ch: restoredCh });
    return id;
}
function suggestAlias(editor) {
    const selected = editor
        .getSelection()
        .replace(/\s+\^[A-Za-z0-9-]+\s*$/g, "")
        .replace(/\s+/g, " ")
        .trim();
    if (!selected || selected.length > 40)
        return "";
    return selected;
}
function blockSnippet(editor, target) {
    const parts = [];
    for (let i = target.start; i <= target.end && i < editor.lineCount(); i++) {
        let line = editor.getLine(i).replace(/\s+\^[A-Za-z0-9-]+\s*$/, "");
        line = line.replace(/^\s*>\s?/, "");
        line = line.replace(/^#{1,6}\s+/, "");
        line = line.replace(/^(\s*)(?:[-+*]|\d+[.)])\s+/, "");
        line = line.replace(/^\[[ xX]\]\s+/, "");
        const trimmed = line.trim();
        if (trimmed && !isOnlyBlockId(trimmed))
            parts.push(trimmed);
    }
    const text = parts.join(" ").replace(/\s+/g, " ");
    if (text.length <= 80)
        return text;
    return `${text.slice(0, 80)}…`;
}
function copyText(text) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield navigator.clipboard.writeText(text);
            return true;
        }
        catch (_a) {
            try {
                const area = document.createElement("textarea");
                area.value = text;
                area.setAttr("readonly", "");
                area.style.position = "fixed";
                area.style.left = "-9999px";
                document.body.append(area);
                area.select();
                const ok = document.execCommand("copy");
                area.remove();
                return ok;
            }
            catch (_b) {
                return false;
            }
        }
    });
}
class BlockAliasModal extends ObsidianApi.Modal {
    constructor(app, initial, preview) {
        super(app);
        this.initial = initial;
        this.preview = preview;
        this.settled = false;
        this.resolve = () => undefined;
    }
    openAndGetValue() {
        return new Promise((resolve) => {
            this.resolve = resolve;
            this.open();
        });
    }
    onOpen() {
        const { contentEl, titleEl } = this;
        titleEl.setText("别名链接");
        contentEl.createEl("p", {
            cls: "format-hotkeys-block-alias-desc",
            text: "链接显示成这段文字，点击后仍跳到原段落并高亮。",
        });
        if (this.preview) {
            contentEl.createEl("p", {
                cls: "format-hotkeys-block-alias-preview",
                text: this.preview,
            });
        }
        const input = contentEl.createEl("input", {
            type: "text",
            cls: "format-hotkeys-lang-input",
            value: this.initial,
        });
        input.placeholder = "例如：内模式定义";
        const error = contentEl.createEl("p", {
            cls: "format-hotkeys-block-alias-error",
            text: "",
        });
        const confirm = () => {
            const value = input.value.trim();
            if (!value) {
                error.setText("请输入要显示的文字");
                input.focus();
                return;
            }
            this.closeWith(value);
        };
        const row = contentEl.createDiv({ cls: "format-hotkeys-lang-actions" });
        row.createEl("button", { text: "复制", cls: "mod-cta" }).addEventListener("click", confirm);
        row.createEl("button", { text: "取消" }).addEventListener("click", () => this.closeWith(null));
        input.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                confirm();
            }
            else if (event.key === "Escape") {
                event.preventDefault();
                this.closeWith(null);
            }
            else if (error.textContent) {
                error.setText("");
            }
        });
        window.setTimeout(() => {
            input.focus();
            if (this.initial)
                input.select();
        }, 0);
    }
    closeWith(value) {
        if (this.settled)
            return;
        this.settled = true;
        this.resolve(value);
        this.close();
    }
    onClose() {
        if (!this.settled) {
            this.settled = true;
            this.resolve(null);
        }
        this.contentEl.empty();
    }
}

const SPECS = [
    {
        id: "mousewheel-image-zoom",
        label: "滚轮缩放图片",
        desktopOnly: true,
        dataFiles: ["data.json"],
    },
    {
        id: "gogoga-mindmap",
        label: "思维导图",
        desktopOnly: false,
        dataFiles: ["data.json", "state.json"],
    },
];
const HOOK_KEY = "__obsidianEditorEmbed";
function installEmbeddedPlugins(plugin) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield new EmbeddedPluginHost(plugin).start();
        }
        catch (error) {
            console.error("Obsidian_Editor: 内置插件启动失败", error);
            new ObsidianApi.Notice("Obsidian_Editor：图片缩放或思维导图没有启动");
        }
    });
}
class EmbeddedPluginHost {
    constructor(plugin) {
        this.plugin = plugin;
        this.hosted = new Map();
        this.specById = new Map(SPECS.map((spec) => [spec.id, spec]));
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            this.installSwitchHook();
            this.plugin.register(() => {
                for (const id of [...this.hosted.keys()]) {
                    const instance = this.hosted.get(id);
                    this.hosted.delete(id);
                    try {
                        instance === null || instance === void 0 ? void 0 : instance.unload();
                    }
                    catch (error) {
                        console.error(`Obsidian_Editor: 卸载 ${id} 失败`, error);
                    }
                }
            });
            for (const spec of SPECS) {
                if (this.originalActive(spec.id))
                    continue;
                yield this.host(spec);
            }
        });
    }
    /** 原插件还占着这个 id 时，不要再注册一遍视图和滚轮事件。 */
    originalActive(id) {
        var _a;
        const manager = this.manager();
        if (!manager)
            return false;
        if (manager.plugins && Object.prototype.hasOwnProperty.call(manager.plugins, id))
            return true;
        return ((_a = manager.enabledPlugins) === null || _a === void 0 ? void 0 : _a.has(id)) === true;
    }
    manager() {
        const manager = this.plugin.app.plugins;
        if (!manager || typeof manager.enablePlugin !== "function" || typeof manager.disablePlugin !== "function") {
            return null;
        }
        return manager;
    }
    /**
     * 用户关掉原插件后立刻接手；重新打开原插件之前先卸下内置副本，避免视图类型注册两次。
     */
    installSwitchHook() {
        const manager = this.manager();
        if (!manager)
            return;
        const existing = manager[HOOK_KEY];
        if (existing) {
            manager.enablePlugin = existing.enablePlugin;
            manager.disablePlugin = existing.disablePlugin;
        }
        const enablePlugin = manager.enablePlugin.bind(manager);
        const disablePlugin = manager.disablePlugin.bind(manager);
        const box = { enablePlugin, disablePlugin };
        const host = this;
        manager.enablePlugin = (id, userEnable) => __awaiter(this, void 0, void 0, function* () {
            const embedded = host.specById.has(id);
            if (embedded)
                yield host.stop(id, true);
            try {
                const ok = yield enablePlugin(id, userEnable);
                if (embedded && !ok && !host.originalActive(id))
                    yield host.host(host.specById.get(id));
                return ok;
            }
            catch (error) {
                if (embedded && !host.originalActive(id))
                    yield host.host(host.specById.get(id));
                throw error;
            }
        });
        manager.disablePlugin = (id, userDisabled) => __awaiter(this, void 0, void 0, function* () {
            const result = yield disablePlugin(id, userDisabled);
            const spec = host.specById.get(id);
            if (spec && !host.originalActive(id))
                yield host.host(spec);
            return result;
        });
        manager[HOOK_KEY] = box;
        this.plugin.register(() => {
            const current = manager[HOOK_KEY];
            if (current !== box)
                return;
            manager.enablePlugin = enablePlugin;
            manager.disablePlugin = disablePlugin;
            delete manager[HOOK_KEY];
        });
    }
    host(spec) {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.hosted.has(spec.id) || this.originalActive(spec.id))
                return;
            if (spec.desktopOnly && !ObsidianApi.Platform.isDesktopApp)
                return;
            try {
                yield this.mount(spec);
            }
            catch (error) {
                console.error(`Obsidian_Editor: 启动 ${spec.id} 失败`, error);
                new ObsidianApi.Notice(`Obsidian_Editor：${spec.label}没有启动`);
            }
        });
    }
    mount(spec) {
        return __awaiter(this, void 0, void 0, function* () {
            const adapter = this.plugin.app.vault.adapter;
            const pluginDir = this.plugin.manifest.dir;
            const req = hostRequire();
            if (!req || !pluginDir) {
                new ObsidianApi.Notice(`Obsidian_Editor：当前环境无法加载${spec.label}`);
                return;
            }
            const relDir = ObsidianApi.normalizePath(`${pluginDir}/embedded/${spec.id}`);
            const mainPath = ObsidianApi.normalizePath(`${relDir}/main.js`);
            yield this.syncData(spec, "to-embedded");
            if (!(yield adapter.exists(mainPath))) {
                new ObsidianApi.Notice(`Obsidian_Editor：缺少${spec.label}的程序文件`);
                return;
            }
            const ctor = resolveCtor(evalPlugin(yield adapter.read(mainPath), spec.id, req));
            const manifest = yield readManifest(adapter, relDir);
            const instance = new ctor(this.plugin.app, manifest);
            try {
                yield Promise.resolve(instance.load());
                if (typeof instance.loadCSS === "function")
                    yield instance.loadCSS();
            }
            catch (error) {
                try {
                    instance.unload();
                }
                catch (_a) {
                    // 启动失败时能卸多少卸多少
                }
                throw error;
            }
            if (this.originalActive(spec.id)) {
                instance.unload();
                return;
            }
            this.hosted.set(spec.id, instance);
        });
    }
    stop(id, pushBack) {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            const instance = this.hosted.get(id);
            if (!instance)
                return;
            this.hosted.delete(id);
            const spec = this.specById.get(id);
            if (pushBack) {
                try {
                    if (typeof ((_a = instance.fileState) === null || _a === void 0 ? void 0 : _a.flush) === "function")
                        yield instance.fileState.flush();
                    if (typeof instance.saveSettings === "function")
                        yield instance.saveSettings();
                }
                catch (error) {
                    console.error(`Obsidian_Editor: 保存 ${id} 设置失败`, error);
                }
            }
            try {
                instance.unload();
            }
            catch (error) {
                console.error(`Obsidian_Editor: 卸载 ${id} 失败`, error);
            }
            if (pushBack && spec)
                yield this.syncData(spec, "to-legacy");
        });
    }
    /** 哪边的数据文件更新，就把哪边复制过去，关掉原插件或重新打开时设置不丢。 */
    syncData(spec, direction) {
        return __awaiter(this, void 0, void 0, function* () {
            const adapter = this.plugin.app.vault.adapter;
            const embeddedDir = ObsidianApi.normalizePath(`${this.plugin.manifest.dir}/embedded/${spec.id}`);
            const legacyDir = ObsidianApi.normalizePath(`${this.plugin.app.vault.configDir}/plugins/${spec.id}`);
            if (direction === "to-legacy" && !(yield adapter.exists(legacyDir)))
                return;
            if (direction === "to-embedded")
                yield ensureDir(adapter, embeddedDir);
            for (const file of spec.dataFiles) {
                const embedded = ObsidianApi.normalizePath(`${embeddedDir}/${file}`);
                const legacy = ObsidianApi.normalizePath(`${legacyDir}/${file}`);
                const from = direction === "to-embedded" ? legacy : embedded;
                const to = direction === "to-embedded" ? embedded : legacy;
                if (!(yield adapter.exists(from)))
                    continue;
                let copy = !(yield adapter.exists(to));
                if (!copy) {
                    const fromStat = yield adapter.stat(from);
                    const toStat = yield adapter.stat(to);
                    copy = !!fromStat && !!toStat && fromStat.mtime > toStat.mtime;
                }
                if (!copy)
                    continue;
                yield adapter.write(to, yield adapter.read(from));
            }
        });
    }
}
/** Obsidian 加载插件时注入的 require，能解析 obsidian 和 @codemirror。直接 eval 才能看见这个局部变量。 */
function hostRequire() {
    try {
        const req = eval("require");
        return typeof req === "function" ? req : null;
    }
    catch (_a) {
        return null;
    }
}
const SOURCEMAP_RE = /^\/\/[@#] sourceMappingURL=data:application\/json(?:;charset[:=][^;]+)?;base64,.*$/gm;
function evalPlugin(source, id, req) {
    const body = source.endsWith("/* nosourcemap */") ? source : source.replace(SOURCEMAP_RE, "");
    const wrapped = "(function anonymous(require,module,exports){\n" +
        body +
        "\n})\n//# sourceURL=plugin:" +
        encodeURIComponent(id);
    const runner = window.eval(wrapped);
    const moduleRec = { exports: {} };
    runner(req, moduleRec, moduleRec.exports);
    return moduleRec.exports;
}
function resolveCtor(mod) {
    if (typeof mod === "function")
        return mod;
    if (mod && typeof mod === "object" && "default" in mod) {
        const inner = mod.default;
        if (typeof inner === "function")
            return inner;
    }
    throw new Error("内置插件没有可构造的默认导出");
}
function readManifest(adapter, relDir) {
    return __awaiter(this, void 0, void 0, function* () {
        const raw = JSON.parse(yield adapter.read(ObsidianApi.normalizePath(`${relDir}/manifest.json`)));
        if (!raw.id || !raw.name || !raw.version || !raw.minAppVersion || !raw.description || !raw.author) {
            throw new Error(`内置插件清单不完整: ${relDir}`);
        }
        return {
            id: raw.id,
            name: raw.name,
            version: raw.version,
            minAppVersion: raw.minAppVersion,
            description: raw.description,
            author: raw.author,
            authorUrl: raw.authorUrl,
            isDesktopOnly: raw.isDesktopOnly,
            dir: relDir,
        };
    });
}
function ensureDir(adapter, dir) {
    return __awaiter(this, void 0, void 0, function* () {
        if (yield adapter.exists(dir))
            return;
        const slash = dir.lastIndexOf("/");
        if (slash > 0)
            yield ensureDir(adapter, dir.slice(0, slash));
        if (!(yield adapter.exists(dir)))
            yield adapter.mkdir(dir);
    });
}

const RED_OPEN = '<font color="#ff0000">';
const RED_CLOSE = "</font>";
/**
 * 编辑进度保存/恢复：
 * - 保存：位置真正恢复之后才允许写入。刚打开时编辑器还停在文首，这段时间禁止覆盖记录；
 * - 落盘：变化后约 0.8s 写入，另有 5s 周期；退出和卸载时同步写盘，避免进程退出写不完；
 * - 恢复：文件打开后多次重试，直到正文行数够到目标光标。工作区若把视图拉回文首，会再套一次；
 * - 绝不把“文首”写回一条已经记住的非文首位置，所以重启失败也不会把记录清掉；
 * - 会话内按窗格记一层。从链接跳转（.is-flashing）时不覆盖；悬停预览不记录也不恢复。
 */
const CHECK_INTERVAL_MS = 100;
const DB_FLUSH_INTERVAL_MS = 5000;
const DB_FLUSH_DEBOUNCE_MS = 800;
/** 从打开文件起的重试时刻（毫秒）。冷启动时正文和滚动高度都来得晚，一次 100ms 不够。 */
const RESTORE_ATTEMPTS_MS = [80, 200, 450, 800, 1300, 1900, 2700, 3800, 5200, 7000, 9000];
function nodeRequire() {
    const g = globalThis;
    if (typeof g.require === "function")
        return g.require.bind(g);
    const w = window;
    if (typeof w.require === "function")
        return w.require.bind(w);
    return null;
}
class FormatHotkeysPlugin extends ObsidianApi.Plugin {
    constructor() {
        super(...arguments);
        this.settings = DEFAULT_SETTINGS;
        this.db = {};
        this.lastSavedDbJson = "";
        this.dbPath = "";
        this.dbDirtyTimer = 0;
        this.layoutRestoreTimer = 0;
        /** 会话内按窗格(leaf)记忆：同一文件开在两个窗格时不互相覆盖 */
        this.paneState = new Map();
        /** 窗格级恢复序号：序号变了说明有更新的打开/恢复请求，旧的这次作废 */
        this.paneRestoreToken = new Map();
        /** 这次恢复是否已经看到光标落到目标行 */
        this.restoreJobs = new Map();
        /** 恢复结束、允许把实时位置写回数据库的窗格 */
        this.canSave = new Set();
        /** 恢复没成功时停在文首的读数。用户还没挪动光标之前，不要用它覆盖记录 */
        this.holdDb = new Map();
        /** 本轮打开后，用户是否离开过文首。离开过才允许把位置改写成文首 */
        this.movedSinceRestore = new Set();
        /** 工作区晚一步把视图拉回文首时，每个窗格只再救一次 */
        this.topRescueUsed = new Set();
        this.leafIds = new WeakMap();
        this.leafSeq = 0;
        this.annoPaletteTimer = 0;
    }
    onload() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.loadSettings();
            bindAnnoPalette(() => this.settings.annoPalette, (next) => this.setAnnoPalette(next));
            applyAnnoPalette(this.settings.annoPalette);
            yield installEmbeddedPlugins(this);
            for (let level = 1; level <= 5; level++) {
                this.addCommand({
                    id: `set-heading-${level}`,
                    name: `设为 ${level} 级标题`,
                    editorCallback: (editor) => toggleHeading(editor, level),
                    hotkeys: [{ modifiers: ["Mod"], key: String(level) }],
                });
            }
            this.addCommand({
                id: "toggle-underline",
                name: "切换下划线",
                editorCallback: (editor) => toggleWrap(editor, "<u>", "</u>"),
                hotkeys: [{ modifiers: ["Mod"], key: "u" }],
            });
            this.addCommand({
                id: "toggle-red",
                name: "切换红色文字",
                editorCallback: (editor) => toggleWrap(editor, RED_OPEN, RED_CLOSE),
                hotkeys: [{ modifiers: ["Mod"], key: "r" }],
            });
            this.addCommand({
                id: "toggle-bold",
                name: "切换加粗",
                editorCallback: (editor) => toggleBold(editor),
            });
            this.addCommand({
                id: "flatten-to-bold",
                name: "变化改加粗",
                editorCallback: (editor) => flattenSelectionToBold(editor),
            });
            this.addCommand({
                id: "remove-red",
                name: "取消选区变红",
                editorCallback: (editor) => removeRedInSelection(editor),
            });
            this.addCommand({
                id: "toggle-red-underline",
                name: "切换红色下划线",
                editorCallback: (editor) => toggleRedUnderline(editor),
            });
            this.addCommand({
                id: "toggle-red-wavy",
                name: "切换红色波浪线",
                editorCallback: (editor) => toggleRedWavy(editor),
            });
            this.addCommand({
                id: "toggle-code-block",
                name: "创建代码块",
                editorCallback: (editor) => toggleCodeBlock(editor, this.settings.defaultCodeLanguage),
                hotkeys: [{ modifiers: ["Mod", "Alt"], key: "d" }],
            });
            this.addCommand({
                id: "remove-blank-lines",
                name: "去除空格行",
                editorCallback: (editor) => removeBlankLinesInSelection(editor),
            });
            this.addCommand({
                id: "insert-dunhao",
                name: "插入顿号",
                editorCallback: (editor) => insertTextAtCursor(editor, "、"),
                hotkeys: [{ modifiers: ["Alt"], key: "`" }],
            });
            this.addCommand({
                id: "block-math-to-inline",
                name: "块级公式转行内公式",
                editorCallback: (editor) => convertBlockMathToInline(editor),
            });
            this.addCommand({
                id: "block-math-to-inline-join",
                name: "块级公式转行内并上移一行",
                editorCallback: (editor) => convertBlockMathToInlineAndJoin(editor),
            });
            this.addCommand({
                id: "normalize-punctuation",
                name: "中文标点转英文标点",
                editorCallback: (editor) => normalizePunctuation(editor),
            });
            this.addCommand({
                id: "wrap-callout-tip",
                name: "添加 Callout 提示块",
                editorCallback: (editor) => wrapCallout(editor, "tip"),
            });
            this.addCommand({
                id: "wrap-callout-term",
                name: "添加概念",
                editorCallback: (editor) => wrapCallout(editor, "term"),
            });
            this.addCommand({
                id: "remove-callout",
                name: "取消选区 Callout",
                editorCallback: (editor) => removeCallout(editor),
            });
            this.addCommand({
                id: "html-table-to-md",
                name: "HTML 表格转 Markdown 表格",
                editorCallback: (editor) => convertHtmlTableToMarkdown(editor),
            });
            this.addCommand({
                id: "to-fraction",
                name: "转为 LaTeX 分数",
                editorCallback: (editor) => convertSelectionToFraction(editor),
            });
            this.addCommand({
                id: "break-sentences",
                name: "按句换行",
                editorCallback: (editor) => breakSelectionIntoSentences(editor),
            });
            this.addCommand({
                id: "extend-selection",
                name: "扩大选区",
                editorCallback: (editor) => extendEditorSelection(editor),
            });
            this.addCommand({
                id: "shrink-selection",
                name: "缩小选区",
                editorCallback: (editor) => shrinkEditorSelection(editor),
            });
            this.addCommand({
                id: "add-annotation",
                name: "高亮标注",
                editorCallback: (editor) => promptAnnotation(this.app, editor),
                hotkeys: [{ modifiers: ["Mod"], key: "q" }],
            });
            this.addCommand({
                id: "edit-annotation",
                name: "编辑批注",
                editorCallback: (editor) => editAnnotationAtCursor(this.app, editor),
            });
            this.addCommand({
                id: "remove-annotation",
                name: "移除批注",
                editorCallback: (editor) => removeAnnotationAtCursor(editor),
            });
            this.addCommand({
                id: "copy-block-link",
                name: "复制块链接",
                editorCallback: (editor, view) => {
                    if (!view.file)
                        return;
                    void copyBlockReference(this.app, editor, view.file, "link");
                },
            });
            this.addCommand({
                id: "copy-block-embed",
                name: "复制嵌入链接",
                editorCallback: (editor, view) => {
                    if (!view.file)
                        return;
                    void copyBlockReference(this.app, editor, view.file, "embed");
                },
            });
            this.addCommand({
                id: "copy-block-alias-link",
                name: "复制别名链接",
                editorCallback: (editor, view) => {
                    if (!view.file)
                        return;
                    void copyBlockReference(this.app, editor, view.file, "alias");
                },
            });
            this.addCommand({
                id: "open-typora-config",
                name: "打开 Typora 配置",
                callback: () => new TyporaConfigModal(this.app, this).open(),
            });
            this.addCommand({
                id: "toggle-exam-practice",
                name: "切换做题模式",
                callback: () => {
                    void this.toggleExamPractice();
                },
            });
            installExtendSelection(this);
            this.addSettingTab(new FormatHotkeysSettingTab(this.app, this));
            this.registerEditorExtension(createAsmHighlightExtension());
            this.registerEditorExtension(createCppHighlightExtension());
            this.registerEditorExtension(createSqlHighlightExtension());
            this.registerEditorExtension(createJspHighlightExtension());
            this.registerEditorExtension(createAnnotationExtension());
            this.registerEditorExtension(createHtmlStyleExtension());
            this.registerEditorExtension(createTermCalloutExtension());
            void this.registerPrismExtraLanguages();
            this.toolbarManager = new EditorToolbarManager(this);
            this.toolbarManager.attach();
            // ---- 编辑进度保存/恢复（按文件记忆光标/滚动/选区，切换与关闭重开后恢复） ----
            this.dbPath = `${this.manifest.dir}/cursor-positions.json`;
            yield this.loadDb();
            this.registerEvent(this.app.workspace.on("file-open", (file) => this.onFileOpen(file)));
            this.registerEvent(this.app.workspace.on("layout-change", () => this.onLayoutChanged()));
            this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
                if (leaf)
                    this.restoreLeafIfUnsettled(leaf);
            }));
            this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, view) => {
                addAnnotationMenuItems(menu, this.app, editor);
                addCalloutTypeMenuItems(menu, editor, "context");
                if (!view.file)
                    return;
                menu.addSeparator();
                addBlockLinkMenuItems(menu, this.app, editor, view.file);
            }));
            this.registerEvent(this.app.workspace.on("quit", () => this.persistDb(true)));
            // 文件重命名/删除时同步迁移或清理位置记录
            this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
                if (file.path === oldPath)
                    return;
                if (Object.prototype.hasOwnProperty.call(this.db, oldPath)) {
                    this.db[file.path] = this.db[oldPath];
                    delete this.db[oldPath];
                }
                for (const entry of this.paneState.values()) {
                    if (entry.path === oldPath)
                        entry.path = file.path;
                }
            }));
            this.registerEvent(this.app.vault.on("delete", (file) => {
                delete this.db[file.path];
            }));
            // 保存：持续轮询当前文件位置；落盘：周期写 + 退出/卸载同步写
            this.registerInterval(window.setInterval(() => this.checkStateChanged(), CHECK_INTERVAL_MS));
            this.registerInterval(window.setInterval(() => this.persistDb(false), DB_FLUSH_INTERVAL_MS));
            this.restoreOpenFiles();
            this.app.workspace.onLayoutReady(() => {
                window.setTimeout(() => this.restoreOpenFiles(), 50);
                window.setTimeout(() => this.pruneMissingFiles(), 2000);
            });
            installAnnotationHover(this);
            registerAnnoCalloutProcessor(this);
            registerExamCards(this);
            this.examPractice = new ExamPracticeController(this);
            this.addChild(this.examPractice);
            this.applyTyporaMode();
            this.applyTableStable();
            this.setupTableStripeRefresh();
            this.setupOutlineMarkdown();
        });
    }
    onunload() {
        var _a, _b;
        this.flushAnnoPalette();
        destroyAnnotationTooltip();
        clearAnnoPalette();
        window.clearTimeout(this.dbDirtyTimer);
        window.clearTimeout(this.layoutRestoreTimer);
        this.dbDirtyTimer = 0;
        this.layoutRestoreTimer = 0;
        this.persistDb(true);
        applyTableStableStyle(false);
        const bodyEl = document.body;
        bodyEl.removeClass("typora-mode-active");
        bodyEl.removeClass("typora-hide-syntax");
        clearTyporaStyleVars(bodyEl);
        (_a = this.tableStripeObserver) === null || _a === void 0 ? void 0 : _a.disconnect();
        refreshTableStripes(this.app);
        (_b = this.outlineMarkdownObserver) === null || _b === void 0 ? void 0 : _b.disconnect();
        restoreOutlineMarkdown();
    }
    toggleExamPractice() {
        return __awaiter(this, void 0, void 0, function* () {
            this.settings.examPracticeMode = !this.settings.examPracticeMode;
            yield this.saveSettings();
            this.toolbarManager.refresh();
            this.examPractice.sync();
        });
    }
    /** 退出做题模式时如果题目没写回去，把开关拨回来。 */
    ensureExamPracticeOn() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.settings.examPracticeMode)
                return;
            this.settings.examPracticeMode = true;
            yield this.saveSettings();
            this.toolbarManager.refresh();
        });
    }
    /**
     * 应用 Typora 显示模式：写入自定义 CSS 变量，并切换 body 标记类
     */
    applyTyporaMode() {
        const bodyEl = document.body;
        applyTyporaStyleVars(bodyEl, this.settings.typora);
        bodyEl.toggleClass("typora-mode-active", this.settings.typoraMode);
        bodyEl.toggleClass("typora-hide-syntax", this.settings.typoraMode && this.settings.typora.hideSyntax);
        refreshAsmHighlight(this.app);
        refreshSqlHighlight(this.app);
        refreshHtmlStyleDecorations(this.app);
        scheduleTableStripeRefresh(this.app);
    }
    /** 应用/移除表格编辑宽度稳定样式（设置开关切换时也调用） */
    applyTableStable() {
        applyTableStableStyle(this.settings.tableWidthStable);
    }
    /** 给 leaf 分配稳定的会话内 id（不依赖 Obsidian 内部字段） */
    leafKey(leaf) {
        let id = this.leafIds.get(leaf);
        if (!id) {
            this.leafSeq += 1;
            id = `leaf${this.leafSeq}`;
            this.leafIds.set(leaf, id);
        }
        return id;
    }
    leafFilePath(leaf) {
        var _a;
        const view = leaf.view;
        if (view instanceof ObsidianApi.MarkdownView && view.file)
            return view.file.path;
        const state = leaf.getViewState().state;
        return (_a = state === null || state === void 0 ? void 0 : state.file) !== null && _a !== void 0 ? _a : "";
    }
    /**
     * 刚打开的文件所在窗格。
     * 活动窗格优先：同一文件开了两栏时，不能套到上一个焦点窗格上。
     */
    findLeafForPath(path) {
        const active = this.app.workspace.activeLeaf;
        if (active && this.leafFilePath(active) === path)
            return active;
        let fresh = null;
        let matched = null;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (this.leafFilePath(leaf) !== path)
                return;
            if (!matched)
                matched = leaf;
            const pane = this.paneState.get(this.leafKey(leaf));
            if (!fresh && (!pane || pane.path !== path))
                fresh = leaf;
        });
        return fresh !== null && fresh !== void 0 ? fresh : matched;
    }
    /** 某个 MarkdownView 所在的 leaf */
    leafOfView(view) {
        let found = null;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (!found && leaf.view === view)
                found = leaf;
        });
        return found;
    }
    /** 悬停预览（Page preview / Hover Editor）等瞬态视图：既不记录也不恢复 */
    isTransientView(view) {
        const container = view.containerEl;
        return Boolean(container.closest(".hover-popover") || container.closest(".hover-editor"));
    }
    /** 关闭窗格后清理该窗格的会话记录，避免表无限增长 */
    prunePaneState() {
        const alive = new Set();
        this.app.workspace.iterateAllLeaves((leaf) => alive.add(this.leafKey(leaf)));
        const drop = (key) => {
            this.paneState.delete(key);
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            this.canSave.delete(key);
            this.holdDb.delete(key);
            this.movedSinceRestore.delete(key);
            this.topRescueUsed.delete(key);
        };
        for (const key of [...this.paneState.keys()]) {
            if (!alive.has(key))
                drop(key);
        }
        for (const key of [...this.canSave]) {
            if (!alive.has(key))
                drop(key);
        }
        for (const key of [...this.paneRestoreToken.keys()]) {
            if (!alive.has(key))
                drop(key);
        }
    }
    hasRestorableState(state) {
        return Boolean(state.cursor) || state.scroll !== undefined;
    }
    onLayoutChanged() {
        this.prunePaneState();
        window.clearTimeout(this.layoutRestoreTimer);
        this.layoutRestoreTimer = window.setTimeout(() => {
            this.layoutRestoreTimer = 0;
            this.restoreOpenFiles();
            this.rescueTopReset();
        }, 300);
    }
    /** 还没恢复过的窗格补一次。已经在跟踪的窗格不动，避免来回切换时把光标拽走 */
    restoreOpenFiles() {
        if (!this.settings.restoreEditorPosition)
            return;
        this.app.workspace.iterateAllLeaves((leaf) => this.restoreLeafIfUnsettled(leaf));
    }
    restoreLeafIfUnsettled(leaf) {
        if (!this.settings.restoreEditorPosition)
            return;
        if (!(leaf.view instanceof ObsidianApi.MarkdownView) || !leaf.view.file)
            return;
        if (this.isTransientView(leaf.view))
            return;
        const key = this.leafKey(leaf);
        if (this.canSave.has(key) || this.paneRestoreToken.has(key))
            return;
        this.scheduleRestore(leaf, leaf.view.file.path);
    }
    /**
     * 工作区有时会在插件恢复之后把视图拉回文首。
     * 每个窗格只再救一次，而且用户已经自己滚动过就不再干预。
     */
    rescueTopReset() {
        if (!this.settings.restoreEditorPosition)
            return;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (!(leaf.view instanceof ObsidianApi.MarkdownView) || !leaf.view.file)
                return;
            if (this.isTransientView(leaf.view))
                return;
            const key = this.leafKey(leaf);
            if (!this.canSave.has(key) || this.paneRestoreToken.has(key))
                return;
            if (this.topRescueUsed.has(key) || this.movedSinceRestore.has(key))
                return;
            const path = leaf.view.file.path;
            const saved = this.db[path];
            if (!saved || !this.hasRestorableState(saved) || looksLikeDocTop(saved))
                return;
            if (!looksLikeDocTop(readViewState(leaf.view)))
                return;
            this.topRescueUsed.add(key);
            this.scheduleRestore(leaf, path);
        });
    }
    onFileOpen(file) {
        if (!this.settings.restoreEditorPosition || !file)
            return;
        const leaf = this.findLeafForPath(file.path);
        if (!leaf) {
            window.setTimeout(() => {
                if (this.findLeafForPath(file.path))
                    this.onFileOpen(file);
            }, 100);
            return;
        }
        if (leaf.view instanceof ObsidianApi.MarkdownView && this.isTransientView(leaf.view))
            return;
        const key = this.leafKey(leaf);
        if (this.paneRestoreToken.has(key))
            return;
        if (this.canSave.has(key)) {
            const pane = this.paneState.get(key);
            if (pane && pane.path === file.path)
                return;
        }
        this.scheduleRestore(leaf, file.path);
    }
    /** 轮询：恢复完成之后，位置变化才写入内存 db */
    checkStateChanged() {
        if (!this.settings.restoreEditorPosition)
            return;
        const view = this.app.workspace.getActiveViewOfType(ObsidianApi.MarkdownView);
        if (!view || !view.file)
            return;
        if (this.isTransientView(view))
            return;
        const leaf = this.leafOfView(view);
        if (!leaf)
            return;
        const key = this.leafKey(leaf);
        if (this.paneRestoreToken.has(key) || !this.canSave.has(key))
            return;
        const path = view.file.path;
        const st = readViewState(view);
        const held = this.holdDb.get(key);
        if (held && statesEqual(held, st))
            return;
        const prevDb = this.db[path];
        if (looksLikeDocTop(st) &&
            prevDb &&
            this.hasRestorableState(prevDb) &&
            !looksLikeDocTop(prevDb) &&
            !this.movedSinceRestore.has(key)) {
            return;
        }
        if (!looksLikeDocTop(st))
            this.movedSinceRestore.add(key);
        this.holdDb.delete(key);
        const prev = this.paneState.get(key);
        this.paneState.set(key, { path, state: st });
        if (prev && prev.path === path && statesEqual(prev.state, st))
            return;
        this.db[path] = Object.assign(Object.assign({}, st), { lastModified: Date.now() });
        this.scheduleDbFlush();
    }
    scheduleRestore(leaf, path) {
        var _a;
        const key = this.leafKey(leaf);
        const token = ((_a = this.paneRestoreToken.get(key)) !== null && _a !== void 0 ? _a : 0) + 1;
        this.paneRestoreToken.set(key, token);
        this.canSave.delete(key);
        this.holdDb.delete(key);
        this.movedSinceRestore.delete(key);
        this.restoreJobs.set(key, { sawMatch: false });
        this.queueRestore(leaf, key, path, token, 0);
    }
    queueRestore(leaf, key, path, token, attempt) {
        const prev = attempt === 0 ? 0 : RESTORE_ATTEMPTS_MS[attempt - 1];
        const delay = RESTORE_ATTEMPTS_MS[attempt] - prev;
        window.setTimeout(() => this.tryRestore(leaf, key, path, token, attempt), delay);
    }
    tryRestore(leaf, key, path, token, attempt) {
        var _a, _b, _c, _d;
        if (this.paneRestoreToken.get(key) !== token)
            return;
        const last = attempt >= RESTORE_ATTEMPTS_MS.length - 1;
        const view = leaf.view;
        if (!(view instanceof ObsidianApi.MarkdownView)) {
            if (!last) {
                this.queueRestore(leaf, key, path, token, attempt + 1);
                return;
            }
            this.finishRestore(leaf, key, path, token, false);
            return;
        }
        if (this.isTransientView(view)) {
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            return;
        }
        const openPath = (_b = (_a = view.file) === null || _a === void 0 ? void 0 : _a.path) !== null && _b !== void 0 ? _b : "";
        if (openPath !== path) {
            if (!last && openPath === "") {
                this.queueRestore(leaf, key, path, token, attempt + 1);
                return;
            }
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            return;
        }
        // 从链接跳进来时 Obsidian 已经滚到目标，不要再覆盖
        if (view.containerEl.querySelector(".is-flashing")) {
            this.finishRestore(leaf, key, path, token, true);
            return;
        }
        const target = (_c = this.db[path]) !== null && _c !== void 0 ? _c : {};
        if (!this.hasRestorableState(target)) {
            this.finishRestore(leaf, key, path, token, true);
            return;
        }
        const job = (_d = this.restoreJobs.get(key)) !== null && _d !== void 0 ? _d : { sawMatch: false };
        this.restoreJobs.set(key, job);
        const ready = editorReadyForRestore(view, target);
        const actual = readViewState(view);
        if (job.sawMatch) {
            if (restoreSettled(view, target)) {
                if (attempt >= 8 || last) {
                    this.finishRestore(leaf, key, path, token, true);
                    return;
                }
            }
            else if (looksLikeDocTop(actual)) {
                if (ready || last)
                    applyViewState(view, target);
                job.sawMatch = restoreSettled(view, target);
                if (last) {
                    this.finishRestore(leaf, key, path, token, job.sawMatch);
                    return;
                }
            }
            else {
                this.finishRestore(leaf, key, path, token, true);
                return;
            }
        }
        else if (ready || last) {
            applyViewState(view, target);
            job.sawMatch = restoreSettled(view, target);
            if (last) {
                this.finishRestore(leaf, key, path, token, job.sawMatch);
                return;
            }
        }
        if (!last)
            this.queueRestore(leaf, key, path, token, attempt + 1);
    }
    finishRestore(leaf, key, path, token, ok) {
        var _a, _b;
        if (this.paneRestoreToken.get(key) !== token)
            return;
        this.paneRestoreToken.delete(key);
        this.restoreJobs.delete(key);
        const view = leaf.view;
        const same = view instanceof ObsidianApi.MarkdownView && ((_b = (_a = view.file) === null || _a === void 0 ? void 0 : _a.path) !== null && _b !== void 0 ? _b : "") === path && !this.isTransientView(view);
        if (!same)
            return;
        const actual = readViewState(view);
        this.paneState.set(key, { path, state: actual });
        this.canSave.add(key);
        if (ok) {
            this.holdDb.delete(key);
            return;
        }
        const saved = this.db[path];
        if (saved && this.hasRestorableState(saved) && !statesEqual(saved, actual)) {
            this.holdDb.set(key, actual);
        }
    }
    /** 从独立 json 文件读取历史进度。启动时不删记录，避免库索引未就绪时把全部位置清掉 */
    loadDb() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const adapter = this.app.vault.adapter;
                if (yield adapter.exists(this.dbPath)) {
                    const data = yield adapter.read(this.dbPath);
                    const parsed = JSON.parse(data);
                    this.db = parsed && typeof parsed === "object" ? parsed : {};
                }
            }
            catch (e) {
                console.error("Obsidian_Editor: 读取光标位置数据库失败", e);
                this.db = {};
            }
            this.lastSavedDbJson = JSON.stringify(this.db);
        });
    }
    /** 布局就绪后再删已经不存在的文件。一条都对不上时认为索引还没好，整表保留 */
    pruneMissingFiles() {
        if (this.app.vault.getMarkdownFiles().length === 0)
            return;
        const keys = Object.keys(this.db);
        if (keys.length === 0)
            return;
        const missing = keys.filter((key) => !this.app.vault.getAbstractFileByPath(key));
        if (missing.length === 0 || missing.length === keys.length)
            return;
        for (const key of missing)
            delete this.db[key];
    }
    scheduleDbFlush() {
        window.clearTimeout(this.dbDirtyTimer);
        this.dbDirtyTimer = window.setTimeout(() => {
            this.dbDirtyTimer = 0;
            this.persistDb(false);
        }, DB_FLUSH_DEBOUNCE_MS);
    }
    /** 把内存 db 写入 json。退出时走同步写，避免进程结束时异步写被丢掉 */
    persistDb(sync) {
        const json = JSON.stringify(this.db);
        if (json === this.lastSavedDbJson)
            return;
        if (sync && this.persistDbSync(json))
            return;
        void this.persistDbAsync(json);
    }
    persistDbSync(json) {
        try {
            const adapter = this.app.vault.adapter;
            if (!(adapter instanceof ObsidianApi.FileSystemAdapter))
                return false;
            const req = nodeRequire();
            if (!req)
                return false;
            const fs = req("fs");
            const pathMod = req("path");
            const full = adapter.getFullPath(this.dbPath);
            const dir = pathMod.dirname(full);
            if (!fs.existsSync(dir))
                fs.mkdirSync(dir, { recursive: true });
            const tmp = `${full}.tmp`;
            fs.writeFileSync(tmp, json, "utf8");
            fs.renameSync(tmp, full);
            this.lastSavedDbJson = json;
            return true;
        }
        catch (e) {
            console.error("Obsidian_Editor: 同步写入光标位置失败", e);
            return false;
        }
    }
    persistDbAsync(json) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (json !== JSON.stringify(this.db) || json === this.lastSavedDbJson)
                    return;
                const adapter = this.app.vault.adapter;
                const parent = this.dbPath.substring(0, this.dbPath.lastIndexOf("/"));
                if (!(yield adapter.exists(parent))) {
                    yield adapter.mkdir(parent);
                }
                yield adapter.write(this.dbPath, json);
                if (json === JSON.stringify(this.db))
                    this.lastSavedDbJson = json;
            }
            catch (e) {
                console.error("Obsidian_Editor: 写入光标位置数据库失败", e);
            }
        });
    }
    setupTableStripeRefresh() {
        this.registerEvent(this.app.workspace.on("layout-change", () => scheduleTableStripeRefresh(this.app)));
        this.registerEvent(this.app.workspace.on("active-leaf-change", () => scheduleTableStripeRefresh(this.app)));
        this.app.workspace.onLayoutReady(() => {
            var _a;
            const workspaceEl = document.querySelector(".workspace");
            if (workspaceEl instanceof HTMLElement) {
                (_a = this.tableStripeObserver) === null || _a === void 0 ? void 0 : _a.disconnect();
                this.tableStripeObserver = attachTableStripeObserver(this.app, workspaceEl);
            }
            scheduleTableStripeRefresh(this.app);
        });
    }
    setupOutlineMarkdown() {
        this.registerEvent(this.app.workspace.on("layout-change", () => scheduleOutlineMarkdownRefresh()));
        this.registerEvent(this.app.workspace.on("active-leaf-change", () => scheduleOutlineMarkdownRefresh()));
        this.app.workspace.onLayoutReady(() => {
            var _a;
            const workspaceEl = document.querySelector(".workspace");
            if (workspaceEl instanceof HTMLElement) {
                (_a = this.outlineMarkdownObserver) === null || _a === void 0 ? void 0 : _a.disconnect();
                this.outlineMarkdownObserver = attachOutlineMarkdownObserver(this.app, workspaceEl);
            }
            scheduleOutlineMarkdownRefresh();
        });
    }
    registerPrismExtraLanguages() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const api = ObsidianApi__namespace;
                const prism = typeof api.loadPrism === "function"
                    ? yield api.loadPrism()
                    : window.Prism;
                if (prism === null || prism === void 0 ? void 0 : prism.languages) {
                    registerAsmPrismLanguages(prism);
                    registerCppPrismLanguages(prism);
                    registerSqlPrismLanguages(prism);
                    registerJspPrismLanguages(prism);
                }
            }
            catch (_a) {
                // Prism 不可用时源码视图仍由 CodeMirror 装饰高亮
            }
        });
    }
    loadSettings() {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            const data = (yield this.loadData());
            // 必须以磁盘上的版本为准；缺省视为 0，才能触发精简工具栏迁移
            const layoutVersion = Number((_a = data === null || data === void 0 ? void 0 : data.toolbarLayoutVersion) !== null && _a !== void 0 ? _a : 0);
            this.settings = Object.assign(Object.assign(Object.assign({}, DEFAULT_SETTINGS), (data !== null && data !== void 0 ? data : {})), { typora: mergeTyporaStyle(data === null || data === void 0 ? void 0 : data.typora) });
            if (!Array.isArray(this.settings.codeLanguages) || this.settings.codeLanguages.length === 0) {
                this.settings.codeLanguages = [...DEFAULT_SETTINGS.codeLanguages];
            }
            this.settings.annoPalette = normalizeAnnoPalette(data === null || data === void 0 ? void 0 : data.annoPalette);
            // 兼容旧按钮 id；顿号已改 Alt+`，从工具栏移除
            if (Array.isArray(this.settings.toolbarButtonOrder)) {
                this.settings.toolbarButtonOrder = this.settings.toolbarButtonOrder
                    .map((id) => (id === "callout-tip" ? "callout" : id))
                    .filter((id) => id !== "dunhao");
            }
            const validIds = new Set(ALL_TOOLBAR_BUTTONS);
            // 版本 < 2：一次性切到精简默认。之后的版本只追加新按钮，避免打乱已有排序。
            const previousLayout = layoutVersion;
            if (!Array.isArray(this.settings.toolbarButtonOrder) ||
                this.settings.toolbarButtonOrder.length === 0 ||
                previousLayout < 2) {
                this.settings.toolbarButtonOrder = [...DEFAULT_SETTINGS.toolbarButtonOrder];
            }
            else {
                this.settings.toolbarButtonOrder = this.settings.toolbarButtonOrder.filter((id) => validIds.has(id));
                if (this.settings.toolbarButtonOrder.length === 0) {
                    this.settings.toolbarButtonOrder = [...DEFAULT_SETTINGS.toolbarButtonOrder];
                }
                else if (previousLayout < TOOLBAR_LAYOUT_VERSION) {
                    for (const id of ["to-fraction", "annotate", "break-sentences"]) {
                        if (!this.settings.toolbarButtonOrder.includes(id)) {
                            this.settings.toolbarButtonOrder.push(id);
                        }
                    }
                    if (!this.settings.toolbarButtonOrder.includes("exam-practice")) {
                        const order = this.settings.toolbarButtonOrder;
                        const at = order.indexOf("typora-mode");
                        order.splice(at >= 0 ? at + 1 : 0, 0, "exam-practice");
                    }
                }
            }
            if (previousLayout < TOOLBAR_LAYOUT_VERSION && !this.settings.codeLanguages.includes("jsp")) {
                this.settings.codeLanguages.push("jsp");
            }
            this.settings.toolbarLayoutVersion = TOOLBAR_LAYOUT_VERSION;
            if (previousLayout < TOOLBAR_LAYOUT_VERSION) {
                yield this.saveData(this.settings);
            }
        });
    }
    setAnnoPalette(next) {
        this.settings.annoPalette = next;
        applyAnnoPalette(next);
        window.clearTimeout(this.annoPaletteTimer);
        this.annoPaletteTimer = window.setTimeout(() => {
            this.annoPaletteTimer = 0;
            void this.saveData(this.settings);
        }, 60);
    }
    flushAnnoPalette() {
        if (!this.annoPaletteTimer) {
            return;
        }
        window.clearTimeout(this.annoPaletteTimer);
        this.annoPaletteTimer = 0;
        void this.saveData(this.settings);
    }
    saveSettings() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.saveData(this.settings);
            applyAnnoPalette(this.settings.annoPalette);
            this.toolbarManager.refresh();
        });
    }
    saveTyporaSettings() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.saveData(this.settings);
        });
    }
}

module.exports = FormatHotkeysPlugin;
