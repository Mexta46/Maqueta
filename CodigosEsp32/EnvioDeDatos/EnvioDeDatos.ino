#include <esp_now.h>
#include <WiFi.h>

uint8_t mac[] = {0x28,0x05,0xa5,0x31,0xb1,0x4c}; 

typedef struct struct_message { char payload[32]; int counter; } struct_message;
struct_message myData;

void setup() {
  WiFi.mode(WIFI_STA);
  esp_now_init();

  esp_now_peer_info_t peerInfo = {}; 
  memcpy(peerInfo.peer_addr, mac, 6);
  esp_now_add_peer(&peerInfo);
}

void loop() {
  strcpy(myData.payload, "Hola C3 Minimalista!");
  myData.counter++;
  
  esp_now_send(mac, (uint8_t *) &myData, sizeof(myData));
  
  delay(2000);
}