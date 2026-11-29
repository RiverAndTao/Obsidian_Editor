import { growSelection, shrinkSelection } from "../src/extend-selection";

function assert(cond: boolean, message: string): void {
    if (!cond) {
        throw new Error(message);
    }
}

function grows(doc: string, head: number): string[] {
    let from = head;
    let to = head;
    let cursor = head;
    const out: string[] = [];
    for (let i = 0; i < 6; i++) {
        const next = growSelection(doc, from, to, cursor);
        if (!next) {
            break;
        }
        out.push(doc.slice(next.from, next.to));
        from = next.from;
        to = next.to;
        cursor = next.to;
    }
    return out;
}

function eq(actual: string[], expected: string[], message: string): void {
    const same = actual.length === expected.length && actual.every((item, i) => item === expected[i]);
    if (!same) {
        throw new Error(
            `${message}\n--- actual ---\n${actual.map((item) => JSON.stringify(item)).join("\n")}\n--- expected ---\n${expected
                .map((item) => JSON.stringify(item))
                .join("\n")}`
        );
    }
}

const english = "At the low end, a server may be little more than a desktop.";
eq(grows(english, english.indexOf("low") + 1), [
    "low",
    "At the low end,",
    english,
], "光标在逗号前：单词、短语、整句");

eq(grows(english, english.indexOf("server") + 2), [
    "server",
    "a server may be little more than a desktop",
    english,
], "光标在逗号后：短语接到句末标点之前");

const hyphen = "These low-end servers are used for storage, or serving.";
eq(grows(hyphen, hyphen.indexOf("end") + 1), [
    "low-end",
    "These low-end servers are used for storage,",
    hyphen,
], "连字符单词一次选中，短语停在逗号");

const dun = "苹果、香蕉和橘子。";
eq(grows(dun, dun.indexOf("苹")), ["苹果", "苹果、", dun], "顿号是短语边界");

const zh = "我今天去公园，天气很好。";
eq(grows(zh, zh.indexOf("今")), [
    "今天",
    "我今天去公园，",
    zh,
], "中文：词、顿号前的短语、整句");

const semi = "wait here; then go home.";
eq(grows(semi, semi.indexOf("here") + 1), [
    "here",
    "wait here;",
    semi,
], "分号是短语边界");

const abbr = "Mr. Smith left. Then he returned.";
eq(grows(abbr, abbr.indexOf("Smith") + 1), [
    "Smith",
    "Mr. Smith left",
    "Mr. Smith left.",
    abbr,
], "缩写句点不拆句，再按一次选中段落");

const decimal = "pi is 3.14 today. Next starts.";
eq(grows(decimal, decimal.indexOf("today") + 1), [
    "today",
    "pi is 3.14 today",
    "pi is 3.14 today.",
    decimal,
], "小数点不拆句");

const us = "U.S. policy changed. Later it ended.";
eq(grows(us, us.indexOf("policy") + 1), [
    "policy",
    "U.S. policy changed",
    "U.S. policy changed.",
    us,
], "单字母缩写不拆句");

const list = "- alpha, beta\n- gamma";
eq(grows(list, list.indexOf("alpha") + 1), [
    "alpha",
    "alpha,",
    "alpha, beta",
    "- alpha, beta",
], "列表短语不越过下一条");

const wrapped = "- item one\n  wrapped here.\n- item two";
eq(grows(wrapped, wrapped.indexOf("wrapped") + 1), [
    "wrapped",
    "item one\n  wrapped here",
    "item one\n  wrapped here.",
    "- item one\n  wrapped here.",
], "列表续行和条目算在一起");

const heading = "# Title\nbody stays.";
eq(grows(heading, heading.indexOf("body") + 1), [
    "body",
    "body stays",
    "body stays.",
], "标题不并进下一段");

const thousands = "cost 1,000 dollars, then left.";
eq(grows(thousands, thousands.indexOf("dollars") + 1), [
    "dollars",
    "cost 1,000 dollars,",
    thousands,
], "数字里的逗号不是短语边界");

const afterWord = "hello world";
eq(grows(afterWord, afterWord.indexOf("hello") + "hello".length), ["hello", afterWord], "光标在单词末尾仍选中该词");

const gap = "hello   world";
eq(grows(gap, gap.indexOf("hello") + "hello".length + 2), ["world", "hello   world"], "空格更靠近右边时选中右边的词");

let from = english.indexOf("server");
let to = from;
let head = from + 3;
const steps: string[] = [];
for (let i = 0; i < 3; i++) {
    const next = growSelection(english, from, to, head);
    assert(next != null, "扩大不应中途停止");
    steps.push(english.slice(next!.from, next!.to));
    from = next!.from;
    to = next!.to;
    head = next!.to;
}
assert(shrinkSelection(english, from, to, head) !== null, "整句可以缩小");
const phrase = shrinkSelection(english, from, to, head)!;
assert(english.slice(phrase.from, phrase.to) === "a server may be little more than a desktop", "整句缩小到短语");
const word = shrinkSelection(english, phrase.from, phrase.to, phrase.to)!;
assert(english.slice(word.from, word.to) === "desktop", "短语缩小到光标一侧的单词");
assert(shrinkSelection(english, word.from, word.to, word.to) === null, "单词再缩小就收成光标");

assert(growSelection("", 0, 0, 0) === null, "空文档不动");
assert(growSelection(english, 0, english.length, english.length) === null, "已经是整句所在段落时不再扩大");

console.log("extend selection ok");
