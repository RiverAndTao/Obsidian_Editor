const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const vaultConfigPath = path.join(rootDir, "obsidian-vault.config.json");
const OLD_PLUGIN_ID = "obsidian-format-hotkeys";
const RETIRED_PLUGIN_IDS = ["mousewheel-image-zoom", "gogoga-mindmap"];
const DATA_FILES = {
    "mousewheel-image-zoom": ["data.json"],
    "gogoga-mindmap": ["data.json", "state.json"],
};

if (!fs.existsSync(vaultConfigPath)) {
    console.error("Missing obsidian-vault.config.json");
    process.exit(1);
}

const { pluginsDir } = JSON.parse(fs.readFileSync(vaultConfigPath, "utf8"));
const pluginDir = process.cwd();
const manifestPath = path.join(pluginDir, "manifest.json");

if (!fs.existsSync(manifestPath)) {
    console.error("Run install from an Obsidian plugin directory (manifest.json not found).");
    process.exit(1);
}

const { id } = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const destDir = path.join(pluginsDir, id);
const files = ["main.js", "manifest.json", "versions.json", "styles.css"];

fs.mkdirSync(destDir, { recursive: true });

for (const file of files) {
    const src = path.join(pluginDir, file);
    if (!fs.existsSync(src)) {
        if (file === "styles.css") {
            continue;
        }
        console.error(`Missing ${file}, build may have failed.`);
        process.exit(1);
    }
    fs.copyFileSync(src, path.join(destDir, file));
}

const embeddedSrc = path.join(pluginDir, "embedded");
if (fs.existsSync(embeddedSrc)) {
    copyTree(embeddedSrc, path.join(destDir, "embedded"));
}

seedEmbeddedData(pluginsDir, destDir);
migrateOwnData(pluginsDir, destDir, id);
updateCommunityPlugins(path.dirname(pluginsDir), id);
migrateHotkeys(path.dirname(pluginsDir), OLD_PLUGIN_ID, id);
removeOldPluginFolder(pluginsDir, id);

console.log(`Installed to ${destDir}`);

function copyTree(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const from = path.join(src, entry.name);
        const to = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyTree(from, to);
            continue;
        }
        // 库里已经有用户设置时，不要用仓库里的空文件盖掉
        if ((entry.name === "data.json" || entry.name === "state.json") && fs.existsSync(to)) {
            continue;
        }
        fs.copyFileSync(from, to);
    }
}

function seedEmbeddedData(pluginsRoot, dest) {
    for (const [legacyId, dataFiles] of Object.entries(DATA_FILES)) {
        const legacyDir = path.join(pluginsRoot, legacyId);
        const embeddedDir = path.join(dest, "embedded", legacyId);
        fs.mkdirSync(embeddedDir, { recursive: true });
        for (const file of dataFiles) {
            const from = path.join(legacyDir, file);
            const to = path.join(embeddedDir, file);
            if (!fs.existsSync(from) || fs.existsSync(to)) continue;
            fs.copyFileSync(from, to);
        }
    }
}

function migrateOwnData(pluginsRoot, dest, newId) {
    if (newId === OLD_PLUGIN_ID) return;
    const oldDir = path.join(pluginsRoot, OLD_PLUGIN_ID);
    if (!fs.existsSync(oldDir)) return;
    for (const name of fs.readdirSync(oldDir)) {
        if (name !== "data.json" && !name.startsWith("cursor-positions")) continue;
        const from = path.join(oldDir, name);
        const to = path.join(dest, name);
        if (fs.statSync(from).isFile() && !fs.existsSync(to)) fs.copyFileSync(from, to);
    }
}

function updateCommunityPlugins(configDir, newId) {
    const file = path.join(configDir, "community-plugins.json");
    if (!fs.existsSync(file)) return;
    let list;
    try {
        list = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
        console.warn("Could not read community-plugins.json", error);
        return;
    }
    if (!Array.isArray(list)) return;

    const drop = new Set([OLD_PLUGIN_ID, ...RETIRED_PLUGIN_IDS]);
    const next = [];
    let inserted = false;
    for (const item of list) {
        if (item === newId) {
            if (!inserted) next.push(newId);
            inserted = true;
            continue;
        }
        if (drop.has(item)) {
            if (!inserted) {
                next.push(newId);
                inserted = true;
            }
            continue;
        }
        next.push(item);
    }
    if (!inserted) next.push(newId);
    fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
    console.log(`Enabled plugin id ${newId}; left ${RETIRED_PLUGIN_IDS.join(", ")} disabled`);
}

function migrateHotkeys(configDir, oldId, newId) {
    if (oldId === newId) return;
    const file = path.join(configDir, "hotkeys.json");
    if (!fs.existsSync(file)) return;
    let data;
    try {
        data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
        console.warn("Could not read hotkeys.json", error);
        return;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return;

    const prefix = `${oldId}:`;
    const next = {};
    let changed = false;
    for (const [key, value] of Object.entries(data)) {
        if (key.startsWith(prefix)) {
            next[`${newId}:${key.slice(prefix.length)}`] = value;
            changed = true;
        } else {
            next[key] = value;
        }
    }
    if (changed) fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
}

function removeOldPluginFolder(pluginsRoot, newId) {
    if (newId === OLD_PLUGIN_ID) return;
    const oldDir = path.join(pluginsRoot, OLD_PLUGIN_ID);
    if (!fs.existsSync(oldDir)) return;
    try {
        fs.rmSync(oldDir, { recursive: true, force: true });
        console.log(`Removed old plugin folder ${oldDir}`);
    } catch (error) {
        console.warn(`Could not remove ${oldDir}. Disable Format Hotkeys after Obsidian starts.`, error);
    }
}
