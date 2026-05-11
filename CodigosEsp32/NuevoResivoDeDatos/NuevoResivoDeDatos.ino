#include <WiFi.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>

const char* ssid = "RedCasa2.4";
const char* password = "M@ximus789Ch1pi2?";

AsyncWebServer server(80);

// ¡TUS PINES ORIGINALES INTACTOS!
Servo misServos[7]; 
int pinesServo[7] = {21, 19, 18, 5, 17, 16, 0}; // Dejé un 0 al final para completar los 7 sin usar el pin 4
int pinesLed[7]   = {26, 27, 14, 15, 25, 33, 32};

Adafruit_NeoPixel* ledsRGB_HW[7];

bool nuevosDatos = false;
int tipoPisoActual = 1;
int arrayServos[7] = {0};
int arrayLeds[7] = {0};
int arrayRGB[7][3] = {{0}};

void setup() {
  Serial.begin(115200);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Conectando a WiFi...");
  }
  Serial.print("Conectado! IP del ESP32: ");
  Serial.println(WiFi.localIP());

  // ==========================================
  // CABECERAS CORS GLOBALES (Para evitar el bloqueo "Failed to fetch")
  // ==========================================
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Origin", "*");
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Headers", "Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2);
  ESP32PWM::allocateTimer(3);

  for (int i = 0; i < 7; i++) {
    pinMode(pinesLed[i], OUTPUT);
    digitalWrite(pinesLed[i], LOW);

    ledsRGB_HW[i] = new Adafruit_NeoPixel(1, pinesLed[i], NEO_GRB + NEO_KHZ800);
    ledsRGB_HW[i]->begin();
    ledsRGB_HW[i]->setBrightness(30); 
    ledsRGB_HW[i]->show();
  }

  // Manejar el "Pre-flight" OPTIONS de forma automática
  server.onNotFound([](AsyncWebServerRequest *request) {
    if (request->method() == HTTP_OPTIONS) {
      request->send(200);
    } else {
      request->send(404);
    }
  });

  server.on("/config", HTTP_POST, [](AsyncWebServerRequest *request){}, NULL, 
  [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total) {
    
    StaticJsonDocument<1024> doc; 
    DeserializationError error = deserializeJson(doc, data, len);

    if (error) {
      Serial.println("Error de JSON");
      request->send(400, "application/json", "{\"status\":\"error\"}");
      return;
    }

    tipoPisoActual = doc["tipo"];
    
    JsonArray servos = doc["servos"];
    for(int i=0; i<7; i++) { arrayServos[i] = servos[i]; }

    if(tipoPisoActual == 1) {
      JsonArray leds = doc["leds"];
      for(int i=0; i<7; i++) { arrayLeds[i] = leds[i]; }
    } 
    else if (tipoPisoActual == 2) {
      JsonArray ledsRGB = doc["ledsRGB"];
      for(int i=0; i<7; i++) {
        arrayRGB[i][0] = ledsRGB[i][0]; 
        arrayRGB[i][1] = ledsRGB[i][1]; 
        arrayRGB[i][2] = ledsRGB[i][2]; 
      }
    }

    nuevosDatos = true; 
    request->send(200, "application/json", "{\"status\":\"ok\"}");
  });

  server.begin();
  Serial.println("Servidor API REST iniciado y esperando configuraciones.");
}

void loop() {
  if (nuevosDatos) {
    nuevosDatos = false;
    Serial.println("\n--- Nueva Configuración ---");

    // 1. Mover los Servos
    for (int i = 0; i < 7; i++) {
      if (pinesServo[i] != 0) { // Evitar escribir en el pin fantasma 0
          int angulo = (arrayServos[i] == 1) ? 90 : 0; 
          misServos[i].attach(pinesServo[i]);
          misServos[i].write(angulo);
      }
    }
    
    delay(400); 
    
    for (int i = 0; i < 7; i++) {
      if (pinesServo[i] != 0) misServos[i].detach(); 
    }

    // 2. Aplicar Iluminación
    if (tipoPisoActual == 1) {
      for (int i = 0; i < 7; i++) {
        digitalWrite(pinesLed[i], arrayLeds[i] == 1 ? HIGH : LOW);
      }
    } 
    else if (tipoPisoActual == 2) {
      for (int i = 0; i < 7; i++) {
        ledsRGB_HW[i]->setPixelColor(0, arrayRGB[i][0], arrayRGB[i][1], arrayRGB[i][2]);
        ledsRGB_HW[i]->show();
      }
    }
  }
}