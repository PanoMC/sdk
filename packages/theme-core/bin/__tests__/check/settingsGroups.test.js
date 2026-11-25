import { describe, expect, test } from "bun:test";
import { at, check, makeTheme } from "./helpers.js";

const withSchema = (schema) => makeTheme({ config: `export default { views: {}, settingsSchema: ${JSON.stringify(schema)} };\n` });
const schemaErrors = async (schema) => at(await check(withSchema(schema)), "error").filter((m) => m.includes("settingsSchema"));

describe("settingsSchema.groups", () => {
  test("groups of base and theme tabs pass, and defaultTab may be a group", async () => {
    const errors = await schemaErrors({
      tabs: { style: ["myColor"] },
      groups: { "grp-general": ["general", "logo", "style"], "grp-top": ["navbar", "header"] },
      defaultTab: "grp-general",
    });
    expect(errors).toEqual([]);
  });

  test("an unknown member tab is an error", async () => {
    const errors = await schemaErrors({ groups: { "grp-a": ["general", "nope"] } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("'nope'");
  });

  test("a tab in two groups is an error", async () => {
    const errors = await schemaErrors({ groups: { "grp-a": ["general"], "grp-b": ["general"] } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("one group only");
  });

  test("a group id that is already a tab id is an error", async () => {
    const errors = await schemaErrors({ groups: { logo: ["general"] } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("already a tab id");
  });
});
