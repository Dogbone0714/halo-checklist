import { defineComponent, h } from "vue";

/** 清單圖示（剪貼板 + 勾選） */
export const ChecklistIcon = defineComponent({
  name: "ChecklistIcon",
  setup() {
    return () =>
      h(
        "svg",
        {
          xmlns: "http://www.w3.org/2000/svg",
          viewBox: "0 0 24 24",
          width: "1em",
          height: "1em",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        },
        [
          h("rect", { x: "5", y: "4", width: "14", height: "17", rx: "2" }),
          h("path", { d: "M9 2h6v4H9z" }),
          h("path", { d: "m8.5 12 1.5 1.5 3-3" }),
          h("path", { d: "M8.5 17h7" }),
        ]
      );
  },
});
