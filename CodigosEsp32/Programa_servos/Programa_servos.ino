#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>

Servo miServo; // Usamos un solo objeto para ahorrar memoria y conflictos de timers
int pinesAzul[6] = {21, 19, 18, 5, 17, 16};
int pinesLed[7]={15,14,27,26,25,33,32};//32,33,25,26,27,14,15

Adafruit_NeoPixel led[7];//Adafruit_NeoPixel(1,15,NEO_GRB + NEO_KHZ800)
void setup() {
    Serial.begin(9600);
    
    ESP32PWM::allocateTimer(0);
    ESP32PWM::allocateTimer(1);
    ESP32PWM::allocateTimer(2);
    ESP32PWM::allocateTimer(3);
    for(int i=0;i<7;i++){
        led[i]=Adafruit_NeoPixel(1,pinesLed[i],NEO_GRB + NEO_KHZ800);
        led[i].begin();
        led[i].setBrightness(30);
    }
}

void moverSoloUno(int pin, int angulo) {
    miServo.attach(pin);      // 1. Energiza el servo
    miServo.write(angulo);    // 2. Manda la orden
    delay(500);               // 3. ESPERA a que el motor termine de moverse (FÍSICA)
    miServo.detach();         // 4. Libera la energía
}

void loop() {
    // Mover de uno en uno a 0 grados
    for(int i = 0; i < 7; i++) {
        moverSoloUno(pinesAzul[i], 0);
        led[i].setPixelColor(0, 130, 7, 219);
        led[i].show();
        delay(100); // Pequeño respiro para la fuente de poder
    }
    
    delay(1000);
    // Mover de uno en uno a 90 grados
    for(int i = 0; i < 7; i++) {
        moverSoloUno(pinesAzul[i], 90);
        led[i].setPixelColor(0, 83, 234, 253);
        led[i].show();
        delay(100);
    }
    
    delay(1000);
}