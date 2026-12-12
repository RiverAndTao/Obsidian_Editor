import { examFilePath, isInlineExam, listExamSlots, maskStem, parseExam, serializeExam, setStemChoice } from "../src/exam-parse";

function assert(cond: boolean, message: string): void {
    if (!cond) throw new Error(message);
}

const sample = `
@stem
题干
- [x] A. 一
- [ ] B. 二

@answer
A

@analysis
因为 A。

@book
见图

@h 换成另一种问法
@stem
横向题干

@answer
B

@analysis
横向解析

@book
横向课本

@h 再换条件
@stem
第二道横向

@answer
C

@v 加深
@stem
纵向题干

@answer
见推导

@analysis
纵向解析

@book
纵向课本
`;

const doc = parseExam(sample);
assert(doc.base.stem.startsWith("题干"), "原题题干");
assert(doc.base.answer === "A", "原题答案");
assert(doc.base.analysis === "因为 A。", "原题解析");
assert(doc.base.book === "见图", "原题课本");
assert(doc.horizontal.length === 2, "两道横向");
assert(doc.horizontal[0].label === "换成另一种问法", "横向标题");
assert(doc.horizontal[0].answer === "B", "横向答案");
assert(doc.horizontal[1].stem === "第二道横向", "第二道横向题干");
assert(doc.vertical.length === 1 && doc.vertical[0].label === "加深", "一道纵向");
assert(doc.vertical[0].book === "纵向课本", "纵向课本");
assert(maskStem(doc.base.stem).includes("[ ] A.") && !maskStem(doc.base.stem).includes("[x]"), "题干去掉勾选");
const chosen = setStemChoice("- [ ] A. 一\n- [x] B. 二\n- [ ] C. 三", 0, true);
assert(chosen === "- [x] A. 一\n- [ ] B. 二\n- [ ] C. 三", "点 A 只保留 A");
const cleared = setStemChoice(chosen, 0, false);
assert(cleared === "- [ ] A. 一\n- [ ] B. 二\n- [ ] C. 三", "再点一次取消");
assert(!isInlineExam("q01\n"), "题号不是内嵌题");
assert(isInlineExam(sample), "带标记的是内嵌题");

const path = examFilePath("计算机自考/数据结构与算法 13003/真题/13003_2024_10.md", "q01");
assert(
    path === "计算机自考/数据结构与算法 13003/真题/.13003_2024_10/q01.md",
    `隐藏路径不对：${path}`
);
assert(examFilePath("真题/a.md", "file: q02.md") === "真题/.a/q02.md", "file: 前缀");

let threw = false;
try {
    examFilePath("真题/a.md", "../secret");
} catch {
    threw = true;
}
assert(threw, "拒绝跳出目录");

const emptyH = parseExam("@stem\n只有原题\n@answer\n1\n@h\n@answer\n2\n");
assert(emptyH.horizontal.length === 1 && emptyH.horizontal[0].stem === "", "允许先写标记再补题干");
assert(emptyH.horizontal[0].answer === "2", "空标题的横向仍收下答案");

const saved = serializeExam(doc);
const again = parseExam(saved);
assert(again.base.answer === "A" && again.base.book === "见图", "写回后原题还在");
assert(again.horizontal.length === 2 && again.horizontal[0].label === "换成另一种问法", "写回后横向标题还在");
assert(again.horizontal[1].answer === "C", "写回后第二道横向答案还在");
assert(again.vertical.length === 1 && again.vertical[0].stem === "纵向题干", "写回后纵向题干还在");
assert(serializeExam(parseExam(saved)) === saved, "再写一次不变");

const slots = listExamSlots(`# 卷一\n\n## 1. 第一题\n\n\`\`\`exam\nq01\n\`\`\`\n\n# 卷二\n\n## 2. 第二题\n\n\`\`\`exam\nq02\n\`\`\`\n`);
assert(slots.length === 2, "两道题");
assert(slots[0].spec === "q01" && slots[0].title === "1. 第一题" && slots[0].section === "卷一", "第一题的标题和大题");
assert(slots[1].section === "卷二" && slots[1].spec === "q02", "第二题换了大题");

console.log("exam-card ok");
