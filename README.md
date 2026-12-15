# T11 踏階復健遊戲（Muscle Training Game）

教育部 115 智慧雨林產業創生人才育成計畫 Capstone 專題 T11。本 repo 以 **Muscle Training Game** 為主：ESP32 四肢（左/右手、左/右腳）力感測爬階遊戲，坐姿施力即可訓練，含視覺與音效回饋，適用於健身與復健。HX711 踏階計數面板已整合進遊戲選單抽屜（總次數／反應間隔／換算節奏／四肢示意／模擬演示），另保留獨立儀表板頁與韌體。

## 線上遊玩

- **遊戲本體（repo 根目錄）**：https://tsengmo.github.io/t11-step-rehab-game/
- 踏階計數儀表板：https://tsengmo.github.io/t11-step-rehab-game/dashboard.html
- 舊網址 `/game/` 會自動轉址到根目錄遊戲。

## 玩法

1. 點 TAP TO START 進入模式選擇。
2. **模式**：Light Force / Medium Force / Heavy Force（力道門檻不同），另有 30 秒挑戰。
3. 依畫面提示，用對應肢體（左手/右手/左腳/右腳）施力爬階；左側肢體＝下一個選項、右側肢體＝確認（選單操作）。
4. 計時從第一次施力開始，登頂後顯示用時與最近 10 次成績（存於瀏覽器 localStorage `limbFitHistory_v2`，C 組成效報告頁可讀取）。

### 無硬體試玩（Demo pads / 鍵盤）

- 畫面下方 Demo pads：點按＝輕壓、長按＝中/重壓（0.25 秒 / 0.5 秒）。
- 鍵盤：`A` 左手、`S` 右手、`Z` 左腳、`X` 右腳（長按施力更重）。

## 感測介面（MQTT）

- Broker：`wss://broker.emqx.io:8084/mqtt`（遊戲選單可改 Broker URL 與 topic 前綴）。
- Topic：`DL/limbfit/event`（事件如 `LH1`、`RF3`＝肢體×力道等級）、`DL/limbfit/force`、`DL/limbfit/status`、`DL/limbfit/cmd`（如感測器歸零）。
- 對應硬體韌體見 C 組 repo `firmware/ESP32_LimbFit.ino`（四通道力感測主機）。

## 踏階計數面板（遊戲抽屜＋dashboard.html）

硬體實機：四肢各一塊雷射切割木質踏板（貓掌圖案，刻 IPITEx 2027），踏板內為鋁合金荷重元＋HX711 秤重感測模組（荷重元四線 E+/E-/A+/A- 接 HX711，模組 DT/SCK 接 ESP32 GPIO）量測力道；中央 ESP32 控制器（18650 3.7V 2600mAh 供電、電源開關、四路 LED 指示）彙整四路訊號，經 MQTT 上傳。踏階計數由 ESP32 依踏板施力偵測踏階、計數並量測間隔秒數（反應時間），OLED 即時顯示，每 5 秒經 MQTT topic `t11/step` 上傳（JSON `{"steps": 總次數, "gap": 間隔秒數}`）；遊戲頁選單抽屜與 `dashboard.html` 共用 `js/step-counter.js` 同一面板訂閱顯示，含模擬四肢（左手/右手/左腳/右腳）演示（收到真實 MQTT 後自動切回真實資料，真實資料無肢體欄位）。注意韌體預設 Broker 為區網 IP，改為 `broker.emqx.io` 重新上傳後儀表板才收得到。

### 硬體接線（HX711 荷重元踏板）

| 零件 | 接到 ESP32 |
| --- | --- |
| HX711（四塊踏板各一）DT/SCK | 接 ESP32 GPIO（依實際接線） |
| 荷重元四線 E+/E-/A+/A- | 接 HX711 模組 |
| OLED SSD1306 SCL / SDA | GPIO22 / GPIO21（3.3V） |

完整零件清單、接線步驟、閾值校正與測試方法見 [`docs/程式及步驟.md`](docs/程式及步驟.md)。

## 檔案說明

| 路徑 | 說明 |
| --- | --- |
| `index.html` + `css/` `js/` `assets/` `icons/` `manifest.webmanifest` `sw.js` | Muscle Training Game 本體（PWA，可離線開啟，MQTT 需網路） |
| `dashboard.html` | HX711 踏階計數/反應時間獨立頁（即時＋模擬，與遊戲抽屜共用面板） |
| `js/step-counter.js` | 踏階計數面板共用邏輯（MQTT t11/step、節奏換算、模擬演示） |
| `T11踏階復健遊戲.ino` | ESP32 踏階計數韌體（感測器版本待確認，見下）（Wi-Fi 為佔位符，上傳前替換，勿提交真實密碼） |
| `docs/程式及步驟.md` | 完整說明文件 |
| `game/` | 舊路徑：`game/index.html` 轉址至根目錄；圖片資產暫存於此供根目錄引用 |

## 安全提醒

踏階高度與扶手須經物理治療或護理人員評估；遊戲難度可調，避免長輩受傷。

## 版本

- v1.2.1：踏階計數面板整合進遊戲（抽屜）與 C 組／toolkit，APK/EXE 同步重打包，離線可玩＋模擬踏階。
- v1.1.0：以 Muscle Training Game 為主重做，遊戲本地包入 APK/EXE。
