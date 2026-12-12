import { Component, MarkdownView, TFile } from "obsidian";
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
    private memory = new Map<string, number>();

    constructor(private plugin: FormatHotkeysPlugin) {
        super();
    }

    onload(): void {
        this.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.sync()));
        this.registerEvent(this.plugin.app.workspace.on("layout-change", () => this.sync()));
        this.plugin.app.workspace.onLayoutReady(() => this.sync());
    }

    onunload(): void {
        this.clear();
    }

    sync(): void {
        void this.render();
    }

    private async render(): Promise<void> {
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
        const remembered = this.memory.get(file.path) ?? 0;
        this.index = Math.min(Math.max(remembered, 0), slots.length - 1);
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
        this.memory.set(this.path, next);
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
