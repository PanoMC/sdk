import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { installModalStacking } from "../modalStacking.js";

// A modal inside an ancestor that creates a stacking context is painted under the body-level backdrop. While it is
// open, those ancestors are neutralised; when it is hidden, their own inline styles come back.

function setup() {
  const win = new Window({ url: "https://site.test/post/1" });
  const doc = win.document;
  doc.body.innerHTML = `
    <div id="layout" style="isolation: isolate">
      <section id="band" style="transform: translateY(10px); color: red">
        <div id="plain">
          <div id="modal" class="modal"></div>
        </div>
      </section>
    </div>`;
  return { win, doc, $: (id) => doc.getElementById(id) };
}

const fire = (win, el, type) => el.dispatchEvent(new win.Event(type, { bubbles: true }));

describe("modal stacking", () => {
  test("neutralises stacking-context ancestors while a modal is shown and restores them on hide", () => {
    const { win, doc, $ } = setup();
    const uninstall = installModalStacking(doc);

    fire(win, $("modal"), "show.bs.modal");
    expect($("layout").style.getPropertyValue("isolation")).toBe("auto");
    expect($("layout").style.getPropertyPriority("isolation")).toBe("important");
    expect($("band").style.getPropertyValue("transform")).toBe("none");
    expect($("plain").getAttribute("style")).toBeNull();

    fire(win, $("modal"), "hidden.bs.modal");
    expect($("layout").style.getPropertyValue("isolation")).toBe("isolate");
    expect($("band").style.getPropertyValue("transform")).toBe("translateY(10px)");
    expect($("band").style.getPropertyValue("color")).toBe("red");
    expect($("band").style.getPropertyValue("filter")).toBe("");

    uninstall();
  });

  test("covers offcanvas panels and restores everything when uninstalled while open", () => {
    const { win, doc, $ } = setup();
    const uninstall = installModalStacking(doc);

    fire(win, $("modal"), "show.bs.offcanvas");
    expect($("band").style.getPropertyValue("transform")).toBe("none");

    uninstall();
    expect($("band").style.getPropertyValue("transform")).toBe("translateY(10px)");
    expect($("layout").style.getPropertyValue("isolation")).toBe("isolate");

    // After uninstall the listeners are gone.
    fire(win, $("modal"), "show.bs.modal");
    expect($("band").style.getPropertyValue("transform")).toBe("translateY(10px)");
  });
});
