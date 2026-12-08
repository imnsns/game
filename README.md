# WorldTop ∞ META 遊戲大廳（PWA）

把原本分開的小遊戲整合成一個可以「加入手機主畫面」的網頁 App，入口依場合分類：

| 場合 | 適合的遊戲 |
|---|---|
| 🍽️ 部門聚餐 | Cheers! 話題卡 |
| 🚌 員工旅遊 | 宜蘭員旅大挑戰、生活智慧王、港口代碼賓果、樂透開獎 |
| 🧧 尾牙・年度活動 | 生活智慧王、港口代碼賓果、樂透開獎 |
| 📚 教育訓練・暖場 | 生活智慧王、港口代碼賓果、Cheers! 話題卡 |

宜蘭員旅大挑戰、生活智慧王兩個答題遊戲共用「答題擂台」程式，只是題庫不同。

## 資料夾

```
index.html              遊戲大廳（入口）
manifest.webmanifest    PWA 設定（App 名稱、圖示、顏色）
sw.js                   離線快取
icons/                  App 圖示
shared/nav.js           每個遊戲左下角的「遊戲大廳」按鈕
games/quiz/             答題擂台（host.html 主持人／index.html 參與者）
games/quiz/banks/       題庫：yilan.js 宜蘭員旅、life.js 生活智慧王
games/topics/           Cheers! 話題卡
games/bingo/            港口代碼賓果
games/lotto/            樂透開獎
```

## 部署到 GitHub Pages

1. 在 GitHub 建一個新的 public repository（例如 `wto-games`）。
2. 把這個資料夾裡**所有檔案和資料夾**原樣上傳到 repository 根目錄（保留資料夾結構）。
3. Settings → Pages → Source 選 `main` 分支、根目錄，儲存。
4. 一兩分鐘後會得到網址：`https://你的帳號.github.io/wto-games/`，這就是遊戲大廳。

PWA 必須在 https 網址下才能安裝，GitHub Pages 預設就是 https。

## 安裝到手機

- **Android / Chrome**：打開大廳，右上角會出現「安裝到手機」按鈕。
- **iPhone / Safari**：分享 → 加入主畫面。

## 主持人模式

大廳預設只顯示「進入遊戲」和「大螢幕」。主持人用以下任一方式開啟主持人入口（這台裝置會記住）：

- 在大廳最下方「我是主持人」輸入密碼 `adpbk6dr`
- 或直接開 `https://…/wto-games/?host=adpbk6dr`

要換密碼：改 `index.html` 裡的 `HOST_KEY`，以及 `games/topics/index.html` 裡的 `HOST_KEY`（兩個要一樣）。

> 這只是「不讓參加者誤點」的簡單隱藏，不是真正的權限控管。

## 改題目／名單

| 要改什麼 | 改哪個檔案 |
|---|---|
| 宜蘭員旅題目 | `games/quiz/banks/yilan.js` |
| 生活智慧王題目 | `games/quiz/banks/life.js` |
| 新增一份答題題庫 | 在 `games/quiz/banks/` 放新檔，再到 `games/quiz/bank.js` 加一行，最後在 `index.html` 的 `GAMES` 加一張卡片 |
| 話題卡的名單、題目 | `games/topics/index.html` 最上面的 `NAMES`、`QUESTIONS` |
| 賓果題目、樂透範圍 | 主持人畫面的「設定」按鈕就能改，不用動檔案 |
| 大廳的場合分類 | `index.html` 的 `OCCASIONS` 和每個遊戲的 `occ` |

**改完檔案後**，把 `sw.js` 第一行的 `wto-games-v1` 改成 `v2`、`v3`…，已安裝的手機才會更新到新版。

## 注意

- 即時連線用的是 ntfy.sh 免費服務：大家同一個辦公室 Wi-Fi、人數很多（約 40 人以上）時可能有人連不上，建議大家用自己的行動網路，或活動前先實測。
- 沒網路時大廳和遊戲畫面還打得開，但連線遊戲需要網路才能同步。
