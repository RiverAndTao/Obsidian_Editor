import { Editor, MarkdownView } from "obsidian";

export interface CursorPos {
    line: number;
    ch: number;
}

export interface EditorStateSnapshot {
    cursor?: {
        from: CursorPos;
        to: CursorPos;
    };
    scroll?: number;
    lastModified?: number;
}

interface CmLike {
    scrollDOM: HTMLElement;
    coordsAtPos: (pos: number) => { top: number; bottom: number } | null;
    state: { selection: { main: { head: number } } };
}

function safeEditor(view: MarkdownView): Editor | null {
    try {
        return view.editor ?? null;
    } catch {
        return null;
    }
}

function currentMode(view: MarkdownView): { getScroll?: () => number; applyScroll?: (scroll: number) => void } | null {
    return (view as unknown as { currentMode?: { getScroll?: () => number; applyScroll?: (scroll: number) => void } })
        .currentMode ?? null;
}

/** 读取当前源码视图的光标与滚动位置（滚动值与 currentMode.getScroll / applyScroll 同一单位） */
export function readViewState(view: MarkdownView): EditorStateSnapshot {
    const state: EditorStateSnapshot = {};
    const mode = currentMode(view);
    const scroll = mode?.getScroll?.();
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
        } catch {
            // 阅读模式没有可读写的光标
        }
    }

    return state;
}

export function editorLineCount(view: MarkdownView): number {
    const editor = safeEditor(view);
    if (!editor) return 0;
    try {
        return editor.lineCount();
    } catch {
        return 0;
    }
}

/** 光标在文首且滚动也在顶部：编辑器刚打开、内容还没摆好时的样子 */
export function looksLikeDocTop(state: EditorStateSnapshot): boolean {
    const line = state.cursor?.from.line ?? 0;
    const ch = state.cursor?.from.ch ?? 0;
    const toLine = state.cursor?.to.line ?? line;
    const toCh = state.cursor?.to.ch ?? ch;
    const scroll = state.scroll ?? 0;
    return line === 0 && ch === 0 && toLine === 0 && toCh === 0 && Math.abs(scroll) < 0.05;
}

/**
 * 文档是否已经加载到能放下目标光标。
 * 冷启动时编辑器会先报 1 个空行，这时套位置会把光标钳到文首。
 */
export function editorReadyForRestore(view: MarkdownView, state: EditorStateSnapshot): boolean {
    const editor = safeEditor(view);
    const targetLine = state.cursor ? Math.max(state.cursor.from.line, state.cursor.to.line) : 0;

    if (!editor) {
        if (targetLine > 0) return false;
        return view.containerEl.clientHeight > 0;
    }

    const count = editorLineCount(view);
    if (count <= 0) return false;
    let firstLine = "";
    try {
        firstLine = editor.getLine(0) ?? "";
    } catch {
        return false;
    }
    if (targetLine > 0 && count === 1 && firstLine === "") return false;
    if (targetLine > count + 1) return false;

    if ((state.scroll ?? 0) > 80) {
        const scroller = view.containerEl.querySelector(".cm-scroller");
        if (scroller instanceof HTMLElement && scroller.clientHeight > 0) {
            if (scroller.scrollHeight <= scroller.clientHeight + 2) return false;
        }
    }
    return true;
}

function lineLanded(want: number, got: number, lineCount: number): boolean {
    if (got === want) return true;
    const last = Math.max(0, lineCount - 1);
    // 文件比上次记录短，且已经不是“还在加载的空文档”
    return lineCount > 1 && want > last && got === last;
}

/** 读回来的光标是否已经落在目标行（文件变短时允许钳到最后一行） */
export function positionLanded(actual: EditorStateSnapshot, target: EditorStateSnapshot, lineCount: number): boolean {
    if (!target.cursor) return true;
    if (!actual.cursor || lineCount <= 0) return false;
    const linesOk =
        lineLanded(target.cursor.from.line, actual.cursor.from.line, lineCount) &&
        lineLanded(target.cursor.to.line, actual.cursor.to.line, lineCount);
    if (!linesOk) return false;
    // 光标行对了，但滚动仍贴在文首、记录却明显不在文首：视图还没滚过去
    if ((target.scroll ?? 0) > 1 && Math.abs(actual.scroll ?? 0) < 0.05 && target.cursor.from.line > 3) {
        return false;
    }
    return true;
}

/** 光标行和滚动都已到位，并且光标真的在视野里 */
export function restoreSettled(view: MarkdownView, target: EditorStateSnapshot): boolean {
    if (!positionLanded(readViewState(view), target, editorLineCount(view))) return false;
    const editor = safeEditor(view);
    if (!editor) return true;
    return cursorVisible(editor);
}

/** 把保存的光标位置钳制到当前文档实际范围内 */
function clampPos(editor: Editor, pos: CursorPos): CursorPos {
    const lineCount = editor.lineCount();
    if (lineCount <= 0) return { line: 0, ch: 0 };
    const line = Math.max(0, Math.min(pos.line, lineCount - 1));
    const length = (editor.getLine(line) ?? "").length;
    const ch = Math.max(0, Math.min(pos.ch, length));
    return { line, ch };
}

function applyScroll(view: MarkdownView, scroll: number): void {
    const mode = currentMode(view);
    try {
        mode?.applyScroll?.(scroll);
    } catch {
        // 视图还没挂上滚动容器
    }
    try {
        view.setEphemeralState({ scroll });
    } catch {
        // 忽略
    }
}

function cursorVisible(editor: Editor): boolean {
    const cm = (editor as unknown as { cm?: CmLike }).cm;
    if (!cm?.scrollDOM || typeof cm.coordsAtPos !== "function") return true;
    const head = cm.state?.selection?.main?.head;
    if (typeof head !== "number") return true;
    const coords = cm.coordsAtPos(head);
    // 量不到坐标时不拦恢复：行号和滚动已经对上，就当作到位
    if (!coords) return true;
    const box = cm.scrollDOM.getBoundingClientRect();
    if (box.height < 8) return false;
    return coords.bottom > box.top + 4 && coords.top < box.bottom - 4;
}

/** 恢复视图状态：先滚动，再放光标；光标仍在视野外时才最小滚动把它拉进来 */
export function applyViewState(view: MarkdownView, state: EditorStateSnapshot): void {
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
    } catch (e) {
        console.warn("Obsidian_Editor: 恢复编辑位置失败", e);
    }
}

/** 两个状态是否相同（用于轮询判断是否需要更新） */
export function statesEqual(a: EditorStateSnapshot, b: EditorStateSnapshot): boolean {
    if (Boolean(a.cursor) !== Boolean(b.cursor)) return false;
    if (a.cursor) {
        const ca = a.cursor;
        const cb = b.cursor as NonNullable<EditorStateSnapshot["cursor"]>;
        if (ca.from.line !== cb.from.line || ca.from.ch !== cb.from.ch) return false;
        if (ca.to.line !== cb.to.line || ca.to.ch !== cb.to.ch) return false;
    }
    if (a.scroll !== b.scroll) return false;
    return true;
}
