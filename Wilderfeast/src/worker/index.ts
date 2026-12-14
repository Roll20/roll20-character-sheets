import { version } from "../data/Version";
import { rollAction } from "./roll-action";

// Handle sheet version
on("sheet:opened", () => {
  setAttrs({ version }, { silent: true });
});

// Handle conditions that affect other attributes
on("change:fatigued change:fatigued_level", () => {
  getAttrs(["fatigued", "fatigued_level"], (values) => {
    const level = values.fatigued === "on" ? Number(values.fatigued_level) : 0;
    setAttrs({ hp_mod: -level }, { silent: true });
  });
});

// Handle attributes with an underscore_max attribute
for (const field of ["hp", "tool_durability", "harmony"]) {
  on(`change:${field}`, (event) => {
    if (event.sourceType !== "player") return;

    getAttrs([field, `${field}_max`, `${field}_mod`], (values) => {
      const highest = Number(values[`${field}_max`]) + (Number(values[`${field}_mod`]) || 0);
      if (Number(values[field]) > highest) {
        setAttrs({ [field]: highest }, { silent: true });
      }
    });
  });
}

// Roll buttons
on("clicked:focus_up", () => rollAction("focus"));
on("clicked:go_wild", () => rollAction("wild"));
