import {
  mergeAttributes,
  Node,
  ToolboxItem,
  VueNodeViewRenderer,
  type Editor,
  type ExtensionOptions,
  type Range,
} from "@halo-dev/richtext-editor";
import { markRaw } from "vue";
import ChecklistView from "./ChecklistView.vue";
import { ChecklistIcon } from "./icon";
import { DEFAULT_ITEMS, type ChecklistItem } from "./types";

export const CHECKLIST_NODE_NAME = "haloChecklist";

function defaultContent() {
  return {
    type: CHECKLIST_NODE_NAME,
    attrs: {
      title: "我的申辦清單",
      items: DEFAULT_ITEMS.map((i) => ({ ...i })),
    },
  };
}

function parseItems(element: HTMLElement): ChecklistItem[] {
  return Array.from(
    element.querySelectorAll<HTMLElement>(":scope > ul > li, :scope > ol > li")
  ).map((li) => {
    const textEl = li.querySelector<HTMLElement>(".halo-checklist__text");
    const noteEl = li.querySelector<HTMLElement>(".halo-checklist__note");
    return {
      text: (textEl ? textEl.textContent : li.textContent)?.trim() || "",
      note: noteEl?.textContent?.trim() || "",
    };
  });
}

export const ChecklistExtension = Node.create<ExtensionOptions>({
  name: CHECKLIST_NODE_NAME,
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      title: {
        default: "",
        parseHTML: (element) =>
          element.getAttribute("data-title") ??
          element.querySelector(".halo-checklist__title")?.textContent?.trim() ??
          "",
        renderHTML: () => ({}),
      },
      items: {
        default: [],
        parseHTML: (element) => parseItems(element),
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="halo-checklist"]' }];
  },

  /**
   * 輸出到文章 HTML 的結構。沒有安裝/啟用插件時也能以一般清單顯示；
   * 啟用插件後由前台腳本 checklist.js 加上勾選框、進度、匯出與列印功能。
   */
  renderHTML({ node, HTMLAttributes }) {
    const title: string = node.attrs.title || "";
    const items: ChecklistItem[] = (node.attrs.items || []).filter(
      (i: ChecklistItem) => i && i.text && i.text.trim()
    );
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "halo-checklist",
        "data-title": title,
        class: "halo-checklist",
      }),
      ["p", { class: "halo-checklist__title" }, title],
      [
        "ul",
        { class: "halo-checklist__list" },
        ...items.map((item) => {
          const children: unknown[] = [
            ["span", { class: "halo-checklist__text" }, item.text.trim()],
          ];
          if (item.note && item.note.trim()) {
            children.push([
              "span",
              { class: "halo-checklist__note" },
              item.note.trim(),
            ]);
          }
          return ["li", { class: "halo-checklist__item" }, ...children];
        }),
      ],
    ] as never;
  },

  addNodeView() {
    return VueNodeViewRenderer(ChecklistView);
  },

  addOptions() {
    return {
      ...this.parent?.(),
      getCommandMenuItems() {
        return {
          priority: 95,
          icon: markRaw(ChecklistIcon),
          title: "互動式清單",
          keywords: ["checklist", "qingdan", "清單", "申辦", "檢核", "todo"],
          command: ({ editor, range }: { editor: Editor; range: Range }) => {
            editor
              .chain()
              .focus()
              .deleteRange(range)
              .insertContent([defaultContent()])
              .run();
          },
        };
      },
      getToolboxItems({ editor }: { editor: Editor }) {
        return {
          priority: 95,
          component: markRaw(ToolboxItem),
          props: {
            editor,
            icon: markRaw(ChecklistIcon),
            title: "互動式清單",
            description: "讀者可打勾、匯出、列印的清單",
            action: () => {
              editor.chain().focus().insertContent([defaultContent()]).run();
            },
          },
        };
      },
    };
  },
});
