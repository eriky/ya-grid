export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
  }
  return el;
}

export function truncateLabel(text: string, maxChars: number): string {
  if (maxChars <= 1) return text.slice(0, 1);
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

export function seriesColorVar(index: number, override?: string): string {
  if (override) return override;
  const slot = (index % 8) + 1;
  return `var(--st-chart-${slot})`;
}

/** Paint of shapes and text that the page's CSS (classes, theme tokens) decides. */
const EXPORTED_PAINT_PROPS = ['fill', 'fill-opacity', 'opacity'] as const;
const EXPORTED_STROKE_PROPS = [
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
] as const;
const EXPORTED_TEXT_PROPS = [
  'font-family',
  'font-size',
  'font-weight',
  'font-variant-numeric',
] as const;
/** Values a standalone SVG has anyway: writing them out would only make the file bigger. */
const EXPORT_DEFAULTS: Record<string, string> = {
  'fill-opacity': '1',
  opacity: '1',
  'stroke-width': '1px',
  'stroke-dasharray': 'none',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-opacity': '1',
  'font-weight': '400',
  'font-variant-numeric': 'normal',
};

/** The colour actually painted behind `el`: its own background or the nearest ancestor's. */
function resolveBackgroundColor(el: Element | null): string {
  for (let cur = el; cur; cur = cur.parentElement) {
    const bg = getComputedStyle(cur).backgroundColor;
    if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return bg;
  }
  return '#ffffff';
}

/**
 * Copies the chart's SVG with its look written into the copy, so that the exported `.svg`
 * (or the `.png` drawn from it) looks the same outside the page: the styles that come from
 * CSS classes, `var(--...)` references and `light-dark()` colours, all as the browser
 * computed them for the theme on screen, and the background the chart sits on.
 */
export function serializeInlinedSvg(svg: SVGSVGElement, styleSource: HTMLElement): string {
  // No `xmlns` attribute by hand: XMLSerializer writes the namespace of the root itself, and
  // a second one makes the file invalid XML in serializers that follow the spec to the letter
  const clone = svg.cloneNode(true) as SVGSVGElement;

  const canCompute = typeof getComputedStyle === 'function';
  const computed = canCompute ? getComputedStyle(styleSource) : null;
  const resolveCssValue = (raw: string): string => {
    if (!computed || !raw.includes('var(')) return raw;
    return raw.replace(/var\((--[a-zA-Z0-9_-]+)(?:,\s*([^)]+))?\)/g, (_m, name: string, fb) => {
      const val = computed.getPropertyValue(name).trim();
      if (val) return resolveCssValue(val);
      return fb ? resolveCssValue(fb.trim()) : '';
    });
  };

  const font = computed?.fontFamily || 'system-ui, -apple-system, sans-serif';
  clone.style.fontFamily = font;

  const props = ['fill', 'stroke', 'color', 'stop-color'];
  // The copy has the same tree as the chart on screen: the two lists pair up node by node
  const liveNodes: Element[] = [svg, ...svg.querySelectorAll('*')];
  const cloneNodes: Element[] = [clone, ...clone.querySelectorAll('*')];
  for (let i = 0; i < cloneNodes.length; i++) {
    const node = cloneNodes[i] as SVGElement;
    for (const prop of props) {
      const attr = node.getAttribute(prop);
      if (attr?.includes('var(')) {
        node.setAttribute(prop, resolveCssValue(attr));
      }
    }
    const styleAttr = node.getAttribute('style');
    if (styleAttr?.includes('var(')) {
      node.setAttribute('style', resolveCssValue(styleAttr));
    }

    const live = liveNodes[i];
    const tag = node.tagName.toLowerCase();
    // Groups and the root only pass styles down, and every shape below gets its own
    if (!canCompute || !live || i === 0 || tag === 'g') continue;
    const cs = getComputedStyle(live);
    const inline = (prop: string) => {
      const val = cs.getPropertyValue(prop).trim();
      if (!val || EXPORT_DEFAULTS[prop] === val) return;
      node.style.setProperty(prop, val);
      // The computed colour replaces the attribute, which may still hold `light-dark(...)`
      if (prop === 'fill' || prop === 'stroke') node.removeAttribute(prop);
    };
    for (const prop of EXPORTED_PAINT_PROPS) inline(prop);
    inline('stroke');
    const stroke = cs.getPropertyValue('stroke').trim();
    if (stroke && stroke !== 'none') {
      for (const prop of EXPORTED_STROKE_PROPS) inline(prop);
    }
    if (tag === 'text' || tag === 'tspan') {
      for (const prop of EXPORTED_TEXT_PROPS) inline(prop);
    }
  }

  // A background of its own: a transparent image would show the viewer's page behind it,
  // which is unreadable when that is light and the chart was exported from a dark theme
  const background = svgEl('rect', {
    width: '100%',
    height: '100%',
    fill: canCompute ? resolveBackgroundColor(styleSource) : '#ffffff',
  });
  clone.insertBefore(background, clone.firstChild);

  return new XMLSerializer().serializeToString(clone);
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSvgToPng(
  svgMarkup: string,
  width: number,
  height: number,
  fileName: string,
): Promise<void> {
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });
    ctx.scale(dpr, dpr);
    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (pngBlob) triggerBlobDownload(pngBlob, fileName);
  } finally {
    URL.revokeObjectURL(url);
  }
}
