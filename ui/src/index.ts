import { definePlugin } from "@halo-dev/console-shared";
import { ChecklistExtension } from "./extension";

export default definePlugin({
  components: {},
  routes: [],
  extensionPoints: {
    "default:editor:extension:create": () => [ChecklistExtension],
  },
});
