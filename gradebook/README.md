# 成績登記中心

網址：https://celinelee0401.github.io/google-sites-embeds/gradebook/

- 這個資料夾只有網頁畫面，沒有任何分數、姓名或通行碼。
- 登入用翻譯測驗網站的教師通行碼。成績由 Supabase 的 `gradebook`（自我訂正中心專案）和 `gradebook-sentences`（查詞小幫手專案）讀出，後端程式不放在這個公開 repo。
- 寫入時後端會重新算分，和預覽不同就停止；欄位標題必須符合那份成績（自行貼上的除外）；已有不同分數的格子要勾選才會更新。
- 改了 `app.js` 或 `style.css`，要把 `index.html` 裡的 `?v=` 加 1。
- `sentence-scan/marks.js` 的計分或「需要你看的句子」規則有改時，`gradebook-sentences` 裡的那一份也要一起更新。
