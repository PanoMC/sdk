import { afterEach, describe, expect, test } from "bun:test";
import { rollup } from "rollup";
import path from "node:path";
import { failOnUnresolvedImport } from "../../index.js";
import { cleanup, makePlugin } from "./_fixture.js";

afterEach(cleanup);

/** Bundles `entry` the way the server build does: nothing external, every warning through the kit's guard. */
async function bundle(root, entry) {
  const build = await rollup({
    input: path.join(root, entry),
    onwarn: (warning, handler) => {
      failOnUnresolvedImport(warning);
      handler(warning);
    },
  });
  await build.close();
}

describe("failOnUnresolvedImport", () => {
  test("ignores every other warning", () => {
    expect(() => failOnUnresolvedImport({ code: "CIRCULAR_DEPENDENCY", message: "x" })).not.toThrow();
  });

  test("svelte-i18n points to the SDK language helper", () => {
    expect(() =>
      failOnUnresolvedImport({ code: "UNRESOLVED_IMPORT", exporter: "svelte-i18n", id: "/p/Gallery.svelte", message: "" }),
    ).toThrow(/Cannot resolve 'svelte-i18n' \(imported by \/p\/Gallery\.svelte\)\..*@panomc\/sdk\/utils\/language/);
  });

  test("another package asks for a dependency", () => {
    expect(() => failOnUnresolvedImport({ code: "UNRESOLVED_IMPORT", exporter: "left-pad", message: "" })).toThrow(
      /Cannot resolve 'left-pad'\. Add the package to the plugin's dependencies/,
    );
  });

  test("a build with an unresolvable bare import stops", async () => {
    const root = makePlugin({ "src/view.js": 'import { _ } from "svelte-i18n";\nexport const t = _;\n' });

    await expect(bundle(root, "src/view.js")).rejects.toThrow(/Cannot resolve 'svelte-i18n'/);
  });

  test("a build whose imports all resolve passes", async () => {
    const root = makePlugin({
      "src/view.js": 'import { round } from "./round.js";\nexport const t = round(1);\n',
      "src/round.js": "export const round = (n) => Math.round(n);\n",
    });

    await expect(bundle(root, "src/view.js")).resolves.toBeUndefined();
  });
});
