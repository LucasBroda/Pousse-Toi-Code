// Test complet de la breadboard — Serre Autonome
// Capteurs (sol A et B, BME280, BH1750, DS3231), 3 voyants et buzzer.
// Pompes et ventilateur : sorties forcées à l'arrêt, jamais commandées ici.
//
// Brochage : PROPOSÉ dans 03_architecture.md. Si la breadboard suit un autre
// brochage, changer seulement les constantes ci-dessous.
// Seuils : PROVISOIRES (D-30). Étalonnage du bac B : PROVISOIRE (valeurs du bac A).

#include <Arduino.h>
#include <Wire.h>
#include <RTClib.h>
#include <Adafruit_BME280.h>
#include <BH1750.h>

// --- Brochage (PROPOSÉ, 03_architecture.md) ---
const int PIN_SDA          = 21;
const int PIN_SCL          = 22;
const int PIN_SOL_A        = 34;
const int PIN_SOL_B        = 35;
const int PIN_POMPE        = 16;  // pompe A, forcée à l'arrêt
const int PIN_POMPE_B      = 18;  // pompe B (D-35), forcée à l'arrêt
const int PIN_VENTILATEUR  = 17;  // forcée à l'arrêt
const int PIN_VOYANT_EAU   = 25;
const int PIN_VOYANT_LUM   = 26;
const int PIN_VOYANT_CHAUD = 27;
const int PIN_BUZZER       = 13;

// --- Étalonnage du sol (valeurs brutes 0-4095) ---
const int SOL_A_SEC = 3190, SOL_A_EAU = 900;  // mesuré le 19/11/2026
const int SOL_B_SEC = 3190, SOL_B_EAU = 900;  // PROVISOIRE : à mesurer

// --- Seuils PROVISOIRES (D-30) ---
const float SOL_MIN_PCT = 40.0;
const float TEMP_MIN_C  = 8.0;
const float TEMP_MAX_C  = 25.0;
const float LUX_MIN     = 2000.0;

RTC_DS3231 rtc;
Adafruit_BME280 bme;
BH1750 lux;
bool rtcOk = false, bmeOk = false, luxOk = false;

float pourcentSol(int brut, int sec, int eau) {
  float pct = (float)(sec - brut) / (sec - eau) * 100.0;
  return constrain(pct, 0.0, 100.0);
}

int lireSol(int broche) {
  long somme = 0;
  for (int i = 0; i < 10; i++) { somme += analogRead(broche); delay(5); }
  return somme / 10;
}

void testVoyants() {
  Serial.println("\n--- Test des voyants : eau, lumiere, chaleur (1 s chacun) ---");
  const int voyants[] = {PIN_VOYANT_EAU, PIN_VOYANT_LUM, PIN_VOYANT_CHAUD};
  const char* noms[] = {"eau (GPIO 25)", "lumiere (GPIO 26)", "chaleur (GPIO 27)"};
  for (int i = 0; i < 3; i++) {
    Serial.printf("  Voyant %s allume\n", noms[i]);
    digitalWrite(voyants[i], HIGH);
    delay(1000);
    digitalWrite(voyants[i], LOW);
  }
}

void testBuzzer() {
  Serial.println("\n--- Test du buzzer (GPIO 13), 2 essais ---");
  Serial.println("  Essai 1 : signal continu (sonne si buzzer ACTIF)");
  digitalWrite(PIN_BUZZER, HIGH);
  delay(400);
  digitalWrite(PIN_BUZZER, LOW);
  delay(800);
  Serial.println("  Essai 2 : frequence de 2 kHz (sonne si buzzer PASSIF)");
  tone(PIN_BUZZER, 2000, 400);
  delay(600);
  noTone(PIN_BUZZER);
  digitalWrite(PIN_BUZZER, LOW);
  Serial.println("  -> Noter quel essai a sonne (P-16)");
}

void scanI2C() {
  Serial.println("\n--- Scan I2C (attendu : 0x23, 0x57, 0x68, 0x76) ---");
  int n = 0;
  for (byte adr = 1; adr < 127; adr++) {
    Wire.beginTransmission(adr);
    if (Wire.endTransmission() == 0) { Serial.printf("  Peripherique en 0x%02X\n", adr); n++; }
  }
  if (n == 0) Serial.println("  Aucun peripherique");
}

void setup() {
  // Actionneurs à l'arrêt avant toute autre chose
  pinMode(PIN_POMPE, OUTPUT);       digitalWrite(PIN_POMPE, LOW);
  pinMode(PIN_POMPE_B, OUTPUT);     digitalWrite(PIN_POMPE_B, LOW);
  pinMode(PIN_VENTILATEUR, OUTPUT); digitalWrite(PIN_VENTILATEUR, LOW);
  pinMode(PIN_BUZZER, OUTPUT);      digitalWrite(PIN_BUZZER, LOW);
  pinMode(PIN_VOYANT_EAU, OUTPUT);
  pinMode(PIN_VOYANT_LUM, OUTPUT);
  pinMode(PIN_VOYANT_CHAUD, OUTPUT);

  Serial.begin(115200);
  delay(500);
  Serial.println("\n===== Test de la breadboard — Serre Autonome =====");

  analogSetPinAttenuation(PIN_SOL_A, ADC_11db);
  analogSetPinAttenuation(PIN_SOL_B, ADC_11db);
  Wire.begin(PIN_SDA, PIN_SCL);

  scanI2C();

  rtcOk = rtc.begin();
  bmeOk = bme.begin(0x76, &Wire) || bme.begin(0x77, &Wire);
  luxOk = lux.begin();
  Serial.printf("\nDS3231 : %s | BME280 : %s | BH1750 : %s\n",
                rtcOk ? "OK" : "ABSENTE", bmeOk ? "OK" : "ABSENT", luxOk ? "OK" : "ABSENT");
  if (rtcOk && rtc.lostPower()) Serial.println("  DS3231 : heure perdue (pile ?)");

  testVoyants();
  testBuzzer();

  Serial.println("\n--- Mesures toutes les 2 s. Commandes : v = voyants, b = buzzer, i = scan I2C ---");
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'v') testVoyants();
    if (c == 'b') testBuzzer();
    if (c == 'i') scanI2C();
  }

  int brutA = lireSol(PIN_SOL_A);
  int brutB = lireSol(PIN_SOL_B);
  float pctA = pourcentSol(brutA, SOL_A_SEC, SOL_A_EAU);
  float pctB = pourcentSol(brutB, SOL_B_SEC, SOL_B_EAU);

  float temp = NAN, hum = NAN, lx = NAN;
  if (bmeOk) { temp = bme.readTemperature(); hum = bme.readHumidity(); }
  if (luxOk) lx = lux.readLightLevel();

  // Voyants selon les seuils provisoires de D-30 (capteur absent = voyant allumé)
  bool alerteEau   = pctA < SOL_MIN_PCT || pctB < SOL_MIN_PCT;
  bool alerteLum   = !luxOk || lx < LUX_MIN;
  bool alerteChaud = !bmeOk || temp < TEMP_MIN_C || temp > TEMP_MAX_C;
  digitalWrite(PIN_VOYANT_EAU, alerteEau);
  digitalWrite(PIN_VOYANT_LUM, alerteLum);
  digitalWrite(PIN_VOYANT_CHAUD, alerteChaud);

  char heure[20] = "--:--:--";
  if (rtcOk) {
    DateTime t = rtc.now();
    snprintf(heure, sizeof(heure), "%02d:%02d:%02d", t.hour(), t.minute(), t.second());
  }

  Serial.printf("%s | Sol A %4d (%3.0f %%) | Sol B %4d (%3.0f %%) | %.1f C %.0f %% | %.0f lux | Voyants E%d L%d C%d\n",
                heure, brutA, pctA, brutB, pctB, temp, hum, lx,
                alerteEau, alerteLum, alerteChaud);
  delay(2000);
}
