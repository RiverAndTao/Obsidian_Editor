export type ExamField = "stem" | "answer" | "analysis" | "book";

export interface ExamPiece {
    label: string;
    stem: string;
    answer: string;
    analysis: string;
    book: string;
}

export interface ExamDoc {
    base: ExamPiece;
    horizontal: ExamPiece[];
    vertical: ExamPiece[];
}

const MARK = /^@(stem|answer|analysis|book|h|v)(?:[ \t]+(.*))?$/;

function emptyPiece(label: string): ExamPiece {
    return { label, stem: "", answer: "", analysis: "", book: "" };
}

function trimBlock(text: string): string {
    return text.replace(/^\n+/, "").replace(/\s+$/, "");
}

/** 题干里的勾选会把答案露出来，显示前一律改成未勾选。 */
export function maskStem(stem: string): string {
    return stem.replace(/^(\s*(?:[-*+]|\d+[.)])\s*)\[[xX]\]/gm, "$1[ ]");
}

export function parseExam(source: string): ExamDoc {
    const base = emptyPiece("原题");
    const horizontal: ExamPiece[] = [];
    const vertical: ExamPiece[] = [];
    let piece = base;
    let field: ExamField | null = null;
    let buf: string[] = [];

    const flush = (): void => {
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
            if (field) buf.push(line);
            continue;
        }
        flush();
        const kind = matched[1];
        const label = (matched[2] ?? "").trim();
        if (kind === "h" || kind === "v") {
            piece = emptyPiece(label);
            (kind === "h" ? horizontal : vertical).push(piece);
            field = null;
            continue;
        }
        field = kind as ExamField;
    }
    flush();
    return { base, horizontal, vertical };
}

export function isInlineExam(source: string): boolean {
    return /^@(stem|answer|analysis|book|h|v)(?:\s|$)/m.test(source);
}

/** 代码块里只写题号时，到当前笔记旁边的隐藏目录里取题。 */
export function examFilePath(sourcePath: string, spec: string): string {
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
