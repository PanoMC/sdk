import { describe, expect, mock, test } from "bun:test";

mock.module("$app/env", () => ({ dev: false, building: false, browser: false }));
mock.module("../../lib/services/auth.js", () => ({ getCredentialsServerSide: async () => ({}) }));

const { applyPageLang } = await import("../hooks-server.js");

// The app layout renders <meta name="pano-lang">; the page hook copies it into <html lang> so the page is announced in
// the visitor's language and CSS uppercase follows it (Turkish "i" → "İ").

describe("applyPageLang", () => {
  const page = (lang, meta) =>
    `<!doctype html>\n<html lang="${lang}" class="x">\n<head>${meta}</head><body>i</body></html>`;

  test("copies the rendered language into <html lang>", () => {
    const out = applyPageLang(page("en", '<meta name="pano-lang" content="tr">'));
    expect(out).toContain('<html lang="tr" class="x">');
  });

  test("keeps region subtags", () => {
    expect(applyPageLang(page("en", '<meta name="pano-lang" content="pt-BR">'))).toContain('<html lang="pt-BR"');
  });

  test("leaves the page alone without the marker or with an invalid value", () => {
    const none = page("en", "");
    expect(applyPageLang(none)).toBe(none);
    const bad = page("en", '<meta name="pano-lang" content="tr&quot;><script>">');
    expect(applyPageLang(bad)).toBe(bad);
  });
});
