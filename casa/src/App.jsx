import { useEffect, useState } from "react";
import "./App.css";

const ESP_IP = "http://192.168.X.X"; // IP que muestra el monitor serie

const habitaciones = [
  {
    nombre: "Sala + comedor",
    etiqueta: "Sala + comedor",
    leds: [{ id: 0, etiqueta: "Comedor (2 luces)" }],
  },
  {
    nombre: "Habitación pequeña",
    etiqueta: "Habitación pequeña",
    leds: [{ id: 1, etiqueta: "Habitación pequeña" }],
  },
];

export default function App() {
  const [leds, setLeds] = useState([false, false]);
  const [min, setMin] = useState(1);
  const [encendiendoTodas, setEncendiendoTodas] = useState(false);
  const [errorControl, setErrorControl] = useState("");
  const todasEncendidas = leds.length > 0 && leds.every(Boolean);

  const cargar = () =>
    fetch(`${ESP_IP}/status`).then(r => r.json()).then(d => setLeds(d.leds)).catch(() => {});

  useEffect(() => { cargar(); const t = setInterval(cargar, 3000); return () => clearInterval(t); }, []);

  const toggle = (id) =>
    fetch(`${ESP_IP}/led?id=${id}&state=${leds[id] ? 0 : 1}`)
      .then(r => r.json()).then(d => setLeds(d.leds));

  const programar = () =>
    fetch(`${ESP_IP}/timer?min=${min}`).then(r => r.json()).then(d => setLeds(d.leds));

  const encenderTodas = async () => {
    setEncendiendoTodas(true);
    setErrorControl("");
    try {
      const respuesta = await fetch(`${ESP_IP}/all`);
      if (!respuesta.ok) {
        throw new Error(`El controlador respondió con el código ${respuesta.status}.`);
      }

      const datos = await respuesta.json();
      if (!Array.isArray(datos.leds) || datos.leds.length !== 2 ||
          !datos.leds.every(estado => typeof estado === "boolean")) {
        throw new Error("El controlador devolvió un estado de luces no válido.");
      }
      setLeds(datos.leds);
    } catch (error) {
      setErrorControl(error instanceof Error ? error.message : "No se pudieron encender las luces.");
    } finally {
      setEncendiendoTodas(false);
    }
  };

  return (
    <div className="casa">
      <header className="encabezado">
        <p className="sobre-titulo">Plano interactivo</p>
        <h1>Mi casa inteligente</h1>
        <p className="subtitulo">Controla la iluminación de cada espacio de tu hogar.</p>
      </header>

      <section className="control-general" aria-label="Control general de luces">
        <div className="control-general-info">
          <span className="icono-general" aria-hidden="true">✦</span>
          <div>
            <p className="control-general-etiqueta">Acceso rápido</p>
            <h2>Iluminación general</h2>
            <p>{leds.filter(Boolean).length} de 2 luces encendidas</p>
          </div>
        </div>
        <button
          type="button"
          className="boton-todas"
          onClick={encenderTodas}
          disabled={encendiendoTodas || todasEncendidas}
        >
          <span aria-hidden="true">☼</span>
          {encendiendoTodas ? "Encendiendo..." : todasEncendidas ? "Todas encendidas" : "Encender todas"}
        </button>
      </section>
      {errorControl && <p className="error-control" role="alert">{errorControl}</p>}

      <main className="contenido">
        <section className="plano" aria-label="Plano de la casa con dos espacios">
          <div className="espacio espacio-principal">
            <div className="etiqueta-espacio">
              <span className="numero-espacio">01</span>
              <h2>Sala + comedor</h2>
              <p>Un solo ambiente</p>
            </div>
            <div className="muebles" aria-hidden="true">
              <div className="mueble sofa">▰</div>
              <div className="mueble mesa">◉</div>
            </div>
            <div className="controles-espacio">
              {habitaciones[0].leds.map(({ id, etiqueta }) => (
                <button
                  key={id}
                  type="button"
                  className={`boton-luz${leds[id] ? " encendido" : ""}`}
                  aria-pressed={leds[id]}
                  onClick={() => toggle(id)}
                >
                  {leds[id] ? "💡" : "○"} {etiqueta}
                </button>
              ))}
              <div className="temporizador">
                <label htmlFor="minutos">Apagado automático</label>
                <div className="entrada-tiempo">
                  <input
                    id="minutos"
                    type="number"
                    min="1"
                    value={min}
                    onChange={e => setMin(e.target.value)}
                  />
                  <span className="unidad-tiempo">min</span>
                </div>
                <button type="button" className="boton-temporizador" onClick={programar}>
                  Programar apagado
                </button>
              </div>
            </div>
          </div>

          <div className="espacio espacio-pequeno">
            <div className="etiqueta-espacio">
              <span className="numero-espacio">02</span>
              <h2>Habitación pequeña</h2>
              <p>Espacio independiente</p>
            </div>
            <div className="muebles" aria-hidden="true">
              <div className="mueble cama">▱</div>
            </div>
            <div className="controles-espacio">
              {habitaciones[1].leds.map(({ id }) => (
                <button
                  key={id}
                  type="button"
                  className={`boton-luz${leds[id] ? " encendido" : ""}`}
                  aria-pressed={leds[id]}
                  onClick={() => toggle(id)}
                >
                  {leds[id] ? "💡" : "○"} {leds[id] ? "Apagar luz" : "Encender luz"}
                </button>
              ))}
            </div>
          </div>

          <div className="leyenda-plano">
            <span>Vista superior</span>
            <span>2 espacios</span>
          </div>
        </section>

        <aside className="resumen" aria-label="Estado de las luces">
          <h2>Estado de iluminación</h2>
          {habitaciones.map(h => (
            <div className="estado" key={h.nombre}>
              <span>{h.etiqueta}</span>
              <strong className={h.leds.some(({ id }) => leds[id]) ? "activo" : ""}>
                {h.leds.some(({ id }) => leds[id]) ? "Encendida" : "Apagada"}
              </strong>
            </div>
          ))}
          <p className="nota-resumen">El control del comedor acciona sus dos luces a la vez.</p>
        </aside>
      </main>
    </div>
  );
}