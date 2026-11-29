import { breakSentences } from "../src/break-sentences";

function assert(cond: boolean, message: string): void {
    if (!cond) {
        throw new Error(message);
    }
}

function eq(input: string, expected: string, message: string): void {
    const actual = breakSentences(input);
    if (actual !== expected) {
        throw new Error(`${message}\n--- actual ---\n${JSON.stringify(actual)}\n--- expected ---\n${JSON.stringify(expected)}`);
    }
}

const sample =
    "Servers span the widest range in cost and capability. At the low end, a server may be little more than a desktop computer without a screen or keyboard and cost a thousand dollars. These low-end servers are typically used for file storage, small business applications, or simple web serving. At the other extreme are supercomputers, which at the present consist of tens of thousands of processors and many terabytes of memory, and cost tens to hundreds of millions of dollars.";

const sampleOut =
    "Servers span the widest range in cost and capability. \n" +
    "At the low end, a server may be little more than a desktop computer without a screen or keyboard and cost a thousand dollars. \n" +
    "These low-end servers are typically used for file storage, small business applications, or simple web serving. \n" +
    "At the other extreme are supercomputers, which at the present consist of tens of thousands of processors and many terabytes of memory, and cost tens to hundreds of millions of dollars.";

eq(sample, sampleOut, "英文段落按句换行");
eq(sampleOut, sampleOut, "已经换行的英文不再拆");

eq("第一句。第二句！第三句？", "第一句。\n第二句！\n第三句？", "中文句末换行");
eq("第一句。\n第二句。", "第一句。\n第二句。", "中文已换行保持不变");
eq("结束。“下一句”还在。", "结束。\n“下一句”还在。", "句号后的开引号另起一行");
eq("他说完了。”下一句开始", "他说完了。”\n下一句开始", "句号和闭引号留在上一行");

eq("pi is 3.14 today. Next starts.", "pi is 3.14 today. \nNext starts.", "小数点不拆");
eq("Mr. Smith left. Then he returned.", "Mr. Smith left. \nThen he returned.", "称呼缩写不拆");
eq("U.S. policy changed. Later it ended.", "U.S. policy changed. \nLater it ended.", "单字母缩写不拆");
eq("e.g. this stays. Next one.", "e.g. this stays. \nNext one.", "e.g. 不拆");
eq("1. First sentence. Second sentence.", "1. First sentence. \nSecond sentence.", "行首编号不拆");
eq("in 1990. The war began.", "in 1990. \nThe war began.", "年份后的句号要拆");
eq("Wait... Next starts.", "Wait... \nNext starts.", "英文省略号");
eq("等等……下一句。", "等等……\n下一句。", "中文省略号");
eq("Really? Yes. Done!", "Really? \nYes. \nDone!", "问号和叹号");
eq("**end.** Next", "**end.** \nNext", "加粗外侧的句号");
eq("见 example.com 不拆. Next", "见 example.com 不拆. \nNext", "域名里的点不拆");
eq(sampleOut, breakSentences(breakSentences(sample)), "重复执行结果稳定");

assert(breakSentences("no period here") === "no period here", "没有句号就不动");
console.log("break sentences ok");
