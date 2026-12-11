import { Editor, EventRef, FileSystemAdapter, MarkdownView, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import * as ObsidianApi from "obsidian";
import {
    toggleHeading,
    toggleWrap,
    removeBlankLinesInSelection,
    insertTextAtCursor,
    toggleCodeBlock,
    convertBlockMathToInline,
    convertBlockMathToInlineAndJoin,
    normalizePunctuation,
    wrapCallout,
    addCalloutTypeMenuItems,
    removeCallout,
    convertHtmlTableToMarkdown,
    toggleBold,
    flattenSelectionToBold,
    removeRedInSelection,
    toggleRedUnderline,
    toggleRedWavy,
    convertSelectionToFraction,
    breakSelectionIntoSentences,
} from "./editor-utils";
import { extendEditorSelection, installExtendSelection, shrinkEditorSelection } from "./extend-selection-hotkey";
import {
    ALL_TOOLBAR_BUTTONS,
    DEFAULT_SETTINGS,
    FormatHotkeysSettingTab,
    FormatHotkeysSettings,
    TOOLBAR_LAYOUT_VERSION,
    ToolbarButtonId,
} from "./settings";
import { EditorToolbarManager } from "./toolbar";
import { TyporaConfigModal } from "./typora-config-modal";
import {
    readViewState,
    applyViewState,
    statesEqual,
    EditorStateSnapshot,
    editorReadyForRestore,
    looksLikeDocTop,
    restoreSettled,
} from "./editor-state";
import { createTermCalloutExtension } from "./term-callout";
import { applyTableStableStyle } from "./table-stable";
import { applyAnnoPalette, clearAnnoPalette, normalizeAnnoPalette } from "./anno-palette";
import { applyTyporaStyleVars, clearTyporaStyleVars, mergeTyporaStyle } from "./typora-style";
import { createAsmHighlightExtension, refreshAsmHighlight, registerAsmPrismLanguages } from "./asm-highlight";
import { createCppHighlightExtension, registerCppPrismLanguages } from "./cpp-highlight";
import { createSqlHighlightExtension, refreshSqlHighlight, registerSqlPrismLanguages } from "./sql-highlight";
import { createJspHighlightExtension, registerJspPrismLanguages } from "./jsp-highlight";
import {
    addAnnotationMenuItems,
    createAnnotationExtension,
    destroyAnnotationTooltip,
    editAnnotationAtCursor,
    bindAnnoPalette,
    installAnnotationHover,
    promptAnnotation,
    removeAnnotationAtCursor,
} from "./annotation";
import { registerAnnoCalloutProcessor } from "./annotation-callout";
import { registerExamCards } from "./exam-card";
import { ExamPracticeController } from "./exam-practice";
import { createHtmlStyleExtension, refreshHtmlStyleDecorations } from "./typora-html-style";
import {
    attachTableStripeObserver,
    refreshTableStripes,
    scheduleTableStripeRefresh,
} from "./typora-table-stripe";
import {
    attachOutlineMarkdownObserver,
    restoreOutlineMarkdown,
    scheduleOutlineMarkdownRefresh,
} from "./outline-markdown";
import { addBlockLinkMenuItems, copyBlockReference } from "./block-link";
import { installEmbeddedPlugins } from "./embedded-plugins";

const RED_OPEN = '<font color="#ff0000">';
const RED_CLOSE = "</font>";

/**
 * 编辑进度保存/恢复：
 * - 保存：位置真正恢复之后才允许写入。刚打开时编辑器还停在文首，这段时间禁止覆盖记录；
 * - 落盘：变化后约 0.8s 写入，另有 5s 周期；退出和卸载时同步写盘，避免进程退出写不完；
 * - 恢复：文件打开后多次重试，直到正文行数够到目标光标。工作区若把视图拉回文首，会再套一次；
 * - 绝不把“文首”写回一条已经记住的非文首位置，所以重启失败也不会把记录清掉；
 * - 会话内按窗格记一层。从链接跳转（.is-flashing）时不覆盖；悬停预览不记录也不恢复。
 */
const CHECK_INTERVAL_MS = 100;
const DB_FLUSH_INTERVAL_MS = 5000;
const DB_FLUSH_DEBOUNCE_MS = 800;
/** 从打开文件起的重试时刻（毫秒）。冷启动时正文和滚动高度都来得晚，一次 100ms 不够。 */
const RESTORE_ATTEMPTS_MS = [80, 200, 450, 800, 1300, 1900, 2700, 3800, 5200, 7000, 9000];

function nodeRequire(): ((id: string) => unknown) | null {
    const g = globalThis as { require?: (id: string) => unknown };
    if (typeof g.require === "function") return g.require.bind(g);
    const w = window as unknown as { require?: (id: string) => unknown };
    if (typeof w.require === "function") return w.require.bind(w);
    return null;
}

export default class FormatHotkeysPlugin extends Plugin {
    settings: FormatHotkeysSettings = DEFAULT_SETTINGS;
    private toolbarManager!: EditorToolbarManager;
    examPractice!: ExamPracticeController;
    private tableStripeObserver?: MutationObserver;
    private outlineMarkdownObserver?: MutationObserver;

    private db: Record<string, EditorStateSnapshot> = {};
    private lastSavedDbJson = "";
    private dbPath = "";
    private dbDirtyTimer = 0;
    private layoutRestoreTimer = 0;
    /** 会话内按窗格(leaf)记忆：同一文件开在两个窗格时不互相覆盖 */
    private paneState = new Map<string, { path: string; state: EditorStateSnapshot }>();
    /** 窗格级恢复序号：序号变了说明有更新的打开/恢复请求，旧的这次作废 */
    private paneRestoreToken = new Map<string, number>();
    /** 这次恢复是否已经看到光标落到目标行 */
    private restoreJobs = new Map<string, { sawMatch: boolean }>();
    /** 恢复结束、允许把实时位置写回数据库的窗格 */
    private canSave = new Set<string>();
    /** 恢复没成功时停在文首的读数。用户还没挪动光标之前，不要用它覆盖记录 */
    private holdDb = new Map<string, EditorStateSnapshot>();
    /** 本轮打开后，用户是否离开过文首。离开过才允许把位置改写成文首 */
    private movedSinceRestore = new Set<string>();
    /** 工作区晚一步把视图拉回文首时，每个窗格只再救一次 */
    private topRescueUsed = new Set<string>();
    private leafIds = new WeakMap<WorkspaceLeaf, string>();
    private leafSeq = 0;

    async onload() {
        await this.loadSettings();
        bindAnnoPalette(
            () => this.settings.annoPalette,
            (next) => this.setAnnoPalette(next)
        );
        applyAnnoPalette(this.settings.annoPalette);
        await installEmbeddedPlugins(this);

        for (let level = 1; level <= 5; level++) {
            this.addCommand({
                id: `set-heading-${level}`,
                name: `设为 ${level} 级标题`,
                editorCallback: (editor: Editor) => toggleHeading(editor, level),
                hotkeys: [{ modifiers: ["Mod"], key: String(level) }],
            });
        }

        this.addCommand({
            id: "toggle-underline",
            name: "切换下划线",
            editorCallback: (editor: Editor) => toggleWrap(editor, "<u>", "</u>"),
            hotkeys: [{ modifiers: ["Mod"], key: "u" }],
        });

        this.addCommand({
            id: "toggle-red",
            name: "切换红色文字",
            editorCallback: (editor: Editor) => toggleWrap(editor, RED_OPEN, RED_CLOSE),
            hotkeys: [{ modifiers: ["Mod"], key: "r" }],
        });

        this.addCommand({
            id: "toggle-bold",
            name: "切换加粗",
            editorCallback: (editor: Editor) => toggleBold(editor),
        });

        this.addCommand({
            id: "flatten-to-bold",
            name: "变化改加粗",
            editorCallback: (editor: Editor) => flattenSelectionToBold(editor),
        });

        this.addCommand({
            id: "remove-red",
            name: "取消选区变红",
            editorCallback: (editor: Editor) => removeRedInSelection(editor),
        });

        this.addCommand({
            id: "toggle-red-underline",
            name: "切换红色下划线",
            editorCallback: (editor: Editor) => toggleRedUnderline(editor),
        });

        this.addCommand({
            id: "toggle-red-wavy",
            name: "切换红色波浪线",
            editorCallback: (editor: Editor) => toggleRedWavy(editor),
        });

        this.addCommand({
            id: "toggle-code-block",
            name: "创建代码块",
            editorCallback: (editor: Editor) =>
                toggleCodeBlock(editor, this.settings.defaultCodeLanguage),
            hotkeys: [{ modifiers: ["Mod", "Alt"], key: "d" }],
        });

        this.addCommand({
            id: "remove-blank-lines",
            name: "去除空格行",
            editorCallback: (editor: Editor) => removeBlankLinesInSelection(editor),
        });

        this.addCommand({
            id: "insert-dunhao",
            name: "插入顿号",
            editorCallback: (editor: Editor) => insertTextAtCursor(editor, "、"),
            hotkeys: [{ modifiers: ["Alt"], key: "`" }],
        });

        this.addCommand({
            id: "block-math-to-inline",
            name: "块级公式转行内公式",
            editorCallback: (editor: Editor) => convertBlockMathToInline(editor),
        });

        this.addCommand({
            id: "block-math-to-inline-join",
            name: "块级公式转行内并上移一行",
            editorCallback: (editor: Editor) => convertBlockMathToInlineAndJoin(editor),
        });

        this.addCommand({
            id: "normalize-punctuation",
            name: "中文标点转英文标点",
            editorCallback: (editor: Editor) => normalizePunctuation(editor),
        });

        this.addCommand({
            id: "wrap-callout-tip",
            name: "添加 Callout 提示块",
            editorCallback: (editor: Editor) => wrapCallout(editor, "tip"),
        });

        this.addCommand({
            id: "wrap-callout-term",
            name: "添加概念",
            editorCallback: (editor: Editor) => wrapCallout(editor, "term"),
        });

        this.addCommand({
            id: "remove-callout",
            name: "取消选区 Callout",
            editorCallback: (editor: Editor) => removeCallout(editor),
        });

        this.addCommand({
            id: "html-table-to-md",
            name: "HTML 表格转 Markdown 表格",
            editorCallback: (editor: Editor) => convertHtmlTableToMarkdown(editor),
        });

        this.addCommand({
            id: "to-fraction",
            name: "转为 LaTeX 分数",
            editorCallback: (editor: Editor) => convertSelectionToFraction(editor),
        });

        this.addCommand({
            id: "break-sentences",
            name: "按句换行",
            editorCallback: (editor: Editor) => breakSelectionIntoSentences(editor),
        });

        this.addCommand({
            id: "extend-selection",
            name: "扩大选区",
            editorCallback: (editor: Editor) => extendEditorSelection(editor),
        });

        this.addCommand({
            id: "shrink-selection",
            name: "缩小选区",
            editorCallback: (editor: Editor) => shrinkEditorSelection(editor),
        });

        this.addCommand({
            id: "add-annotation",
            name: "高亮标注",
            editorCallback: (editor: Editor) => promptAnnotation(this.app, editor),
            hotkeys: [{ modifiers: ["Mod"], key: "q" }],
        });

        this.addCommand({
            id: "edit-annotation",
            name: "编辑批注",
            editorCallback: (editor: Editor) => editAnnotationAtCursor(this.app, editor),
        });

        this.addCommand({
            id: "remove-annotation",
            name: "移除批注",
            editorCallback: (editor: Editor) => removeAnnotationAtCursor(editor),
        });

        this.addCommand({
            id: "copy-block-link",
            name: "复制块链接",
            editorCallback: (editor, view) => {
                if (!view.file) return;
                void copyBlockReference(this.app, editor, view.file, "link");
            },
        });

        this.addCommand({
            id: "copy-block-embed",
            name: "复制嵌入链接",
            editorCallback: (editor, view) => {
                if (!view.file) return;
                void copyBlockReference(this.app, editor, view.file, "embed");
            },
        });

        this.addCommand({
            id: "copy-block-alias-link",
            name: "复制别名链接",
            editorCallback: (editor, view) => {
                if (!view.file) return;
                void copyBlockReference(this.app, editor, view.file, "alias");
            },
        });

        this.addCommand({
            id: "open-typora-config",
            name: "打开 Typora 配置",
            callback: () => new TyporaConfigModal(this.app, this).open(),
        });

        this.addCommand({
            id: "toggle-exam-practice",
            name: "切换做题模式",
            callback: () => {
                void this.toggleExamPractice();
            },
        });

        installExtendSelection(this);

        this.addSettingTab(new FormatHotkeysSettingTab(this.app, this));

        this.registerEditorExtension(createAsmHighlightExtension());
        this.registerEditorExtension(createCppHighlightExtension());
        this.registerEditorExtension(createSqlHighlightExtension());
        this.registerEditorExtension(createJspHighlightExtension());
        this.registerEditorExtension(createAnnotationExtension());
        this.registerEditorExtension(createHtmlStyleExtension());
        this.registerEditorExtension(createTermCalloutExtension());
        void this.registerPrismExtraLanguages();

        this.toolbarManager = new EditorToolbarManager(this);
        this.toolbarManager.attach();

        // ---- 编辑进度保存/恢复（按文件记忆光标/滚动/选区，切换与关闭重开后恢复） ----
        this.dbPath = `${this.manifest.dir}/cursor-positions.json`;
        await this.loadDb();

        this.registerEvent(this.app.workspace.on("file-open", (file) => this.onFileOpen(file)));
        this.registerEvent(this.app.workspace.on("layout-change", () => this.onLayoutChanged()));
        this.registerEvent(
            this.app.workspace.on("active-leaf-change", (leaf) => {
                if (leaf) this.restoreLeafIfUnsettled(leaf);
            })
        );
        this.registerEvent(
            this.app.workspace.on("editor-menu", (menu, editor, view) => {
                addAnnotationMenuItems(menu, this.app, editor);
                addCalloutTypeMenuItems(menu, editor, "context");
                if (!view.file) return;
                menu.addSeparator();
                addBlockLinkMenuItems(menu, this.app, editor, view.file);
            })
        );
        this.registerEvent(
            (this.app.workspace as unknown as { on: (e: "quit", cb: () => void) => EventRef }).on("quit", () =>
                this.persistDb(true)
            )
        );
        // 文件重命名/删除时同步迁移或清理位置记录
        this.registerEvent(
            this.app.vault.on("rename", (file, oldPath) => {
                if (file.path === oldPath) return;
                if (Object.prototype.hasOwnProperty.call(this.db, oldPath)) {
                    this.db[file.path] = this.db[oldPath];
                    delete this.db[oldPath];
                }
                for (const entry of this.paneState.values()) {
                    if (entry.path === oldPath) entry.path = file.path;
                }
            })
        );
        this.registerEvent(
            this.app.vault.on("delete", (file) => {
                delete this.db[file.path];
            })
        );

        // 保存：持续轮询当前文件位置；落盘：周期写 + 退出/卸载同步写
        this.registerInterval(window.setInterval(() => this.checkStateChanged(), CHECK_INTERVAL_MS));
        this.registerInterval(window.setInterval(() => this.persistDb(false), DB_FLUSH_INTERVAL_MS));

        this.restoreOpenFiles();
        this.app.workspace.onLayoutReady(() => {
            window.setTimeout(() => this.restoreOpenFiles(), 50);
            window.setTimeout(() => this.pruneMissingFiles(), 2000);
        });

        installAnnotationHover(this);
        registerAnnoCalloutProcessor(this);
        registerExamCards(this);
        this.examPractice = new ExamPracticeController(this);
        this.addChild(this.examPractice);
        this.applyTyporaMode();
        this.applyTableStable();
        this.setupTableStripeRefresh();
        this.setupOutlineMarkdown();
    }

    onunload(): void {
        this.flushAnnoPalette();
        destroyAnnotationTooltip();
        clearAnnoPalette();
        window.clearTimeout(this.dbDirtyTimer);
        window.clearTimeout(this.layoutRestoreTimer);
        this.dbDirtyTimer = 0;
        this.layoutRestoreTimer = 0;
        this.persistDb(true);
        applyTableStableStyle(false);

        const bodyEl = document.body;
        bodyEl.removeClass("typora-mode-active");
        bodyEl.removeClass("typora-hide-syntax");
        clearTyporaStyleVars(bodyEl);
        this.tableStripeObserver?.disconnect();
        refreshTableStripes(this.app);
        this.outlineMarkdownObserver?.disconnect();
        restoreOutlineMarkdown();
    }

    async toggleExamPractice(): Promise<void> {
        this.settings.examPracticeMode = !this.settings.examPracticeMode;
        await this.saveSettings();
        this.toolbarManager.refresh();
        this.examPractice.sync();
    }

    /** 退出做题模式时如果题目没写回去，把开关拨回来。 */
    async ensureExamPracticeOn(): Promise<void> {
        if (this.settings.examPracticeMode) return;
        this.settings.examPracticeMode = true;
        await this.saveSettings();
        this.toolbarManager.refresh();
    }

    /**
     * 应用 Typora 显示模式：写入自定义 CSS 变量，并切换 body 标记类
     */
    applyTyporaMode(): void {
        const bodyEl = document.body;
        applyTyporaStyleVars(bodyEl, this.settings.typora);
        bodyEl.toggleClass("typora-mode-active", this.settings.typoraMode);
        bodyEl.toggleClass("typora-hide-syntax", this.settings.typoraMode && this.settings.typora.hideSyntax);
        refreshAsmHighlight(this.app);
        refreshSqlHighlight(this.app);
        refreshHtmlStyleDecorations(this.app);
        scheduleTableStripeRefresh(this.app);
    }

    /** 应用/移除表格编辑宽度稳定样式（设置开关切换时也调用） */
    applyTableStable(): void {
        applyTableStableStyle(this.settings.tableWidthStable);
    }

    /** 给 leaf 分配稳定的会话内 id（不依赖 Obsidian 内部字段） */
    private leafKey(leaf: WorkspaceLeaf): string {
        let id = this.leafIds.get(leaf);
        if (!id) {
            this.leafSeq += 1;
            id = `leaf${this.leafSeq}`;
            this.leafIds.set(leaf, id);
        }
        return id;
    }

    private leafFilePath(leaf: WorkspaceLeaf): string {
        const view = leaf.view;
        if (view instanceof MarkdownView && view.file) return view.file.path;
        const state = leaf.getViewState().state as { file?: string } | null;
        return state?.file ?? "";
    }

    /**
     * 刚打开的文件所在窗格。
     * 活动窗格优先：同一文件开了两栏时，不能套到上一个焦点窗格上。
     */
    private findLeafForPath(path: string): WorkspaceLeaf | null {
        const active = this.app.workspace.activeLeaf;
        if (active && this.leafFilePath(active) === path) return active;

        let fresh: WorkspaceLeaf | null = null;
        let matched: WorkspaceLeaf | null = null;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (this.leafFilePath(leaf) !== path) return;
            if (!matched) matched = leaf;
            const pane = this.paneState.get(this.leafKey(leaf));
            if (!fresh && (!pane || pane.path !== path)) fresh = leaf;
        });
        return fresh ?? matched;
    }

    /** 某个 MarkdownView 所在的 leaf */
    private leafOfView(view: MarkdownView): WorkspaceLeaf | null {
        let found: WorkspaceLeaf | null = null;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (!found && leaf.view === view) found = leaf;
        });
        return found;
    }

    /** 悬停预览（Page preview / Hover Editor）等瞬态视图：既不记录也不恢复 */
    private isTransientView(view: MarkdownView): boolean {
        const container = view.containerEl;
        return Boolean(container.closest(".hover-popover") || container.closest(".hover-editor"));
    }

    /** 关闭窗格后清理该窗格的会话记录，避免表无限增长 */
    private prunePaneState(): void {
        const alive = new Set<string>();
        this.app.workspace.iterateAllLeaves((leaf) => alive.add(this.leafKey(leaf)));
        const drop = (key: string) => {
            this.paneState.delete(key);
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            this.canSave.delete(key);
            this.holdDb.delete(key);
            this.movedSinceRestore.delete(key);
            this.topRescueUsed.delete(key);
        };
        for (const key of [...this.paneState.keys()]) {
            if (!alive.has(key)) drop(key);
        }
        for (const key of [...this.canSave]) {
            if (!alive.has(key)) drop(key);
        }
        for (const key of [...this.paneRestoreToken.keys()]) {
            if (!alive.has(key)) drop(key);
        }
    }

    private hasRestorableState(state: EditorStateSnapshot): boolean {
        return Boolean(state.cursor) || state.scroll !== undefined;
    }

    private onLayoutChanged(): void {
        this.prunePaneState();
        window.clearTimeout(this.layoutRestoreTimer);
        this.layoutRestoreTimer = window.setTimeout(() => {
            this.layoutRestoreTimer = 0;
            this.restoreOpenFiles();
            this.rescueTopReset();
        }, 300);
    }

    /** 还没恢复过的窗格补一次。已经在跟踪的窗格不动，避免来回切换时把光标拽走 */
    private restoreOpenFiles(): void {
        if (!this.settings.restoreEditorPosition) return;
        this.app.workspace.iterateAllLeaves((leaf) => this.restoreLeafIfUnsettled(leaf));
    }

    private restoreLeafIfUnsettled(leaf: WorkspaceLeaf): void {
        if (!this.settings.restoreEditorPosition) return;
        if (!(leaf.view instanceof MarkdownView) || !leaf.view.file) return;
        if (this.isTransientView(leaf.view)) return;
        const key = this.leafKey(leaf);
        if (this.canSave.has(key) || this.paneRestoreToken.has(key)) return;
        this.scheduleRestore(leaf, leaf.view.file.path);
    }

    /**
     * 工作区有时会在插件恢复之后把视图拉回文首。
     * 每个窗格只再救一次，而且用户已经自己滚动过就不再干预。
     */
    private rescueTopReset(): void {
        if (!this.settings.restoreEditorPosition) return;
        this.app.workspace.iterateAllLeaves((leaf) => {
            if (!(leaf.view instanceof MarkdownView) || !leaf.view.file) return;
            if (this.isTransientView(leaf.view)) return;
            const key = this.leafKey(leaf);
            if (!this.canSave.has(key) || this.paneRestoreToken.has(key)) return;
            if (this.topRescueUsed.has(key) || this.movedSinceRestore.has(key)) return;
            const path = leaf.view.file.path;
            const saved = this.db[path];
            if (!saved || !this.hasRestorableState(saved) || looksLikeDocTop(saved)) return;
            if (!looksLikeDocTop(readViewState(leaf.view))) return;
            this.topRescueUsed.add(key);
            this.scheduleRestore(leaf, path);
        });
    }

    private onFileOpen(file?: TFile | null): void {
        if (!this.settings.restoreEditorPosition || !file) return;
        const leaf = this.findLeafForPath(file.path);
        if (!leaf) {
            window.setTimeout(() => {
                if (this.findLeafForPath(file.path)) this.onFileOpen(file);
            }, 100);
            return;
        }
        if (leaf.view instanceof MarkdownView && this.isTransientView(leaf.view)) return;
        const key = this.leafKey(leaf);
        if (this.paneRestoreToken.has(key)) return;
        if (this.canSave.has(key)) {
            const pane = this.paneState.get(key);
            if (pane && pane.path === file.path) return;
        }
        this.scheduleRestore(leaf, file.path);
    }

    /** 轮询：恢复完成之后，位置变化才写入内存 db */
    private checkStateChanged(): void {
        if (!this.settings.restoreEditorPosition) return;
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || !view.file) return;
        if (this.isTransientView(view)) return;
        const leaf = this.leafOfView(view);
        if (!leaf) return;
        const key = this.leafKey(leaf);
        if (this.paneRestoreToken.has(key) || !this.canSave.has(key)) return;

        const path = view.file.path;
        const st = readViewState(view);
        const held = this.holdDb.get(key);
        if (held && statesEqual(held, st)) return;

        const prevDb = this.db[path];
        if (
            looksLikeDocTop(st) &&
            prevDb &&
            this.hasRestorableState(prevDb) &&
            !looksLikeDocTop(prevDb) &&
            !this.movedSinceRestore.has(key)
        ) {
            return;
        }
        if (!looksLikeDocTop(st)) this.movedSinceRestore.add(key);
        this.holdDb.delete(key);

        const prev = this.paneState.get(key);
        this.paneState.set(key, { path, state: st });
        if (prev && prev.path === path && statesEqual(prev.state, st)) return;
        this.db[path] = { ...st, lastModified: Date.now() };
        this.scheduleDbFlush();
    }

    private scheduleRestore(leaf: WorkspaceLeaf, path: string): void {
        const key = this.leafKey(leaf);
        const token = (this.paneRestoreToken.get(key) ?? 0) + 1;
        this.paneRestoreToken.set(key, token);
        this.canSave.delete(key);
        this.holdDb.delete(key);
        this.movedSinceRestore.delete(key);
        this.restoreJobs.set(key, { sawMatch: false });
        this.queueRestore(leaf, key, path, token, 0);
    }

    private queueRestore(leaf: WorkspaceLeaf, key: string, path: string, token: number, attempt: number): void {
        const prev = attempt === 0 ? 0 : RESTORE_ATTEMPTS_MS[attempt - 1];
        const delay = RESTORE_ATTEMPTS_MS[attempt] - prev;
        window.setTimeout(() => this.tryRestore(leaf, key, path, token, attempt), delay);
    }

    private tryRestore(leaf: WorkspaceLeaf, key: string, path: string, token: number, attempt: number): void {
        if (this.paneRestoreToken.get(key) !== token) return;
        const last = attempt >= RESTORE_ATTEMPTS_MS.length - 1;
        const view = leaf.view;

        if (!(view instanceof MarkdownView)) {
            if (!last) {
                this.queueRestore(leaf, key, path, token, attempt + 1);
                return;
            }
            this.finishRestore(leaf, key, path, token, false);
            return;
        }

        if (this.isTransientView(view)) {
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            return;
        }

        const openPath = view.file?.path ?? "";
        if (openPath !== path) {
            if (!last && openPath === "") {
                this.queueRestore(leaf, key, path, token, attempt + 1);
                return;
            }
            this.paneRestoreToken.delete(key);
            this.restoreJobs.delete(key);
            return;
        }

        // 从链接跳进来时 Obsidian 已经滚到目标，不要再覆盖
        if (view.containerEl.querySelector(".is-flashing")) {
            this.finishRestore(leaf, key, path, token, true);
            return;
        }

        const target = this.db[path] ?? {};
        if (!this.hasRestorableState(target)) {
            this.finishRestore(leaf, key, path, token, true);
            return;
        }

        const job = this.restoreJobs.get(key) ?? { sawMatch: false };
        this.restoreJobs.set(key, job);
        const ready = editorReadyForRestore(view, target);
        const actual = readViewState(view);

        if (job.sawMatch) {
            if (restoreSettled(view, target)) {
                if (attempt >= 8 || last) {
                    this.finishRestore(leaf, key, path, token, true);
                    return;
                }
            } else if (looksLikeDocTop(actual)) {
                if (ready || last) applyViewState(view, target);
                job.sawMatch = restoreSettled(view, target);
                if (last) {
                    this.finishRestore(leaf, key, path, token, job.sawMatch);
                    return;
                }
            } else {
                this.finishRestore(leaf, key, path, token, true);
                return;
            }
        } else if (ready || last) {
            applyViewState(view, target);
            job.sawMatch = restoreSettled(view, target);
            if (last) {
                this.finishRestore(leaf, key, path, token, job.sawMatch);
                return;
            }
        }

        if (!last) this.queueRestore(leaf, key, path, token, attempt + 1);
    }

    private finishRestore(leaf: WorkspaceLeaf, key: string, path: string, token: number, ok: boolean): void {
        if (this.paneRestoreToken.get(key) !== token) return;
        this.paneRestoreToken.delete(key);
        this.restoreJobs.delete(key);

        const view = leaf.view;
        const same =
            view instanceof MarkdownView && (view.file?.path ?? "") === path && !this.isTransientView(view);
        if (!same) return;

        const actual = readViewState(view);
        this.paneState.set(key, { path, state: actual });
        this.canSave.add(key);
        if (ok) {
            this.holdDb.delete(key);
            return;
        }
        const saved = this.db[path];
        if (saved && this.hasRestorableState(saved) && !statesEqual(saved, actual)) {
            this.holdDb.set(key, actual);
        }
    }

    /** 从独立 json 文件读取历史进度。启动时不删记录，避免库索引未就绪时把全部位置清掉 */
    private async loadDb(): Promise<void> {
        try {
            const adapter = this.app.vault.adapter;
            if (await adapter.exists(this.dbPath)) {
                const data = await adapter.read(this.dbPath);
                const parsed = JSON.parse(data) as Record<string, EditorStateSnapshot>;
                this.db = parsed && typeof parsed === "object" ? parsed : {};
            }
        } catch (e) {
            console.error("Obsidian_Editor: 读取光标位置数据库失败", e);
            this.db = {};
        }
        this.lastSavedDbJson = JSON.stringify(this.db);
    }

    /** 布局就绪后再删已经不存在的文件。一条都对不上时认为索引还没好，整表保留 */
    private pruneMissingFiles(): void {
        if (this.app.vault.getMarkdownFiles().length === 0) return;
        const keys = Object.keys(this.db);
        if (keys.length === 0) return;
        const missing = keys.filter((key) => !this.app.vault.getAbstractFileByPath(key));
        if (missing.length === 0 || missing.length === keys.length) return;
        for (const key of missing) delete this.db[key];
    }

    private scheduleDbFlush(): void {
        window.clearTimeout(this.dbDirtyTimer);
        this.dbDirtyTimer = window.setTimeout(() => {
            this.dbDirtyTimer = 0;
            this.persistDb(false);
        }, DB_FLUSH_DEBOUNCE_MS);
    }

    /** 把内存 db 写入 json。退出时走同步写，避免进程结束时异步写被丢掉 */
    private persistDb(sync: boolean): void {
        const json = JSON.stringify(this.db);
        if (json === this.lastSavedDbJson) return;
        if (sync && this.persistDbSync(json)) return;
        void this.persistDbAsync(json);
    }

    private persistDbSync(json: string): boolean {
        try {
            const adapter = this.app.vault.adapter;
            if (!(adapter instanceof FileSystemAdapter)) return false;
            const req = nodeRequire();
            if (!req) return false;
            const fs = req("fs") as {
                existsSync: (p: string) => boolean;
                mkdirSync: (p: string, opt: { recursive: boolean }) => void;
                writeFileSync: (p: string, data: string, enc: string) => void;
                renameSync: (from: string, to: string) => void;
            };
            const pathMod = req("path") as { dirname: (p: string) => string };
            const full = adapter.getFullPath(this.dbPath);
            const dir = pathMod.dirname(full);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const tmp = `${full}.tmp`;
            fs.writeFileSync(tmp, json, "utf8");
            fs.renameSync(tmp, full);
            this.lastSavedDbJson = json;
            return true;
        } catch (e) {
            console.error("Obsidian_Editor: 同步写入光标位置失败", e);
            return false;
        }
    }

    private async persistDbAsync(json: string): Promise<void> {
        try {
            if (json !== JSON.stringify(this.db) || json === this.lastSavedDbJson) return;
            const adapter = this.app.vault.adapter;
            const parent = this.dbPath.substring(0, this.dbPath.lastIndexOf("/"));
            if (!(await adapter.exists(parent))) {
                await adapter.mkdir(parent);
            }
            await adapter.write(this.dbPath, json);
            if (json === JSON.stringify(this.db)) this.lastSavedDbJson = json;
        } catch (e) {
            console.error("Obsidian_Editor: 写入光标位置数据库失败", e);
        }
    }

    private setupTableStripeRefresh(): void {
        this.registerEvent(
            this.app.workspace.on("layout-change", () => scheduleTableStripeRefresh(this.app))
        );
        this.registerEvent(
            this.app.workspace.on("active-leaf-change", () => scheduleTableStripeRefresh(this.app))
        );
        this.app.workspace.onLayoutReady(() => {
            const workspaceEl = document.querySelector(".workspace");
            if (workspaceEl instanceof HTMLElement) {
                this.tableStripeObserver?.disconnect();
                this.tableStripeObserver = attachTableStripeObserver(this.app, workspaceEl);
            }
            scheduleTableStripeRefresh(this.app);
        });
    }

    private setupOutlineMarkdown(): void {
        this.registerEvent(this.app.workspace.on("layout-change", () => scheduleOutlineMarkdownRefresh()));
        this.registerEvent(this.app.workspace.on("active-leaf-change", () => scheduleOutlineMarkdownRefresh()));
        this.app.workspace.onLayoutReady(() => {
            const workspaceEl = document.querySelector(".workspace");
            if (workspaceEl instanceof HTMLElement) {
                this.outlineMarkdownObserver?.disconnect();
                this.outlineMarkdownObserver = attachOutlineMarkdownObserver(this.app, workspaceEl);
            }
            scheduleOutlineMarkdownRefresh();
        });
    }

    private async registerPrismExtraLanguages(): Promise<void> {
        try {
            const api = ObsidianApi as unknown as {
                loadPrism?: () => Promise<{ languages: Record<string, unknown> }>;
            };
            const prism =
                typeof api.loadPrism === "function"
                    ? await api.loadPrism()
                    : (window as unknown as { Prism?: { languages: Record<string, unknown> } }).Prism;
            if (prism?.languages) {
                registerAsmPrismLanguages(prism);
                registerCppPrismLanguages(prism);
                registerSqlPrismLanguages(prism);
                registerJspPrismLanguages(prism);
            }
        } catch {
            // Prism 不可用时源码视图仍由 CodeMirror 装饰高亮
        }
    }

    async loadSettings() {
        const data = (await this.loadData()) as Partial<FormatHotkeysSettings> | null;
        // 必须以磁盘上的版本为准；缺省视为 0，才能触发精简工具栏迁移
        const layoutVersion = Number(data?.toolbarLayoutVersion ?? 0);

        this.settings = {
            ...DEFAULT_SETTINGS,
            ...(data ?? {}),
            typora: mergeTyporaStyle(data?.typora),
        };
        if (!Array.isArray(this.settings.codeLanguages) || this.settings.codeLanguages.length === 0) {
            this.settings.codeLanguages = [...DEFAULT_SETTINGS.codeLanguages];
        }
        this.settings.annoPalette = normalizeAnnoPalette(data?.annoPalette);

        // 兼容旧按钮 id；顿号已改 Alt+`，从工具栏移除
        if (Array.isArray(this.settings.toolbarButtonOrder)) {
            this.settings.toolbarButtonOrder = this.settings.toolbarButtonOrder
                .map((id) => ((id as string) === "callout-tip" ? "callout" : id))
                .filter((id) => (id as string) !== "dunhao") as ToolbarButtonId[];
        }

        const validIds = new Set<ToolbarButtonId>(ALL_TOOLBAR_BUTTONS);

        // 版本 < 2：一次性切到精简默认。之后的版本只追加新按钮，避免打乱已有排序。
        const previousLayout = layoutVersion;
        if (
            !Array.isArray(this.settings.toolbarButtonOrder) ||
            this.settings.toolbarButtonOrder.length === 0 ||
            previousLayout < 2
        ) {
            this.settings.toolbarButtonOrder = [...DEFAULT_SETTINGS.toolbarButtonOrder];
        } else {
            this.settings.toolbarButtonOrder = this.settings.toolbarButtonOrder.filter((id) =>
                validIds.has(id)
            );
            if (this.settings.toolbarButtonOrder.length === 0) {
                this.settings.toolbarButtonOrder = [...DEFAULT_SETTINGS.toolbarButtonOrder];
            } else if (previousLayout < TOOLBAR_LAYOUT_VERSION) {
                for (const id of ["to-fraction", "annotate", "break-sentences"] as ToolbarButtonId[]) {
                    if (!this.settings.toolbarButtonOrder.includes(id)) {
                        this.settings.toolbarButtonOrder.push(id);
                    }
                }
                if (!this.settings.toolbarButtonOrder.includes("exam-practice")) {
                    const order = this.settings.toolbarButtonOrder;
                    const at = order.indexOf("typora-mode");
                    order.splice(at >= 0 ? at + 1 : 0, 0, "exam-practice");
                }
            }
        }
        if (previousLayout < TOOLBAR_LAYOUT_VERSION && !this.settings.codeLanguages.includes("jsp")) {
            this.settings.codeLanguages.push("jsp");
        }
        this.settings.toolbarLayoutVersion = TOOLBAR_LAYOUT_VERSION;
        if (previousLayout < TOOLBAR_LAYOUT_VERSION) {
            await this.saveData(this.settings);
        }
    }

    private annoPaletteTimer = 0;

    setAnnoPalette(next: FormatHotkeysSettings["annoPalette"]): void {
        this.settings.annoPalette = next;
        applyAnnoPalette(next);
        window.clearTimeout(this.annoPaletteTimer);
        this.annoPaletteTimer = window.setTimeout(() => {
            this.annoPaletteTimer = 0;
            void this.saveData(this.settings);
        }, 60);
    }

    private flushAnnoPalette(): void {
        if (!this.annoPaletteTimer) {
            return;
        }
        window.clearTimeout(this.annoPaletteTimer);
        this.annoPaletteTimer = 0;
        void this.saveData(this.settings);
    }

    async saveSettings() {
        await this.saveData(this.settings);
        applyAnnoPalette(this.settings.annoPalette);
        this.toolbarManager.refresh();
    }

    async saveTyporaSettings(): Promise<void> {
        await this.saveData(this.settings);
    }
}
