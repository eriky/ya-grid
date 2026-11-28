/**
 * Fenwick-tree (Binary Indexed Tree) offset index for variable-height virtual scrolling.
 *
 * Stores one total slot height per displayed row (row height + expanded detail height if any),
 * supporting:
 * - O(n) initial build (under 1ms for 100k rows)
 * - O(log n) single-row height update
 * - O(log n) prefix-sum offset lookup (`getRowOffset`)
 * - O(log n) offset-to-row-index binary lifting (`findRowAtOffset`)
 * - Clamped visible window calculation (`computeRange`)
 */
export interface VirtualRangeResult {
  start: number;
  end: number;
  padTop: number;
  padBottom: number;
  totalHeight: number;
  clampedScrollTop: number;
}

export class VirtualHeightIndex {
  private count = 0;
  private heights = new Float64Array(0);
  /** 1-indexed Fenwick tree of `heights`. */
  private bit = new Float64Array(1);
  private totalHeight = 0;
  /** Highest power of two <= count, cached for O(log n) binary lifting. */
  private maxPow2 = 1;

  getCount(): number {
    return this.count;
  }

  getTotalHeight(): number {
    return this.totalHeight;
  }

  getRowHeight(index: number): number {
    if (index < 0 || index >= this.count) return 0;
    return this.heights[index]!;
  }

  /**
   * Rebuilds the height index in O(n) for `count` rows using `heightForIndex(i)`.
   */
  build(count: number, heightForIndex: (index: number) => number): void {
    this.count = Math.max(0, count);
    if (this.heights.length < this.count) {
      this.heights = new Float64Array(this.count);
      this.bit = new Float64Array(this.count + 1);
    } else {
      this.bit.fill(0, 0, this.count + 1);
    }

    let total = 0;
    for (let i = 0; i < this.count; i++) {
      const h = Math.max(1, heightForIndex(i));
      this.heights[i] = h;
      total += h;
      const idx = i + 1;
      this.bit[idx] = this.bit[idx]! + h;
      const parent = idx + (idx & -idx);
      if (parent <= this.count) {
        this.bit[parent] = this.bit[parent]! + this.bit[idx]!;
      }
    }

    this.totalHeight = total;
    let p = 1;
    while (p * 2 <= this.count) p *= 2;
    this.maxPow2 = p;
  }

  /**
   * Updates row `index`'s height in O(log n). Returns `delta = newHeight - oldHeight`.
   */
  updateHeight(index: number, nextHeight: number): number {
    if (index < 0 || index >= this.count) return 0;
    const clamped = Math.max(1, nextHeight);
    const prev = this.heights[index]!;
    const delta = clamped - prev;
    if (delta === 0) return 0;

    this.heights[index] = clamped;
    this.totalHeight += delta;
    for (let i = index + 1; i <= this.count; i += i & -i) {
      this.bit[i] = this.bit[i]! + delta;
    }
    return delta;
  }

  /**
   * Sum of heights of rows `[0 .. index - 1]` (i.e. top pixel offset of row `index`).
   * For `index >= count`, returns `totalHeight`.
   */
  getRowOffset(index: number): number {
    if (index <= 0 || this.count === 0) return 0;
    if (index >= this.count) return this.totalHeight;
    let sum = 0;
    for (let i = index; i > 0; i -= i & -i) {
      sum += this.bit[i]!;
    }
    return sum;
  }

  /**
   * Returns the index of the row spanning `offset` (largest `i` with `getRowOffset(i) <= offset`),
   * clamped to `[0, count - 1]`. Returns 0 when empty.
   */
  findRowAtOffset(offset: number): number {
    if (this.count === 0 || offset <= 0) return 0;
    if (offset >= this.totalHeight) return this.count - 1;

    // Binary lifting: find largest prefix length `pos` with prefixSum(pos) <= offset.
    // Because all heights >= 1, row `pos` starts at prefixSum(pos) <= offset and ends > offset.
    let pos = 0;
    let acc = 0;
    for (let step = this.maxPow2; step > 0; step >>= 1) {
      const next = pos + step;
      if (next <= this.count && acc + this.bit[next]! <= offset) {
        acc += this.bit[next]!;
        pos = next;
      }
    }
    return Math.min(this.count - 1, pos);
  }

  /**
   * Computes the visible row range `[start, end)` and top/bottom padding for `scrollTop`.
   * Clamps `scrollTop` to `[0, max(0, totalHeight - viewportHeight)]` so a stale scroll
   * offset (e.g. after filtering shrinks the dataset) never renders a blank viewport.
   */
  computeRange(scrollTop: number, viewportHeight: number, overscan: number): VirtualRangeResult {
    if (this.count === 0) {
      return {
        start: 0,
        end: 0,
        padTop: 0,
        padBottom: 0,
        totalHeight: 0,
        clampedScrollTop: 0,
      };
    }

    const safeViewport = Math.max(1, viewportHeight);
    const maxScrollTop = Math.max(0, this.totalHeight - safeViewport);
    const clampedScrollTop = Math.min(Math.max(0, scrollTop), maxScrollTop);

    const firstVisible = this.findRowAtOffset(clampedScrollTop);
    const lastVisible = this.findRowAtOffset(clampedScrollTop + safeViewport);

    const start = Math.max(0, firstVisible - overscan);
    // Keep +1 past lastVisible so a partially visible bottom row is always covered
    const end = Math.min(this.count, lastVisible + 1 + overscan);
    const padTop = this.getRowOffset(start);
    const endOffset = this.getRowOffset(end);
    const padBottom = Math.max(0, this.totalHeight - endOffset);

    return {
      start,
      end,
      padTop,
      padBottom,
      totalHeight: this.totalHeight,
      clampedScrollTop,
    };
  }
}
