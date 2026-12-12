# Obsidian_Editor

Obsidian 插件：用快捷键和底部工具栏快速排版 Markdown，提供接近 Typora 的源码所见即所得显示，并带上滚轮缩放图片和 Markdown 思维导图。

仓库：https://github.com/RiverAndTao/Obsidian_Editor

## 功能概览

### 格式快捷键

| 操作 | 默认快捷键 |
|------|------------|
| 设为 1～5 级标题 | `Ctrl/Cmd + 1` … `5` |
| 下划线 | `Ctrl/Cmd + U` |
| 红色文字 | `Ctrl/Cmd + R` |
| 高亮标注（再按一次取消，不弹窗） | `Ctrl/Cmd + Q` |
| 创建代码块 | `Ctrl/Cmd + Alt + D` |
| 插入顿号（、） | `Alt + \`` |
| 扩大选区（词 → 短语 → 句子 → 段落） | `Ctrl/Cmd + W` |
| 缩小选区 | `Ctrl/Cmd + Shift + W` |

在源码编辑器里，`Ctrl/Cmd + W` 按 PyCharm 的方式逐级扩大选区，不再关闭标签：第一次选中光标旁的单词，第二次扩到逗号、分号或顿号前的短语，第三次选中整句，再按一次选中当前段落。`Ctrl/Cmd + Shift + W` 逐级缩小。光标不在编辑器里时，`Ctrl/Cmd + W` 仍关闭当前标签。

另外可通过命令面板使用：加粗、变化改加粗、取消变红、去除空行、块级公式转行内、选区转 LaTeX 分数（`n/2` → `\frac{n}{2}`）、中英文标点转换、扩大/缩小选区等。`==文字==` 不再当作高亮。

### 编辑器工具栏

源码模式下底部浮动工具栏。默认精简常用按钮，其余收进「更多」；点「更多 → 整理工具栏」可勾选显示，并直接拖拽行调整顺序。工具栏上的 **隐藏** 会收起符号格式化、表格转 MD 等按钮，再点 **显示** 恢复。

默认可见示例：

- **Typora** / **配置**：开关显示模式与样式配置
- **代码语言**：`Ctrl+Alt+D` 创建代码块时的默认语言
- **提示**：包成 Callout（tip / note / warning 等）
- **变化改加粗**、**红+下划线**、**表格转MD**、**转分数** 等

顿号「、」已改为快捷键 `Alt+\``，不再占用工具栏按钮。

### Typora 显示模式

开启后在源码视图中模拟 Typora 风格：

- 非编辑行隐藏 `#`、`**`、`` ` ``、`>` 等语法标记
- 列表（有序 `1.` / 无序 `-`）沿用 Obsidian 原生层级缩进与主题标记色，整体再向右 1.5em。标记色可在配置里自定义。括号编号 `(1)` / `（1）` 按普通正文显示
- 标题颜色默认跟随当前主题（如 Prime：H1 紫、H2 青等），可在配置中自定义
- 加粗、引用、代码、链接等排版更接近 Typora
- 正文字体对齐 Typora GitHub（Open Sans + 微软雅黑 UI），红字用 GitHub 危险色并随深色主题切换
- `c` / `cpp` / `h` / `hpp` 代码块按 Visual Studio 配色：注释绿，`if`/`for` 等关键字紫红，`int`/`void` 等类型青，函数黄，变量浅蓝
- `jsp` / `jspx` 代码块按同一套配色显示：HTML 标签、属性、JSP 指令、`<% %>` 脚本（Java 关键字 / 类型 / 方法）、`<%= %>`、EL `${}`、`<%-- --%>` 注释
- `arm` / `asm`、`sql` / `mysql` 等代码块按 Typora CodeMirror 配色高亮（浅色 GitHub、深色 Night；含 MySQL `DELIMITER`、过程体与中文标识符）
- 选中文字后可直接高亮标注（工具栏「批注」、右键「高亮标注」，或 `Ctrl/Cmd+Q`），马上加上底色并打开批注框写注释（可留空）；再按一次取消。鼠标在高亮上停留一会儿也会弹出批注框，移开后马上收起，点进去即可改文字和颜色，弹出层会保持到在外面点击或按 Esc。源码模式下高亮开头和结尾各有一条紫色竖线，可以分别拖动调整范围。颜色可在插件设置里自定义、增删并调整顺序
- 表格左右顶满、隔行灰底；浅色对齐 GitHub 主题，深色用略提亮的底与 Night 风格边框

### 滚轮缩放图片

按住修饰键（默认 Alt）把鼠标放在图片上滚动，即可放大或缩小。新的宽度写回 Markdown，例如 `![[图.png|500]]`。白板里的节点也可以用同一方式缩放。触发键、步长、初始大小和「是否缩放白板」在设置页 **Mousewheel Image zoom** 里，和原来的插件相同。

这部分来自 [Mousewheel Image zoom](https://github.com/nicojeske/mousewheel-image-zoom)（Nico Jeske，MIT）。

### 真题题卡

笔记里用 `exam` 代码块指向隐藏目录中的题目。例如笔记 `13003_2024_10.md` 写 `q01`，插件就去同级的 `.13003_2024_10/q01.md` 读题。阅读视图和实时预览里，题干上方切换变式，题干下方点开答案、解析或课本后可以直接改，图片按文件名在库里显示：

- **答案**、**解析**、**课本**：排在题目下面，点开先看排好的内容，点正文再改。课本里放考纲对应章节和课本插图。`![[图.jpg]]` 和相对路径都会到库里找这张图
- 选择题写成 `- [ ] A. ……`。点某一项会勾上并划掉，同时取消同一题里的其他勾；勾选写回这道题，下次打开还在
- **<> 横向**：同一难度，换条件或换算法（归并改成堆也算）。做题时用 ← → 切换，到头回到原题
- 做题时 ↑ ↓ 换上一题、下一题。每篇笔记记住上次看到的题，下次打开还停在那一道。这和「恢复上次编辑位置」分开记：后者只记隐藏编辑器里的光标，不会决定显示第几题

题目文件用 `@stem`、`@answer`、`@analysis`、`@book` 分段，`@h 说明` 开始一道横向变式。

### 思维导图

标题和列表可以按 XMind 的方式打开成思维导图，在导图里改节点会写回同一篇 Markdown。命令、右键菜单、代码块和设置页仍叫 **gogoga Mind Map**，原来的快捷键 id 不变。

这部分来自 [gogoga Mind Map](https://github.com/JackWeiGogoga/gogoga-mindmap)（JackWei，MIT）。

如果库里还开着 **Mousewheel Image zoom** 或 **gogoga Mind Map**，就继续用那两个插件，避免同一功能注册两次。把它们关掉之后，由 Obsidian_Editor 接手，并沿用原来的设置。

## 安装

### 手动安装

1. 下载本仓库，或 Clone 后执行 `npm install && npm run build`
2. 将下列文件复制到库的插件目录：  
   `.obsidian/plugins/Obsidian_Editor/`
   - `main.js`
   - `manifest.json`
   - `styles.css`
   - `embedded/`（滚轮缩放和思维导图）
3. 在 Obsidian：**设置 → 第三方插件** 中启用 **Obsidian_Editor**

### 开发

```bash
npm install
npm run build        # 生产构建并安装到 obsidian-vault.config.json 指定目录
npm run build:dev    # 监视模式，输出到 test/.obsidian/plugins/...
```

## 使用提示

1. 打开任意 Markdown，切到**源码模式**，底部会出现工具栏。
2. 点击 **Typora** 开启所见即所得风格；点 **Typora配置** 调整样式。
3. 选中文字后点 **Tips**，可插入 `> [!tip]` 等 Callout。
4. 选中文字后按 `Ctrl/Cmd+Q`，或点 **批注**、右键「高亮标注」，会直接加上底色，并打开批注框写注释（可留空）；再按一次取消。鼠标停在高亮上也会弹出批注框，移开后马上收起；点进去或右键「编辑批注」即可修改。源码模式下，高亮开头和结尾各有一条紫色竖线，可以分别拖动调整范围。颜色在插件设置的「批注颜色」里修改。
5. 代码块第一行写成 ` ```jsp ` 后，HTML、JSP 脚本和 EL 会按语法上色。
6. 更多命令：`Ctrl/Cmd + P` 搜索「Obsidian_Editor」。图片缩放和思维导图的命令仍显示为「Mousewheel Image zoom」「gogoga Mind Map」。

## 目录结构

```
├── src/                 # TypeScript 源码
├── embedded/            # 内置的滚轮缩放与思维导图（含原作者 MIT 许可）
├── main.js              # 构建产物
├── styles.css           # 样式（含 Typora 模式）
├── manifest.json
├── rollup.config.js
└── scripts/install-plugin.js
```

## 作者

[RiverAndTao](https://github.com/RiverAndTao)

## License

MIT

滚轮缩放图片的程序与许可见 `embedded/mousewheel-image-zoom/`（Copyright (c) 2021 Nico Jeske）。思维导图的程序、样式与许可见 `embedded/gogoga-mindmap/`（Copyright (c) 2026 JackWei）。二者均为 MIT。
