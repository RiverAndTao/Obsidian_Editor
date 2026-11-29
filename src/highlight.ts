/** Markdown 高亮 `==文字==` 的纯文本编辑计划，不依赖编辑器实例。 */

const MARK = "==";

export interface HighlightEdit {
    /** 替换起点（含） */
    from: number;
    /** 替换终点（不含） */
    to: number;
    insert: string;
    /** 光标在 insert 内的偏移，落在高亮文字之后、收尾标记之前 */
    cursor: number;
}

interface HighlightSpan {
    from: number;
    to: number;
    innerFrom: number;
    innerTo: number;
}

function hideMatch(match: string): string {
    return " ".repeat(match.length);
}

/** 代码块、行内代码和公式里的 == 不当成高亮标记。长度保持不变，偏移才能对上原文。 */
function maskProtected(text: string): string {
    return text
        .replace(/```[\s\S]*?```/g, hideMatch)
        .replace(/~~~[\s\S]*?~~~/g, hideMatch)
        .replace(/\$\$[\s\S]*?\$\$/g, hideMatch)
        .replace(/\$[^$\n]+\$/g, hideMatch)
        .replace(/`[^`\n]*`/g, hideMatch);
}

function findHighlightSpans(doc: string): HighlightSpan[] {
    const masked = maskProtected(doc);
    const spans: HighlightSpan[] = [];
    let i = 0;
    while (i < masked.length) {
        const open = masked.indexOf(MARK, i);
        if (open < 0) {
            break;
        }
        const close = masked.indexOf(MARK, open + MARK.length);
        if (close < 0) {
            break;
        }
        spans.push({
            from: open,
            to: close + MARK.length,
            innerFrom: open + MARK.length,
            innerTo: close,
        });
        i = close + MARK.length;
    }
    return spans;
}

function unwrap(span: HighlightSpan, doc: string, cursorAt: number): HighlightEdit {
    const inner = doc.slice(span.innerFrom, span.innerTo);
    const offset = Math.max(0, Math.min(cursorAt - span.innerFrom, inner.length));
    return { from: span.from, to: span.to, insert: inner, cursor: offset };
}

/**
 * 决定这一次快捷键要改哪一段。
 * 选区已在高亮内：整段选中就取消；只选中其中一部分，就只取消这一部分，两侧仍保持高亮。
 * 光标在高亮内且没有选区：取消整段高亮。
 * 其余情况：用 == 包住选区。没有选区时插入空高亮，光标放在标记中间。
 * 光标紧贴已有 == 时不插入，避免和旁边的高亮粘成一团。
 */
export function planHighlightEdit(doc: string, start: number, end: number): HighlightEdit {
    const from = Math.max(0, Math.min(start, end, doc.length));
    const to = Math.max(0, Math.min(Math.max(start, end), doc.length));
    const spans = findHighlightSpans(doc);

    const exact = spans.find((span) => span.from === from && span.to === to);
    if (exact) {
        return unwrap(exact, doc, exact.innerTo);
    }

    if (from === to) {
        const host = spans.find((span) => from >= span.innerFrom && from <= span.innerTo);
        if (host) {
            return unwrap(host, doc, from);
        }
        // 光标贴在已有 == 上时不插入，避免把相邻高亮的标记粘在一起
        const prev = doc.slice(Math.max(0, from - MARK.length), from);
        const next = doc.slice(from, from + MARK.length);
        if (prev === MARK || next === MARK) {
            return { from, to, insert: "", cursor: 0 };
        }
        return { from, to, insert: MARK + MARK, cursor: MARK.length };
    }

    const host = spans.find((span) => from >= span.innerFrom && to <= span.innerTo);
    if (host) {
        const prefix = doc.slice(host.innerFrom, from);
        const selected = doc.slice(from, to);
        const suffix = doc.slice(to, host.innerTo);
        if (!prefix && !suffix) {
            return unwrap(host, doc, to);
        }
        if (!prefix) {
            const insert = `${selected}${MARK}${suffix}${MARK}`;
            return { from: host.from, to: host.to, insert, cursor: selected.length };
        }
        if (!suffix) {
            const insert = `${MARK}${prefix}${MARK}${selected}`;
            return { from: host.from, to: host.to, insert, cursor: insert.length };
        }
        const insert = `${MARK}${prefix}${MARK}${selected}${MARK}${suffix}${MARK}`;
        return {
            from: host.from,
            to: host.to,
            insert,
            cursor: MARK.length + prefix.length + MARK.length + selected.length,
        };
    }

    const selected = doc.slice(from, to);
    const insert = `${MARK}${selected}${MARK}`;
    return { from, to, insert, cursor: MARK.length + selected.length };
}
