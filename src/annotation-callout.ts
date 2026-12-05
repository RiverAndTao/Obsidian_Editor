import { Plugin, type MarkdownPostProcessorContext } from "obsidian";
import { annoVisibleText, findAnnotations, type AnnotationSpan } from "./annotation";

/**
 * 阅读视图和实时预览里的 callout 会把正文重新渲染。
 * 高亮若只留在源码装饰上，非编辑时就看不见，悬停也只能对着整块 callout。
 * 这里按原文把高亮补回渲染结果，盒子就落在文字旁边。
 */
export function registerAnnoCalloutProcessor(plugin: Plugin): void {
    plugin.registerMarkdownPostProcessor((el, ctx) => {
        revealCalloutAnnotations(el, ctx);
    }, 100);
}

function revealCalloutAnnotations(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    const callouts = collectCallouts(el);
    for (const callout of callouts) {
        revealEscapedAnnos(callout);
        const info = ctx.getSectionInfo(callout) ?? ctx.getSectionInfo(el);
        if (!info) {
            continue;
        }
        const source = info.text.split("\n").slice(info.lineStart, info.lineEnd + 1).join("\n");
        const anns = findAnnotations(source).filter((ann) => annoVisibleText(ann.inner).length > 0);
        if (!anns.length) {
            continue;
        }
        if (callout.querySelectorAll(".fh-anno").length >= anns.length) {
            continue;
        }
        const content = callout.querySelector(":scope > .callout-content");
        const title = callout.querySelector(":scope > .callout-title .callout-title-inner, :scope > .callout-title");
        const body: HTMLElement = content instanceof HTMLElement ? content : callout;
        let pending = anns.filter((ann) => alreadyWrapped(callout, ann) || !wrapAnnotation(body, ann));
        pending = pending.filter((ann) => !alreadyWrapped(callout, ann));
        if (title instanceof HTMLElement) {
            for (const ann of pending) {
                if (!alreadyWrapped(callout, ann)) {
                    wrapAnnotation(title, ann);
                }
            }
        }
    }
}

function collectCallouts(el: HTMLElement): HTMLElement[] {
    const found: HTMLElement[] = [];
    const add = (node: HTMLElement | null): void => {
        if (node && !found.includes(node)) {
            found.push(node);
        }
    };
    if (el.classList.contains("callout")) {
        add(el);
    }
    el.querySelectorAll<HTMLElement>(".callout").forEach((node) => add(node));
    if (el.classList.contains("callout-content")) {
        const parent = el.closest(".callout");
        add(parent instanceof HTMLElement ? parent : null);
    }
    return found;
}

function alreadyWrapped(root: HTMLElement, ann: AnnotationSpan): boolean {
    const id = ann.id.trim();
    if (!id) {
        return false;
    }
    return !!root.querySelector(`.fh-anno[data-fh-id="${id}"]`);
}

function revealEscapedAnnos(root: HTMLElement): void {
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
        if ((current.textContent ?? "").includes("fh-anno")) {
            nodes.push(current as Text);
        }
        current = walker.nextNode();
    }
    for (const text of nodes) {
        if (text.parentElement?.closest(".fh-anno")) {
            continue;
        }
        const decoded = text.data.includes("&lt;") ? decodeBasic(text.data) : text.data;
        if (!decoded.includes("fh-anno")) {
            continue;
        }
        const anns = findAnnotations(decoded);
        if (!anns.length) {
            continue;
        }
        const frag = document.createDocumentFragment();
        let cursor = 0;
        for (const ann of anns) {
            if (ann.from > cursor) {
                frag.append(decoded.slice(cursor, ann.from));
            }
            frag.append(createAnnoSpan(ann, ann.inner));
            cursor = ann.to;
        }
        if (cursor < decoded.length) {
            frag.append(decoded.slice(cursor));
        }
        text.replaceWith(frag);
    }
}

function decodeBasic(text: string): string {
    return text
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

function createAnnoSpan(ann: AnnotationSpan, text: string): HTMLSpanElement {
    const span = document.createElement("span");
    span.className = "fh-anno";
    span.dataset.color = ann.color;
    if (ann.id) {
        span.dataset.fhId = ann.id;
    }
    if (ann.comment) {
        span.dataset.comment = ann.comment;
    }
    span.textContent = text;
    return span;
}

interface Piece {
    node: Text;
    start: number;
}

function collectText(root: HTMLElement): { raw: string; pieces: Piece[] } {
    const pieces: Piece[] = [];
    let raw = "";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
        const text = current as Text;
        const parent = text.parentElement;
        if (parent && !parent.closest(".fh-anno, script, style, code, pre")) {
            pieces.push({ node: text, start: raw.length });
            raw += text.data;
        }
        current = walker.nextNode();
    }
    return { raw, pieces };
}

function normalizeWithMap(value: string): { text: string; map: number[] } {
    const map: number[] = [];
    let text = "";
    let pendingSpace = false;
    for (let i = 0; i < value.length; i++) {
        if (/\s/.test(value[i])) {
            pendingSpace = text.length > 0;
            continue;
        }
        if (pendingSpace) {
            text += " ";
            map.push(i);
            pendingSpace = false;
        }
        text += value[i];
        map.push(i);
    }
    return { text, map };
}

function boundaryOk(text: string, at: number, length: number): boolean {
    const before = at > 0 ? text.charAt(at - 1) : "";
    const after = text.charAt(at + length);
    const ascii = /[A-Za-z0-9]/;
    if (before && ascii.test(before) && ascii.test(text.charAt(at))) {
        return false;
    }
    if (after && ascii.test(after) && ascii.test(text.charAt(at + length - 1))) {
        return false;
    }
    return true;
}

function wrapAnnotation(root: HTMLElement, ann: AnnotationSpan): boolean {
    const needle = annoVisibleText(ann.inner);
    if (!needle) {
        return false;
    }
    const { raw, pieces } = collectText(root);
    if (!raw) {
        return false;
    }
    const norm = normalizeWithMap(raw);
    let from = 0;
    while (from <= norm.text.length - needle.length) {
        const at = norm.text.indexOf(needle, from);
        if (at < 0) {
            return false;
        }
        if (!boundaryOk(norm.text, at, needle.length)) {
            from = at + 1;
            continue;
        }
        const rawStart = norm.map[at];
        const rawEnd = norm.map[at + needle.length - 1] + 1;
        return wrapRawRange(pieces, rawStart, rawEnd, ann);
    }
    return false;
}

function wrapRawRange(pieces: Piece[], rawStart: number, rawEnd: number, ann: AnnotationSpan): boolean {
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
    let endNode = last.node === first.node ? startNode : last.node;
    const endBase = last.node === first.node ? first.start + firstCut : last.start;
    const endCut = rawEnd - endBase;
    if (endCut > 0 && endCut < endNode.data.length) {
        endNode.splitText(endCut);
    }
    const span = document.createElement("span");
    span.className = "fh-anno";
    span.dataset.color = ann.color;
    if (ann.id) {
        span.dataset.fhId = ann.id;
    }
    if (ann.comment) {
        span.dataset.comment = ann.comment;
    }
    const range = document.createRange();
    try {
        range.setStart(startNode, 0);
        range.setEnd(endNode, endNode.data.length);
        try {
            range.surroundContents(span);
        } catch {
            span.appendChild(range.extractContents());
            range.insertNode(span);
        }
        return true;
    } catch {
        return false;
    }
}
