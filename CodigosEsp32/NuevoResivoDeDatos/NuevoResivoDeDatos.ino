#include <WiFi.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>

const char* ssid = "sistemitas";
const char* password ="12345678";

AsyncWebServer server(80);

// Pines originales
Servo misServos[7];
int pinesServo[7] = {21, 19, 18, 5, 17, 16, 0};
int pinesLed[7] = {26, 27, 14, 15, 25, 33, 32};

Adafruit_NeoPixel* ledsRGB_HW[7];

bool nuevosDatos = false;
int tipoPisoActual = 1;

// Ya no se usa el tipo de piso para decidir si son LEDs normales o NeoPixel.
// Ahora se usa el formato recibido desde JavaScript: "binario" o "rgb".
String formatoLucesActual = "binario";
bool lucesActivas = false;

int arrayServos[7] = {0};
int arrayLeds[7] = {0};
int arrayRGB[7][3] = {{0}};

void imprimirSeparador() {
  Serial.println("--------------------------------------------------");
}

void imprimirArrayServos() {
  Serial.println("Desglose de SERVOS recibido:");

  for (int i = 0; i < 7; i++) {
    Serial.print("Servo ");
    Serial.print(i);
    Serial.print(" | Pin: ");
    Serial.print(pinesServo[i]);

    if (pinesServo[i] == 0) {
      Serial.print(" | Estado recibido: ");
      Serial.print(arrayServos[i]);
      Serial.println(" | Pin fantasma, no se usará");
    } else {
      Serial.print(" | Estado recibido: ");
      Serial.print(arrayServos[i]);
      Serial.print(" | Angulo calculado: ");
      Serial.print((arrayServos[i] == 1) ? 90 : 0);
      Serial.println(" grados");
    }
  }
}

void imprimirArrayLedsNormales() {
  Serial.println("Desglose de LEDS normales recibido:");

  for (int i = 0; i < 7; i++) {
    Serial.print("LED ");
    Serial.print(i);
    Serial.print(" | Pin: ");
    Serial.print(pinesLed[i]);
    Serial.print(" | Estado recibido: ");
    Serial.print(arrayLeds[i]);
    Serial.print(" | Resultado configurado: ");

    if (arrayLeds[i] == 1) {
      Serial.println("ENCENDIDO");
    } else {
      Serial.println("APAGADO");
    }
  }
}

void imprimirArrayLedsRGB() {
  Serial.println("Desglose de LEDS RGB recibido:");

  for (int i = 0; i < 7; i++) {
    Serial.print("LED RGB ");
    Serial.print(i);
    Serial.print(" | Pin: ");
    Serial.print(pinesLed[i]);
    Serial.print(" | R: ");
    Serial.print(arrayRGB[i][0]);
    Serial.print(" | G: ");
    Serial.print(arrayRGB[i][1]);
    Serial.print(" | B: ");
    Serial.println(arrayRGB[i][2]);
  }
}

void imprimirJsonCrudo(uint8_t *data, size_t len) {
  Serial.println("JSON crudo recibido:");

  for (size_t i = 0; i < len; i++) {
    Serial.print((char)data[i]);
  }

  Serial.println();
}

void limpiarDatosRecibidos() {
  for (int i = 0; i < 7; i++) {
    arrayServos[i] = 0;
    arrayLeds[i] = 0;
    arrayRGB[i][0] = 0;
    arrayRGB[i][1] = 0;
    arrayRGB[i][2] = 0;
  }
}

void apagarTodo() {
  for (int i = 0; i < 7; i++) {
    pinMode(pinesLed[i], OUTPUT);
    digitalWrite(pinesLed[i], LOW);

    if (ledsRGB_HW[i] != nullptr) {
      ledsRGB_HW[i]->setPixelColor(0, 0, 0, 0);
      ledsRGB_HW[i]->show();
    }
  }
}

void aplicarLuces() {
  Serial.println();
  Serial.println("Aplicando estado de luces...");

  if (formatoLucesActual == "binario") {
    Serial.println("Modo detectado por formato: LED normal / binario");

    // Por seguridad se apagan los NeoPixel antes de usar LEDs normales.
    for (int i = 0; i < 7; i++) {
      if (ledsRGB_HW[i] != nullptr) {
        ledsRGB_HW[i]->setPixelColor(0, 0, 0, 0);
        ledsRGB_HW[i]->show();
      }
    }

    for (int i = 0; i < 7; i++) {
      pinMode(pinesLed[i], OUTPUT);
      int estado = (lucesActivas && arrayLeds[i] == 1) ? HIGH : LOW;
      digitalWrite(pinesLed[i], estado);

      Serial.print("LED normal ");
      Serial.print(i);
      Serial.print(" | Pin: ");
      Serial.print(pinesLed[i]);
      Serial.print(" | Valor guardado: ");
      Serial.print(arrayLeds[i]);
      Serial.print(" | Estado aplicado: ");
      Serial.println(estado == HIGH ? "ENCENDIDO" : "APAGADO");
    }
  }
  else if (formatoLucesActual == "rgb") {
    Serial.println("Modo detectado por formato: NeoPixel / RGB hexadecimal");

    // Por seguridad se apagan las salidas digitales normales antes de usar NeoPixel.
    for (int i = 0; i < 7; i++) {
      pinMode(pinesLed[i], OUTPUT);
      digitalWrite(pinesLed[i], LOW);
    }

    for (int i = 0; i < 7; i++) {
      int r = lucesActivas ? arrayRGB[i][0] : 0;
      int g = lucesActivas ? arrayRGB[i][1] : 0;
      int b = lucesActivas ? arrayRGB[i][2] : 0;

      if (ledsRGB_HW[i] != nullptr) {
        ledsRGB_HW[i]->setPixelColor(0, r, g, b);
        ledsRGB_HW[i]->show();
      }

      Serial.print("NeoPixel ");
      Serial.print(i);
      Serial.print(" | Pin: ");
      Serial.print(pinesLed[i]);
      Serial.print(" | R:");
      Serial.print(r);
      Serial.print(" G:");
      Serial.print(g);
      Serial.print(" B:");
      Serial.println(b);
    }
  }
  else {
    Serial.println("Formato de luces desconocido. Se apagan todas las luces.");
    apagarTodo();
  }
}

void leerConfiguracionJson(JsonDocument &doc) {
  limpiarDatosRecibidos();
  limpiarDatosRecibidos();

  tipoPisoActual = doc["tipo"] | 0;
  lucesActivas = doc["lights"] | false;

  const char* formatoRecibido = doc["formatoLuces"] | "";
  const char* lucesRawRecibido = doc["lucesRaw"] | "";

  String formato = String(formatoRecibido);
  String lucesRaw = String(lucesRawRecibido);
  formato.trim();
  lucesRaw.trim();

  // Detección automática por formato recibido.
  // Si JavaScript manda formatoLuces, se respeta.
  // Si no lo manda, se deduce desde lucesRaw.
  if (formato == "rgb" || lucesRaw.indexOf(',') >= 0) {
    formatoLucesActual = "rgb";
  } else {
    formatoLucesActual = "binario";
  }

  Serial.print("Tipo de piso recibido: ");
  Serial.println(tipoPisoActual);

  Serial.print("Formato de luces detectado: ");
  Serial.println(formatoLucesActual);

  Serial.print("Luces activas: ");
  Serial.println(lucesActivas ? "SI" : "NO");

  Serial.print("lucesRaw recibido: ");
  Serial.println(lucesRaw);

  JsonArray servos = doc["servos"];

  Serial.println();
  Serial.println("Leyendo arreglo de servos desde JSON...");

  for (int i = 0; i < 7; i++) {
    arrayServos[i] = servos[i] | 0;

    Serial.print("servos[");
    Serial.print(i);
    Serial.print("] = ");
    Serial.println(arrayServos[i]);
  }

  if (formatoLucesActual == "binario") {
    JsonArray leds = doc["leds"];

    Serial.println();
    Serial.println("Leyendo arreglo de LEDs normales desde JSON...");

    for (int i = 0; i < 7; i++) {
      arrayLeds[i] = leds[i] | 0;

      Serial.print("leds[");
      Serial.print(i);
      Serial.print("] = ");
      Serial.println(arrayLeds[i]);
    }
  }
  else if (formatoLucesActual == "rgb") {
    JsonArray ledsRGB = doc["ledsRGB"];

    Serial.println();
    Serial.println("Leyendo arreglo de LEDs RGB desde JSON...");

    for (int i = 0; i < 7; i++) {
      arrayRGB[i][0] = ledsRGB[i][0] | 0;
      arrayRGB[i][1] = ledsRGB[i][1] | 0;
      arrayRGB[i][2] = ledsRGB[i][2] | 0;

      Serial.print("ledsRGB[");
      Serial.print(i);
      Serial.print("] = R:");
      Serial.print(arrayRGB[i][0]);
      Serial.print(" G:");
      Serial.print(arrayRGB[i][1]);
      Serial.print(" B:");
      Serial.println(arrayRGB[i][2]);
    }
  }

  Serial.println();
  imprimirArrayServos();

  if (formatoLucesActual == "binario") {
    Serial.println();
    imprimirArrayLedsNormales();
  }
  else if (formatoLucesActual == "rgb") {
    Serial.println();
    imprimirArrayLedsRGB();
  }
}

void aplicarServos() {
  Serial.println("Aplicando configuracion de SERVOS...");

  //for (int j = 0; j < 3; j++) {
  for (int i = 0; i < 7; i++) {
    if (pinesServo[i] != 0) {
      int angulo = (arrayServos[i] == 1) ? 90 : 0;

      Serial.print("Moviendo Servo ");
      Serial.print(i);
      Serial.print(" | Pin: ");
      Serial.print(pinesServo[i]);
      Serial.print(" | Valor recibido: ");
      Serial.print(arrayServos[i]);
      Serial.print(" | Angulo aplicado: ");
      Serial.print(angulo);
      Serial.println(" grados");

      misServos[i].attach(pinesServo[i], 500, 2400);
      misServos[i].write(angulo);
      delay(700);
      misServos[i].detach();
    }
    else {
      Serial.print("Servo ");
      Serial.print(i);
      Serial.println(" omitido porque su pin es 0");
    }
  }
  //}

  delay(400);

  /*Serial.println("Liberando servos...");
   *
   *  for (int i = 0; i < 7; i++) {
   *    if (pinesServo[i] != 0) {
   *      misServos[i].detach();
   *
   *      Serial.print("Servo ");
   *      Serial.print(i);
   *      Serial.println(" liberado correctamente.");
}
}*/
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  imprimirSeparador();
  Serial.println("Iniciando ESP32...");
  imprimirSeparador();

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Conectando a WiFi...");
  }

  Serial.print("Conectado! IP del ESP32: ");
  Serial.println(WiFi.localIP());

  imprimirSeparador();

  // Cabeceras CORS globales
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Origin", "*");
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Headers", "Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2);
  ESP32PWM::allocateTimer(3);

  Serial.println("Inicializando LEDs...");

  for (int i = 0; i < 7; i++) {
    pinMode(pinesLed[i], OUTPUT);
    digitalWrite(pinesLed[i], LOW);

    ledsRGB_HW[i] = new Adafruit_NeoPixel(1, pinesLed[i], NEO_GRB + NEO_KHZ800);
    ledsRGB_HW[i]->begin();
    ledsRGB_HW[i]->setBrightness(30);
    ledsRGB_HW[i]->show();

    Serial.print("LED ");
    Serial.print(i);
    Serial.print(" inicializado en pin ");
    Serial.println(pinesLed[i]);
  }

  imprimirSeparador();

  Serial.println("Pines de servos configurados:");

  for (int i = 0; i < 7; i++) {
    Serial.print("Servo ");
    Serial.print(i);
    Serial.print(" -> Pin ");
    Serial.print(pinesServo[i]);

    if (pinesServo[i] == 0) {
      Serial.println(" | Sin usar");
    } else {
      Serial.println();
    }
  }

  imprimirSeparador();

  // Manejar el pre-flight OPTIONS de forma automática
  server.onNotFound([](AsyncWebServerRequest *request) {
    if (request->method() == HTTP_OPTIONS) {
      request->send(200);
    } else {
      request->send(404);
    }
  });

  server.on("/config", HTTP_POST, [](AsyncWebServerRequest *request) {}, NULL,
            [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total) {

              Serial.println();
              imprimirSeparador();
              Serial.println("Nueva solicitud POST recibida en /config");
              Serial.print("Bytes recibidos en este bloque: ");
              Serial.println(len);
              Serial.print("Index: ");
              Serial.println(index);
              Serial.print("Total esperado: ");
              Serial.println(total);

              imprimirJsonCrudo(data, len);

              StaticJsonDocument<2048> doc;
              DeserializationError error = deserializeJson(doc, data, len);

              if (error) {
                Serial.println("Error de JSON");
                Serial.print("Detalle del error: ");
                Serial.println(error.c_str());

                request->send(400, "application/json", "{\"status\":\"error\",\"mensaje\":\"JSON invalido\"}");
                return;
              }

              Serial.println("JSON interpretado correctamente.");

              leerConfiguracionJson(doc);

              nuevosDatos = true;

              Serial.println("Configuracion guardada temporalmente. Se aplicara en loop().");
              imprimirSeparador();

              request->send(200, "application/json", "{\"status\":\"ok\"}");
            });

  // Endpoint usado por la página para prender o apagar luces al abrir/cerrar modal.
  // No mueve servos; solo cambia el estado de iluminación usando la última configuración recibida.
  server.on("/luces", HTTP_POST, [](AsyncWebServerRequest *request) {}, NULL,
            [](AsyncWebServerRequest *request, uint8_t *data, size_t len, size_t index, size_t total) {

              Serial.println();
              imprimirSeparador();
              Serial.println("Solicitud POST recibida en /luces");
              imprimirJsonCrudo(data, len);

              StaticJsonDocument<256> doc;
              DeserializationError error = deserializeJson(doc, data, len);

              if (error) {
                Serial.println("Error de JSON en /luces");
                Serial.print("Detalle del error: ");
                Serial.println(error.c_str());

                request->send(400, "application/json", "{\"status\":\"error\",\"mensaje\":\"JSON invalido\"}");
                return;
              }

              lucesActivas = doc["activo"] | false;

              Serial.print("Nuevo estado de luces: ");
              Serial.println(lucesActivas ? "ENCENDIDAS" : "APAGADAS");

              aplicarLuces();

              imprimirSeparador();
              request->send(200, "application/json", "{\"status\":\"ok\"}");
            });

  server.begin();

  Serial.println("Servidor API REST iniciado y esperando configuraciones.");
  imprimirSeparador();
}

void loop() {
  if (nuevosDatos) {
    nuevosDatos = false;

    Serial.println();
    imprimirSeparador();
    Serial.println("Aplicando nueva configuracion fisica...");
    imprimirSeparador();

    aplicarServos();

    Serial.println();
    Serial.println("Aplicando configuracion de ILUMINACION...");
    aplicarLuces();

    imprimirSeparador();
    Serial.println("Configuracion aplicada correctamente.");
    imprimirSeparador();
  }
}
