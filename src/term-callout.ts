import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

const TERM_HEADER_RE = /^(\s*(?:>\s*)+)\[!(?:term|concept|def)\][+-]?[ \t]*(.*)$/i;
const TERM_PREFIX_RE = /^(\s*(?:>\s*)+\[!(?:term|concept|def)\][+-]?[ \t]*)/i;

interface DocLine {
    from: number;
    text: string;
}

interface DocLike {
    lines: number;
    line(n: number): DocLine;
}

function isFence(text: string): boolean {
    return /^\s*(?:```|~~~)/.test(text);
}

function isQuoteLine(text: string): boolean {
    return /^\s*>/.test(text);
}

function livePreview(view: EditorView): boolean {
    return Boolean(view.dom.closest(".markdown-source-view")?.classList.contains("is-live-preview"));
}

/**
 * 源码模式（非实时预览）下给概念 callout 打上行类。
 * 实时预览由 .callout[data-callout="term"] 的样式负责，这里不再叠一层。
 */
function buildTermDecos(doc: DocLike): DecorationSet {
    const builder = new RangeSetBuilder<Decoration>();
    const title = Decoration.line({ class: "fh-term-title" });
    const body = Decoration.line({ class: "fh-term-body" });
    const bodyEnd = Decoration.line({ class: "fh-term-body fh-term-body-end" });
    const syntax = Decoration.mark({ class: "fh-term-syntax" });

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
            if (!isQuoteLine(next.text) || TERM_HEADER_RE.test(next.text)) break;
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

export function createTermCalloutExtension(): Extension {
    return ViewPlugin.fromClass(
        class {
            deco: DecorationSet;
            live: boolean;

            constructor(view: EditorView) {
                this.live = livePreview(view);
                this.deco = this.live ? Decoration.none : buildTermDecos(view.state.doc);
            }

            update(update: ViewUpdate): void {
                const live = livePreview(update.view);
                if (live) {
                    this.live = true;
                    if (this.deco.size) this.deco = Decoration.none;
                    return;
                }
                if (this.live || update.docChanged) {
                    this.live = false;
                    this.deco = buildTermDecos(update.state.doc);
                }
            }
        },
        {
            decorations: (plugin) => plugin.deco,
        }
    );
}
