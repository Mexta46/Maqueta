#include <esp_now.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <ArduinoJson.h>

uint8_t esp1[] = {0xb0,0xcb,0xd8,0x8a,0x6d,0x9c};
uint8_t esp2[] = {0x28, 0x05, 0xa5, 0x31, 0xb1, 0x4c}; 

typedef struct struct_message {
  int tipo; 
  int servos[10]; 
  int leds[10]; 
  int ledsRGB[10][3]; 
} struct_message;

struct_message myData;
String buffer = "";

void OnDataSent(const wifi_tx_info_t *info, esp_now_send_status_t status) {
  Serial.print("Estado de entrega -> ");
  Serial.println(status == ESP_NOW_SEND_SUCCESS ? "¡ÉXITO! (Llegó a la maqueta)" : "FALLO (No se encontró la maqueta)");
}

void setup() {
  Serial.begin(115200);
  
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(); 
  esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);

  if (esp_now_init() != ESP_OK) {
    Serial.println("Error inicializando ESP-NOW");
    return;
  }

  esp_now_register_send_cb(OnDataSent);

  esp_now_peer_info_t peerInfo = {};
  peerInfo.channel = 1; 
  peerInfo.encrypt = false;

  memcpy(peerInfo.peer_addr, esp1, 6); 
  esp_now_add_peer(&peerInfo);

  memcpy(peerInfo.peer_addr, esp2, 6);
  esp_now_add_peer(&peerInfo);
  
  Serial.println("ESP32-C3 Puente Listo y leyendo la página web...");
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    
    if (c == '\r') continue;

    if (c == '\n') {
      StaticJsonDocument<1024> doc; 
      DeserializationError error = deserializeJson(doc, buffer);

      if (error) {
        Serial.println("Error al leer el JSON");
        buffer = "";
        return;
      }

      memset(&myData, 0, sizeof(myData));
      int edificio = doc["edificio"];
      myData.tipo = edificio;

      JsonArray servosJson = doc["servos"];
      for (int i = 0; i < servosJson.size() && i < 10; i++) {
        myData.servos[i] = servosJson[i];
      }

      JsonArray ledsJson = doc["leds"];
      if (edificio == 1) {
        for (int i = 0; i < ledsJson.size() && i < 10; i++) {
          myData.leds[i] = ledsJson[i];
        }
        Serial.println("\nMandando configuración a Edificio 1...");
        esp_now_send(esp1, (uint8_t*)&myData, sizeof(myData));

      } else if (edificio == 2) {
        for (int i = 0; i < ledsJson.size() && i < 10; i++) {
          JsonArray color = ledsJson[i];
          myData.ledsRGB[i][0] = color[0];
          myData.ledsRGB[i][1] = color[1];
          myData.ledsRGB[i][2] = color[2];
        }
        Serial.println("\nMandando configuración a Edificio 2...");
        esp_now_send(esp2, (uint8_t*)&myData, sizeof(myData));
      }

      buffer = "";

    } else {
      buffer += c;
    }
  }
}