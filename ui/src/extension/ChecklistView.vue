<script lang="ts" setup>
import { NodeViewWrapper, type NodeViewProps } from "@halo-dev/richtext-editor";
import { computed, ref } from "vue";
import { ChecklistIcon } from "./icon";
import type { ChecklistItem } from "./types";

const props = defineProps<NodeViewProps>();

const title = computed<string>({
  get: () => props.node.attrs.title || "",
  set: (value) => props.updateAttributes({ title: value }),
});

const items = computed<ChecklistItem[]>(() =>
  Array.isArray(props.node.attrs.items) ? props.node.attrs.items : []
);

const editable = computed(() => props.editor.isEditable);

function commit(next: ChecklistItem[]) {
  props.updateAttributes({ items: next.map((i) => ({ ...i })) });
}

function updateItem(index: number, patch: Partial<ChecklistItem>) {
  const next = items.value.map((i) => ({ ...i }));
  next[index] = { ...next[index], ...patch };
  commit(next);
}

function addItem(after?: number) {
  const next = items.value.map((i) => ({ ...i }));
  const at = after === undefined ? next.length : after + 1;
  next.splice(at, 0, { text: "", note: "" });
  commit(next);
  focusLater(at);
}

function removeItem(index: number) {
  const next = items.value.filter((_, i) => i !== index);
  commit(next);
}

function moveItem(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= items.value.length) return;
  const next = items.value.map((i) => ({ ...i }));
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  commit(next);
}

const listRef = ref<HTMLElement>();
function focusLater(index: number) {
  setTimeout(() => {
    const inputs = listRef.value?.querySelectorAll<HTMLInputElement>(
      "input.hc-editor__text"
    );
    inputs?.[index]?.focus();
  }, 30);
}

function onTextKeydown(e: KeyboardEvent, index: number) {
  if (e.isComposing) return;
  if (e.key === "Enter") {
    e.preventDefault();
    addItem(index);
  } else if (
    e.key === "Backspace" &&
    !items.value[index].text &&
    !items.value[index].note &&
    items.value.length > 1
  ) {
    e.preventDefault();
    removeItem(index);
    focusLater(Math.max(0, index - 1));
  }
}

// 批次貼上：每行一個項目，可用「｜」或「|」分隔補充說明
const bulkMode = ref(false);
const bulkText = ref("");

function openBulk() {
  bulkText.value = items.value
    .map((i) => (i.note ? `${i.text} | ${i.note}` : i.text))
    .join("\n");
  bulkMode.value = true;
}

function applyBulk() {
  const next = bulkText.value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)、]|\[[ xX]?\])\s*/, ""))
    .map((line) => {
      const [text, ...rest] = line.split(/[|｜]/);
      return { text: (text || "").trim(), note: rest.join("|").trim() };
    })
    .filter((i) => i.text);
  commit(next);
  bulkMode.value = false;
}

function stop(e: Event) {
  // 避免輸入框中的按鍵被編輯器攔截
  e.stopPropagation();
}
</script>

<template>
  <node-view-wrapper
    as="div"
    class="hc-editor"
    :class="{ 'hc-editor--selected': selected }"
  >
    <div class="hc-editor__header" contenteditable="false">
      <span class="hc-editor__badge">
        <ChecklistIcon />
        互動式清單
      </span>
      <div v-if="editable" class="hc-editor__actions">
        <button
          type="button"
          class="hc-editor__btn"
          @click="bulkMode ? applyBulk() : openBulk()"
        >
          {{ bulkMode ? "套用" : "批次編輯" }}
        </button>
        <button
          v-if="bulkMode"
          type="button"
          class="hc-editor__btn"
          @click="bulkMode = false"
        >
          取消
        </button>
      </div>
    </div>

    <div class="hc-editor__body" contenteditable="false">
      <input
        v-model.lazy="title"
        class="hc-editor__title"
        placeholder="清單標題，例如：我的申辦清單"
        :readonly="!editable"
        @keydown="stop"
        @paste="stop"
      />

      <template v-if="bulkMode">
        <textarea
          v-model="bulkText"
          class="hc-editor__bulk"
          rows="8"
          placeholder="每行一個項目，可用「|」分隔補充說明，例如：&#10;身分證正反面影本 | 需加註用途&#10;公司大小章"
          @keydown="stop"
          @paste="stop"
        />
        <p class="hc-editor__hint">
          每行一個項目；「項目 | 補充說明」。開頭的「-」「1.」「[ ]」會自動移除。
        </p>
      </template>

      <ol v-else ref="listRef" class="hc-editor__list">
        <li v-for="(item, index) in items" :key="index" class="hc-editor__item">
          <span class="hc-editor__box" aria-hidden="true" />
          <div class="hc-editor__fields">
            <input
              class="hc-editor__text"
              :value="item.text"
              placeholder="項目，例如：公司章程"
              :readonly="!editable"
              @change="updateItem(index, { text: ($event.target as HTMLInputElement).value })"
              @keydown="stop($event); onTextKeydown($event, index)"
              @paste="stop"
            />
            <input
              class="hc-editor__note"
              :value="item.note || ''"
              placeholder="補充說明（選填）"
              :readonly="!editable"
              @change="updateItem(index, { note: ($event.target as HTMLInputElement).value })"
              @keydown="stop"
              @paste="stop"
            />
          </div>
          <div v-if="editable" class="hc-editor__item-actions">
            <button
              type="button"
              title="上移"
              :disabled="index === 0"
              @click="moveItem(index, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              title="下移"
              :disabled="index === items.length - 1"
              @click="moveItem(index, 1)"
            >
              ↓
            </button>
            <button type="button" title="刪除" @click="removeItem(index)">
              ✕
            </button>
          </div>
        </li>
      </ol>

      <button
        v-if="editable && !bulkMode"
        type="button"
        class="hc-editor__add"
        @click="addItem()"
      >
        ＋ 新增項目
      </button>
    </div>
  </node-view-wrapper>
</template>

<style scoped>
.hc-editor {
  margin: 0.75em 0;
  border: 1px solid var(--ui-color-border, #e5e7eb);
  border-radius: 8px;
  background: var(--ui-color-surface-subtle, #fafafa);
  overflow: hidden;
}
.hc-editor--selected {
  outline: 2px solid var(--ui-color-info, #2563eb);
  outline-offset: 1px;
}
.hc-editor__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--ui-color-border, #e5e7eb);
  background: var(--ui-color-surface-muted, #f3f4f6);
  font-size: 12px;
  color: var(--ui-color-foreground-secondary, #4b5563);
}
.hc-editor__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
}
.hc-editor__actions {
  display: flex;
  gap: 6px;
}
.hc-editor__btn {
  border: 1px solid var(--ui-color-border-strong, #d1d5db);
  border-radius: 4px;
  background: var(--ui-color-surface, #fff);
  color: inherit;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
}
.hc-editor__btn:hover {
  background: var(--ui-color-surface-muted, #f9fafb);
}
.hc-editor__body {
  padding: 10px 12px 12px;
}
.hc-editor input,
.hc-editor textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  padding: 4px 6px;
  font: inherit;
  color: inherit;
  outline: none;
}
.hc-editor input:hover,
.hc-editor input:focus,
.hc-editor textarea {
  border-color: var(--ui-color-border-strong, #d1d5db);
  background: var(--ui-color-surface, #fff);
}
.hc-editor .hc-editor__title {
  font-weight: 700;
  font-size: 1.05em;
  margin-bottom: 6px;
}
.hc-editor__list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.hc-editor__item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 2px 0;
  margin: 0;
}
.hc-editor__item::before,
.hc-editor__item::marker {
  content: none;
}
.hc-editor .hc-editor__box {
  flex: none;
  width: 16px;
  height: 16px;
  /* 與單行輸入框置中對齊：(行高 + 上下 padding 與邊框 10px - 方框 16px) / 2。
     不用 margin：Halo 2.28 的內容樣式會把它重設為 0 */
  position: relative;
  top: calc((1lh - 6px) / 2);
  border: 2px solid var(--ui-color-foreground-subtle, #9ca3af);
  border-radius: 4px;
}
.hc-editor__fields {
  flex: 1;
  min-width: 0;
}
.hc-editor .hc-editor__note {
  font-size: 0.85em;
  color: var(--ui-color-foreground-muted, #6b7280);
}
.hc-editor__item-actions {
  display: flex;
  gap: 2px;
  opacity: 0.35;
  margin-top: 3px;
}
.hc-editor__item:hover .hc-editor__item-actions {
  opacity: 1;
}
.hc-editor__item-actions button {
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 2px 5px;
  border-radius: 4px;
  color: var(--ui-color-foreground-secondary, #4b5563);
}
.hc-editor__item-actions button:hover:not(:disabled) {
  background: var(--ui-color-surface-hover, #e5e7eb);
}
.hc-editor__item-actions button:disabled {
  opacity: 0.3;
  cursor: default;
}
.hc-editor__add {
  margin-top: 6px;
  border: 1px dashed var(--ui-color-border-strong, #d1d5db);
  border-radius: 6px;
  background: transparent;
  width: 100%;
  padding: 6px;
  color: var(--ui-color-info, #2563eb);
  cursor: pointer;
}
.hc-editor__add:hover {
  background: var(--ui-color-info-soft, #eff6ff);
}
.hc-editor__bulk {
  resize: vertical;
  min-height: 140px;
}
.hc-editor__hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--ui-color-foreground-muted, #6b7280);
}
</style>
