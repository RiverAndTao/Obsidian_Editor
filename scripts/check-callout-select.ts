import {
    editRangeForRenderedCallout,
    locateCalloutText,
    offsetOutsideCallout,
    type CalloutLocateSnap,
} from "../src/callout-selection";

function assert(cond: boolean, message: string): void {
    if (!cond) {
        throw new Error(message);
    }
}

function snap(partial: Partial<CalloutLocateSnap> & Pick<CalloutLocateSnap, "needle" | "part" | "calloutText">): CalloutLocateSnap {
    return {
        before: "",
        pos: 0,
        ...partial,
    };
}

function sliceOf(doc: string, partial: Partial<CalloutLocateSnap> & Pick<CalloutLocateSnap, "needle" | "part" | "calloutText">): string {
    const hit = locateCalloutText(doc, snap(partial));
    assert(hit != null, `没有对上「${partial.needle}」`);
    return doc.slice(hit!.from, hit!.to);
}

function run(): void {
    const plain = "> [!note] 标题\n> 第一行文字\n";
    assert(
        sliceOf(plain, { needle: "第一行", part: "body", calloutText: "标题\n第一行文字" }) === "第一行",
        "正文纯文字"
    );
    assert(
        sliceOf(plain, { needle: "标题", part: "title", calloutText: "标题\n第一行文字" }) === "标题",
        "标题"
    );
    assert(!sliceOf(plain, { needle: "标题", part: "title", calloutText: "标题\n第一行文字" }).includes("[!note]"), "标题不含标记");

    const bold = "> [!tip]\n> 第二行 **加粗** 结束\n";
    assert(
        sliceOf(bold, { needle: "加粗", part: "body", calloutText: "第二行 加粗 结束" }) === "加粗",
        "只选加粗词，星号留在外面"
    );
    assert(
        sliceOf(bold, { needle: "第二行 加粗", part: "body", calloutText: "第二行 加粗 结束" }) === "第二行 **加粗**",
        "选区跨过加粗时带上成对星号"
    );

    const lines = "> [!note]\n> hello\n> world\n";
    assert(sliceOf(lines, { needle: "hello\nworld", part: "body", calloutText: "hello\nworld" }) === "hello\n> world", "跨行带上续行引用符");

    const dup = "> [!note]\n> 甲甲 甲甲\n";
    assert(
        sliceOf(dup, { needle: "甲甲", before: "甲甲 ", part: "body", calloutText: "甲甲 甲甲" }) === "甲甲",
        "重复文字"
    );
    const second = locateCalloutText(dup, snap({ needle: "甲甲", before: "甲甲 ", part: "body", calloutText: "甲甲 甲甲" }));
    assert(second != null && second.from === dup.lastIndexOf("甲甲"), "重复文字取后面一次");

    const list = "> [!note]\n> - 苹果和香蕉\n";
    assert(sliceOf(list, { needle: "苹果", part: "body", calloutText: "苹果和香蕉" }) === "苹果", "列表项");

    const link = "> [!note]\n> 见 [文档](https://a.com) 这里\n";
    assert(sliceOf(link, { needle: "文档", part: "body", calloutText: "见 文档 这里" }) === "文档", "链接文字");

    const code = "> [!note]\n> use `a*b` here\n";
    assert(sliceOf(code, { needle: "a*b", part: "body", calloutText: "use a*b here" }) === "a*b", "行内代码里的星号");

    const wiki = "> [!note]\n> 见 [[目标页|别名]] 完\n";
    assert(sliceOf(wiki, { needle: "别名", part: "body", calloutText: "见 别名 完" }) === "别名", "双链别名");

    const anno =
        '> [!note]\n> aa <span class="fh-anno" data-color="yellow" data-fh-id="abc123">hello</span> bb\n';
    assert(
        sliceOf(anno, { needle: "hello", before: "aa ", part: "body", calloutText: "aa hello bb" }) === "hello",
        "已有高亮只对上内部文字"
    );

    const nested = ["> [!note] Outer", "> intro", "> > [!warning] Inner", "> > secret text", "> outro", ""].join("\n");
    assert(
        sliceOf(nested, { needle: "secret", part: "body", calloutText: "Inner\nsecret text", pos: 0 }) === "secret",
        "嵌套 callout 对上内层"
    );
    assert(
        sliceOf(nested, { needle: "intro", part: "body", calloutText: "Outer\nintro\nInner\nsecret text\noutro", pos: 0 }) ===
            "intro",
        "外层正文"
    );

    const twice = "> [!note]\n> same\n\n> [!note]\n> same\n";
    const secondSame = twice.lastIndexOf("same");
    const picked = locateCalloutText(
        twice,
        snap({ needle: "same", part: "body", calloutText: "same", pos: secondSame })
    );
    assert(picked != null && picked.from === secondSame, "两段相同文字靠位置区分");

    const fenced = "```\n> [!note]\n> hidden\n```\n\n> [!note]\n> visible\n";
    assert(sliceOf(fenced, { needle: "visible", part: "body", calloutText: "visible", pos: fenced.indexOf("visible") }) === "visible", "代码块里的假 callout 不算");

    const around = "para\n\n> [!note]\n> hello\n\nnext\n";
    const inside = locateCalloutText(around, snap({ needle: "hello", part: "body", calloutText: "hello" }));
    assert(inside != null, "定位 hello");
    const outside = offsetOutsideCallout(around, inside!.from);
    assert(outside != null, "光标能放到 callout 外");
    const lineStart = around.lastIndexOf("\n", outside! - 1) + 1;
    const line = around.slice(lineStart, around.indexOf("\n", outside!));
    assert(!line.trimStart().startsWith(">"), `光标仍在引用行上：${line}`);

    const task = "> [!note]\n> - [ ] 待办事项\n";
    assert(sliceOf(task, { needle: "待办", part: "body", calloutText: "待办事项" }) === "待办", "任务列表");

    const heading = "> [!note]\n> ## 小节标题\n";
    assert(sliceOf(heading, { needle: "小节", part: "body", calloutText: "小节标题" }) === "小节", "标题语法");

    const editable = "> [!note] 标题\n> 第一行文字\n";
    const word = editRangeForRenderedCallout(
        editable,
        snap({ needle: "第一行", part: "body", calloutText: "标题\n第一行文字" })
    );
    assert(word != null && editable.slice(word.from, word.to) === "第一行", "双击选中的词回到原文");
    const caret = editRangeForRenderedCallout(
        editable,
        snap({ needle: "", part: "body", calloutText: "标题\n第一行文字" })
    );
    assert(caret != null && caret.from === caret.to, "对不上词时放下光标");
    assert(editable.charAt(caret!.from) === "第", "光标落在正文上");

    console.log("callout selection ok");
}

run();
