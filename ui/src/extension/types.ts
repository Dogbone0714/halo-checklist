export interface ChecklistItem {
  /** 項目文字 */
  text: string;
  /** 補充說明（選填），例如「正本＋影本各一份」 */
  note?: string;
}

export interface ChecklistAttrs {
  title: string;
  items: ChecklistItem[];
}

export const DEFAULT_ITEMS: ChecklistItem[] = [
  { text: "身分證正反面影本", note: "" },
  { text: "印章", note: "" },
];
