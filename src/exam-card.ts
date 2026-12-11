import { Component, MarkdownRenderer, MarkdownRenderChild, Plugin, type MarkdownPostProcessorContext } from "obsidian";
import {
    examFilePath,
    isInlineExam,
    maskStem,
    parseExam,
    type ExamDoc,
    type ExamPiece,
} from "./exam-parse";

type Axis = "base" | "h" | "v";
type Panel = "answer" | "analysis" | "book";

const PANELS: { id: Panel; text: string }[] = [
    { id: "answer", text: "答案" },
    { id: "analysis", text: "解析" },
    { id: "book", text: "课本" },
];

class ExamCardView extends MarkdownRenderChild {
    private doc: ExamDoc | null = null;
    private axis: Axis = "base";
    private index = 0;
    private open: Record<Panel, boolean> = { answer: false, analysis: false, book: false };
    private dead = false;
    private paintToken = 0;
    private parts = new Map<HTMLElement, Component>();
    private root!: HTMLElement;
    private tagEl!: HTMLElement;
    private stemEl!: HTMLElement;
    private panelEls!: Record<Panel, HTMLElement>;
    private buttons = new Map<string, HTMLButtonElement>();

    constructor(
        containerEl: HTMLElement,
        private app: Plugin["app"],
        private source: string,
        private sourcePath: string
    ) {
        super(containerEl);
    }

    onload(): void {
        void this.mount();
    }

    onunload(): void {
        this.dead = true;
    }

    private async mount(): Promise<void> {
        this.root = this.containerEl.createDiv({ cls: "fh-exam" });
        try {
            const text = await this.loadText();
            if (this.dead) return;
            this.doc = parseExam(text);
        } catch (err) {
            this.showError(err instanceof Error ? err.message : "题目没有读出来");
            return;
        }
        if (!this.doc.base.stem && !this.doc.base.answer) {
            this.showError("这道题还没有题干。隐藏目录里的文件需要用 @stem、@answer、@analysis、@book 分段。");
            return;
        }
        this.build();
        await this.paint();
    }

    private async loadText(): Promise<string> {
        if (isInlineExam(this.source)) return this.source;
        const path = examFilePath(this.sourcePath, this.source);
        const adapter = this.app.vault.adapter;
        if (!(await adapter.exists(path))) {
            throw new Error(`找不到 ${path}`);
        }
        return adapter.read(path);
    }

    private showError(message: string): void {
        this.root.createEl("p", { cls: "fh-exam-error", text: message });
    }

    private build(): void {
        const bar = this.root.createDiv({ cls: "fh-exam-bar" });
        bar.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        bar.addEventListener("mousedown", (ev) => ev.stopPropagation());
        bar.addEventListener("click", (ev) => {
            const btn = (ev.target as HTMLElement).closest("button");
            if (!(btn instanceof HTMLButtonElement) || btn.disabled) return;
            ev.preventDefault();
            ev.stopPropagation();
            const act = btn.dataset.act;
            if (act === "answer" || act === "analysis" || act === "book") {
                this.open[act] = !this.open[act];
                void this.paint();
                return;
            }
            if (act === "h") this.step("h");
            else if (act === "v") this.step("v");
            else if (act === "base") this.step("base");
        });

        this.buttons.set("base", bar.createEl("button", {
            text: "原题",
            attr: { type: "button", "data-act": "base", "data-kind": "axis", title: "回到这道题本身" },
        }));
        this.buttons.set("h", bar.createEl("button", {
            text: "横向",
            attr: { type: "button", "data-act": "h", "data-kind": "axis", title: "同一难度：换条件，或换成另一种算法" },
        }));
        this.buttons.set("v", bar.createEl("button", {
            text: "纵向",
            attr: { type: "button", "data-act": "v", "data-kind": "axis", title: "还是这个知识点，难度加深" },
        }));
        bar.createSpan({ cls: "fh-exam-sep" });
        for (const panel of PANELS) {
            this.buttons.set(panel.id, bar.createEl("button", {
                text: panel.text,
                attr: { type: "button", "data-act": panel.id, "data-kind": "reveal" },
            }));
        }

        this.tagEl = this.root.createDiv({ cls: "fh-exam-tag" });
        this.stemEl = this.root.createDiv({ cls: "fh-exam-stem" });
        this.panelEls = {
            answer: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "answer" } }),
            analysis: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "analysis" } }),
            book: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "book" } }),
        };
    }

    private step(act: Axis): void {
        const doc = this.doc;
        if (!doc) return;
        if (act === "base") {
            this.axis = "base";
            this.index = 0;
        } else if (act === "h") {
            if (!doc.horizontal.length) return;
            if (this.axis !== "h") {
                this.axis = "h";
                this.index = 0;
            } else if (this.index + 1 < doc.horizontal.length) {
                this.index += 1;
            } else {
                this.axis = "base";
                this.index = 0;
            }
        } else if (!doc.vertical.length) {
            return;
        } else if (this.axis !== "v") {
            this.axis = "v";
            this.index = 0;
        } else if (this.index + 1 < doc.vertical.length) {
            this.index += 1;
        } else {
            this.axis = "base";
            this.index = 0;
        }
        this.open = { answer: false, analysis: false, book: false };
        void this.paint();
    }

    private current(): ExamPiece {
        const doc = this.doc!;
        if (this.axis === "h") return doc.horizontal[this.index];
        if (this.axis === "v") return doc.vertical[this.index];
        return doc.base;
    }

    private async paint(): Promise<void> {
        const doc = this.doc;
        if (!doc || this.dead) return;
        const token = ++this.paintToken;
        const piece = this.current();
        this.syncButtons(doc, piece);
        const total = this.axis === "h" ? doc.horizontal.length : this.axis === "v" ? doc.vertical.length : 0;
        const tag = this.axis === "base"
            ? ""
            : `${this.axis === "h" ? "横向" : "纵向"} ${this.index + 1}/${total}${piece.label ? " · " + piece.label : ""}`;
        this.tagEl.textContent = tag;
        this.tagEl.toggleAttribute("hidden", tag === "");
        await this.fill(this.stemEl, maskStem(piece.stem) || "（这道变式还没有题干）", token);
        if (token !== this.paintToken || this.dead) return;
        for (const panel of PANELS) {
            const el = this.panelEls[panel.id];
            const text = piece[panel.id];
            const show = this.open[panel.id] && !!text.trim();
            el.toggleAttribute("hidden", !show);
            if (show) {
                await this.fill(el, text, token);
            } else {
                this.dropPart(el);
                el.empty();
            }
            if (token !== this.paintToken || this.dead) return;
        }
    }

    private syncButtons(doc: ExamDoc, piece: ExamPiece): void {
        const hBtn = this.buttons.get("h")!;
        const vBtn = this.buttons.get("v")!;
        const baseBtn = this.buttons.get("base")!;
        hBtn.disabled = doc.horizontal.length === 0;
        vBtn.disabled = doc.vertical.length === 0;
        hBtn.textContent = "横向";
        vBtn.textContent = "纵向";
        baseBtn.classList.toggle("is-on", this.axis === "base");
        hBtn.classList.toggle("is-on", this.axis === "h");
        vBtn.classList.toggle("is-on", this.axis === "v");
        baseBtn.setAttribute("aria-pressed", this.axis === "base" ? "true" : "false");
        hBtn.setAttribute("aria-pressed", this.axis === "h" ? "true" : "false");
        vBtn.setAttribute("aria-pressed", this.axis === "v" ? "true" : "false");
        for (const panel of PANELS) {
            const btn = this.buttons.get(panel.id)!;
            const has = !!piece[panel.id].trim();
            btn.disabled = !has;
            btn.classList.toggle("is-on", has && this.open[panel.id]);
            btn.setAttribute("aria-expanded", has && this.open[panel.id] ? "true" : "false");
        }
    }

    private dropPart(el: HTMLElement): void {
        const prev = this.parts.get(el);
        if (!prev) return;
        this.parts.delete(el);
        prev.unload();
    }

    private async fill(el: HTMLElement, markdown: string, token: number): Promise<void> {
        const holder = document.createElement("div");
        const part = new Component();
        this.addChild(part);
        await MarkdownRenderer.renderMarkdown(markdown, holder, this.sourcePath, part);
        if (token !== this.paintToken || this.dead) {
            part.unload();
            return;
        }
        this.dropPart(el);
        this.parts.set(el, part);
        el.replaceChildren(...Array.from(holder.childNodes));
    }
}

export function registerExamCards(plugin: Plugin): void {
    plugin.registerMarkdownCodeBlockProcessor("exam", (source, el, ctx: MarkdownPostProcessorContext) => {
        ctx.addChild(new ExamCardView(el, plugin.app, source, ctx.sourcePath));
    });
}
