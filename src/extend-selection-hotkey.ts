import { Editor, EditorPosition, KeymapEventHandler, MarkdownView, Platform, Plugin, Scope } from "obsidian";
import { growSelection, shrinkSelection, TextSpan } from "./extend-selection";

function posToOffset(doc: string, pos: EditorPosition): number {
    let line = 0;
    let i = 0;
    while (i < doc.length && line < pos.line) {
        if (doc.charCodeAt(i) === 10) {
            line += 1;
        }
        i += 1;
    }
    return Math.min(doc.length, i + Math.max(0, pos.ch));
}

function offsetToPos(doc: string, offset: number): EditorPosition {
    let line = 0;
    let lineStart = 0;
    const end = Math.max(0, Math.min(offset, doc.length));
    for (let i = 0; i < end; i++) {
        if (doc.charCodeAt(i) === 10) {
            line += 1;
            lineStart = i + 1;
        }
    }
    return { line, ch: end - lineStart };
}

function applySpan(editor: Editor, doc: string, span: TextSpan): void {
    const anchor = offsetToPos(doc, span.from);
    const head = offsetToPos(doc, span.to);
    editor.setSelection(anchor, head);
    editor.scrollIntoView({ from: anchor, to: head }, false);
}

export function extendEditorSelection(editor: Editor): void {
    const doc = editor.getValue();
    const anchor = posToOffset(doc, editor.getCursor("anchor"));
    const head = posToOffset(doc, editor.getCursor("head"));
    const next = growSelection(doc, Math.min(anchor, head), Math.max(anchor, head), head);
    if (!next) {
        return;
    }
    applySpan(editor, doc, next);
}

export function shrinkEditorSelection(editor: Editor): void {
    const doc = editor.getValue();
    const headPos = editor.getCursor("head");
    const anchor = posToOffset(doc, editor.getCursor("anchor"));
    const head = posToOffset(doc, headPos);
    const from = Math.min(anchor, head);
    const to = Math.max(anchor, head);
    if (from === to) {
        return;
    }
    const next = shrinkSelection(doc, from, to, head);
    if (!next) {
        editor.setCursor(headPos);
        return;
    }
    applySpan(editor, doc, next);
}

function isExtendChord(evt: KeyboardEvent): boolean {
    if (evt.altKey || evt.isComposing) {
        return false;
    }
    if ((evt.key || "").toLowerCase() !== "w") {
        return false;
    }
    if (Platform.isMacOS) {
        return evt.metaKey && !evt.ctrlKey;
    }
    return evt.ctrlKey && !evt.metaKey;
}

interface ScopedMarkdownView {
    scope?: Scope;
    initialScope?: Scope;
}

function editorForChord(view: MarkdownView, evt: KeyboardEvent): Editor | null {
    if (view.getMode() !== "source") {
        return null;
    }
    const editor = view.editor;
    if (!editor) {
        return null;
    }
    if (editor.hasFocus()) {
        return editor;
    }
    const target = evt.target;
    if (!(target instanceof Node)) {
        return null;
    }
    const dom = (editor as unknown as { cm?: { contentDOM?: Node; dom?: Node } }).cm;
    const root = dom?.contentDOM ?? dom?.dom;
    return root && root.contains(target) ? editor : null;
}

function markdownScope(view: MarkdownView): Scope | null {
    const scoped = view as MarkdownView & ScopedMarkdownView;
    return scoped.initialScope ?? scoped.scope ?? null;
}

/**
 * 挂到 Markdown 视图的快捷键层上，比「关闭当前标签」更早接到 Ctrl+W。
 * 只有源码编辑器正获得焦点时才接管。
 */
export function installExtendSelection(plugin: Plugin): void {
    const seen = new WeakSet<Scope>();
    const handlers: { scope: Scope; handler: KeymapEventHandler }[] = [];

    const bindView = (view: MarkdownView) => {
        const scope = markdownScope(view);
        if (!scope || seen.has(scope)) {
            return;
        }
        seen.add(scope);
        const register = scope.register.bind(scope) as unknown as (
            modifiers: null,
            key: null,
            func: (evt: KeyboardEvent) => false | void
        ) => KeymapEventHandler;
        const handler = register(null, null, (evt) => {
            if (!isExtendChord(evt)) {
                return;
            }
            const editor = editorForChord(view, evt);
            if (!editor) {
                return;
            }
            try {
                if (evt.shiftKey) {
                    shrinkEditorSelection(editor);
                } else {
                    extendEditorSelection(editor);
                }
            } catch (error) {
                console.error("Obsidian_Editor: 扩大选区失败", error);
                return;
            }
            return false;
        });
        handlers.push({ scope, handler });
    };

    const bindAll = () => {
        plugin.app.workspace.iterateAllLeaves((leaf) => {
            if (leaf.view instanceof MarkdownView) {
                bindView(leaf.view);
            }
        });
    };

    plugin.registerEvent(plugin.app.workspace.on("layout-change", bindAll));
    plugin.registerEvent(plugin.app.workspace.on("active-leaf-change", bindAll));
    plugin.app.workspace.onLayoutReady(bindAll);
    bindAll();
    plugin.register(() => {
        for (const item of handlers) {
            item.scope.unregister(item.handler);
        }
    });
}
