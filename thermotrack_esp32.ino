#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <time.h>

// Ganti sesuai WiFi kamu
const char* WIFI_SSID = "WIFI KAMU";
const char* WIFI_PASS = "87654321";

// Konfigurasi Firebase Realtime Database & Device ID
const char* DB_URL    = "https://thermotrack-web-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* DEVICE_ID = "THM-001";

// Pin hardware
const int PIN_POT_SUHU = 34; // Potensio pengganti sensor infrared
const int PIN_BTN_SAVE = 27; // Tombol SAVE ke GND (INPUT_PULLUP)

// NTP agar timestamp sesuai waktu epoch (ms)
const char* NTP_SERVER = "pool.ntp.org";
const long  GMT_OFFSET_SEC = 7 * 3600; // WIB (UTC+7)
const int   DAYLIGHT_OFFSET_SEC = 0;

unsigned long lastSaveMillis = 0;
const unsigned long DEBOUNCE_MS = 400;

float bacaSuhuPotensio() {
  int rawAdc = analogRead(PIN_POT_SUHU); // 0 - 4095 pada ESP32
  // Petakan ADC 0..4095 ke rentang 35.0 °C .. 39.5 °C untuk pengujian
  float suhu = 35.0f + (rawAdc / 4095.0f) * 4.5f;
  return suhu;
}

float bacaJarakSimulasi() {
  // Sementara pakai nilai jarak ideal 5.0 cm sampai sensor jarak terpasang
  return 5.0f;
}

unsigned long long ambilTimestampMs() {
  struct tm timeinfo;
  if (getLocalTime(&timeinfo)) {
    time_t now;
    time(&now);
    return (unsigned long long)now * 1000ULL;
  }
  return (unsigned long long)millis();
}

void updateStatusPerangkat(const char* statusText) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  String url = String(DB_URL) + "/devices/" + DEVICE_ID + "/status.json";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");

  String payload = "\"" + String(statusText) + "\"";
  int code = http.PUT(payload);
  Serial.print("Update status (");
  Serial.print(statusText);
  Serial.print(") -> HTTP ");
  Serial.println(code);
  http.end();
}

void kirimDataPengukuran(float suhu, float jarak) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi terputus, gagal kirim data.");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  String url = String(DB_URL) + "/devices/" + DEVICE_ID + "/measurements.json";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");

  unsigned long long ts = ambilTimestampMs();
  String payload = "{\"suhu\":" + String(suhu, 1) +
                   ",\"jarak\":" + String(jarak, 1) +
                   ",\"timestamp\":" + String((unsigned long)(ts / 1000ULL)) + "000}";

  int httpResponseCode = http.POST(payload);
  Serial.print("Kirim payload: ");
  Serial.println(payload);
  Serial.print("Respon Firebase -> HTTP ");
  Serial.println(httpResponseCode);

  if (httpResponseCode > 0) {
    String resp = http.getString();
    Serial.println("Response: " + resp);
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_POT_SUHU, INPUT);
  pinMode(PIN_BTN_SAVE, INPUT_PULLUP);
  analogReadResolution(12);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Menghubungkan ke WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi terhubung! IP: " + WiFi.localIP().toString());

  configTime(GMT_OFFSET_SEC, DAYLIGHT_OFFSET_SEC, NTP_SERVER);
  updateStatusPerangkat("online");
}

void loop() {
  float suhuSekarang = bacaSuhuPotensio();
  float jarakSekarang = bacaJarakSimulasi();

  // Pantau pembacaan potensio di Serial Monitor tiap 1 detik
  static unsigned long lastPrint = 0;
  if (millis() - lastPrint >= 1000) {
    lastPrint = millis();
    Serial.printf("ADC: %d | Suhu simulasi: %.1f C | Jarak: %.1f cm\n",
                  analogRead(PIN_POT_SUHU), suhuSekarang, jarakSekarang);
  }

  // Cek tombol SAVE ditekan (LOW karena INPUT_PULLUP)
  if (digitalRead(PIN_BTN_SAVE) == LOW && (millis() - lastSaveMillis > DEBOUNCE_MS)) {
    lastSaveMillis = millis();
    Serial.println("Tombol SAVE ditekan! Mengirim ke Firebase...");
    kirimDataPengukuran(suhuSekarang, jarakSekarang);
  }

  delay(20);
}