import { Plugin, type MarkdownPostProcessorContext } from "obsidian";
import { annoVisibleText, findAnnotations, type AnnotationSpan } from "./annotation";

/**
 * 阅读视图和实时预览会把 callout 重新渲染。
 * 高亮若只留在源码装饰上，不编辑时看不见，悬停框也会贴着整块 callout。
 * 渲染之后按原文把高亮补回文字上，弹出层就能挨着高亮。
 */
export function registerAnnoCalloutProcessor(plugin: Plugin): void {
    plugin.registerMarkdownPostProcessor((el, ctx) => {
        revealCalloutAnnotations(el, ctx);
    }, 100);
}

function revealCalloutAnnotations(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    for (const callout of collectCallouts(el)) {
        revealEscapedAnnos(callout);
        const anns = annotationsInCallout(callout, el, ctx);
        if (!anns.length || callout.querySelectorAll(".fh-anno").length >= anns.length) {
            continue;
        }
        const content = callout.querySelector(":scope > .callout-content");
        const title = callout.querySelector(
            ":scope > .callout-title .callout-title-inner, :scope > .callout-title"
        );
        const body: HTMLElement = content instanceof HTMLElement ? content : callout;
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

function annotationsInCallout(
    callout: HTMLElement,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext
): AnnotationSpan[] {
    const info = ctx.getSectionInfo(callout) ?? ctx.getSectionInfo(el);
    if (!info) {
        return [];
    }
    const source = info.text.split("\n").slice(info.lineStart, info.lineEnd + 1).join("\n");
    return findAnnotations(source).filter((ann) => annoVisibleText(ann.inner).length > 0);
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
    return id !== "" && !!root.querySelector(`.fh-anno[data-fh-id="${id}"]`);
}

function fillAnnoSpan(span: HTMLSpanElement, ann: AnnotationSpan): void {
    span.className = "fh-anno";
    span.dataset.color = ann.color;
    if (ann.id) {
        span.dataset.fhId = ann.id;
    }
    if (ann.comment) {
        span.dataset.comment = ann.comment;
    }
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

function decodeBasic(text: string): string {
    return text
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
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

/** 把空白折成一个空格，并记下每个可见字符在原串里的位置 */
function collapse(value: string): { text: string; map: number[] } {
    const map: number[] = [];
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

function boundaryOk(text: string, at: number, length: number): boolean {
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

function wrapAnnotation(root: HTMLElement, ann: AnnotationSpan): boolean {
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

function surround(pieces: Piece[], rawStart: number, rawEnd: number, ann: AnnotationSpan): boolean {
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
        } catch {
            span.appendChild(range.extractContents());
            range.insertNode(span);
        }
        return true;
    } catch {
        return false;
    }
}
