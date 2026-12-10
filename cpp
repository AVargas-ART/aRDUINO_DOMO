#include <WiFiNINA.h>

const char* ssid = "SinGarabatos mesa2";
const char* password = "PrometoNoDecirGarabatos";

// LED 0 controla los dos focos del comedor; LED 1 controla la habitacion.
const int pinesComedor[] = {6, 7};
const int pinHabitacion = 8;
bool estado[2] = {false, false};
unsigned long apagarEn = 0;

WiFiServer server(80);

void enviarRespuesta(WiFiClient& client, int codigo, const char* tipo, const String& cuerpo) {
  const char* estadoHttp = codigo == 200 ? "OK" :
                           codigo == 204 ? "No Content" :
                           codigo == 400 ? "Bad Request" :
                           codigo == 404 ? "Not Found" : "Method Not Allowed";
  client.print("HTTP/1.1 ");
  client.print(codigo);
  client.print(" ");
  client.println(estadoHttp);
  client.print("Content-Type: ");
  client.println(tipo);
  client.println("Access-Control-Allow-Origin: *");
  client.println("Access-Control-Allow-Methods: GET, OPTIONS");
  client.println("Access-Control-Allow-Headers: Content-Type");
  client.println("Connection: close");
  client.print("Content-Length: ");
  client.println(cuerpo.length());
  client.println();
  client.print(cuerpo);
}

void enviarEstado(WiFiClient& client) {
  String json = "{\"leds\":[";
  json += estado[0] ? "true" : "false";
  json += ",";
  json += estado[1] ? "true" : "false";
  json += "]}";
  enviarRespuesta(client, 200, "application/json", json);
}

void setLed(int id, bool encendido) {
  estado[id] = encendido;
  if (id == 0) {
    for (int i = 0; i < 2; i++) {
      digitalWrite(pinesComedor[i], encendido ? HIGH : LOW);
    }
  } else {
    digitalWrite(pinHabitacion, encendido ? HIGH : LOW);
  }

  if (!encendido && id == 0) {
    apagarEn = 0;
  }
}

String parametro(const String& destino, const char* nombre) {
  int inicioConsulta = destino.indexOf('?');
  if (inicioConsulta < 0) return "";

  String consulta = destino.substring(inicioConsulta + 1);
  String buscado = String(nombre) + "=";
  int inicio = consulta.indexOf(buscado);
  if (inicio < 0 || (inicio > 0 && consulta.charAt(inicio - 1) != '&')) return "";

  inicio += buscado.length();
  int fin = consulta.indexOf('&', inicio);
  if (fin < 0) fin = consulta.length();
  return consulta.substring(inicio, fin);
}

void atenderCliente(WiFiClient& client) {
  client.setTimeout(1000);
  String linea = client.readStringUntil('\n');
  linea.trim();

  String encabezado;
  do {
    encabezado = client.readStringUntil('\n');
    encabezado.trim();
  } while (client.connected() && encabezado.length() > 0);

  int primerEspacio = linea.indexOf(' ');
  int segundoEspacio = linea.indexOf(' ', primerEspacio + 1);
  if (primerEspacio < 0 || segundoEspacio < 0) {
    enviarRespuesta(client, 400, "text/plain", "solicitud invalida");
    return;
  }

  String metodo = linea.substring(0, primerEspacio);
  String destino = linea.substring(primerEspacio + 1, segundoEspacio);
  if (metodo == "OPTIONS") {
    enviarRespuesta(client, 204, "text/plain", "");
    return;
  }
  if (metodo != "GET") {
    enviarRespuesta(client, 405, "text/plain", "metodo no permitido");
    return;
  }

  int inicioConsulta = destino.indexOf('?');
  String ruta = inicioConsulta < 0 ? destino : destino.substring(0, inicioConsulta);

  if (ruta == "/status") {
    enviarEstado(client);
    return;
  }

  if (ruta == "/led") {
    String idTexto = parametro(destino, "id");
    String estadoTexto = parametro(destino, "state");
    if ((idTexto != "0" && idTexto != "1") ||
        (estadoTexto != "0" && estadoTexto != "1")) {
      enviarRespuesta(client, 400, "text/plain", "id o estado invalido");
      return;
    }
    setLed(idTexto.toInt(), estadoTexto == "1");
    enviarEstado(client);
    return;
  }

  if (ruta == "/all") {
    setLed(0, true);
    setLed(1, true);
    apagarEn = 0;
    enviarEstado(client);
    return;
  }

  if (ruta == "/timer") {
    String minutosTexto = parametro(destino, "min");
    long minutos = minutosTexto.toInt();
    if (minutos < 1 || minutos > 35791 || String(minutos) != minutosTexto) {
      enviarRespuesta(client, 400, "text/plain", "minutos fuera de rango");
      return;
    }
    if (estado[0]) {
      apagarEn = millis() + (unsigned long)minutos * 60000UL;
    }
    enviarEstado(client);
    return;
  }

  enviarRespuesta(client, 404, "text/plain", "ruta no encontrada");
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 2; i++) {
    pinMode(pinesComedor[i], OUTPUT);
    digitalWrite(pinesComedor[i], LOW);
  }
  pinMode(pinHabitacion, OUTPUT);
  digitalWrite(pinHabitacion, LOW);

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.println(WiFi.localIP());

  server.begin();
}

void loop() {
  WiFiClient client = server.available();
  if (client) {
    atenderCliente(client);
    client.stop();
  }

  if (apagarEn != 0 && (long)(millis() - apagarEn) >= 0) {
    setLed(0, false);
  }
}
