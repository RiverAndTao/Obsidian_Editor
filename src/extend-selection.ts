import { sentencePunctEnd } from "./break-sentences";

/**
 * PyCharm 式逐级扩大选区：
 * 单词 → 逗号/分号/顿号前的短语 → 整句 → 当前段落。
 * 编辑器获得焦点时 Ctrl/Cmd+W 走这一套，不再关闭标签；
 * Ctrl/Cmd+Shift+W 按同一层逐级缩小。光标不在编辑器里时，关闭标签仍可用。
 */

export interface TextSpan {
    from: number;
    to: number;
}

const PHRASE_BREAKS = new Set([",", ";", "，", "；", "、"]);
const CLOSERS = new Set(["”", "’", "」", "』", "）", ")", "]", "】", "》", "*", "_", '"', "'"]);
const END_PUNCT = new Set([".", "!", "?", "。", "！", "？", "．", "…", "⋯", "‥"]);
const ELLIPSIS = new Set(["…", "⋯", "‥"]);

interface WordPart {
    segment: string;
    index: number;
    isWordLike?: boolean;
}

interface WordSegmenter {
    segment(input: string): Iterable<WordPart>;
}

let wordSegmenter: WordSegmenter | null | undefined;

function getWordSegmenter(): WordSegmenter | null {
    if (wordSegmenter !== undefined) {
        return wordSegmenter;
    }
    const Ctor = (Intl as unknown as {
        Segmenter?: new (locale: string, options: { granularity: "word" }) => WordSegmenter;
    }).Segmenter;
    wordSegmenter = Ctor ? new Ctor("zh-CN", { granularity: "word" }) : null;
    return wordSegmenter;
}

function isHSpace(ch: string | undefined): boolean {
    return ch === " " || ch === "\t" || ch === "\r" || ch === "\u00a0" || ch === "\u3000";
}

function isDigitChar(ch: string | undefined): boolean {
    if (!ch) {
        return false;
    }
    return (ch >= "0" && ch <= "9") || (ch >= "０" && ch <= "９");
}

function isLatinNum(ch: string | undefined): boolean {
    if (!ch) {
        return false;
    }
    const code = ch.charCodeAt(0);
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isCjk(ch: string | undefined): boolean {
    if (!ch) {
        return false;
    }
    const code = ch.codePointAt(0) ?? 0;
    return (
        (code >= 0x3400 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0x3040 && code <= 0x30ff) ||
        (code >= 0xac00 && code <= 0xd7af)
    );
}

function isBaseWordChar(ch: string | undefined): boolean {
    return isLatinNum(ch) || ch === "_" || isCjk(ch);
}

function clampIndex(doc: string, index: number): number {
    if (index < 0) {
        return 0;
    }
    if (index > doc.length) {
        return doc.length;
    }
    return index;
}

function lineBounds(doc: string, index: number): TextSpan {
    const i = clampIndex(doc, index);
    const from = doc.lastIndexOf("\n", i - 1) + 1;
    const nl = doc.indexOf("\n", i);
    return { from, to: nl < 0 ? doc.length : nl };
}

function lineText(doc: string, span: TextSpan): string {
    let text = doc.slice(span.from, span.to);
    if (text.endsWith("\r")) {
        text = text.slice(0, -1);
    }
    return text;
}

function isBlankLine(line: string): boolean {
    for (let i = 0; i < line.length; i++) {
        if (!isHSpace(line[i])) {
            return false;
        }
    }
    return true;
}

function indentStripped(line: string): string {
    return line.replace(/^[ \t]+/, "");
}

/** 列表、引用会带上后面的续行；标题、分隔线和表格各自成块 */
function isOwningOpener(line: string): boolean {
    const text = indentStripped(line);
    return /^[-*+]\s+/.test(text) || /^\d{1,3}[.)]\s+/.test(text) || /^>/.test(text);
}

function isStructuralLine(line: string): boolean {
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
function blockRange(doc: string, index: number): TextSpan {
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

function trimRight(doc: string, span: TextSpan): TextSpan {
    let to = span.to;
    while (to > span.from && (isHSpace(doc[to - 1]) || doc[to - 1] === "\n")) {
        to -= 1;
    }
    return { from: span.from, to };
}

const LINE_MARKER = /^(?:[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d{1,3}[.)][ \t]+))/;

function contentStart(doc: string, block: TextSpan): number {
    const lineEnd = doc.indexOf("\n", block.from);
    const end = lineEnd < 0 || lineEnd > block.to ? block.to : lineEnd;
    const line = lineText(doc, { from: block.from, to: end });
    const marker = LINE_MARKER.exec(line);
    if (!marker) {
        return block.from;
    }
    return Math.min(block.to, block.from + marker[0].length);
}

function splitSentences(doc: string, block: TextSpan): TextSpan[] {
    const ranges: TextSpan[] = [];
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

function sentenceAt(doc: string, block: TextSpan, head: number): TextSpan | null {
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

function isPhraseBreak(doc: string, index: number): boolean {
    const ch = doc[index];
    if (!PHRASE_BREAKS.has(ch)) {
        return false;
    }
    if ((ch === "," || ch === "，") && isDigitChar(doc[index - 1]) && isDigitChar(doc[index + 1])) {
        return false;
    }
    return true;
}

function stripTrailingSentencePunct(doc: string, start: number, end: number): number {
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
        } else {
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

function phraseAt(doc: string, sentence: TextSpan, pivot: number): TextSpan | null {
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

function segmentIsWord(part: WordPart): boolean {
    if (part.isWordLike === true) {
        return true;
    }
    if (part.isWordLike === false) {
        return false;
    }
    return isBaseWordChar(part.segment[0]);
}

function wordSegments(doc: string, limit: TextSpan): TextSpan[] {
    const text = doc.slice(limit.from, limit.to);
    const segmenter = getWordSegmenter();
    const spans: TextSpan[] = [];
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

function expandHyphen(doc: string, span: TextSpan, limit: TextSpan): TextSpan {
    let { from, to } = span;
    const joiner = (ch: string | undefined) => ch === "-" || ch === "_" || ch === "'" || ch === "’";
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

function wordAt(doc: string, limit: TextSpan, head: number): TextSpan | null {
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
    let nearest: TextSpan | null = null;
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
function focusIndex(from: number, to: number, head: number): number {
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

function covers(span: TextSpan, from: number, to: number): boolean {
    return span.from <= from && span.to >= to;
}

function sameSpan(a: TextSpan | null, b: TextSpan | null): boolean {
    if (!a || !b) {
        return false;
    }
    return a.from === b.from && a.to === b.to;
}

function levelsAt(doc: string, head: number): TextSpan[] {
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
    const levels: TextSpan[] = [];
    if (word && word.to > word.from && covers(scope, word.from, word.to)) {
        levels.push(word);
    }
    if (sentence && sentence.to > sentence.from) {
        const pivot =
            word && word.from >= sentence.from && word.from < sentence.to ? word.from : wordHead;
        const phrase = phraseAt(doc, sentence, pivot);
        if (phrase && (!word || covers(phrase, word.from, word.to))) {
            levels.push(phrase);
        }
        levels.push(sentence);
    }
    if (!sameSpan(block, sentence)) {
        levels.push(block);
    }
    const unique: TextSpan[] = [];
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
export function growSelection(doc: string, from: number, to: number, head: number): TextSpan | null {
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
    let best: TextSpan | null = null;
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
export function shrinkSelection(doc: string, from: number, to: number, head: number): TextSpan | null {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    if (start === end) {
        return null;
    }
    const levels = levelsAt(doc, focusIndex(start, end, head));
    let best: TextSpan | null = null;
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
