import { Component, FileSystemAdapter, MarkdownView, TFile } from "obsidian";
import { ExamCardView } from "./exam-card";
import { listExamSlots, type ExamSlot } from "./exam-parse";
import type FormatHotkeysPlugin from "./main";

/** 做题模式：一次只显示一道题。↑↓ 换题，←→ 换这道题的横向变式。 */
export class ExamPracticeController extends Component {
    private sourceView: HTMLElement | null = null;
    private editorEl: HTMLElement | null = null;
    private host: HTMLElement | null = null;
    private cardHost: HTMLElement | null = null;
    private sectionEl: HTMLElement | null = null;
    private titleEl: HTMLElement | null = null;
    private posEl: HTMLElement | null = null;
    private card: ExamCardView | null = null;
    private slots: ExamSlot[] = [];
    private index = 0;
    private path = "";
    private notePath = "";
    private token = 0;
    /** 按笔记记住上次看到的题目。和光标位置分开存，避免互相覆盖。 */
    private progress: Record<string, { spec: string; index: number }> = {};
    private progressPath = "";
    private savedJson = "";
    private flushTimer = 0;
    private progressReady: Promise<void> = Promise.resolve();

    constructor(private plugin: FormatHotkeysPlugin) {
        super();
    }

    onload(): void {
        this.progressPath = `${this.plugin.manifest.dir}/exam-progress.json`;
        this.progressReady = this.loadProgress();
        this.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.sync()));
        this.registerEvent(this.plugin.app.workspace.on("layout-change", () => this.sync()));
        this.registerEvent(
            this.plugin.app.vault.on("rename", (file, oldPath) => {
                if (file.path === oldPath || !this.progress[oldPath]) return;
                this.progress[file.path] = this.progress[oldPath];
                delete this.progress[oldPath];
                if (this.path === oldPath) this.path = file.path;
                this.scheduleFlush();
            })
        );
        this.registerEvent(
            this.plugin.app.vault.on("delete", (file) => {
                if (!this.progress[file.path]) return;
                delete this.progress[file.path];
                this.scheduleFlush();
            })
        );
        this.plugin.app.workspace.onLayoutReady(() => this.sync());
    }

    onunload(): void {
        this.flushProgress(true);
        this.clear();
    }

    sync(): void {
        void this.render();
    }

    private async render(): Promise<void> {
        await this.progressReady;
        const token = ++this.token;
        const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
        if (!this.plugin.settings.examPracticeMode || !view || view.getMode() !== "source" || !(view.file instanceof TFile)) {
            if (this.card && !(await this.card.prepareToLeave())) {
                if (token === this.token) await this.plugin.ensureExamPracticeOn();
                return;
            }
            if (token !== this.token) return;
            this.clear();
            return;
        }
        const sourceView = view.containerEl.querySelector(".markdown-source-view");
        if (!(sourceView instanceof HTMLElement)) {
            this.clear();
            return;
        }
        if (this.path === view.file.path && this.host?.isConnected && this.sourceView === sourceView) return;

        const text = await this.plugin.app.vault.read(view.file);
        if (token !== this.token) return;
        const slots = listExamSlots(text);
        if (!slots.length) {
            this.clear();
            return;
        }
        this.mount(view, sourceView, slots);
    }

    private mount(view: MarkdownView, sourceView: HTMLElement, slots: ExamSlot[]): void {
        this.clear();
        const file = view.file;
        if (!(file instanceof TFile)) return;
        this.path = file.path;
        this.notePath = file.path;
        this.slots = slots;
        this.index = this.rememberedIndex(file.path, slots);
        this.sourceView = sourceView;
        sourceView.addClass("fh-exam-practice-on");
        this.editorEl = sourceView.querySelector(".cm-editor");
        this.editorEl?.setAttribute("inert", "");

        this.host = sourceView.createDiv({ cls: "fh-exam-practice" });
        const sheet = this.host.createDiv({ cls: "fh-exam-practice-sheet" });
        this.sectionEl = sheet.createDiv({ cls: "fh-exam-practice-kicker" });
        this.titleEl = sheet.createDiv({ cls: "fh-exam-practice-title" });
        this.cardHost = sheet.createDiv({ cls: "fh-exam-practice-card" });
        const nav = this.host.createDiv({ cls: "fh-exam-practice-nav" });
        this.posEl = nav.createSpan({ cls: "fh-exam-practice-pos" });
        window.addEventListener("keydown", this.onKey, true);

        const editor = view.editor as { blur?: () => void };
        editor.blur?.();
        this.showCurrent();
    }

    private async leaveAndMove(delta: number): Promise<void> {
        const next = this.index + delta;
        if (next < 0 || next >= this.slots.length) return;
        if (this.card && !(await this.card.prepareToLeave())) return;
        this.index = next;
        this.remember();
        this.showCurrent();
    }

    private showCurrent(): void {
        const slot = this.slots[this.index];
        if (!slot || !this.cardHost || !this.posEl || !this.sectionEl || !this.titleEl) return;
        this.posEl.textContent = `${this.index + 1} / ${this.slots.length}`;
        this.sectionEl.textContent = slot.section;
        this.sectionEl.toggleAttribute("hidden", slot.section === "");
        this.titleEl.textContent = slot.title;
        this.titleEl.toggleAttribute("hidden", slot.title === "");
        if (this.card) {
            this.removeChild(this.card);
            this.card = null;
        }
        this.cardHost.empty();
        const card = new ExamCardView(this.cardHost, this.plugin.app, slot.spec, this.notePath);
        this.addChild(card);
        this.card = card;
    }

    private onKey = (ev: KeyboardEvent): void => {
        if (!this.host?.isConnected) return;
        const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || view.file?.path !== this.path) return;
        const target = ev.target;
        if (target instanceof HTMLTextAreaElement) return;
        if (target instanceof HTMLInputElement && target.type !== "checkbox") return;
        if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
        if (ev.key === "ArrowUp") {
            ev.preventDefault();
            ev.stopPropagation();
            void this.leaveAndMove(-1);
        } else if (ev.key === "ArrowDown") {
            ev.preventDefault();
            ev.stopPropagation();
            void this.leaveAndMove(1);
        } else if (ev.key === "ArrowLeft") {
            ev.preventDefault();
            ev.stopPropagation();
            this.card?.stepHorizontal(-1);
        } else if (ev.key === "ArrowRight") {
            ev.preventDefault();
            ev.stopPropagation();
            this.card?.stepHorizontal(1);
        }
    };

    private rememberedIndex(path: string, slots: ExamSlot[]): number {
        const saved = this.progress[path];
        if (!saved) return 0;
        const bySpec = slots.findIndex((slot) => slot.spec.trim() === saved.spec.trim());
        if (bySpec >= 0) return bySpec;
        return Math.min(Math.max(saved.index, 0), slots.length - 1);
    }

    private remember(): void {
        const slot = this.slots[this.index];
        if (!this.path || !slot) return;
        const prev = this.progress[this.path];
        const spec = slot.spec.trim();
        if (prev && prev.spec === spec && prev.index === this.index) return;
        this.progress[this.path] = { spec, index: this.index };
        this.scheduleFlush();
    }

    private scheduleFlush(): void {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = window.setTimeout(() => {
            this.flushTimer = 0;
            this.flushProgress(false);
        }, 300);
    }

    private async loadProgress(): Promise<void> {
        try {
            const adapter = this.plugin.app.vault.adapter;
            if (!(await adapter.exists(this.progressPath))) return;
            const parsed = JSON.parse(await adapter.read(this.progressPath)) as unknown;
            if (!parsed || typeof parsed !== "object") return;
            this.progress = parsed as Record<string, { spec: string; index: number }>;
            this.savedJson = JSON.stringify(this.progress);
        } catch (err) {
            console.error("Obsidian_Editor: 读取做题进度失败", err);
        }
    }

    private flushProgress(sync: boolean): void {
        window.clearTimeout(this.flushTimer);
        this.flushTimer = 0;
        const json = JSON.stringify(this.progress);
        if (!this.progressPath || json === this.savedJson) return;
        if (sync && this.flushProgressSync(json)) return;
        void this.flushProgressAsync(json);
    }

    private flushProgressSync(json: string): boolean {
        try {
            const adapter = this.plugin.app.vault.adapter;
            if (!(adapter instanceof FileSystemAdapter)) return false;
            const req = nodeRequire();
            if (!req) return false;
            const fs = req("fs") as {
                existsSync: (p: string) => boolean;
                mkdirSync: (p: string, opt: { recursive: boolean }) => void;
                writeFileSync: (p: string, data: string, enc: string) => void;
            };
            const pathMod = req("path") as { dirname: (p: string) => string };
            const full = adapter.getFullPath(this.progressPath);
            const dir = pathMod.dirname(full);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(full, json, "utf8");
            this.savedJson = json;
            return true;
        } catch (err) {
            console.error("Obsidian_Editor: 写入做题进度失败", err);
            return false;
        }
    }

    private async flushProgressAsync(json: string): Promise<void> {
        try {
            if (json !== JSON.stringify(this.progress) || json === this.savedJson) return;
            const adapter = this.plugin.app.vault.adapter;
            const parent = this.progressPath.substring(0, this.progressPath.lastIndexOf("/"));
            if (parent && !(await adapter.exists(parent))) await adapter.mkdir(parent);
            await adapter.write(this.progressPath, json);
            if (json === JSON.stringify(this.progress)) this.savedJson = json;
        } catch (err) {
            console.error("Obsidian_Editor: 写入做题进度失败", err);
        }
    }

    private clear(): void {
        window.removeEventListener("keydown", this.onKey, true);
        if (this.card) {
            this.removeChild(this.card);
            this.card = null;
        }
        this.host?.remove();
        this.host = null;
        this.cardHost = null;
        this.editorEl?.removeAttribute("inert");
        this.editorEl = null;
        this.sourceView?.removeClass("fh-exam-practice-on");
        this.sourceView = null;
        this.path = "";
        this.slots = [];
    }
}

function nodeRequire(): ((id: string) => unknown) | null {
    const g = globalThis as { require?: (id: string) => unknown };
    if (typeof g.require === "function") return g.require.bind(g);
    const w = window as unknown as { require?: (id: string) => unknown };
    if (typeof w.require === "function") return w.require.bind(w);
    return null;
}
