/* =====================================================================
 * historia.js — Grafo de decisiones de "El Misterio del Pendrive"
 * ---------------------------------------------------------------------
 * La historia se guarda como DATOS, no como código. El motor (juego.js)
 * es el mismo para todos los clips y se limita a leer este objeto.
 *
 *   clip1 ─A→ clip2 ─A→ clip3 ─A→ final3 (ransomware)
 *     │         │         └─B→ clip4 ─A→ final4 (fotos: final bueno)
 *     B         B                  └─B→ final5 (correo: alarma)
 *     ↓         ↓
 *   final1    final2
 *
 * Cada nodo es un clip. Campos:
 *   video        Ruta relativa al vídeo (carpeta videos/).
 *   capitulo     Rótulo pequeño que aparece al empezar el clip.
 *   titulo       Nombre de la escena.
 *   escena       Qué se ve en el clip (se muestra si falta el vídeo).
 *   pregunta     Texto del panel de decisión al terminar el clip.
 *   opciones     Lista de { texto, destino } (A y B).
 *   tiempo       (opcional) Segundos para decidir. Si se agotan, se
 *                elige automáticamente la opción "porDefecto".
 *   efecto       (opcional) Efecto visual al terminar el clip:
 *                glitch | apagon | alarma | victoria | sello
 *   final        true en los clips finales (muestra la tarjeta de final).
 *
 * Para añadir una rama nueva basta con añadir un bloque aquí y su vídeo.
 * ===================================================================== */

const INICIO = "clip1";

const historia = {

    /* ---------------------------- DECISIONES ---------------------------- */

    clip1: {
        video: "videos/clip1.mp4",
        capitulo: "Capítulo 1",
        titulo: "El hallazgo",
        escena: "Plano subjetivo. En una mesa del laboratorio hay un pendrive olvidado.",
        pregunta: "Alguien se ha dejado un pendrive en la mesa. ¿Qué haces?",
        opciones: [
            { texto: "Conectarlo al PC",       destino: "clip2"  },
            { texto: "Tirarlo a la papelera",  destino: "final1" }
        ]
    },

    clip2: {
        video: "videos/clip2.mp4",
        capitulo: "Capítulo 2",
        titulo: "La interfaz",
        escena: "Conectas el pendrive. Se abre una terminal que pide una contraseña con una cuenta atrás.",
        pregunta: "La terminal pide una contraseña. ¡El tiempo corre!",
        opciones: [
            { texto: "Escribir «admin123»",    destino: "clip3"  },
            { texto: "Sacarlo a la fuerza",    destino: "final2" }
        ],
        tiempo: 10,
        porDefecto: 1,
        mensajeTiempo: "¡Se acabó el tiempo! Presa del pánico, tiras del pendrive…"
    },

    clip3: {
        video: "videos/clip3.mp4",
        capitulo: "Capítulo 3",
        titulo: "El contenido",
        escena: "ACCESO CONCEDIDO. En el escritorio aparecen dos elementos: el archivo examen_ordinario y una carpeta llamada NO ABRIR.",
        pregunta: "Hay dos archivos sospechosos. Solo te da tiempo a abrir uno.",
        opciones: [
            { texto: "Abrir examen_ordinario", destino: "final3" },
            { texto: "Entrar en NO ABRIR",     destino: "clip4"  }
        ]
    },

    clip4: {
        video: "videos/clip4.mp4",
        capitulo: "Capítulo 4",
        titulo: "El verdadero tesoro",
        escena: "Dentro de NO ABRIR hay un ZIP con todos los ejercicios resueltos de la asignatura.",
        pregunta: "Tienes delante todos los ejercicios resueltos. ¿Cómo te los llevas?",
        opciones: [
            { texto: "Hacer fotos con el móvil", destino: "final4" },
            { texto: "Enviarlo por correo",      destino: "final5" }
        ]
    },

    /* ------------------------------ FINALES ----------------------------- */

    final1: {
        video: "videos/final1.mp4",
        final: true,
        numero: 1,
        tipo: "neutro",
        titulo: "El que no arriesga…",
        escena: "Tiras el pendrive a la papelera y vuelves a programar, aburrido.",
        frase: "…no rompe nada. Volviste a tu práctica de Java y nunca sabrás qué había dentro de ese pendrive."
    },

    final2: {
        video: "videos/final2.mp4",
        final: true,
        numero: 2,
        tipo: "malo",
        titulo: "Apagón en el laboratorio",
        escena: "Tiras del pendrive a la fuerza: chispazo, cortocircuito y el laboratorio se queda a oscuras.",
        frase: "Saltaron los plomos de toda la planta. Ahora todo el laboratorio sabe quién ha sido.",
        efecto: "apagon"
    },

    final3: {
        video: "videos/final3.mp4",
        final: true,
        numero: 3,
        tipo: "malo",
        titulo: "La trampa del vago",
        escena: "El supuesto examen era un ransomware: la pantalla se vuelve roja y empieza a cifrarlo todo.",
        frase: "El «examen» era un ransomware. Tus prácticas, tu TFG y hasta las fotos de la orla, cifrados. Eso te pasa por buscar atajos.",
        efecto: "glitch",
        sello: "CIFRADO"
    },

    final4: {
        video: "videos/final4.mp4",
        final: true,
        numero: 4,
        tipo: "bueno",
        titulo: "Aprobado con estilo",
        escena: "Haces fotos con el móvil a los ejercicios resueltos sin dejar rastro en el ordenador.",
        frase: "Unas fotos con el móvil y ni rastro en el PC. Nadie sabrá nunca cómo aprobaste Multimedia.",
        efecto: "victoria",
        sello: "APROBADO"
    },

    final5: {
        video: "videos/final5.mp4",
        final: true,
        numero: 5,
        tipo: "malo",
        titulo: "Atrapado en el aula",
        escena: "Envías el ZIP por correo y salta una alerta de seguridad en el ordenador.",
        frase: "Enviar el ZIP desde el PC del laboratorio dejó rastro. Saltó la alerta de seguridad y las puertas del aula se bloquearon contigo dentro.",
        efecto: "alarma"
    }
};

// Número de finales: se calcula del propio grafo para que nunca se desincronice.
const TOTAL_FINALES = Object.keys(historia).filter(function (id) { return historia[id].final; }).length;
