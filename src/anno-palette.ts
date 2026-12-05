import { Menu, Notice } from "obsidian";

export interface AnnoPaletteColor {
    id: string;
    name: string;
    /** #rrggbb */
    hex: string;
}

export const DEFAULT_ANNO_PALETTE: AnnoPaletteColor[] = [
    { id: "yellow", name: "黄色", hex: "#ffd000" },
    { id: "green", name: "绿色", hex: "#48bb78" },
    { id: "blue", name: "蓝色", hex: "#589cf6" },
    { id: "pink", name: "粉色", hex: "#ec78a8" },
    { id: "orange", name: "橙色", hex: "#f2994a" },
];

const ID_RE = /^[a-z][a-z0-9]{0,15}$/;
const HEX_RE = /^#[0-9a-f]{6}$/;
const MAX_COLORS = 24;
const EXTRA_HEX = ["#c084fc", "#38bdf8", "#f472b6", "#facc15", "#fb7185", "#a3e635", "#94a3b8"];

export function cloneAnnoPalette(palette: AnnoPaletteColor[]): AnnoPaletteColor[] {
    return palette.map((item) => ({ id: item.id, name: item.name, hex: item.hex }));
}

export function normalizeAnnoPalette(raw: unknown): AnnoPaletteColor[] {
    if (!Array.isArray(raw)) {
        return cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
    }
    const out: AnnoPaletteColor[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
        if (!item || typeof item !== "object") {
            continue;
        }
        const rec = item as Record<string, unknown>;
        const id = typeof rec.id === "string" ? rec.id.trim().toLowerCase() : "";
        const hex = typeof rec.hex === "string" ? rec.hex.trim().toLowerCase() : "";
        const name = typeof rec.name === "string" ? rec.name.trim() : "";
        if (!ID_RE.test(id) || !HEX_RE.test(hex) || seen.has(id)) {
            continue;
        }
        seen.add(id);
        out.push({ id, name: name || "颜色", hex });
        if (out.length >= MAX_COLORS) {
            break;
        }
    }
    return out.length ? out : cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
}

export function defaultAnnoColorId(palette: AnnoPaletteColor[]): string {
    return palette[0]?.id ?? "yellow";
}

export function annoColorName(palette: AnnoPaletteColor[], id: string): string {
    return palette.find((item) => item.id === id)?.name || "颜色";
}

export function annoSwatch(palette: AnnoPaletteColor[], id: string): string {
    return palette.find((item) => item.id === id)?.hex ?? "#ffd000";
}

export function sanitizeColorId(id: string, fallback: string): string {
    const clean = id.trim().toLowerCase();
    return ID_RE.test(clean) ? clean : fallback;
}

export function createPaletteColorId(palette: AnnoPaletteColor[]): string {
    const used = new Set(palette.map((item) => item.id));
    for (let n = 0; n < 8; n++) {
        const id = "c" + Math.random().toString(36).slice(2, 7);
        if (ID_RE.test(id) && !used.has(id)) {
            return id;
        }
    }
    return "c" + Date.now().toString(36).slice(-5);
}

function hexToRgb(hex: string): [number, number, number] {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function annoPaletteCss(palette: AnnoPaletteColor[]): string {
    const rules: string[] = [];
    for (const item of palette) {
        if (!ID_RE.test(item.id) || !HEX_RE.test(item.hex)) {
            continue;
        }
        const light = rgba(item.hex, 0.42);
        const dark = rgba(item.hex, 0.3);
        const id = item.id;
        rules.push(
            `:is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .fh-anno[data-color="${id}"]{background-color:${light}}`,
            `body.theme-dark :is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .fh-anno[data-color="${id}"]{background-color:${dark}}`,
            `:is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .callout .fh-anno[data-color="${id}"]{background-color:${light} !important}`,
            `body.theme-dark :is(.markdown-source-view, .markdown-preview-view, .markdown-rendered) .callout .fh-anno[data-color="${id}"]{background-color:${dark} !important}`,
            `.fh-anno-preview.is-add[data-color="${id}"]{background:${light}}`,
            `body.theme-dark .fh-anno-preview.is-add[data-color="${id}"]{background:${dark}}`
        );
    }
    return rules.join("\n");
}

const STYLE_ID = "fh-anno-palette";

export function applyAnnoPalette(palette: AnnoPaletteColor[]): void {
    let el = document.getElementById(STYLE_ID);
    if (!(el instanceof HTMLStyleElement)) {
        el = document.createElement("style");
        el.id = STYLE_ID;
        document.head.appendChild(el);
    }
    el.textContent = annoPaletteCss(palette);
}

export function clearAnnoPalette(): void {
    document.getElementById(STYLE_ID)?.remove();
}

function nextHex(palette: AnnoPaletteColor[]): string {
    const used = new Set(palette.map((item) => item.hex));
    return EXTRA_HEX.find((hex) => !used.has(hex)) ?? "#a78bfa";
}

function normalizeHex(value: string): string | null {
    const hex = value.trim().toLowerCase();
    return HEX_RE.test(hex) ? hex : null;
}

/** 浅色底用深色勾，深色底用白色勾 */
function swatchInk(hex: string): "dark" | "light" {
    if (!HEX_RE.test(hex)) {
        return "light";
    }
    const [r, g, b] = hexToRgb(hex);
    const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return luma > 0.72 ? "dark" : "light";
}

function nextCustomName(list: AnnoPaletteColor[]): string {
    const used = new Set(list.map((item) => item.name));
    if (!used.has("自定义")) {
        return "自定义";
    }
    for (let n = 2; n < 100; n++) {
        const name = `自定义${n}`;
        if (!used.has(name)) {
            return name;
        }
    }
    return "自定义";
}

function svgNode(tag: "svg" | "path", attrs: Record<string, string>): SVGElement {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, value);
    }
    return el;
}

function paintSwatchFace(btn: HTMLElement, hex: string): void {
    const ink = swatchInk(hex);
    btn.style.setProperty("background-color", hex, "important");
    btn.style.setProperty("color", ink === "dark" ? "#1c1c1c" : "#ffffff", "important");
    btn.dataset.ink = ink;
}

function appendCheck(parent: HTMLElement): void {
    const svg = svgNode("svg", { viewBox: "0 0 24 24", class: "fh-anno-swatch-mark", "aria-hidden": "true" });
    svg.appendChild(
        svgNode("path", {
            d: "M6.2 12.4 10.2 16.4 17.8 8.2",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2.6",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
        })
    );
    parent.appendChild(svg);
}

function appendPlus(parent: HTMLElement): void {
    const svg = svgNode("svg", { viewBox: "0 0 24 24", class: "fh-anno-swatch-plus", "aria-hidden": "true" });
    svg.appendChild(
        svgNode("path", {
            d: "M12 5.5v13M5.5 12h13",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2.2",
            "stroke-linecap": "round",
        })
    );
    parent.appendChild(svg);
}

/**
 * 用指针拖拽排序，不依赖 HTML5 拖放。
 * Obsidian 设置页和 Electron 里，小把手上的 draggable 经常拖不起来。
 */
function bindPointerReorder(
    handle: HTMLElement,
    options: {
        row: HTMLElement;
        list: HTMLElement;
        rowSelector: string;
        axis: "x" | "y";
        tailSelector?: string;
        ignore?: (target: EventTarget | null) => boolean;
        /** 返回 true 表示顺序变了。没变时仍当作点击，方便色块点选 */
        onCommit: () => boolean;
    }
): void {
    options.row.addEventListener(
        "click",
        (evt) => {
            if (options.row.dataset.fhDragged !== "1") {
                return;
            }
            evt.preventDefault();
            evt.stopPropagation();
            delete options.row.dataset.fhDragged;
        },
        true
    );

    handle.addEventListener("pointerdown", (evt) => {
        if (evt.button !== 0 || options.ignore?.(evt.target)) {
            return;
        }
        const pointerId = evt.pointerId;
        const startX = evt.clientX;
        const startY = evt.clientY;
        let dragging = false;

        const move = (ev: PointerEvent): void => {
            if (ev.pointerId !== pointerId) {
                return;
            }
            if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
                return;
            }
            if (!dragging) {
                dragging = true;
                options.row.addClass("is-dragging");
                try {
                    handle.setPointerCapture(pointerId);
                } catch {
                    // 指针已经松开时捕获会失败，拖动仍靠后续事件完成
                }
            }
            ev.preventDefault();
            const others = Array.from(options.list.querySelectorAll<HTMLElement>(options.rowSelector)).filter(
                (el) => el !== options.row
            );
            const tail = options.tailSelector ? options.list.querySelector(options.tailSelector) : null;
            let index = others.length;
            for (let i = 0; i < others.length; i++) {
                const rect = others[i].getBoundingClientRect();
                if (options.axis === "y") {
                    if (ev.clientY < rect.top + rect.height / 2) {
                        index = i;
                        break;
                    }
                    continue;
                }
                const onRow = ev.clientY >= rect.top - 6 && ev.clientY <= rect.bottom + 6;
                if (onRow && ev.clientX < rect.left + rect.width / 2) {
                    index = i;
                    break;
                }
                if (!onRow && ev.clientY < rect.top) {
                    index = i;
                    break;
                }
            }
            const anchor = others[index] ?? tail;
            if (options.row.nextSibling !== anchor) {
                options.list.insertBefore(options.row, anchor);
            }
        };

        const up = (ev: PointerEvent): void => {
            if (ev.pointerId !== pointerId) {
                return;
            }
            handle.removeEventListener("pointermove", move);
            handle.removeEventListener("pointerup", up);
            handle.removeEventListener("pointercancel", up);
            options.row.removeClass("is-dragging");
            if (!dragging) {
                return;
            }
            if (options.onCommit()) {
                options.row.dataset.fhDragged = "1";
            }
        };

        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", up);
        handle.addEventListener("pointercancel", up);
    });
}

/** 设置页里的颜色列表：改色、改名、拖拽或上下移动排序、新增和删除 */
export function mountAnnoPaletteEditor(
    container: HTMLElement,
    palette: AnnoPaletteColor[],
    commit: (next: AnnoPaletteColor[]) => void | Promise<void>
): void {
    let items = cloneAnnoPalette(palette);
    container.empty();
    container.createEl("h3", { text: "批注颜色" });
    container.createEl("p", {
        text: "批注选色按这个顺序排列。点击色块可改成任意颜色，按住这一行或左侧把手拖动排序，也可以用上下按钮。改色后，笔记里同一种颜色的高亮会一起变。",
        cls: "setting-item-description",
    });
    const list = container.createDiv({ cls: "fh-anno-palette" });

    const persist = (rerender: boolean): void => {
        void Promise.resolve(commit(cloneAnnoPalette(items)));
        if (rerender) {
            render();
        }
    };

    const syncOrderFromDom = (): boolean => {
        const ids = Array.from(list.querySelectorAll<HTMLElement>(":scope > .fh-anno-palette-row")).map(
            (el) => el.dataset.id || ""
        );
        if (ids.length === items.length && ids.every((id, index) => items[index]?.id === id)) {
            return false;
        }
        const next: AnnoPaletteColor[] = [];
        for (const id of ids) {
            const found = items.find((item) => item.id === id);
            if (found) {
                next.push(found);
            }
        }
        if (next.length !== items.length) {
            return false;
        }
        items = next;
        persist(true);
        return true;
    };

    const move = (from: number, to: number): void => {
        if (to < 0 || to >= items.length || from === to) {
            return;
        }
        const [row] = items.splice(from, 1);
        items.splice(to, 0, row);
        persist(true);
    };

    const render = (): void => {
        list.empty();
        items.forEach((item, index) => {
            const row = list.createDiv({ cls: "fh-anno-palette-row" });
            row.setAttr("data-id", item.id);
            const grip = row.createSpan({ text: "≡", cls: "fh-anno-palette-grip" });
            grip.setAttr("title", "按住拖动调整顺序");
            bindPointerReorder(row, {
                row,
                list,
                rowSelector: ":scope > .fh-anno-palette-row",
                axis: "y",
                ignore: (target) =>
                    target instanceof Element &&
                    !!target.closest("button, textarea, select, input:not([type='color'])"),
                onCommit: syncOrderFromDom,
            });

            const colorInput = row.createEl("input", { type: "color", cls: "fh-anno-palette-color" });
            colorInput.value = item.hex;
            colorInput.setAttr("aria-label", `${item.name}的颜色`);
            const applyPicked = (): void => {
                const hex = normalizeHex(colorInput.value);
                if (!hex || hex === items[index].hex) {
                    return;
                }
                items[index].hex = hex;
                persist(false);
            };
            colorInput.addEventListener("input", applyPicked);
            colorInput.addEventListener("change", applyPicked);

            const nameInput = row.createEl("input", { type: "text", cls: "fh-anno-palette-name" });
            nameInput.value = item.name;
            nameInput.placeholder = "颜色名称";
            nameInput.addEventListener("input", () => {
                items[index].name = nameInput.value;
                persist(false);
            });
            nameInput.addEventListener("blur", () => {
                const trimmed = nameInput.value.trim() || "颜色";
                items[index].name = trimmed;
                nameInput.value = trimmed;
                persist(false);
            });

            const actions = row.createDiv({ cls: "fh-anno-palette-actions" });
            const up = actions.createEl("button", { text: "上移", attr: { type: "button" } });
            const down = actions.createEl("button", { text: "下移", attr: { type: "button" } });
            const remove = actions.createEl("button", { text: "删除", attr: { type: "button" } });
            up.disabled = index === 0;
            down.disabled = index === items.length - 1;
            remove.disabled = items.length <= 1;
            up.addEventListener("click", () => move(index, index - 1));
            down.addEventListener("click", () => move(index, index + 1));
            remove.addEventListener("click", () => {
                if (items.length <= 1) {
                    new Notice("至少保留一种颜色");
                    return;
                }
                items.splice(index, 1);
                persist(true);
            });
        });
    };

    render();

    const bar = container.createDiv({ cls: "fh-anno-palette-bar" });
    const add = bar.createEl("button", { text: "添加颜色", cls: "mod-cta", attr: { type: "button" } });
    const reset = bar.createEl("button", { text: "恢复默认", attr: { type: "button" } });
    add.addEventListener("click", () => {
        if (items.length >= MAX_COLORS) {
            new Notice("最多 24 种颜色");
            return;
        }
        items.push({ id: createPaletteColorId(items), name: "新颜色", hex: nextHex(items) });
        persist(true);
    });
    reset.addEventListener("click", () => {
        items = cloneAnnoPalette(DEFAULT_ANNO_PALETTE);
        persist(true);
    });
}

export interface AnnoSwatchBarOptions {
    palette: AnnoPaletteColor[];
    activeId: string;
    onSelect: (id: string) => void;
    onChange: (next: AnnoPaletteColor[]) => void;
    /** 系统取色器开关，避免批注框被当成在外面点击而关掉 */
    onPicker?: (phase: "open" | "close") => void;
}

function armPicker(input: HTMLInputElement, onPicker?: (phase: "open" | "close") => void): void {
    if (input.dataset.picking === "1") {
        return;
    }
    input.dataset.picking = "1";
    onPicker?.("open");
    const openedAt = Date.now();
    let finished = false;
    const finish = (evt: Event): void => {
        if (evt.type === "blur" && Date.now() - openedAt < 400) {
            input.addEventListener("blur", finish, { once: true });
            return;
        }
        if (finished) {
            return;
        }
        finished = true;
        delete input.dataset.picking;
        onPicker?.("close");
    };
    input.addEventListener("change", finish, { once: true });
    input.addEventListener("blur", finish, { once: true });
}

function pickHex(initial: string, onPick: (hex: string) => void, onPicker?: (phase: "open" | "close") => void): void {
    const input = document.createElement("input");
    input.type = "color";
    document.querySelectorAll("input.fh-anno-color-pop").forEach((el) => el.remove());
    input.className = "fh-anno-color-pop";
    input.value = normalizeHex(initial) ?? "#ffd000";
    input.tabIndex = -1;
    document.body.appendChild(input);
    const apply = (): void => {
        const hex = normalizeHex(input.value);
        if (hex) {
            onPick(hex);
        }
    };
    input.addEventListener("input", apply);
    input.addEventListener("change", () => {
        apply();
        input.remove();
    });
    armPicker(input, onPicker);
    input.click();
}

/** 批注框和弹窗里的圆形选色：点选、拖动排序、双击改色、加号自定义 */
export function mountAnnoSwatchBar(container: HTMLElement, options: AnnoSwatchBarOptions): void {
    let items = cloneAnnoPalette(options.palette);
    let activeId = options.activeId;
    let emitTimer = 0;
    let addLabel: HTMLElement | null = null;
    let draftId: string | null = null;
    container.empty();

    const emit = (immediate: boolean): void => {
        window.clearTimeout(emitTimer);
        const send = (): void => options.onChange(cloneAnnoPalette(items));
        if (immediate) {
            send();
            return;
        }
        emitTimer = window.setTimeout(send, 80);
    };

    const paintActive = (): void => {
        container.querySelectorAll<HTMLElement>(":scope > .fh-anno-swatch").forEach((el) => {
            const on = el.dataset.id === activeId;
            el.toggleClass("is-active", on);
            el.setAttr("aria-pressed", on ? "true" : "false");
        });
    };

    const setActive = (id: string): void => {
        if (!items.some((item) => item.id === id)) {
            return;
        }
        activeId = id;
        paintActive();
        options.onSelect(id);
    };

    const applyHexTo = (id: string, hex: string): void => {
        const item = items.find((it) => it.id === id);
        if (!item || item.hex === hex) {
            return;
        }
        item.hex = hex;
        const btn = container.querySelector<HTMLElement>(`:scope > .fh-anno-swatch[data-id="${id}"]`);
        if (btn) {
            paintSwatchFace(btn, hex);
        }
    };

    const removeColor = (id: string): void => {
        if (items.length <= 1) {
            new Notice("至少保留一种颜色");
            return;
        }
        const index = items.findIndex((it) => it.id === id);
        if (index < 0) {
            return;
        }
        items.splice(index, 1);
        container.querySelector(`:scope > .fh-anno-swatch[data-id="${id}"]`)?.remove();
        if (activeId === id) {
            const fallback = items[Math.max(0, index - 1)];
            if (fallback) {
                setActive(fallback.id);
            }
        }
        emit(true);
    };

    const buildSwatch = (item: AnnoPaletteColor): void => {
        const active = item.id === activeId;
        const btn = container.createEl("button", {
            cls: `fh-anno-swatch${active ? " is-active" : ""}`,
            attr: {
                type: "button",
                "data-id": item.id,
                "data-ink": swatchInk(item.hex),
                "aria-label": item.name,
                "aria-pressed": active ? "true" : "false",
                title: `${item.name}。拖动可调整顺序，双击修改颜色，右键可删除`,
            },
        });
        paintSwatchFace(btn, item.hex);
        appendCheck(btn);
        if (addLabel?.isConnected) {
            container.insertBefore(btn, addLabel);
        }
        btn.addEventListener("click", () => setActive(item.id));
        btn.addEventListener("dblclick", (evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            const current = items.find((it) => it.id === item.id);
            if (!current) {
                return;
            }
            pickHex(
                current.hex,
                (hex) => {
                    applyHexTo(item.id, hex);
                    emit(false);
                },
                options.onPicker
            );
        });
        btn.addEventListener("contextmenu", (evt) => {
            evt.preventDefault();
            evt.stopPropagation();
            const menu = new Menu();
            menu.addItem((entry) => {
                entry.setTitle("修改颜色").onClick(() => {
                    const current = items.find((it) => it.id === item.id);
                    if (!current) {
                        return;
                    }
                    pickHex(
                        current.hex,
                        (hex) => {
                            applyHexTo(item.id, hex);
                            emit(false);
                        },
                        options.onPicker
                    );
                });
            });
            menu.addItem((entry) => entry.setTitle("删除颜色").onClick(() => removeColor(item.id)));
            menu.showAtMouseEvent(evt);
        });
        bindPointerReorder(btn, {
            row: btn,
            list: container,
            rowSelector: ":scope > .fh-anno-swatch",
            axis: "x",
            tailSelector: ":scope > .fh-anno-swatch-add",
            onCommit: () => {
                const ids = Array.from(container.querySelectorAll<HTMLElement>(":scope > .fh-anno-swatch")).map(
                    (el) => el.dataset.id || ""
                );
                if (ids.length === items.length && ids.every((id, index) => items[index]?.id === id)) {
                    return false;
                }
                const next: AnnoPaletteColor[] = [];
                for (const id of ids) {
                    const found = items.find((it) => it.id === id);
                    if (found) {
                        next.push(found);
                    }
                }
                if (next.length !== items.length) {
                    return false;
                }
                items = next;
                emit(true);
                return true;
            },
        });
    };

    for (const item of items) {
        buildSwatch(item);
    }

    addLabel = container.createEl("label", {
        cls: "fh-anno-swatch-add",
        attr: { title: "添加自定义颜色" },
    });
    appendPlus(addLabel);
    const addInput = addLabel.createEl("input", {
        type: "color",
        cls: "fh-anno-swatch-add-input",
        attr: { "aria-label": "添加自定义颜色", title: "添加自定义颜色" },
    });
    addInput.value = "#c084fc";
    const ensureDraft = (hex: string): void => {
        if (draftId && items.some((it) => it.id === draftId)) {
            applyHexTo(draftId, hex);
            return;
        }
        if (items.length >= MAX_COLORS) {
            new Notice("最多 24 种颜色");
            return;
        }
        const created: AnnoPaletteColor = {
            id: createPaletteColorId(items),
            name: nextCustomName(items),
            hex,
        };
        draftId = created.id;
        items.push(created);
        buildSwatch(created);
        setActive(created.id);
    };
    addInput.addEventListener("click", () => armPicker(addInput, options.onPicker));
    addInput.addEventListener("input", () => {
        const hex = normalizeHex(addInput.value);
        if (!hex) {
            return;
        }
        ensureDraft(hex);
        emit(false);
    });
    addInput.addEventListener("change", () => {
        const hex = normalizeHex(addInput.value);
        if (hex) {
            ensureDraft(hex);
        }
        draftId = null;
        emit(true);
    });
}
