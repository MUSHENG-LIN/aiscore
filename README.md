# AI 自動批改 + 成績寫入系統 Demo（Google Apps Script + Google Sheet）

## 內容
- `Code.gs`：後端程式，負責顯示前端、AI/規則式批改、寫入 Google Sheet、讀取最新紀錄。
- `index.html`：前端頁面，提供學生表單、批改結果與最近資料顯示。
- `appsscript.json`：Apps Script 專案設定。

## 建置步驟
1. 建立一份 Google 試算表。
2. 建立 Apps Script 專案。
3. 將 `Code.gs` 與 `index.html` 貼入專案對應檔案。
4. 把 `SHEET_ID` 改成你的 Google 試算表 ID。
5. 試算表中不必先建立工作表，程式會自動建立 `成績資料` 工作表與標題列。
6. 部署為 Web App：
   - 執行身份：我
   - 誰可以存取：任何知道連結的人
7. 開啟 Web App URL 測試。

## 可選：啟用 Gemini AI 批改
1. 申請 Gemini API Key。
2. 在 Apps Script：專案設定 > Script Properties
3. 新增：
   - Key: `GEMINI_API_KEY`
   - Value: 你的 API Key
4. 若未設定 API Key，系統會自動使用內建規則式批改。

## Google Sheet 欄位
程式會自動建立以下欄位：
- 時間戳記
- 學號
- 姓名
- 題目
- 作答內容
- 國文
- 英文
- 數學
- AI分數
- AI評語
- 批改模式

## 建議用途
- 課堂作文或短答題自動批改
- 學生作業收件系統
- AI 輔助評量展示
- 生成式 AI 教學示範
