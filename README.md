# T11 踏階復健遊戲：踏階計數與反應時間

教育部 115 智慧雨林產業創生人才育成計畫 Capstone 專題（痛點 11：量測與運動數據＋趨勢判讀與成效轉譯）。本專題以 ESP32 搭配左右兩片 FSR（力敏電阻）踏板，偵測長輩踏階動作並計數，同時量測連續兩次踏階之間的間隔秒數作為反應時間指標；結果即時顯示在 0.96 吋 OLED 上，並每 5 秒經 MQTT 上傳，供後端網頁遊戲回饋與 4 週趨勢報告（T13）使用。本倉庫以 ESP32 程式與說明文件為主，另附 MQTT 網頁儀表板 `index.html`。

## 網頁儀表板

- 線上儀表板（須先開 GitHub Pages）：https://tsengmo.github.io/t11-step-rehab-game/
- 訂閱 MQTT Topic `t11/step`（`wss://broker.emqx.io:8084/mqtt`），每 5 秒更新一次總踏階次數與間隔秒數；無資料時顯示 `--`。
- 注意：韌體預設 Broker 是區網 `192.168.0.100`，須把 `.ino` 的 `MQTT_IP` 改為 `broker.emqx.io` 後重新上傳，儀表板才收得到資料。左右腳標示僅顯示於裝置 OLED，未經 MQTT 上傳。

## 檔案說明

| 檔案 | 說明 |
| --- | --- |
| `T11踏階復健遊戲.ino` | ESP32 主程式：FSR 讀值、踏階計數、反應時間計算、OLED 顯示、MQTT 上傳 |
| `docs/程式及步驟.md` | 完整說明文件：零件清單、接線表、Arduino IDE 設定、程式邏輯、測試方法、常見問題與延伸應用 |

## 硬體接線

### 零件清單

| 零件 | 數量 | 備註 |
| --- | --- | --- |
| ESP32 DevKit V1 開發板 | 1 | — |
| FSR 0.95 吋壓力感測片 | 2 | 左、右踏板 |
| 10kΩ 電阻 | 2 | FSR 分壓 |
| 0.96 吋 OLED 顯示模組 128×64（I2C SSD1306） | 1 | — |
| 木塊或硬板（踏板） | 2 | FSR 貼在踏面下方 |
| 麵包板與跳線 | 1 組 | — |

### 接線腳位表

| 零件端 | 接到 ESP32 | 說明 |
| --- | --- | --- |
| FSR 左一端 | 3.3V | — |
| FSR 左另一端 | GPIO32 | 此節點同時接 10kΩ 電阻到 GND |
| FSR 右一端 | 3.3V | — |
| FSR 右另一端 | GPIO33 | 此節點同時接 10kΩ 電阻到 GND |
| OLED VCC | 3.3V | — |
| OLED GND | GND | — |
| OLED SCL | GPIO22 | — |
| OLED SDA | GPIO21 | — |

### 接線步驟

1. FSR 左：3.3V → FSR → 節點 → GPIO32；節點 → 10kΩ → GND。
2. FSR 右：3.3V → FSR → 節點 → GPIO33；節點 → 10kΩ → GND。
3. OLED 接 3.3V、GND、GPIO22（SCL）、GPIO21（SDA）。
4. 兩塊踏板用木塊墊高，FSR 貼在踏面下方（腳踩時整片受力）。

## 使用方式 / 安裝步驟

### 1. 必改設定

上傳前先開啟 `T11踏階復健遊戲.ino`，修改檔案上方「必改設定」區：

```cpp
const char* WIFI_SSID = "WiFi名稱";   // 改為實際 Wi-Fi 名稱（僅支援 2.4 GHz）
const char* WIFI_PASS = "***";        // 改為實際 Wi-Fi 密碼
const char* MQTT_IP   = "192.168.0.100"; // 改為實際 MQTT Broker IP
const int   TH_L = 2000;   // 左踏板壓力閾值（0~4095，開機空載 10 秒後調整）
const int   TH_R = 2000;   // 右踏板壓力閾值
```

> 注意：ESP32 僅支援 2.4 GHz Wi-Fi，請勿使用 5 GHz 頻段。Wi-Fi 名稱與密碼皆為佔位符，上傳前務必替換為實際值；切勿將真實密碼提交至公開倉庫。

### 2. Arduino IDE 設定

1. 安裝 Arduino IDE，開啟 `T11踏階復健遊戲.ino`。
2. 工具 → 開發板 → 選擇「ESP32 Dev Module」；選取正確連接埠，上傳速度 115200。
3. 透過程式庫管理員安裝以下函式庫：
   - Adafruit SSD1306
   - Adafruit GFX Library
   - PubSubClient

### 3. 閾值校正（開機空載 10 秒）

開機後程式先空載 10 秒，序列埠每秒印出左右踏板的 ADC 讀值（`L=... R=...`），供設定 `TH_L` / `TH_R`。經驗值：空載約 0~500、踩下約 2000~4000，閾值設在兩者中間即可。

### 4. 程式邏輯

- 任一踏板讀值超過閾值（且距上次計數 > 0.3 秒防抖）→ 計數一次，記錄左右腳（`L` / `R`）與上次踏階間隔秒數（`gap`）。
- 每 5 秒上傳一次至 MQTT 主題 `t11/step`，Payload 為 JSON：`{"steps": <總次數>, "gap": <間隔秒數，1 位小數>}`。
- OLED 即時顯示總次數（Steps）、最近一次左右腳（Side）、間隔秒數（Gap(s)），可作為長輩的遊戲回饋。
- MQTT 用戶端 ID 為 `t11_step`，Broker 連接埠為 1883。

### 5. 測試方法

1. 開機看序列埠：空載值約 0~500、踩下值約 2000~4000，把閾值設在兩者中間。
2. 左右腳交替踩，確認 OLED 的計數、Side 與 Gap 正確更新。
3. 連續踩 30 秒，確認不會一次踩出多筆（防抖生效）。
4. MQTT 後端確認每 5 秒收到 `t11/step`。

### 常見問題

| 問題 | 解法 |
| --- | --- |
| 不計數或亂計數 | 閾值設在空載與踩踏讀值中間；FSR 老化或貼歪也會影響 |
| 同一腳連踩算多次 | 調大 0.3 秒防抖間隔 |
| OLED 不亮 | I2C 位址改 0x3D；VCC 必須接 3.3V |

## 技術棧

- **微控制器**：ESP32 DevKit V1（Arduino 框架）
- **感測**：FSR 力敏電阻 ×2（ADC 讀值，GPIO32 / GPIO33，10kΩ 分壓）
- **顯示**：0.96 吋 OLED 128×64，I2C SSD1306（SDA=GPIO21、SCL=GPIO22，位址 0x3C）
- **通訊**：Wi-Fi（2.4 GHz）、MQTT（PubSubClient，1883，Topic `t11/step`）
- **函式庫**：Adafruit SSD1306、Adafruit GFX Library、PubSubClient

## 延伸應用

- 網頁遊戲（GitHub Pages）訂閱 `t11/step`，做即時畫面與音效回饋。
- 每週自動產出個人趨勢圖（試算表 / Python），由 AI 轉成白話成效說明（接 T13）。

## 安全提醒

踏階高度與扶手須經物理治療或護理人員評估；遊戲難度可調，避免長輩受傷。


## 踏階復健遊戲（Muscle Training Game 整合）

`game/` 為程達隆老師的 Muscle Training Game 網頁版整合：四肢（左/右手、左/右腳）力感測爬階遊戲，含 Light/Medium/Heavy Force 模式、30 秒挑戰、Demo pads（無硬體可玩，鍵盤 A S Z X）、計時與最近 10 次成績（localStorage `limbFitHistory_v2`）。

- 線上遊玩：https://tsengmo.github.io/t11-step-rehab-game/game/
- 感測介面：MQTT `wss://broker.emqx.io:8084/mqtt`，topic `DL/limbfit/event`（如 `LH1`、`RF3`）、`DL/limbfit/force`、`DL/limbfit/status`、`DL/limbfit/cmd`（與 C 組 `firmware/ESP32_LimbFit.ino` 對應；與本 repo `t11/step` 踏階計數介面不同）。
- **出處**：原作程達隆老師 [DL-Cheng/moon](https://github.com/DL-Cheng/moon)（原始網站 https://dl-cheng.github.io/moon/ ），遊戲程式與美術為原作者作品，本 repo 僅整合展示並保留出處標示。原 repo 未附 LICENSE，公開再散布前建議先取得老師同意。
- 整合差異：圖片資產暫引用原作網站、MQTT 函式庫改用 unpkg CDN、頁面底部加出處標示列；其餘程式未改。
