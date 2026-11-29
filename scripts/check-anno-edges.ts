import { gripEdges, lineFragments, type EdgeBox } from "../src/annotation-edges";

function assert(cond: boolean, message: string): void {
    if (!cond) {
        throw new Error(message);
    }
}

function eqBox(actual: EdgeBox, expected: EdgeBox, message: string): void {
    const same =
        actual.left === expected.left &&
        actual.right === expected.right &&
        actual.top === expected.top &&
        actual.bottom === expected.bottom;
    if (!same) {
        throw new Error(`${message}\nactual ${JSON.stringify(actual)}\nexpected ${JSON.stringify(expected)}`);
    }
}

const single: EdgeBox[] = [{ left: 40, right: 180, top: 10, bottom: 32 }];
const one = gripEdges(single);
assert(one !== null, "单行有结果");
eqBox(one!.start, { left: 40, right: 40, top: 10, bottom: 32 }, "单行起点");
eqBox(one!.end, { left: 180, right: 180, top: 10, bottom: 32 }, "单行终点");
assert(one!.start.bottom - one!.start.top === 22, "单行起点只有一行高");

// 浏览器里量到的软换行：第二行右缘仍在第一行左缘的右边，但旧逻辑会拿整块外框
const soft: EdgeBox[] = [
    { left: 100.4, right: 310.4, top: 33.7, bottom: 55.3 },
    { left: 32, right: 226, top: 59.3, bottom: 80.9 },
];
const wrapped = gripEdges(soft);
assert(wrapped !== null, "软换行有结果");
eqBox(wrapped!.start, { left: 100.4, right: 100.4, top: 33.7, bottom: 55.3 }, "软换行起点在第一行左缘");
eqBox(wrapped!.end, { left: 226, right: 226, top: 59.3, bottom: 80.9 }, "软换行终点在第二行右缘");
assert(wrapped!.start.bottom - wrapped!.start.top < 30, "起点不是两行高");
assert(wrapped!.end.bottom - wrapped!.end.top < 30, "终点不是两行高");

// 第二行很短，终点跑到起点左边。这是光标错位和两行高的直接原因
const shortTail: EdgeBox[] = [
    { left: 250, right: 310, top: 10, bottom: 32 },
    { left: 32, right: 80, top: 36, bottom: 58 },
];
const tail = gripEdges(shortTail);
assert(tail !== null, "短续行不能当成测量失败");
eqBox(tail!.start, { left: 250, right: 250, top: 10, bottom: 32 }, "短续行起点留在第一行");
eqBox(tail!.end, { left: 80, right: 80, top: 36, bottom: 58 }, "短续行终点留在第二行");

const withUnion: EdgeBox[] = [
    { left: 32, right: 310, top: 10, bottom: 58 },
    { left: 250, right: 310, top: 10, bottom: 32 },
    { left: 32, right: 80, top: 36, bottom: 58 },
];
assert(lineFragments(withUnion).length === 2, "丢掉两行高的外框");
const cleaned = gripEdges(withUnion);
assert(cleaned !== null, "混有外框时仍能定位");
eqBox(cleaned!.start, { left: 250, right: 250, top: 10, bottom: 32 }, "外框不把起点拉到最左边");
eqBox(cleaned!.end, { left: 80, right: 80, top: 36, bottom: 58 }, "外框不把终点拉到最右边");
assert(cleaned!.start.bottom - cleaned!.start.top === 22, "外框不把起点拉成两行");

const hard: EdgeBox[] = [
    { left: 68.4, right: 198.4, top: 108.9, bottom: 130.4 },
    { left: 32, right: 114, top: 134.5, bottom: 156 },
];
const broken = gripEdges(hard);
assert(broken !== null, "硬换行有结果");
eqBox(broken!.start, { left: 68.4, right: 68.4, top: 108.9, bottom: 130.4 }, "硬换行起点");
eqBox(broken!.end, { left: 114, right: 114, top: 134.5, bottom: 156 }, "硬换行终点");

const three: EdgeBox[] = [
    { left: 90, right: 300, top: 0, bottom: 20 },
    { left: 10, right: 300, top: 24, bottom: 44 },
    { left: 10, right: 140, top: 48, bottom: 68 },
];
const mid = gripEdges(three);
assert(mid !== null, "三行有结果");
eqBox(mid!.start, { left: 90, right: 90, top: 0, bottom: 20 }, "三行起点只看第一行");
eqBox(mid!.end, { left: 140, right: 140, top: 48, bottom: 68 }, "三行终点只看最后一行");

assert(gripEdges([]) === null, "没有矩形");
assert(gripEdges([{ left: 10, right: 11, top: 4, bottom: 24 }]) === null, "窄到没有宽度就放弃");

console.log("annotation edges ok");
