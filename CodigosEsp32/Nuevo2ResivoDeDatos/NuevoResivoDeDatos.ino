#include <WiFi.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>

const char* ssid = "RedCasa2.4";
const char* password = "M@ximus789Ch1pi2?";

AsyncWebServer server(80);

// Pines originales
Servo misServos[7]; 
int pinesServo[7] = {21, 19, 18, 5, 17, 16, 0};
int pinesLed[7]   = {26, 27, 14, 15, 25, 33, 32};

Adafruit_NeoPixel* ledsRGB_HW[7];

bool nuevosDatos = false;
bool lucesActivas = false;

int tipoPisoActual = 1;
int arrayServos[7] = {0};
int arrayLeds[7] = {0};
int arrayRGB[7][3] = {{0}};

void apagarLuces() {
  for (int i = 0; i < 7; i++) {
    digitalWrite(pinesLed[i], LOW);

    if (ledsRGB_HW[i] != nullptr) {
      ledsRGB_HW[i]->setPixelColor(0, 0, 0, 0);
      ledsRGB_HW[i]->show();
    }
  }

  Serial.println("Luces apagadas. Los servos conservan su última posición.");
}

void aplicarLucesGuardadas() {
  if (!lucesActivas) {
    apagarLuces();
    return;
  }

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

void moverServosGuardados() {
  for (int i = 0; i < 7; i++) {
    if (pinesServo[i] != 0) {
      int angulo = (arrayServos[i] == 1) ? 90 : 0; 
      misServos[i].attach(pinesServo[i]);
      misServos[i].write(angulo);
    }
  }

  delay(400); 

  for (int i = 0; i < 7; i++) {
    if (pinesServo[i] != 0) {
      misServos[i].detach(); 
    }
  }
}

void setup() {
  Serial.begin(115200);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Conectando a WiFi...");
  }

  Serial.print("Conectado! IP del ESP32: ");
  Serial.println(WiFi.localIP());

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

  server.onNotFound([](AsyncWebServerRequest *request) {
    if (request->method() == HTTP_OPTIONS) {
      request->send(200);
    } else {
      request->send(404);
    }
  });

  server.on("/config", HTTP_POST, [](AsyncWebServerRequest *request){}, NULL, 
  [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total) {

    StaticJsonDocument<1536> doc; 
    DeserializationError error = deserializeJson(doc, data, len);

    if (error) {
      Serial.println("Error de JSON en /config");
      request->send(400, "application/json", "{\"status\":\"error\",\"msg\":\"json\"}");
      return;
    }

    tipoPisoActual = doc["tipo"] | 1;
    lucesActivas = doc["lights"] | false;

    JsonArray servos = doc["servos"];
    for(int i = 0; i < 7; i++) {
      arrayServos[i] = servos[i] | 0;
    }

    if(tipoPisoActual == 1) {
      JsonArray leds = doc["leds"];
      for(int i = 0; i < 7; i++) {
        arrayLeds[i] = leds[i] | 0;
      }
    } 
    else if (tipoPisoActual == 2) {
      JsonArray ledsRGB = doc["ledsRGB"];
      for(int i = 0; i < 7; i++) {
        arrayRGB[i][0] = ledsRGB[i][0] | 0; 
        arrayRGB[i][1] = ledsRGB[i][1] | 0; 
        arrayRGB[i][2] = ledsRGB[i][2] | 0; 
      }
    }

    nuevosDatos = true; 
    request->send(200, "application/json", "{\"status\":\"ok\"}");
  });

  server.on("/luces", HTTP_POST, [](AsyncWebServerRequest *request){}, NULL, 
  [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total) {

    StaticJsonDocument<256> doc; 
    DeserializationError error = deserializeJson(doc, data, len);

    if (error) {
      Serial.println("Error de JSON en /luces");
      request->send(400, "application/json", "{\"status\":\"error\",\"msg\":\"json\"}");
      return;
    }

    lucesActivas = doc["activo"] | false;

    if (lucesActivas) {
      aplicarLucesGuardadas();
      request->send(200, "application/json", "{\"status\":\"ok\",\"luces\":\"encendidas\"}");
    } else {
      apagarLuces();
      request->send(200, "application/json", "{\"status\":\"ok\",\"luces\":\"apagadas\"}");
    }
  });

  server.begin();
  Serial.println("Servidor API REST iniciado.");
  Serial.println("Endpoints activos: POST /config y POST /luces");
}

void loop() {
  if (nuevosDatos) {
    nuevosDatos = false;

    Serial.println("\n--- Nueva Configuración ---");
    Serial.print("Tipo piso: ");
    Serial.println(tipoPisoActual);
    Serial.print("Luces activas: ");
    Serial.println(lucesActivas ? "SI" : "NO");

    moverServosGuardados();
    aplicarLucesGuardadas();
  }
}
