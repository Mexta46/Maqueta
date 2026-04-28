#include <esp_now.h>
#include <WiFi.h>

// 1. Estructura de datos
typedef struct struct_message { char payload[32]; int counter; } struct_message;
struct_message myData;

// 2. Callback de recepción (Versión limpia para v3.x)
void OnDataRecv(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  memcpy(&myData, data, sizeof(myData));
  Serial.printf("Recibido: %s | Contador: %d\n", myData.payload, myData.counter);
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);       // Encender radio Wi-Fi
  esp_now_init();            // Arrancar ESP-NOW
  esp_now_register_recv_cb(OnDataRecv); // Vincular la función que recibe
}

void loop() {} // Todo pasa en segundo plano