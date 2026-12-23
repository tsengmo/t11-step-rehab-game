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

硬體實機：四肢各一塊雷射切割木質踏板（貓掌圖案，刻 IPITEx 2027），踏板內為鋁合金荷重元＋HX711 秤重感測模組（荷重元四線 E+/E-/A+/A- 接 HX711，模組 DT/SCK 接 ESP32 GPIO）量測力道；中央 ESP32 控制器（18650 3.7V 2600mAh 供電、電源開關、四路 LED 指示）彙整四路訊號，經 MQTT 上傳。踏階計數由 ESP32 依踏板施力偵測踏階、計數並量測間隔秒數（反應時間），每 5 秒經 MQTT topic `t11/step` 上傳（JSON `{"steps": 總次數, "gap": 間隔秒數}`）；遊戲頁選單抽屜與 `dashboard.html` 共用 `js/step-counter.js` 同一面板訂閱顯示，含模擬四肢（左手/右手/左腳/右腳）演示（收到真實 MQTT 後自動切回真實資料，真實資料無肢體欄位）。韌體 Broker 為公開 `broker.emqx.io`，Wi-Fi 走三層配網（見下節），換 Wi-Fi 不用重燒。

### 硬體接線（HX711 荷重元踏板）

| 零件 | 接到 ESP32 |
| --- | --- |
| HX711（四塊踏板各一）DT/SCK | 接 ESP32 GPIO（依實際接線） |
| 荷重元四線 E+/E-/A+/A- | 接 HX711 模組 |

完整零件清單、接線步驟、閾值校正與測試方法見 [`docs/程式及步驟.md`](docs/程式及步驟.md)。

## 檔案說明

| 路徑 | 說明 |
| --- | --- |
| `index.html` + `css/` `js/` `assets/` `icons/` `manifest.webmanifest` `sw.js` | Muscle Training Game 本體（PWA，可離線開啟，MQTT 需網路） |
| `dashboard.html` | HX711 踏階計數/反應時間獨立頁（即時＋模擬，與遊戲抽屜共用面板） |
| `js/step-counter.js` | 踏階計數面板共用邏輯（MQTT t11/step、節奏換算、模擬演示） |
| `T11踏階復健遊戲.ino` | ESP32 踏階計數韌體（感測器版本待確認，見下）（Wi-Fi 三層配網，免改程式；預設清單僅 placeholder，勿提交真實密碼） |
| `docs/程式及步驟.md` | 完整說明文件 |
| `game/` | 舊路徑：`game/index.html` 轉址至根目錄；圖片資產暫存於此供根目錄引用 |

## Wi-Fi 三層配網（免改程式換 Wi-Fi）

韌體（`T11踏階復健遊戲.ino`）已套三層配網，換 Wi-Fi 不用改程式重燒：

1. **記憶上次網路**：Preferences 記住上次成功連上的 Wi-Fi，開機先試連 10 秒。
2. **預設清單**：`DEFAULT_WIFI_LIST` 逐組試連（公開版只有 placeholder `YOUR_WIFI_SSID`／`YOUR_WIFI_PASSWORD`，會自動跳過；自己燒錄版可填常用熱點，但真密碼切勿推上公開 repo）。
3. **配網熱點**：都連不上時裝置開熱點 `T11-Setup`（密碼 `12345678`），手機連上後開 `192.168.4.1` 選網路輸密碼，成功後存入 Preferences。配網頁為繁體中文介面（WiFiManager 內建語言無中文，故以 `setTitle`＋`setCustomHeadElement` 注入 JS 翻譯按鈕／標籤／placeholder，只注入 script 不注入 style 以免覆蓋原 CSS；裝置資訊頁少數技術名詞保留英文）。

- **遠端切換**：裝置已連網時，儀表板「Wi-Fi 設定」區塊經 MQTT 指令 topic `t11/step/cmd` 送 `CMD_SCAN_WIFI`（裝置以 `WIFI_LIST:` 清單回狀態 topic `t11/step`）與 `CMD_SET_WIFI:<ssid>|<password>`（試連 15 秒，成功寫入 Preferences 並回 `WIFI_SWITCH_OK:<ssid>`，失敗自動退回原 Wi-Fi 並回 `WIFI_SWITCH_FAIL`）。既有狀態 topic 與 payload 格式不變。
- **重置配網**：長按 BOOT 鍵（GPIO0）3 秒清除配網紀錄並重啟，重新進入配網。
- **需安裝函式庫**：Arduino Library Manager 安裝 **WiFiManager**（作者 tzapu）與 **PubSubClient**；`WiFi.h`、`Preferences.h` 為 ESP32 核心內建。
- **注意**：配網熱點開啟期間（最長 180 秒）主迴圈暫停；遠端切換的密碼經公開 MQTT broker 傳輸，展示／家用可接受，客戶正式部署建議改私有 broker。儀表板 `dashboard.html` 內含「Wi-Fi 設定」區塊（遊戲本體不動）。

## 安全提醒

踏階高度與扶手須經物理治療或護理人員評估；遊戲難度可調，避免長輩受傷。

## 版本

- v1.2.2：硬體描述修正為 HX711 荷重元踏板（無 OLED），APK/EXE 同步重打包。
- v1.2.1：踏階計數面板整合進遊戲（抽屜）與 C 組／toolkit，APK/EXE 同步重打包，離線可玩＋模擬踏階。
- v1.1.0：以 Muscle Training Game 為主重做，遊戲本地包入 APK/EXE。

## 展示與下載

- 下載最新版（APK／EXE）：https://github.com/tsengmo/t11-step-rehab-game/releases/latest
