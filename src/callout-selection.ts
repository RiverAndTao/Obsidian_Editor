/**
 * 实时预览里，光标不在 callout 内时，整块会被渲染成预览。
 * 这时选中的是预览里的文字，编辑器选区仍是空的，Ctrl+Q 会误报「请先选中」。
 * 这里把预览选区对回 callout 原文，直接套上高亮，不必先点「编辑当前区块」。
 */

export type CalloutPart = "title" | "body" | "all";

export interface CalloutLocateSnap {
    needle: string;
    before: string;
    part: CalloutPart;
    calloutText: string;
    pos: number | null;
}

export interface RenderedCalloutSelection {
    from: number;
    to: number;
    slice: string;
    needle: string;
    /** 快捷键按下时选区还在；否则是刚选中后被清掉的缓存 */
    live: boolean;
    located: boolean;
}

interface DocLine {
    start: number;
    end: number;
    nl: number;
    text: string;
    depth: number;
    contentStart: number;
    content: string;
}

interface Block {
    from: number;
    to: number;
    depth: number;
    headerLine: number;
    endLine: number;
    titleStart: number;
    titleEnd: number;
}

interface VisChar {
    ch: string;
    src: number;
}

interface CacheEntry {
    needle: string;
    before: string;
    part: CalloutPart;
    calloutText: string;
    callout: HTMLElement;
    at: number;
}

const CACHE_MS = 10 * 60 * 1000;
let cache: CacheEntry | null = null;

/** 点进别处或按了普通键之后，之前在 callout 里的选区就不再算数 */
export function clearCalloutSelectionCache(): void {
    cache = null;
}

/** 选区还在预览 callout 里时记下来。快捷键有时会先清掉选区，命令里再读就晚了。 */
export function noteCalloutDomSelection(): void {
    const found = inspectSelection();
    if (!found) {
        return;
    }
    cache = { ...found, at: Date.now() };
}

export function takeRenderedCalloutSnap(
    contains: (el: HTMLElement) => boolean,
    posAt: (el: HTMLElement) => number | null
): { snap: CalloutLocateSnap; live: boolean } | null {
    const live = inspectSelection();
    if (live && contains(live.callout)) {
        cache = { ...live, at: Date.now() };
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

export function locateCalloutText(doc: string, snap: CalloutLocateSnap): { from: number; to: number } | null {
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

export function selectionFromSnap(
    doc: string,
    snap: CalloutLocateSnap
): { from: number; to: number; slice: string } | null {
    const hit = locateCalloutText(doc, snap);
    if (!hit) {
        return null;
    }
    return { from: hit.from, to: hit.to, slice: doc.slice(hit.from, hit.to) };
}

/**
 * 双击渲染中的 callout 时，编辑器选区要落到原文里面，实时预览才会切回编辑。
 * 双击选中的词能对上就选中那段；对不上就把光标放进正文。
 */
export function editRangeForRenderedCallout(doc: string, snap: CalloutLocateSnap): { from: number; to: number } | null {
    const hit = locateCalloutText(doc, snap);
    if (hit) {
        return hit;
    }
    const { lines, blocks } = parseCallouts(doc);
    const block = chooseBlockByText(doc, lines, blocks, snap.calloutText, snap.pos);
    if (!block) {
        return null;
    }
    const at = pointInsideBlock(lines, block);
    return { from: at, to: at };
}

/** 文档若在定位之后被改过，按原文片段找回同一段 */
export function rebaseRenderedSelection(
    doc: string,
    sel: { from: number; to: number; slice: string }
): { from: number; to: number } | null {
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

export function sameVisibleText(a: string, b: string): boolean {
    const left = collapseText(a);
    const right = collapseText(b);
    return left.length > 0 && left === right;
}

/**
 * 光标放进 callout 会让实时预览切回「编辑当前区块」。
 * 高亮写完后把光标挪到最外层 callout 外面，预览块保持渲染。
 */
export function offsetOutsideCallout(doc: string, inside: number): number | null {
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
    return after ?? before;
}

function toSnap(entry: CacheEntry, pos: number | null): CalloutLocateSnap {
    return {
        needle: entry.needle,
        before: entry.before,
        part: entry.part,
        calloutText: entry.calloutText,
        pos,
    };
}

function inspectSelection(): CacheEntry | null {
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

function partOf(range: Range, callout: HTMLElement): CalloutPart {
    const title = callout.querySelector(":scope > .callout-title");
    const content = callout.querySelector(":scope > .callout-content");
    const start = elementOf(range.startContainer);
    const end = elementOf(range.endContainer);
    const inTitle = (node: Element | null): boolean => !!(title && node && title.contains(node));
    const inBody = (node: Element | null): boolean => !!(content && node && content.contains(node));
    if (inTitle(start) && inTitle(end)) {
        return "title";
    }
    if (inBody(start) && inBody(end)) {
        return "body";
    }
    return "all";
}

function rootOf(part: CalloutPart, callout: HTMLElement, range: Range): HTMLElement {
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

function elementOf(node: Node): Element | null {
    return node instanceof Element ? node : node.parentElement;
}

function textBefore(root: HTMLElement, range: Range): string {
    try {
        const pre = range.cloneRange();
        pre.selectNodeContents(root);
        pre.setEnd(range.startContainer, range.startOffset);
        return pre.toString();
    } catch {
        return "";
    }
}

function collapseText(value: string): string {
    return value.replace(/\s+/g, " ").trim();
}

function collapseKeep(value: string): string {
    return value.replace(/\s+/g, " ");
}

function parseCallouts(doc: string): { lines: DocLine[]; blocks: Block[] } {
    const lines = splitDoc(doc);
    const fenced = fenceMask(lines);
    const blocks: Block[] = [];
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

function splitDoc(doc: string): DocLine[] {
    const lines: DocLine[] = [];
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

function parseQuotePrefix(line: string): { depth: number; contentStart: number } {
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

function headerTitle(content: string): { titleStart: number; titleEnd: number } | null {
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

function fenceMask(lines: DocLine[]): boolean[] {
    const mask = lines.map(() => false);
    let open: { char: string; len: number } | null = null;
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
        const info = (match?.[2] ?? "").trim();
        if (match && info === "" && match[1].charAt(0) === open.char && match[1].length >= open.len) {
            open = null;
        }
    }
    return mask;
}

function chooseBlock(
    doc: string,
    lines: DocLine[],
    blocks: Block[],
    snap: CalloutLocateSnap,
    needle: string
): Block | null {
    const dom = collapseText(snap.calloutText);
    let best: { block: Block; score: number; posDist: number; size: number } | null = null;
    for (const block of blocks) {
        const region = collapseChars(projectRegion(doc, lines, blocks, block, snap.part)).text;
        if (!region.includes(needle)) {
            continue;
        }
        const all = collapseChars(projectRegion(doc, lines, blocks, block, "all")).text;
        const score = textNear(all, dom);
        const posDist = snap.pos == null ? 0 : distanceTo(snap.pos, block);
        const size = block.to - block.from;
        const better =
            !best ||
            score < best.score - 1 ||
            (Math.abs(score - best.score) <= 1 && posDist < best.posDist) ||
            (score === best.score && posDist === best.posDist && size < best.size);
        if (better) {
            best = { block, score, posDist, size };
        }
    }
    return best ? best.block : null;
}

function chooseBlockByText(
    doc: string,
    lines: DocLine[],
    blocks: Block[],
    calloutText: string,
    pos: number | null
): Block | null {
    const dom = collapseText(calloutText);
    let best: { block: Block; score: number; posDist: number; size: number } | null = null;
    for (const block of blocks) {
        const all = collapseChars(projectRegion(doc, lines, blocks, block, "all")).text;
        if (dom && !textOverlaps(all, dom)) {
            continue;
        }
        const score = textNear(all, dom);
        const posDist = pos == null ? 0 : distanceTo(pos, block);
        const size = block.to - block.from;
        const better =
            !best ||
            score < best.score - 1 ||
            (Math.abs(score - best.score) <= 1 && posDist < best.posDist) ||
            (score === best.score && posDist === best.posDist && size < best.size);
        if (better) {
            best = { block, score, posDist, size };
        }
    }
    return best ? best.block : null;
}

function textOverlaps(visible: string, dom: string): boolean {
    const left = collapseText(visible);
    const right = collapseText(dom);
    if (!left || !right) {
        return false;
    }
    return left.includes(right) || right.includes(left) || textNear(left, right) < 1000;
}

function pointInsideBlock(lines: DocLine[], block: Block): number {
    if (block.endLine > block.headerLine) {
        const line = lines[block.headerLine + 1];
        return Math.min(line.contentStart, Math.max(line.start, line.end - 1));
    }
    if (block.titleEnd > block.titleStart) {
        return block.titleStart;
    }
    return Math.min(block.to, block.from + 1);
}

function textNear(visible: string, dom: string): number {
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

function distanceTo(pos: number, block: Block): number {
    if (pos >= block.from && pos < block.to) {
        return 0;
    }
    return Math.min(Math.abs(pos - block.from), Math.abs(pos - block.to));
}

function projectRegion(doc: string, lines: DocLine[], blocks: Block[], block: Block, part: CalloutPart): VisChar[] {
    const out: VisChar[] = [];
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

function projectBody(doc: string, lines: DocLine[], blocks: Block[], block: Block, out: VisChar[]): void {
    let k = block.headerLine + 1;
    let started = false;
    while (k <= block.endLine) {
        const child = blocks.find(
            (item) => item.headerLine === k && item.depth > block.depth && item.from >= block.from && item.to <= block.to
        );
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

function projectSpan(doc: string, from: number, to: number, out: VisChar[]): void {
    if (to <= from) {
        return;
    }
    projectLine(doc.slice(from, to), from, out);
}

function pushNewline(line: DocLine, out: VisChar[]): void {
    out.push({ ch: "\n", src: line.nl >= 0 ? line.nl : line.end });
}

function projectLine(text: string, base: number, out: VisChar[]): void {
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

function markSyntax(text: string, skip: Uint8Array, literal: Uint8Array, br: Uint8Array): void {
    if (isSeparatorRow(text)) {
        markRange(skip, 0, text.length);
        return;
    }
    const heading = /^(#{1,6})[ \t]+/.exec(text);
    if (heading) {
        markRange(skip, 0, heading[0].length);
    } else {
        const list = /^(?:[-+*]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/.exec(text);
        if (list) {
            markRange(skip, 0, list[0].length);
        } else {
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

function isSeparatorRow(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed.includes("|") || !trimmed.includes("-")) {
        return false;
    }
    return /^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}

function markRange(skip: Uint8Array, from: number, to: number): void {
    const end = Math.min(skip.length, to);
    for (let i = Math.max(0, from); i < end; i++) {
        skip[i] = 1;
    }
}

function markCodeSpans(text: string, skip: Uint8Array, literal: Uint8Array): void {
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

function markEscapes(text: string, skip: Uint8Array, literal: Uint8Array): void {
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

function markTags(text: string, skip: Uint8Array, literal: Uint8Array, br: Uint8Array): void {
    const re = /<\/?[^>\n]+>/g;
    let match: RegExpExecArray | null;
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

function markLinks(text: string, skip: Uint8Array, literal: Uint8Array): void {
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
            } else {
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
            } else {
                markRange(skip, open, open + 1);
                markRange(skip, close, idEnd + 1);
            }
            i = idEnd;
        }
    }
}

function findClosing(text: string, openIndex: number, open: string, close: string): number {
    let depth = 0;
    for (let i = openIndex; i < text.length; i++) {
        if (text.charAt(i) === "\\") {
            i++;
            continue;
        }
        if (text.charAt(i) === open) {
            depth++;
        } else if (text.charAt(i) === close) {
            depth--;
            if (depth === 0) {
                return i;
            }
        }
    }
    return -1;
}

function markEmphasis(text: string, skip: Uint8Array, literal: Uint8Array): void {
    for (const marker of ["**", "__", "~~", "==", "*", "_"]) {
        pairMarker(text, skip, literal, marker);
    }
}

function pairMarker(text: string, skip: Uint8Array, literal: Uint8Array, marker: string): void {
    const positions: number[] = [];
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

function flankedByWord(text: string, index: number, len: number): boolean {
    const prev = index > 0 ? text.charAt(index - 1) : "";
    const next = index + len < text.length ? text.charAt(index + len) : "";
    return /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next);
}

function collapseChars(chars: VisChar[]): { text: string; map: number[] } {
    const map: number[] = [];
    let text = "";
    let pending: number | null = null;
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

function matchNeedle(chars: VisChar[], needle: string, beforeRaw: string): { from: number; to: number } | null {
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

function balanceMarkers(
    doc: string,
    from: number,
    to: number,
    min: number,
    max: number
): { from: number; to: number } {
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

function oddMarker(slice: string, marker: string): boolean {
    let text = slice;
    if (marker === "*") {
        text = text.replace(/\*\*/g, "");
    } else if (marker === "_") {
        text = text.replace(/__/g, "");
    }
    let count = 0;
    for (let i = 0; i <= text.length - marker.length; ) {
        if (text.startsWith(marker, i)) {
            count++;
            i += marker.length;
        } else {
            i++;
        }
    }
    return count % 2 === 1;
}

function outermostContaining(blocks: Block[], pos: number): Block | null {
    let best: Block | null = null;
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

function insideOther(blocks: Block[], pos: number, except: Block): boolean {
    return blocks.some((block) => block !== except && pos >= block.from && pos < block.to);
}
