# halo-checklist 互動式清單

Halo 2.x 插件：在文章編輯器加入「互動式清單」區塊，讓讀者能**逐項打勾、匯出或列印**「我的申辦清單」。

適合〈一站式公司登記〉、〈公司申辦文件〉、〈備審資料準備清單〉這類「準備什麼文件、照什麼步驟走」的文章，讓文章從「讀完就走」變成「辦事時會開著用的工具」。

## 功能

**編輯器（後台）**
- 工具箱或 `/` 指令選單輸入「清單」即可插入「互動式清單」區塊
- 可編輯清單標題、每個項目，以及選填的補充說明（例如「正本＋影本各一份」）
- 項目可新增、刪除、上下移動；在項目上按 Enter 會新增下一項
- 「批次編輯」：一次貼上多行文字，每行一項，用 `項目 | 補充說明` 分隔

**前台（讀者）**
- 每個項目前有勾選框，點文字也能勾選
- 勾選進度自動保存在讀者瀏覽器（localStorage），下次開啟仍在
- 進度條：「已完成 3 / 10」，全部完成會變色
- **列印**：只印出這份清單（含勾選狀態、來源網址與日期），不會印出整篇文章
- **匯出**：下載成 `.txt` 文字檔（☐ / ☑ 格式）
- **複製**：複製清單文字，可貼到 LINE、記事本
- **重設**：清除所有勾選
- 支援 PJAX / Swup 無刷新換頁主題；未啟用插件時清單仍會以一般清單顯示

## 安裝

1. 到 [Releases](https://github.com/dogbone0714/halo-checklist/releases) 下載最新的 `halo-checklist-x.y.z.jar`
2. Halo 後台 → 插件 → 安裝 → 上傳 jar，並啟用
3. 編輯文章時，於工具箱或 `/` 選單選擇「互動式清單」

需求：Halo **2.21.0** 以上。

## 開發

需要 JDK 21、Node.js 20+、pnpm。

```bash
# 建置前端（輸出到 src/main/resources/console）
cd ui && pnpm install && pnpm build && cd ..

# 打包插件 jar（輸出到 build/libs）
./gradlew build
```

專案結構：

| 路徑 | 說明 |
| --- | --- |
| `ui/src/extension` | 編輯器 Tiptap 節點與編輯介面 |
| `src/main/resources/static/checklist.js` | 前台互動腳本（打勾、進度、匯出、列印） |
| `src/main/resources/static/checklist.css` | 前台樣式 |
| `src/main/java/.../ChecklistHeadProcessor.java` | 在主題頁面 `<head>` 注入上述 CSS / JS |

## 發佈

推送到 `main` 時，GitHub Actions 會自動建置並以 `gradle.properties` 中的版本號建立（或更新）`v<version>` Release，附上 jar 檔。
要發新版本，修改 `gradle.properties` 的 `version` 後推送即可；也可直接推送 `v*` 標籤。

## License

[GPL-3.0](LICENSE)
