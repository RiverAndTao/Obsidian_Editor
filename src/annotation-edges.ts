/** 高亮两端的紫色光标：每一端只占它所在的那一行，不把换行后的整块外框拉进来。 */

export interface EdgeBox {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

function heightOf(box: EdgeBox): number {
    return box.bottom - box.top;
}

/**
 * 丢掉包住好几行的外框。换行后的 span 有时会混进一个从第一行顶到最后一行底的矩形，
 * 用它来画光标就会又偏又有两行高。
 */
export function lineFragments(rects: EdgeBox[]): EdgeBox[] {
    const usable = rects.filter((rect) => rect.right - rect.left >= 0.5 && heightOf(rect) >= 1);
    if (usable.length <= 1) {
        return usable;
    }
    const heights = usable.map(heightOf).sort((a, b) => a - b);
    const typical = heights[Math.floor((heights.length - 1) / 2)];
    const lines = usable.filter((rect) => heightOf(rect) <= typical * 1.65);
    return lines.length ? lines : usable;
}

function edgeOf(rects: EdgeBox[], edge: "start" | "end"): EdgeBox {
    const top = Math.min(...rects.map((rect) => rect.top));
    const heights = rects.map(heightOf).sort((a, b) => a - b);
    const bottom = top + heights[Math.floor((heights.length - 1) / 2)];
    if (edge === "start") {
        const left = Math.min(...rects.map((rect) => rect.left));
        return { left, right: left, top, bottom };
    }
    const right = Math.max(...rects.map((rect) => rect.right));
    return { left: right, right, top, bottom };
}

/** 第一行的左缘是起点，最后一行的右缘是终点。终点在起点左边是正常换行，不能当成测量失败。 */
export function gripEdges(rects: EdgeBox[]): { start: EdgeBox; end: EdgeBox } | null {
    const parts = lineFragments(rects);
    if (!parts.length) {
        return null;
    }
    const sorted = [...parts].sort((a, b) => a.top - b.top || a.left - b.left);
    const lines: EdgeBox[][] = [];
    for (const rect of sorted) {
        const mid = (rect.top + rect.bottom) / 2;
        const group = lines[lines.length - 1];
        if (!group) {
            lines.push([rect]);
            continue;
        }
        const band = group.reduce((sum, item) => sum + (item.top + item.bottom) / 2, 0) / group.length;
        const bandH = Math.max(...group.map(heightOf));
        if (Math.abs(mid - band) <= Math.max(4, bandH * 0.45)) {
            group.push(rect);
        } else {
            lines.push([rect]);
        }
    }
    const start = edgeOf(lines[0], "start");
    const end = edgeOf(lines[lines.length - 1], "end");
    if (lines.length === 1 && end.right - start.left < 2) {
        return null;
    }
    return { start, end };
}
