/**
 * 内置两份独立插件的原有行为，关掉它们之后功能还在：
 * - Mousewheel Image Zoom，Nico Jeske，MIT
 * - gogoga Mind Map，JackWei，MIT
 *
 * 原插件仍在启用列表里时不重复注册。命令 id、设置页和数据文件沿用原来的插件 id。
 */
import { Notice, Platform, Plugin, PluginManifest, normalizePath, type App } from "obsidian";

interface EmbeddedSpec {
    id: string;
    /** 设置页和报错里用的名字 */
    label: string;
    desktopOnly: boolean;
    dataFiles: string[];
}

interface SaveablePlugin extends Plugin {
    saveSettings?: () => Promise<void>;
    fileState?: { flush?: () => Promise<void> };
    loadCSS?: () => Promise<void>;
}

interface EmbeddedCtor {
    new (app: App, manifest: PluginManifest): SaveablePlugin;
}

type HostRequire = (id: string) => unknown;

interface CommunityPluginManager {
    enabledPlugins?: { has(id: string): boolean };
    plugins?: Record<string, unknown>;
    enablePlugin: (id: string, userEnable?: boolean) => Promise<boolean>;
    disablePlugin: (id: string, userDisabled?: boolean) => Promise<unknown>;
}

const SPECS: EmbeddedSpec[] = [
    {
        id: "mousewheel-image-zoom",
        label: "滚轮缩放图片",
        desktopOnly: true,
        dataFiles: ["data.json"],
    },
    {
        id: "gogoga-mindmap",
        label: "思维导图",
        desktopOnly: false,
        dataFiles: ["data.json", "state.json"],
    },
];

const HOOK_KEY = "__obsidianEditorEmbed";

export async function installEmbeddedPlugins(plugin: Plugin): Promise<void> {
    try {
        await new EmbeddedPluginHost(plugin).start();
    } catch (error) {
        console.error("Obsidian_Editor: 内置插件启动失败", error);
        new Notice("Obsidian_Editor：图片缩放或思维导图没有启动");
    }
}

class EmbeddedPluginHost {
    private readonly hosted = new Map<string, SaveablePlugin>();
    private readonly specById = new Map(SPECS.map((spec) => [spec.id, spec]));

    constructor(private readonly plugin: Plugin) {}

    async start(): Promise<void> {
        this.installSwitchHook();
        this.plugin.register(() => {
            for (const id of [...this.hosted.keys()]) {
                const instance = this.hosted.get(id);
                this.hosted.delete(id);
                try {
                    instance?.unload();
                } catch (error) {
                    console.error(`Obsidian_Editor: 卸载 ${id} 失败`, error);
                }
            }
        });

        for (const spec of SPECS) {
            if (this.originalActive(spec.id)) continue;
            await this.host(spec);
        }
    }

    /** 原插件还占着这个 id 时，不要再注册一遍视图和滚轮事件。 */
    private originalActive(id: string): boolean {
        const manager = this.manager();
        if (!manager) return false;
        if (manager.plugins && Object.prototype.hasOwnProperty.call(manager.plugins, id)) return true;
        return manager.enabledPlugins?.has(id) === true;
    }

    private manager(): CommunityPluginManager | null {
        const manager = (this.plugin.app as { plugins?: CommunityPluginManager }).plugins;
        if (!manager || typeof manager.enablePlugin !== "function" || typeof manager.disablePlugin !== "function") {
            return null;
        }
        return manager;
    }

    /**
     * 用户关掉原插件后立刻接手；重新打开原插件之前先卸下内置副本，避免视图类型注册两次。
     */
    private installSwitchHook(): void {
        const manager = this.manager();
        if (!manager) return;
        const existing = (manager as CommunityPluginManager & Record<string, unknown>)[HOOK_KEY] as
            | { enablePlugin: CommunityPluginManager["enablePlugin"]; disablePlugin: CommunityPluginManager["disablePlugin"] }
            | undefined;
        if (existing) {
            manager.enablePlugin = existing.enablePlugin;
            manager.disablePlugin = existing.disablePlugin;
        }

        const enablePlugin = manager.enablePlugin.bind(manager);
        const disablePlugin = manager.disablePlugin.bind(manager);
        const box = { enablePlugin, disablePlugin };
        const host = this;

        manager.enablePlugin = async (id: string, userEnable?: boolean) => {
            const embedded = host.specById.has(id);
            if (embedded) await host.stop(id, true);
            try {
                const ok = await enablePlugin(id, userEnable);
                if (embedded && !ok && !host.originalActive(id)) await host.host(host.specById.get(id)!);
                return ok;
            } catch (error) {
                if (embedded && !host.originalActive(id)) await host.host(host.specById.get(id)!);
                throw error;
            }
        };

        manager.disablePlugin = async (id: string, userDisabled?: boolean) => {
            const result = await disablePlugin(id, userDisabled);
            const spec = host.specById.get(id);
            if (spec && !host.originalActive(id)) await host.host(spec);
            return result;
        };

        (manager as CommunityPluginManager & Record<string, unknown>)[HOOK_KEY] = box;
        this.plugin.register(() => {
            const current = (manager as CommunityPluginManager & Record<string, unknown>)[HOOK_KEY];
            if (current !== box) return;
            manager.enablePlugin = enablePlugin;
            manager.disablePlugin = disablePlugin;
            delete (manager as CommunityPluginManager & Record<string, unknown>)[HOOK_KEY];
        });
    }

    private async host(spec: EmbeddedSpec): Promise<void> {
        if (this.hosted.has(spec.id) || this.originalActive(spec.id)) return;
        if (spec.desktopOnly && !Platform.isDesktopApp) return;
        try {
            await this.mount(spec);
        } catch (error) {
            console.error(`Obsidian_Editor: 启动 ${spec.id} 失败`, error);
            new Notice(`Obsidian_Editor：${spec.label}没有启动`);
        }
    }

    private async mount(spec: EmbeddedSpec): Promise<void> {
        const adapter = this.plugin.app.vault.adapter;
        const pluginDir = this.plugin.manifest.dir;
        const req = hostRequire();
        if (!req || !pluginDir) {
            new Notice(`Obsidian_Editor：当前环境无法加载${spec.label}`);
            return;
        }

        const relDir = normalizePath(`${pluginDir}/embedded/${spec.id}`);
        const mainPath = normalizePath(`${relDir}/main.js`);
        await this.syncData(spec, "to-embedded");
        if (!(await adapter.exists(mainPath))) {
            new Notice(`Obsidian_Editor：缺少${spec.label}的程序文件`);
            return;
        }

        const ctor = resolveCtor(evalPlugin(await adapter.read(mainPath), spec.id, req));
        const manifest = await readManifest(adapter, relDir);
        const instance = new ctor(this.plugin.app, manifest);
        try {
            await Promise.resolve(instance.load());
            if (typeof instance.loadCSS === "function") await instance.loadCSS();
        } catch (error) {
            try {
                instance.unload();
            } catch {
                // 启动失败时能卸多少卸多少
            }
            throw error;
        }
        if (this.originalActive(spec.id)) {
            instance.unload();
            return;
        }
        this.hosted.set(spec.id, instance);
    }

    private async stop(id: string, pushBack: boolean): Promise<void> {
        const instance = this.hosted.get(id);
        if (!instance) return;
        this.hosted.delete(id);
        const spec = this.specById.get(id);
        if (pushBack) {
            try {
                if (typeof instance.fileState?.flush === "function") await instance.fileState.flush();
                if (typeof instance.saveSettings === "function") await instance.saveSettings();
            } catch (error) {
                console.error(`Obsidian_Editor: 保存 ${id} 设置失败`, error);
            }
        }
        try {
            instance.unload();
        } catch (error) {
            console.error(`Obsidian_Editor: 卸载 ${id} 失败`, error);
        }
        if (pushBack && spec) await this.syncData(spec, "to-legacy");
    }

    /** 哪边的数据文件更新，就把哪边复制过去，关掉原插件或重新打开时设置不丢。 */
    private async syncData(spec: EmbeddedSpec, direction: "to-embedded" | "to-legacy"): Promise<void> {
        const adapter = this.plugin.app.vault.adapter;
        const embeddedDir = normalizePath(`${this.plugin.manifest.dir}/embedded/${spec.id}`);
        const legacyDir = normalizePath(`${this.plugin.app.vault.configDir}/plugins/${spec.id}`);
        if (direction === "to-legacy" && !(await adapter.exists(legacyDir))) return;
        if (direction === "to-embedded") await ensureDir(adapter, embeddedDir);

        for (const file of spec.dataFiles) {
            const embedded = normalizePath(`${embeddedDir}/${file}`);
            const legacy = normalizePath(`${legacyDir}/${file}`);
            const from = direction === "to-embedded" ? legacy : embedded;
            const to = direction === "to-embedded" ? embedded : legacy;
            if (!(await adapter.exists(from))) continue;
            let copy = !(await adapter.exists(to));
            if (!copy) {
                const fromStat = await adapter.stat(from);
                const toStat = await adapter.stat(to);
                copy = !!fromStat && !!toStat && fromStat.mtime > toStat.mtime;
            }
            if (!copy) continue;
            await adapter.write(to, await adapter.read(from));
        }
    }
}

/** Obsidian 加载插件时注入的 require，能解析 obsidian 和 @codemirror。直接 eval 才能看见这个局部变量。 */
function hostRequire(): HostRequire | null {
    try {
        const req = eval("require") as HostRequire;
        return typeof req === "function" ? req : null;
    } catch {
        return null;
    }
}

const SOURCEMAP_RE = /^\/\/[@#] sourceMappingURL=data:application\/json(?:;charset[:=][^;]+)?;base64,.*$/gm;

function evalPlugin(source: string, id: string, req: HostRequire): unknown {
    const body = source.endsWith("/* nosourcemap */") ? source : source.replace(SOURCEMAP_RE, "");
    const wrapped =
        "(function anonymous(require,module,exports){\n" +
        body +
        "\n})\n//# sourceURL=plugin:" +
        encodeURIComponent(id);
    const runner = window.eval(wrapped) as (
        require: HostRequire,
        module: { exports: unknown },
        exports: unknown
    ) => void;
    const moduleRec: { exports: unknown } = { exports: {} };
    runner(req, moduleRec, moduleRec.exports);
    return moduleRec.exports;
}

function resolveCtor(mod: unknown): EmbeddedCtor {
    if (typeof mod === "function") return mod as EmbeddedCtor;
    if (mod && typeof mod === "object" && "default" in mod) {
        const inner = (mod as { default: unknown }).default;
        if (typeof inner === "function") return inner as EmbeddedCtor;
    }
    throw new Error("内置插件没有可构造的默认导出");
}

async function readManifest(
    adapter: { read(path: string): Promise<string> },
    relDir: string
): Promise<PluginManifest> {
    const raw = JSON.parse(await adapter.read(normalizePath(`${relDir}/manifest.json`))) as Partial<PluginManifest>;
    if (!raw.id || !raw.name || !raw.version || !raw.minAppVersion || !raw.description || !raw.author) {
        throw new Error(`内置插件清单不完整: ${relDir}`);
    }
    return {
        id: raw.id,
        name: raw.name,
        version: raw.version,
        minAppVersion: raw.minAppVersion,
        description: raw.description,
        author: raw.author,
        authorUrl: raw.authorUrl,
        isDesktopOnly: raw.isDesktopOnly,
        dir: relDir,
    };
}

async function ensureDir(adapter: { exists(path: string): Promise<boolean>; mkdir(path: string): Promise<void> }, dir: string): Promise<void> {
    if (await adapter.exists(dir)) return;
    const slash = dir.lastIndexOf("/");
    if (slash > 0) await ensureDir(adapter, dir.slice(0, slash));
    if (!(await adapter.exists(dir))) await adapter.mkdir(dir);
}
