import { Component, MarkdownRenderer, MarkdownRenderChild, Notice, Plugin, TFile, type MarkdownPostProcessorContext } from "obsidian";
import {
    examFilePath,
    isInlineExam,
    maskStem,
    parseExam,
    serializeExam,
    type ExamDoc,
    type ExamField,
    type ExamPiece,
} from "./exam-parse";

type Axis = "base" | "h" | "v";
type Panel = "answer" | "analysis" | "book";

const PANELS: { id: Panel; text: string }[] = [
    { id: "answer", text: "答案" },
    { id: "analysis", text: "解析" },
    { id: "book", text: "课本" },
];

/** 横向是左右箭头，纵向是上下箭头，跟按钮文字同色。 */
function paintAxisIcon(btn: HTMLButtonElement, kind: "h" | "v"): void {
    btn.textContent = "";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "fh-exam-axis-icon");
    svg.setAttribute("viewBox", "0 0 32 14");
    svg.setAttribute("aria-hidden", "true");
    const commands = kind === "h"
        ? ["M9.2 1.4 2.4 7 9.2 12.6", "M22.8 1.4 29.6 7 22.8 12.6"]
        : ["M1.6 9.2 8 2.6 14.4 9.2", "M17.6 4.8 24 11.4 30.4 4.8"];
    for (const d of commands) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.appendChild(path);
    }
    btn.appendChild(svg);
}

const EDIT_FIELDS: { id: ExamField; text: string }[] = [
    { id: "stem", text: "题目" },
    { id: "answer", text: "答案" },
    { id: "analysis", text: "解析" },
    { id: "book", text: "课本" },
];

export class ExamCardView extends MarkdownRenderChild {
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
    private editing = false;
    private saving = false;
    private storePath: string | null = null;
    private editHost!: HTMLElement;
    private areas = new Map<ExamField, HTMLTextAreaElement>();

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
            if (!isInlineExam(this.source)) this.storePath = examFilePath(this.sourcePath, this.source);
            window.addEventListener("fh-exam-saved", this.onExamSaved);
            this.register(() => window.removeEventListener("fh-exam-saved", this.onExamSaved));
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
        this.root.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        this.root.addEventListener("mousedown", (ev) => ev.stopPropagation());
        this.root.addEventListener("keydown", (ev) => ev.stopPropagation());
        const onBarClick = (ev: MouseEvent) => {
            const btn = (ev.target as HTMLElement).closest("button");
            if (!(btn instanceof HTMLButtonElement) || btn.disabled) return;
            ev.preventDefault();
            ev.stopPropagation();
            const act = btn.dataset.act;
            if (this.editing && (act === "answer" || act === "analysis" || act === "book")) return;
            if (act === "answer" || act === "analysis" || act === "book") {
                this.open[act] = !this.open[act];
                void this.paint();
                return;
            }
            if (act === "edit") {
                if (this.editing) void this.saveEdit();
                else this.startEdit();
                return;
            }
            if (act === "cancel") {
                void this.cancelEdit();
                return;
            }
            if (act === "h") this.step("h");
            else if (act === "v") this.step("v");
            else if (act === "base") this.step("base");
        };

        const axisBar = this.root.createDiv({ cls: "fh-exam-bar" });
        axisBar.addEventListener("click", onBarClick);
        this.buttons.set("base", axisBar.createEl("button", {
            text: "原题",
            attr: { type: "button", "data-act": "base", "data-kind": "axis", title: "回到这道题本身" },
        }));
        const hBtn = axisBar.createEl("button", {
            attr: {
                type: "button",
                "data-act": "h",
                "data-kind": "axis",
                "aria-label": "横向",
                title: "横向：同一难度，换条件或换成另一种算法",
            },
        });
        paintAxisIcon(hBtn, "h");
        this.buttons.set("h", hBtn);
        const vBtn = axisBar.createEl("button", {
            attr: {
                type: "button",
                "data-act": "v",
                "data-kind": "axis",
                "aria-label": "纵向",
                title: "纵向：还是这个知识点，难度加深",
            },
        });
        paintAxisIcon(vBtn, "v");
        this.buttons.set("v", vBtn);

        this.tagEl = this.root.createDiv({ cls: "fh-exam-tag" });
        this.stemEl = this.root.createDiv({ cls: "fh-exam-stem" });
        this.editHost = this.root.createDiv({ cls: "fh-exam-editor" });
        this.editHost.hidden = true;

        const actionBar = this.root.createDiv({ cls: "fh-exam-bar fh-exam-actions" });
        actionBar.addEventListener("click", onBarClick);
        for (const panel of PANELS) {
            this.buttons.set(panel.id, actionBar.createEl("button", {
                text: panel.text,
                attr: { type: "button", "data-act": panel.id, "data-kind": "reveal" },
            }));
        }
        actionBar.createSpan({ cls: "fh-exam-sep" });
        this.buttons.set("edit", actionBar.createEl("button", {
            text: "编辑",
            attr: { type: "button", "data-act": "edit", "data-kind": "tool", title: "改题目、答案、解析和课本，并写回隐藏文件" },
        }));
        this.buttons.set("cancel", actionBar.createEl("button", {
            text: "取消",
            attr: { type: "button", "data-act": "cancel", "data-kind": "tool", hidden: "hidden" },
        }));

        this.panelEls = {
            answer: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "answer" } }),
            analysis: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "analysis" } }),
            book: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "book" } }),
        };
    }

    private step(act: Axis): void {
        const doc = this.doc;
        if (!doc || this.saving) return;
        if (this.editing) this.captureEdit();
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
        if (this.editing) {
            this.fillEditors();
            this.syncButtons(doc, this.current());
            return;
        }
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
        if (!doc || this.dead || this.editing) return;
        const token = ++this.paintToken;
        const piece = this.current();
        this.stemEl.hidden = false;
        this.editHost.hidden = true;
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
        paintAxisIcon(hBtn, "h");
        paintAxisIcon(vBtn, "v");
        baseBtn.classList.toggle("is-on", this.axis === "base");
        hBtn.classList.toggle("is-on", this.axis === "h");
        vBtn.classList.toggle("is-on", this.axis === "v");
        baseBtn.setAttribute("aria-pressed", this.axis === "base" ? "true" : "false");
        hBtn.setAttribute("aria-pressed", this.axis === "h" ? "true" : "false");
        vBtn.setAttribute("aria-pressed", this.axis === "v" ? "true" : "false");
        for (const panel of PANELS) {
            const btn = this.buttons.get(panel.id)!;
            const has = !!piece[panel.id].trim();
            btn.disabled = this.editing || !has;
            btn.classList.toggle("is-on", !this.editing && has && this.open[panel.id]);
            btn.setAttribute("aria-expanded", !this.editing && has && this.open[panel.id] ? "true" : "false");
        }
        const editBtn = this.buttons.get("edit")!;
        const cancelBtn = this.buttons.get("cancel")!;
        editBtn.textContent = this.saving ? "保存中" : this.editing ? "保存" : "编辑";
        editBtn.disabled = this.saving;
        editBtn.classList.toggle("is-on", this.editing);
        cancelBtn.hidden = !this.editing || this.saving;
        hBtn.disabled = doc.horizontal.length === 0 || this.saving;
        vBtn.disabled = doc.vertical.length === 0 || this.saving;
        baseBtn.disabled = this.saving;
    }

    private startEdit(): void {
        if (!this.doc || this.saving) return;
        this.editing = true;
        this.stemEl.hidden = true;
        for (const panel of PANELS) this.panelEls[panel.id].hidden = true;
        this.editHost.hidden = false;
        this.fillEditors();
        this.syncButtons(this.doc, this.current());
        this.areas.get("stem")?.focus();
    }

    private fillEditors(): void {
        const piece = this.current();
        this.editHost.empty();
        this.areas.clear();
        for (const field of EDIT_FIELDS) {
            const label = this.editHost.createEl("label", { text: field.text });
            const area = this.editHost.createEl("textarea", {
                attr: { "data-field": field.id, rows: field.id === "stem" ? "10" : "5" },
            });
            area.value = piece[field.id];
            label.appendChild(area);
            this.areas.set(field.id, area);
        }
    }

    private captureEdit(): void {
        const piece = this.current();
        for (const field of EDIT_FIELDS) {
            const area = this.areas.get(field.id);
            if (area) piece[field.id] = area.value.replace(/\s+$/, "");
        }
    }

    private async cancelEdit(): Promise<void> {
        if (!this.storePath && isInlineExam(this.source)) {
            this.doc = parseExam(this.source);
        } else if (this.storePath) {
            try {
                this.doc = parseExam(await this.readStore());
            } catch (err) {
                new Notice(err instanceof Error ? err.message : "题目没有重新读出来");
                return;
            }
        }
        this.editing = false;
        this.editHost.hidden = true;
        this.editHost.empty();
        this.areas.clear();
        await this.paint();
    }

    /** 换题或退出做题模式前，把正在编辑的内容写回去。失败时留在编辑状态。 */
    async prepareToLeave(): Promise<boolean> {
        if (!this.editing) return true;
        await this.saveEdit();
        return !this.editing;
    }

    private async saveEdit(): Promise<void> {
        const doc = this.doc;
        if (!doc || this.saving) return;
        this.captureEdit();
        this.saving = true;
        this.syncButtons(doc, this.current());
        try {
            const text = serializeExam(doc);
            if (this.storePath) await this.writeStore(text);
            else await this.writeInline(text);
            this.editing = false;
            this.editHost.hidden = true;
            this.editHost.empty();
            this.areas.clear();
        } catch (err) {
            new Notice(err instanceof Error ? err.message : "没有写回去");
        } finally {
            this.saving = false;
        }
        await this.paint();
    }

    private async readStore(): Promise<string> {
        const path = this.storePath;
        if (!path) throw new Error("这道题没有单独的文件");
        const file = this.app.vault.getAbstractFileByPath(path);
        if (file instanceof TFile) return this.app.vault.read(file);
        if (!(await this.app.vault.adapter.exists(path))) throw new Error(`找不到 ${path}`);
        return this.app.vault.adapter.read(path);
    }

    private async writeStore(text: string): Promise<void> {
        const path = this.storePath;
        if (!path) throw new Error("这道题没有单独的文件");
        const file = this.app.vault.getAbstractFileByPath(path);
        if (file instanceof TFile) await this.app.vault.modify(file, text);
        else await this.app.vault.adapter.write(path, text);
        window.dispatchEvent(new CustomEvent("fh-exam-saved", { detail: path }));
    }

    private onExamSaved = (ev: Event): void => {
        const detail = (ev as CustomEvent<string>).detail;
        if (detail !== this.storePath || this.editing || this.saving || this.dead) return;
        void this.reloadFromDisk();
    };

    private async reloadFromDisk(): Promise<void> {
        if (!this.storePath || this.editing || this.saving || this.dead) return;
        this.doc = parseExam(await this.readStore());
        await this.paint();
    }

    private async writeInline(text: string): Promise<void> {
        const file = this.app.vault.getAbstractFileByPath(this.sourcePath);
        if (!(file instanceof TFile)) throw new Error("找不到这道题所在的笔记");
        const note = await this.app.vault.read(file);
        const body = this.source.replace(/\s+$/, "");
        const pattern = new RegExp("```exam\\r?\\n" + escapeRegExp(body) + "\\r?\\n```");
        if (!pattern.test(note)) throw new Error("笔记里的题目代码块已经变了，没有写回去");
        const next = text.replace(/\s+$/, "");
        await this.app.vault.modify(file, note.replace(pattern, "```exam\n" + next + "\n```"));
        this.source = next;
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

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function registerExamCards(plugin: Plugin): void {
    plugin.registerMarkdownCodeBlockProcessor("exam", (source, el, ctx: MarkdownPostProcessorContext) => {
        ctx.addChild(new ExamCardView(el, plugin.app, source, ctx.sourcePath));
    });
}
