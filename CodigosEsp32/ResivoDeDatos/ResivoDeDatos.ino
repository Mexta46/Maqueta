#include <esp_now.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>

typedef struct struct_message {
  int tipo;
  int servos[10];
  int leds[10];
  int ledsRGB[10][3];
} struct_message;

struct_message myData;
bool nuevosDatos = false; 

Servo misServos[7]; 
int pinesServo[7] = {21, 19, 18, 5, 17, 16}; // Asegúrate de que el pin 4 esté libre para usar
int pinesLed[7]   = {26,27,14,15, 25, 33, 32};//{15, 14, 27, 26, 25, 33, 32}

Adafruit_NeoPixel* ledsRGB_HW[7];

// Callback de recepción (Firma para ESP32 Core 3.x)
void OnDataRecv(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  memcpy(&myData, data, sizeof(myData));
  nuevosDatos = true; // Avisamos al loop que hay trabajo por hacer
}

void setup() {
  Serial.begin(115200);
  
  WiFi.mode(WIFI_STA);
  esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE); // Sincronizamos al canal 1
  
  if (esp_now_init() != ESP_OK) {
    Serial.println("Error inicializando ESP-NOW");
    return;
  }
  esp_now_register_recv_cb(OnDataRecv);

  // Distribuimos los temporizadores para que los servos no tengan "temblores"
  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2);
  ESP32PWM::allocateTimer(3);

  for (int i = 0; i < 7; i++) {
    pinMode(pinesLed[i], OUTPUT);
    digitalWrite(pinesLed[i], LOW);

    // Inicializamos las 7 tiras/LEDs NeoPixel
    ledsRGB_HW[i] = new Adafruit_NeoPixel(1, pinesLed[i], NEO_GRB + NEO_KHZ800);
    ledsRGB_HW[i]->begin();
    ledsRGB_HW[i]->setBrightness(30); // Ajusta esto si necesitan más luz
    ledsRGB_HW[i]->show();
  }

  Serial.println("Receptor listo y esperando órdenes en Canal 1...");
}

void loop() {
  if (nuevosDatos) {
    nuevosDatos = false; 
    Serial.println("\n¡Diseño Recibido! Actualizando Maqueta...");

    // 1. Mover los Servos
    for (int i = 0; i < 7; i++) {
      // Convertimos el 1/0 que manda la web a grados reales
      int angulo = (myData.servos[i] == 1) ? 90 : 0; 
      
      misServos[i].attach(pinesServo[i]);
      misServos[i].write(angulo);
    }
    
    delay(400); // Pequeña pausa para darles tiempo de llegar a su posición
    
    for (int i = 0; i < 7; i++) {
      misServos[i].detach(); // Desconectamos la señal para evitar zumbidos eléctricos
    }

    // 2. Encender la Iluminación
    if (myData.tipo == 1) {
      Serial.println("Activando LEDs Normales (Piso 1)");
      for (int i = 0; i < 7; i++) {
        digitalWrite(pinesLed[i], myData.leds[i] == 1 ? HIGH : LOW);
      }
    } 
    else if (myData.tipo == 2) {
      Serial.println("Activando NeoPixels (Piso 2)");
      for (int i = 0; i < 7; i++) {
        int r = myData.ledsRGB[i][0];
        int g = myData.ledsRGB[i][1];
        int b = myData.ledsRGB[i][2];

        ledsRGB_HW[i]->setPixelColor(0, r, g, b);
        ledsRGB_HW[i]->show();
      }
    }
  }
}