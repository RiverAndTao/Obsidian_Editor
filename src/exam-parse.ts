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

const TASK_LINE = /^(\s*(?:[-*+]|\d+[.)])\s*)\[[ xX]\](.*)$/;

/** 单项选择：同一组连续选项里只保留点中的那一项；再点一次则取消。 */
export function setStemChoice(stem: string, optionIndex: number, on: boolean): string {
    const lines = stem.split("\n");
    const taskAt: number[] = [];
    for (let i = 0; i < lines.length; i++) {
        if (TASK_LINE.test(lines[i])) taskAt.push(i);
    }
    if (optionIndex < 0 || optionIndex >= taskAt.length) return stem;
    let start = optionIndex;
    let end = optionIndex;
    while (start > 0 && taskAt[start] === taskAt[start - 1] + 1) start--;
    while (end + 1 < taskAt.length && taskAt[end + 1] === taskAt[end] + 1) end++;
    for (let n = start; n <= end; n++) {
        const checked = on && n === optionIndex;
        lines[taskAt[n]] = lines[taskAt[n]].replace(TASK_LINE, (_m, pre: string, rest: string) => `${pre}[${checked ? "x" : " "}]${rest}`);
    }
    return lines.join("\n");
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

function cleanField(text: string): string {
    return text.replace(/^\n+/, "").replace(/\s+$/, "");
}

function writePiece(lines: string[], piece: ExamPiece, marker?: string): void {
    if (marker !== undefined) lines.push(marker);
    const fields: ExamField[] = ["stem", "answer", "analysis", "book"];
    for (const field of fields) {
        const text = cleanField(piece[field]);
        if (!text) continue;
        lines.push("@" + field);
        lines.push(text);
        lines.push("");
    }
}

/** 把内存里的题目写回 @stem / @answer / @analysis / @book 文本。 */
export function serializeExam(doc: ExamDoc): string {
    const lines: string[] = [];
    writePiece(lines, doc.base);
    for (const piece of doc.horizontal) {
        writePiece(lines, piece, piece.label ? `@h ${piece.label}` : "@h");
    }
    for (const piece of doc.vertical) {
        writePiece(lines, piece, piece.label ? `@v ${piece.label}` : "@v");
    }
    return lines.join("\n").replace(/\n+$/, "") + "\n";
}

export interface ExamSlot {
    spec: string;
    title: string;
    section: string;
}

/** 从一份真题笔记里按出现顺序取出每道 ```exam 题。 */
export function listExamSlots(markdown: string): ExamSlot[] {
    const lines = markdown.split(/\r?\n/);
    let section = "";
    let title = "";
    const slots: ExamSlot[] = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^#\s+/.test(line) && !/^##\s+/.test(line)) {
            section = line.replace(/^#\s+/, "").trim();
        } else if (/^##\s+/.test(line)) {
            title = line.replace(/^##\s+/, "").trim();
        }
        if (line.trim() !== "```exam") continue;
        const body: string[] = [];
        i += 1;
        while (i < lines.length && lines[i].trim() !== "```") {
            body.push(lines[i]);
            i += 1;
        }
        const spec = body.join("\n").trim();
        if (spec) slots.push({ spec, title, section });
    }
    return slots;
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
