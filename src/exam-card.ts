import { Component, MarkdownRenderer, MarkdownRenderChild, normalizePath, Notice, Plugin, TFile, type MarkdownPostProcessorContext } from "obsidian";
import {
    examFilePath,
    isInlineExam,
    parseExam,
    setStemChoice,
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

const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|bmp|svg)$/i;
const IMAGE_TOKEN = /!\[\[([^\]\n]+)\]\]|!\[([^\]]*)\]\(([^)\n]+)\)/g;

/** `![[图.jpg|520]]` 里取出路径和宽度。不是图片的嵌入保持原样。 */
function wikiImageTarget(inner: string): { path: string; width?: string } | null {
    const pipe = inner.indexOf("|");
    const path = (pipe >= 0 ? inner.slice(0, pipe) : inner).split("#")[0].trim();
    if (!IMAGE_EXT.test(path.split("?")[0])) return null;
    const alias = pipe >= 0 ? inner.slice(pipe + 1).trim() : "";
    const width = alias.match(/^(\d+)(?:x\d+)?$/)?.[1];
    return { path, width };
}

function replaceImageMarkers(root: HTMLElement, images: Map<string, { src: string; width?: string }>): void {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
        nodes.push(current as Text);
        current = walker.nextNode();
    }
    for (const text of nodes) {
        const value = text.nodeValue ?? "";
        if (!value.includes("⟦fhimg:")) continue;
        const frag = document.createDocumentFragment();
        const re = /⟦fhimg:(\d+)⟧/g;
        let last = 0;
        let matched = false;
        let found = re.exec(value);
        while (found) {
            matched = true;
            if (found.index > last) frag.append(value.slice(last, found.index));
            const info = images.get(found[1]);
            if (info) {
                const img = document.createElement("img");
                img.src = info.src;
                img.alt = "";
                if (info.width) img.style.width = `${info.width}px`;
                frag.append(img);
            }
            last = found.index + found[0].length;
            found = re.exec(value);
        }
        if (!matched) continue;
        if (last < value.length) frag.append(value.slice(last));
        text.parentNode?.replaceChild(frag, text);
    }
}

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
    private saving = false;
    private storePath: string | null = null;
    private liveField: ExamField | null = null;
    private liveHost: HTMLElement | null = null;
    private saveTimer = 0;
    private skipReload = false;
    private savedText = "";
    private saveQueue: Promise<void> = Promise.resolve();
    private toolsBtn!: HTMLButtonElement;
    private static toolsHidden = false;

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
        window.clearTimeout(this.saveTimer);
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
            this.savedText = serializeExam(this.doc);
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
            if (act === "answer" || act === "analysis" || act === "book") {
                void this.togglePanel(act);
                return;
            }
            if (act === "tools") {
                ExamCardView.toolsHidden = !ExamCardView.toolsHidden;
                window.dispatchEvent(new CustomEvent("fh-exam-tools"));
                return;
            }
            if (act === "h") this.stepHorizontal(1);
            else if (act === "base") this.step("base");
        };
        window.addEventListener("fh-exam-tools", this.onTools);
        this.register(() => window.removeEventListener("fh-exam-tools", this.onTools));

        const axisBar = this.root.createDiv({ cls: "fh-exam-bar" });
        axisBar.addEventListener("click", onBarClick);
        this.toolsBtn = axisBar.createEl("button", {
            attr: {
                type: "button",
                "data-act": "tools",
                "data-kind": "tool",
                title: "隐藏原题、横向、答案、解析、课本",
            },
        });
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

        this.tagEl = this.root.createDiv({ cls: "fh-exam-tag" });
        this.stemEl = this.root.createDiv({ cls: "fh-exam-stem" });
        this.stemEl.addEventListener("click", (ev) => {
            if (this.pickChoice(ev)) return;
            this.onSurfaceClick(ev, "stem");
        });

        const actionBar = this.root.createDiv({ cls: "fh-exam-bar fh-exam-actions" });
        actionBar.addEventListener("click", onBarClick);
        for (const panel of PANELS) {
            this.buttons.set(panel.id, actionBar.createEl("button", {
                text: panel.text,
                attr: { type: "button", "data-act": panel.id, "data-kind": "reveal" },
            }));
        }

        this.panelEls = {
            answer: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "answer" } }),
            analysis: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "analysis" } }),
            book: this.root.createDiv({ cls: "fh-exam-panel", attr: { "data-panel": "book" } }),
        };
        for (const panel of PANELS) {
            this.panelEls[panel.id].addEventListener("click", (ev) => this.onSurfaceClick(ev, panel.id));
        }
        this.applyTools();
    }

    private onTools = (): void => {
        this.applyTools();
    };

    private applyTools(): void {
        const hidden = ExamCardView.toolsHidden;
        this.root.classList.toggle("is-tools-hidden", hidden);
        this.toolsBtn.textContent = hidden ? "显示" : "隐藏";
        this.toolsBtn.title = hidden ? "显示功能按钮" : "隐藏功能按钮";
        this.toolsBtn.setAttribute("aria-pressed", hidden ? "true" : "false");
    }

    private step(act: "base"): void {
        const doc = this.doc;
        if (!doc || this.saving) return;
        const dirty = this.finishLiveSync();
        if (act === "base") {
            this.axis = "base";
            this.index = 0;
        }
        this.open = { answer: false, analysis: false, book: false };
        if (dirty) void this.persistCaptured();
        void this.paint();
    }

    /** 左键往前一道横向，右键往后一道；尽头绕回原题。 */
    stepHorizontal(dir: 1 | -1): void {
        const doc = this.doc;
        if (!doc || this.saving || !doc.horizontal.length) return;
        const dirty = this.finishLiveSync();
        if (dir > 0) {
            if (this.axis !== "h") {
                this.axis = "h";
                this.index = 0;
            } else if (this.index + 1 < doc.horizontal.length) {
                this.index += 1;
            } else {
                this.axis = "base";
                this.index = 0;
            }
        } else if (this.axis !== "h") {
            this.axis = "h";
            this.index = doc.horizontal.length - 1;
        } else if (this.index > 0) {
            this.index -= 1;
        } else {
            this.axis = "base";
            this.index = 0;
        }
        this.open = { answer: false, analysis: false, book: false };
        if (dirty) void this.persistCaptured();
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
        this.stemEl.hidden = false;
        this.syncButtons(doc, piece);
        const total = this.axis === "h" ? doc.horizontal.length : 0;
        const tag = this.axis === "h"
            ? `横向 ${this.index + 1}/${total}${piece.label ? " · " + piece.label : ""}`
            : "";
        this.tagEl.textContent = tag;
        this.tagEl.toggleAttribute("hidden", tag === "");
        if (this.liveField !== "stem") {
            await this.fill(this.stemEl, piece.stem || "（这道变式还没有题干）", token);
            if (token !== this.paintToken || this.dead) return;
        }
        for (const panel of PANELS) {
            const el = this.panelEls[panel.id];
            if (this.liveField === panel.id) {
                el.hidden = false;
                continue;
            }
            const show = this.open[panel.id];
            el.toggleAttribute("hidden", !show);
            if (show) {
                await this.fill(el, piece[panel.id], token);
            } else {
                this.dropPart(el);
                el.empty();
            }
            if (token !== this.paintToken || this.dead) return;
        }
    }

    private syncButtons(doc: ExamDoc, piece: ExamPiece): void {
        const hBtn = this.buttons.get("h")!;
        const baseBtn = this.buttons.get("base")!;
        hBtn.disabled = doc.horizontal.length === 0 || this.saving;
        baseBtn.disabled = this.saving;
        paintAxisIcon(hBtn, "h");
        baseBtn.classList.toggle("is-on", this.axis === "base");
        hBtn.classList.toggle("is-on", this.axis === "h");
        baseBtn.setAttribute("aria-pressed", this.axis === "base" ? "true" : "false");
        hBtn.setAttribute("aria-pressed", this.axis === "h" ? "true" : "false");
        for (const panel of PANELS) {
            const btn = this.buttons.get(panel.id)!;
            const has = !!piece[panel.id].trim();
            btn.classList.toggle("is-on", this.open[panel.id]);
            btn.classList.toggle("is-empty", !has);
            btn.setAttribute("aria-expanded", this.open[panel.id] ? "true" : "false");
        }
    }

    /** 单项选择：点某一项就勾上它，并清掉同一组里的其他勾，写回这道题。 */
    private pickChoice(ev: MouseEvent): boolean {
        if (this.liveField === "stem" || !this.doc) return false;
        const target = ev.target;
        if (!(target instanceof Element)) return false;
        const item = target.closest(".task-list-item");
        if (!(item instanceof HTMLElement) || !this.stemEl.contains(item)) return false;
        const box = item.querySelector("input[type='checkbox']");
        if (!(box instanceof HTMLInputElement)) return false;
        const clickedBox = target instanceof HTMLInputElement || !!target.closest("input[type='checkbox']");
        const selected = window.getSelection();
        if (!clickedBox && selected && !selected.isCollapsed) return false;
        const items = Array.from(this.stemEl.querySelectorAll(".task-list-item"));
        const optionIndex = items.indexOf(item);
        if (optionIndex < 0) return false;
        const turnOn = clickedBox ? box.checked : !box.checked;
        ev.preventDefault();
        ev.stopPropagation();
        const piece = this.current();
        piece.stem = setStemChoice(piece.stem, optionIndex, turnOn);
        void this.persistCaptured();
        const list = item.parentElement;
        window.setTimeout(() => {
            if (!list?.isConnected) return;
            for (const el of Array.from(list.querySelectorAll(":scope > .task-list-item"))) {
                if (!(el instanceof HTMLElement)) continue;
                const on = el === item && turnOn;
                el.classList.toggle("is-checked", on);
                el.setAttribute("data-task", on ? "x" : " ");
                const input = el.querySelector("input[type='checkbox']");
                if (input instanceof HTMLInputElement) input.checked = on;
            }
        }, 0);
        return true;
    }

    private onSurfaceClick(ev: MouseEvent, field: ExamField): void {
        if (this.liveField === field) return;
        const target = ev.target;
        if (!(target instanceof Element) || target.closest("a, button, textarea, img")) return;
        const selected = window.getSelection();
        if (selected && !selected.isCollapsed) return;
        ev.preventDefault();
        void this.beginLive(field);
    }

    private async togglePanel(panel: Panel): Promise<void> {
        if (!this.doc) return;
        if (this.open[panel]) {
            const dirty = this.liveField === panel && this.finishLiveSync();
            this.open[panel] = false;
            if (dirty) void this.persistCaptured();
            await this.paint();
            return;
        }
        this.open[panel] = true;
        await this.beginLive(panel);
    }

    private async beginLive(field: ExamField): Promise<void> {
        if (!this.doc || this.liveField === field) return;
        if (this.liveField) {
            this.finishLiveSync();
            await this.persistCaptured();
            await this.paint();
        }
        const el = field === "stem" ? this.stemEl : this.panelEls[field];
        if (field !== "stem") {
            this.open[field] = true;
            el.hidden = false;
        }
        this.liveField = field;
        this.mountLive(el, this.current()[field]);
        this.syncButtons(this.doc, this.current());
        window.setTimeout(() => {
            if (this.liveField === field) el.querySelector("textarea")?.focus();
        }, 0);
    }

    /** 把正在改的文字收进题目，并退出直接编辑。返回有没有改过。 */
    private finishLiveSync(): boolean {
        if (!this.liveField || !this.doc) return false;
        window.clearTimeout(this.saveTimer);
        this.current()[this.liveField] = this.readLive();
        this.liveField = null;
        this.liveHost = null;
        return true;
    }

    private mountLive(el: HTMLElement, markdown: string): void {
        this.dropPart(el);
        el.empty();
        el.hidden = false;
        this.liveHost = el;
        const sources = this.imageSources(markdown);
        const segs = segmentField(markdown, (target) => {
            const file = this.findImage(target, sources);
            return file ? this.app.vault.getResourcePath(file) : null;
        });
        for (const seg of segs) {
            if (seg.kind === "image") {
                const img = el.createEl("img");
                img.alt = "";
                img.src = seg.src;
                img.dataset.token = seg.token;
                if (seg.width) img.style.width = `${seg.width}px`;
                continue;
            }
            const area = el.createEl("textarea", { cls: "fh-exam-live" });
            area.value = seg.text;
            area.rows = Math.max(1, seg.text.split("\n").length);
            const fit = (): void => {
                area.style.height = "auto";
                area.style.height = `${area.scrollHeight}px`;
            };
            fit();
            area.addEventListener("input", () => {
                fit();
                this.queueSave();
            });
            area.addEventListener("blur", () => {
                window.setTimeout(() => this.refreshLiveImages(), 0);
            });
        }
    }

    private readLive(): string {
        const host = this.liveHost;
        if (!host) return "";
        let out = "";
        for (const child of Array.from(host.children)) {
            if (child instanceof HTMLTextAreaElement) out += child.value;
            else if (child instanceof HTMLImageElement) out += child.dataset.token ?? "";
        }
        return out.replace(/\s+$/, "");
    }

    private queueSave(): void {
        window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => {
            if (!this.liveField || !this.doc) return;
            this.current()[this.liveField] = this.readLive();
            void this.persistCaptured();
        }, 500);
    }

    /** 点到外面就存盘，并回到排好的正文，图片留在原来的位置。 */
    private refreshLiveImages(): void {
        if (!this.liveField || !this.liveHost || !this.doc) return;
        if (this.liveHost.contains(document.activeElement)) return;
        window.clearTimeout(this.saveTimer);
        this.current()[this.liveField] = this.readLive();
        this.liveField = null;
        this.liveHost = null;
        void this.persistCaptured();
        void this.paint();
    }

    /** 换题或退出做题模式前，把正在改的内容写回去。 */
    async prepareToLeave(): Promise<boolean> {
        window.clearTimeout(this.saveTimer);
        const dirty = this.finishLiveSync();
        if (dirty) await this.persistCaptured();
        else await this.saveQueue;
        return true;
    }

    private persistCaptured(): Promise<void> {
        const doc = this.doc;
        if (!doc || this.dead) return Promise.resolve();
        const text = serializeExam(doc);
        if (text === this.savedText) return this.saveQueue;
        this.saveQueue = this.saveQueue.then(async () => {
            if (this.dead) return;
            this.saving = true;
            this.skipReload = true;
            try {
                if (this.storePath) await this.writeStore(text);
                else await this.writeInline(text);
                this.savedText = text;
            } catch (err) {
                this.skipReload = false;
                new Notice(err instanceof Error ? err.message : "没有写回去");
            } finally {
                this.saving = false;
            }
        });
        return this.saveQueue;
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
        if (detail !== this.storePath || this.dead) return;
        if (this.skipReload) {
            this.skipReload = false;
            return;
        }
        if (this.liveField || this.saving) return;
        void this.reloadFromDisk();
    };

    private async reloadFromDisk(): Promise<void> {
        if (!this.storePath || this.liveField || this.saving || this.dead) return;
        this.doc = parseExam(await this.readStore());
        this.savedText = serializeExam(this.doc);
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

    private imageSources(markdown: string): string[] {
        const paths: string[] = [];
        const add = (path: string | null | undefined): void => {
            if (path && !paths.includes(path)) paths.push(path);
        };
        add(this.sourcePath);
        if (this.storePath && this.app.vault.getAbstractFileByPath(this.storePath)) add(this.storePath);
        const links = markdown.matchAll(/(?<!!)\[\[([^\]|#\n]+)/g);
        for (const link of links) {
            for (const base of paths.slice()) {
                const dest = this.app.metadataCache.getFirstLinkpathDest(link[1].trim(), base);
                if (dest) add(dest.path);
            }
        }
        return paths;
    }

    /** 先按当前笔记和课本链接解析，找不到再按文件名在整个库里找。 */
    private findImage(link: string, sources: string[]): TFile | null {
        const raw = link.trim().replace(/^<|>$/g, "").split("?")[0].split("#")[0];
        if (!raw || /^https?:\/\//i.test(raw) || !IMAGE_EXT.test(raw)) return null;
        for (const source of sources) {
            const dest = this.app.metadataCache.getFirstLinkpathDest(raw, source);
            if (dest && IMAGE_EXT.test(dest.name)) return dest;
            const slash = source.lastIndexOf("/");
            const dir = slash >= 0 ? source.slice(0, slash + 1) : "";
            const file = this.app.vault.getAbstractFileByPath(normalizePath(dir + raw.replace(/^\.\//, "")));
            if (file instanceof TFile && IMAGE_EXT.test(file.name)) return file;
        }
        const base = raw.split("/").pop() || raw;
        const hits = this.app.vault.getFiles().filter((file) => file.name === base);
        if (!hits.length) return null;
        if (hits.length === 1) return hits[0];
        const dirs = sources.map((source) => source.slice(0, Math.max(source.lastIndexOf("/"), 0)));
        hits.sort((a, b) => imageRank(a, dirs) - imageRank(b, dirs) || a.path.length - b.path.length);
        return hits[0];
    }

    private async fill(el: HTMLElement, markdown: string, token: number): Promise<void> {
        const sources = this.imageSources(markdown);
        const images = new Map<string, { src: string; width?: string }>();
        let n = 0;
        IMAGE_TOKEN.lastIndex = 0;
        const text = markdown.replace(IMAGE_TOKEN, (full, wikiInner: string | undefined, _alt: string | undefined, url: string | undefined) => {
            const spec = wikiInner
                ? wikiImageTarget(wikiInner)
                : url && IMAGE_EXT.test(url.split("?")[0].split("#")[0])
                    ? { path: url.trim(), width: undefined }
                    : null;
            if (!spec || /^https?:\/\//i.test(spec.path)) return full;
            const file = this.findImage(spec.path, sources);
            if (!file) return full;
            const id = String(n++);
            images.set(id, { src: this.app.vault.getResourcePath(file), width: spec.width });
            return `⟦fhimg:${id}⟧`;
        });
        this.dropPart(el);
        el.empty();
        const part = new Component();
        this.addChild(part);
        await MarkdownRenderer.renderMarkdown(text, el, this.sourcePath, part);
        if (token !== this.paintToken || this.dead) {
            part.unload();
            return;
        }
        replaceImageMarkers(el, images);
        for (const input of Array.from(el.querySelectorAll("input.task-list-item-checkbox"))) {
            if (input instanceof HTMLInputElement) input.disabled = false;
        }
        this.parts.set(el, part);
    }
}

type FieldSeg =
    | { kind: "text"; text: string }
    | { kind: "image"; token: string; src: string; width?: string };

function segmentField(markdown: string, resolve: (path: string) => string | null): FieldSeg[] {
    const out: FieldSeg[] = [];
    const re = new RegExp(IMAGE_TOKEN.source, "g");
    let last = 0;
    let found = re.exec(markdown);
    while (found) {
        const start = found.index;
        if (start > last) out.push({ kind: "text", text: markdown.slice(last, start) });
        const token = found[0];
        const spec = found[1]
            ? wikiImageTarget(found[1])
            : found[3] && IMAGE_EXT.test(found[3].split("?")[0].split("#")[0])
                ? { path: found[3].trim(), width: undefined as string | undefined }
                : null;
        const src = spec && !/^https?:\/\//i.test(spec.path) ? resolve(spec.path) : null;
        if (src && spec) out.push({ kind: "image", token, src, width: spec.width });
        else out.push({ kind: "text", text: token });
        last = start + token.length;
        found = re.exec(markdown);
    }
    if (last < markdown.length || out.length === 0) out.push({ kind: "text", text: markdown.slice(last) });
    if (out[0]?.kind === "image") out.unshift({ kind: "text", text: "" });
    if (out[out.length - 1]?.kind === "image") out.push({ kind: "text", text: "" });
    return out;
}

function imageRank(file: TFile, dirs: string[]): number {
    for (const dir of dirs) {
        if (!dir) continue;
        if (file.path.startsWith(dir + "/images/") || file.path.startsWith(dir + "/")) return 0;
    }
    if (file.path.includes("/images/")) return 1;
    return 2;
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function registerExamCards(plugin: Plugin): void {
    plugin.registerMarkdownCodeBlockProcessor("exam", (source, el, ctx: MarkdownPostProcessorContext) => {
        ctx.addChild(new ExamCardView(el, plugin.app, source, ctx.sourcePath));
    });
}
