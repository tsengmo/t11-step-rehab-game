/*
 * T11 踏階復健遊戲：踏階計數與反應時間
 * 115智慧雨林人才培育計畫｜STEM專題
 * 零件：ESP32 + HX711 荷重元踏板×4（四肢）
 * 注意：本檔仍為舊版實作（類比讀取＋顯示），HX711 版韌體待確認後更新
 * 用法：開機先空載10秒(看序列定閾值)，之後踩踏板即計數
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include <Adafruit_SSD1306.h>

// ===== 必改設定 =====
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS="YOUR_WIFI_PASSWORD";
const char* MQTT_IP = "broker.emqx.io"; // 公開 MQTT broker，儀表板/APK/EXE 訂閱同一個；原區網 broker 為 192.168.0.100
const int   TH_L = 2000;   // 左踏板壓力閾值(0~4095)
const int   TH_R = 2000;   // 右踏板壓力閾值

// ===== 腳位 =====
const int PIN_L = 32;               // FSR左(10k電阻分壓)
const int PIN_R = 33;               // FSR右
Adafruit_SSD1306 oled(128, 64, &Wire, -1); // SDA=21, SCL=22
WiFiClient net;
PubSubClient mqtt(net);

unsigned long steps = 0;
unsigned long lastStepMs = 0;
float gap = 0;        // 上次踏階間隔(秒)
char side = '-';      // 最近一次：L左 R右

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  oled.setTextSize(1);

  // 前10秒空載：看序列數值決定 TH_L / TH_R
  Serial.println("空載10秒，請記錄序列數值:");
  for (int i = 0; i < 10; i++) {
    Serial.print("L="); Serial.print(analogRead(PIN_L));
    Serial.print("  R="); Serial.println(analogRead(PIN_R));
    delay(1000);
  }
  Serial.println("開跑!");

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(300);
  mqtt.setServer(MQTT_IP, 1883);
}

void count(char s) {
  steps++;
  if (steps > 1) gap = (millis() - lastStepMs) / 1000.0;
  lastStepMs = millis();
  side = s;
  Serial.println("踏階 " + (String)side + " 第" + (String)steps + "次");
}

void loop() {
  if (!mqtt.connected()) {
    delay(500);
    mqtt.connect("t11_step");
  }
  mqtt.loop();

  // 任一踏板超閾值(且距上次>0.3秒防抖)即計數
  if (analogRead(PIN_L) > TH_L && millis() - lastStepMs > 300) count('L');
  if (analogRead(PIN_R) > TH_R && millis() - lastStepMs > 300) count('R');

  // 每5秒上傳
  static unsigned long t = 0;
  if (millis() - t > 5000) {
    t = millis();
    if (mqtt.connected())
      mqtt.publish("t11/step",
                   (String("{\"steps\":") + steps
                   + ",\"gap\":" + String(gap, 1) + "}").c_str());
  }

  oled.clearDisplay();
  oled.setCursor(0, 0);  oled.print("Steps: "); oled.println(steps);
  oled.setCursor(0, 16); oled.print("Side:  "); oled.println((String)side);
  oled.setCursor(0, 32); oled.print("Gap(s):");  oled.println(gap, 1);
  oled.display();
}
