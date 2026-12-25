# MindFlow Studio — 專業心智圖工具

一款靈感來自 **MindManager** 的現代化零依賴網頁心智圖工具，支援離線自動存檔、直接開啟線上版、MindManager `.mmap` 檔案匯入、自由拖曳曲線與圖片貼上。

## 🚀 線上直接執行（GitHub Pages）

👉 **[立即開啟 MindFlow Studio](https://rexgit2026.github.io/MindFlow/)**

> 透過 GitHub Pages（HTTPS 安全環境）開啟時，可直接使用瀏覽器原生的 **「另存新檔」** 與 **「選擇預設匯出目錄」** 功能，無需安裝任何軟體！

---

## 💻 本機執行方式

1. **直接開啟**：雙擊 `index.html` 即可在 Chrome / Edge / Firefox 離線使用。
2. **本機伺服器啟動（啟用選擇匯出目錄）**：雙擊 `啟動 MindFlow.bat`（透過 Windows 內建 PowerShell 開啟 `http://localhost:8787/`，免安裝 Node.js）。

---

## ✨ 核心功能一覽

- **經典心智圖操作**
  - `Tab` / `Insert` 新增子節點、`Enter` 新增同層節點、`Shift + Enter` 於上方插入同層
  - 雙擊節點文字 / `Space` / `F2` 即時行內編輯（維持方格寬度並保留段落空行與縮排）
  - **左右拖曳文字方格邊緣**自由拉長／縮短寬度（`80–640 px`），雙擊邊緣恢復自動寬度
  - 拖曳重排順序或改掛父節點、點擊 `−` / `+N` 或按 `-` / `/` 折疊展開分支
  - 60 步完整復原／重做（`Ctrl+Z` / `Ctrl+Y`）、分支剪貼簿（`Ctrl+C/X/V`）
  - 滑鼠滾輪縮放、畫布平移、互動式導覽小地圖、搜尋與標記篩選（`Ctrl+F`）
- **MindManager 進階標記、貼圖與屬性面板**
  - 優先級（`P1`–`P5`）、任務進度圓餅圖（`0%` / `25%` / `50%` / `75%` / `100%`）
  - 圖示（Icons）、標籤（Tags）、支援簡易 Markdown 預覽的節點筆記（Notes）、超連結（Hyperlinks）
  - **節點內直接貼圖**：選取節點後按 `Ctrl+V` 貼上截圖、拖曳或上傳圖片，支援調整圖片寬度與大圖預覽
- **多種版面與視覺元素**
  - 4 種自動排版：**經典心智圖**、**向右邏輯圖**、**組織架構圖**、**魚骨分析圖**
  - 5 套精選主題（經典商務、極夜深色、森境翡翠、暖陽活力、極簡純白）與 3 種分支線型
  - 外框（Boundary：虛線／實線／雲朵）
  - **關聯箭頭（Relationships）**：點選後顯示雙貝茲控制點，可自由拖曳調整曲線弧度與雙擊重設
- **匯入與匯出**
  - **匯入**：MindManager 原生檔（`.mmap` / `.xmmap`）、FreeMind（`.mm`）、專案 JSON（`.json`）、Markdown 大綱（`.md` 或剪貼簿貼上）
  - **匯出**：高解析 2x PNG 圖片、向量 SVG 圖檔、Markdown 大綱、專案 JSON（支援選擇儲存目錄／另存新檔）

---

## 📁 專案結構

- `index.html` — 主應用程式入口
- `css/styles.css` — MindManager 風格 UI 與多主題樣式
- `js/themes.js` — 主題配色、優先級與圖示設定
- `js/model.js` — 資料結構、樹狀操作、Undo/Redo 與本機儲存
- `js/layout.js` — 四種自動排版與中英文自動換行量測引擎
- `js/renderer.js` — 純 SVG 互動畫布、方格縮放、曲線控制點與小地圖
- `js/io.js` — MindManager `.mmap` / JSON / Markdown / SVG / PNG 匯入匯出引擎
- `js/app.js` — 介面控制器、屬性面板、貼圖、搜尋篩選與快速鍵系統
- `啟動 MindFlow.bat` / `server.ps1` — Windows 免安裝本機啟動器
