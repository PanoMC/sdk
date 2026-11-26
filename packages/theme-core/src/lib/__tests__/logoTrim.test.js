import { describe, expect, test } from "bun:test";
import { trimStyle } from "../logoTrim.js";

describe("trimStyle", () => {
  test("Pano's default logo (drawing 311×255 in 500×500) is scaled up and centred", () => {
    const box = { x0: 94 / 500, y0: 118 / 500, x1: 405 / 500, y1: 373 / 500 };
    const style = trimStyle(box);
    expect(Number(style.scale)).toBeCloseTo(500 / 311, 2);
    const [tx, ty] = style.translate.split(" ").map(parseFloat);
    expect(Math.abs(tx)).toBeLessThan(1);
    expect(Math.abs(ty)).toBeLessThan(3);
  });

  test("a logo without margin stays as it is", () => {
    expect(trimStyle({ x0: 0.01, y0: 0.02, x1: 0.99, y1: 0.98 })).toBeNull();
    expect(trimStyle(null)).toBeNull();
  });

  test("a nearly empty image is enlarged at most three times", () => {
    expect(trimStyle({ x0: 0.45, y0: 0.45, x1: 0.55, y1: 0.55 }).scale).toBe("3");
  });
});

import { logoTrimHeadStyle, parseLogoTrimCookie } from "../logoTrim.js";

describe("logo trim cookie", () => {
  test("a valid cookie renders the remembered trim for that logo", () => {
    const css = logoTrimHeadStyle("abc123~-1.2~-2.5~1.603");
    expect(css).toContain('img[data-logo-trim][src*="hash=abc123"]{translate:-1.2% -2.5%;scale:1.603}');
    expect(css).toContain(':not([src*="hash=abc123"])');
  });

  test("anything else only hides the unmeasured logos", () => {
    for (const bad of [undefined, "", "abc~1~2", 'x"]{}<~1~1~1', "abc~1~1~1~1", "abc~1e9~1~1"]) {
      expect(parseLogoTrimCookie(bad)).toBeNull();
      const css = logoTrimHeadStyle(bad);
      expect(css).not.toContain("scale:");
      expect(css).toContain("img[data-logo-trim]:not([data-logo-trimmed]){opacity:0");
    }
  });
});
