import { addons } from "storybook/manager-api";
import { create } from "storybook/theming/create";

addons.setConfig({
  theme: create({
    base: "light",
    brandTitle: "墨呈 · MorphDoc UI",
    brandUrl: "https://github.com/TidaltoLabs/MorphDoc"
  })
});
