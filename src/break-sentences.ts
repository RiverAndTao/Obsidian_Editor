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

function isHSpace(ch: string): boolean {
    return ch === " " || ch === "\t" || ch === "\u00a0" || ch === "\u3000";
}

function isDigitChar(ch: string): boolean {
    return (ch >= "0" && ch <= "9") || (ch >= "０" && ch <= "９");
}

function isLatinLetter(ch: string): boolean {
    return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z");
}

function isUpperLatin(ch: string): boolean {
    return ch >= "A" && ch <= "Z";
}

function isCjk(ch: string): boolean {
    const code = ch.codePointAt(0) ?? 0;
    return (code >= 0x3400 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff);
}

function isSentenceStart(ch: string): boolean {
    return isUpperLatin(ch) || isCjk(ch) || "\"“‘'「『（([《".includes(ch);
}

function consumeClosers(src: string, index: number): number {
    let p = index;
    while (p < src.length) {
        const ch = src[p];
        if (HARD_CLOSERS.has(ch)) {
            p += 1;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const next = p + 1 < src.length ? src[p + 1] : "";
            if (next === "" || isHSpace(next) || next === "\n" || HARD_CLOSERS.has(next)) {
                p += 1;
                continue;
            }
        }
        break;
    }
    return p;
}

/** 单个英文句号是不是句子结束，而不是小数、编号或缩写 */
function isSinglePeriodBoundary(src: string, index: number): boolean {
    const prev = index > 0 ? src[index - 1] : "";
    const next = index + 1 < src.length ? src[index + 1] : "";
    if (isDigitChar(prev) && isDigitChar(next)) {
        return false;
    }
    if (isDigitChar(prev)) {
        let p = index - 1;
        while (p >= 0 && isDigitChar(src[p])) {
            p -= 1;
        }
        let q = p;
        while (q >= 0 && isHSpace(src[q])) {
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
    if (isCjk(before)) {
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

interface Boundary {
    afterPunct: number;
    keepSpaces: boolean;
}

/**
 * 若 index 处是句末标点，返回标点和随后闭引号之后的位置。
 * 小数、缩写、行首编号不算句末。扩大选区和按句换行共用这套判断。
 */
export function sentencePunctEnd(src: string, index: number): number | null {
    const ch = src[index];
    let after = index;

    if (ch === "。" || ch === "！" || ch === "？" || ch === "．") {
        if (ch === "．") {
            const prev = index > 0 ? src[index - 1] : "";
            const next = index + 1 < src.length ? src[index + 1] : "";
            if (isDigitChar(prev) && isDigitChar(next)) {
                return null;
            }
        }
        after = index + 1;
    } else if (ch === "…" || ch === "⋯" || ch === "‥") {
        after = index + 1;
        while (after < src.length && (src[after] === "…" || src[after] === "⋯" || src[after] === "‥")) {
            after += 1;
        }
    } else if (ch === "." || ch === "!" || ch === "?") {
        if (ch === ".") {
            let dotEnd = index + 1;
            while (dotEnd < src.length && src[dotEnd] === ".") {
                dotEnd += 1;
            }
            if (dotEnd - index === 1 && !isSinglePeriodBoundary(src, index)) {
                return null;
            }
            after = dotEnd;
        } else {
            after = index + 1;
            while (after < src.length && (src[after] === "!" || src[after] === "?")) {
                after += 1;
            }
        }
    } else {
        return null;
    }

    return consumeClosers(src, after);
}

function findBoundary(src: string, index: number): Boundary | null {
    const ch = src[index];
    const afterPunct = sentencePunctEnd(src, index);
    if (afterPunct == null) {
        return null;
    }
    let keepSpaces = ch === "." || ch === "!" || ch === "?";
    let after = afterPunct;
    let look = after;
    while (look < src.length && isHSpace(src[look])) {
        look += 1;
    }
    if (look >= src.length || src[look] === "\n") {
        return null;
    }
    if (keepSpaces) {
        if (look === after) {
            if (!isCjk(src[look])) {
                return null;
            }
            keepSpaces = false;
        } else if (!isSentenceStart(src[look])) {
            return null;
        }
    }
    return { afterPunct: after, keepSpaces };
}

export function breakSentences(text: string): string {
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
        while (next < src.length && isHSpace(src[next])) {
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
