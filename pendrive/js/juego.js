/* =====================================================================
 * juego.js — Motor de "El Misterio del Pendrive"
 * ---------------------------------------------------------------------
 * El motor no sabe nada de la historia: lee el grafo de historia.js y
 * reacciona a los eventos del elemento <video> (HTMLMediaElement).
 *
 *   1. cargarNodo(id)     → fundido a negro, carga el vídeo y lo reproduce.
 *   2. evento "ended"     → si es un final, tarjeta de final;
 *                           si no, panel con las opciones del nodo.
 *   3. elegir(opción)     → oculta el panel y carga el nodo destino.
 *
 * Extras: pantalla de inicio (desbloquea audio/autoplay), rótulos de
 * capítulo, temporizador opcional, efectos visuales y sonoros generados
 * con Web Audio (sin archivos), galería de finales guardada en
 * localStorage, precarga de los clips siguientes y modo "vídeo
 * pendiente" para probar el flujo completo aunque falten vídeos.
 * ===================================================================== */
"use strict";

(function () {

    /* ------------------------------------------------------------------ */
    /*  Referencias al DOM                                                */
    /* ------------------------------------------------------------------ */
    const $ = (id) => document.getElementById(id);

    const escenario      = $("escenario");
    const video          = $("reproductor");
    const velo           = $("velo");
    const capaEfectos    = $("efectos");
    const rotulo         = $("rotulo");
    const indicadorPausa = $("indicador-pausa");
    const btnReanudar    = $("btn-reanudar");

    const marcador = {
        caja:   $("marcador"),
        ruta:   $("marcador-ruta"),
        titulo: $("marcador-titulo"),
        escena: $("marcador-escena"),
        boton:  $("btn-simular")
    };

    const decision = {
        panel:     $("panel-decision"),
        capitulo:  $("decision-capitulo"),
        pregunta:  $("decision-pregunta"),
        opciones:  $("opciones"),
        aviso:     $("aviso-tiempo"),
        reloj:     $("temporizador"),
        barra:     $("temporizador-barra"),
        numero:    $("temporizador-num")
    };

    const tarjeta = {
        caja:      $("tarjeta-final"),
        numero:    $("final-numero"),
        nuevo:     $("final-nuevo"),
        titulo:    $("final-titulo"),
        sello:     $("final-sello"),
        frase:     $("final-frase"),
        recorrido: $("final-recorrido"),
        puntos:    $("final-puntos"),
        progreso:  $("final-progreso")
    };

    const galeria = {
        caja:   $("galeria"),
        lista:  $("galeria-lista"),
        cuenta: $("galeria-cuenta")
    };

    const pantallaInicio = $("pantalla-inicio");

    /* ------------------------------------------------------------------ */
    /*  Estado del juego                                                  */
    /* ------------------------------------------------------------------ */
    // Fases: inicio | transicion | reproduciendo | decidiendo | final
    const estado = {
        fase: "inicio",
        nodoId: null,
        recorrido: [],          // ids de los nodos visitados en esta partida
        reloj: null,            // id del setInterval del temporizador de decisión
        galeriaAbierta: false,
        reanudarAlCerrar: false,
        precargados: {}         // src → <video> de precarga
    };

    function cambiarFase(fase) {
        estado.fase = fase;
        escenario.dataset.fase = fase;
    }

    /* ------------------------------------------------------------------ */
    /*  Almacenamiento local (progreso y preferencias)                    */
    /* ------------------------------------------------------------------ */
    // "v2": versión con 5 finales. Cambiar la clave descarta el progreso guardado
    // con la versión anterior de la historia (6 finales con otra numeración).
    const CLAVE_FINALES  = "pendrive.finales.v2";
    const CLAVE_SILENCIO = "pendrive.silencio";

    function leer(clave, porDefecto) {
        try {
            const valor = localStorage.getItem(clave);
            return valor === null ? porDefecto : JSON.parse(valor);
        } catch (e) {
            return porDefecto;          // modo privado, file:// bloqueado, etc.
        }
    }

    function guardar(clave, valor) {
        try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* sin persistencia */ }
    }

    let finalesVistos = leer(CLAVE_FINALES, []);
    if (!Array.isArray(finalesVistos)) finalesVistos = [];
    // Solo se conservan números de finales que existan en el grafo actual
    const numerosValidos = Object.keys(historia)
        .filter(function (id) { return historia[id].final; })
        .map(function (id) { return historia[id].numero; });
    finalesVistos = finalesVistos.filter(function (n) { return numerosValidos.indexOf(n) !== -1; });
    let silencio = leer(CLAVE_SILENCIO, false) === true;

    /* ------------------------------------------------------------------ */
    /*  Efectos de sonido sintetizados con Web Audio (sin archivos)       */
    /* ------------------------------------------------------------------ */
    const Sonido = (function () {
        let ctx = null;

        function contexto() {
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === "suspended") ctx.resume();
            return ctx;
        }

        function tono(frec, dur, opc) {
            const o = Object.assign({ tipo: "sine", vol: 0.12, retardo: 0, hasta: null }, opc);
            if (silencio) return;
            const c = contexto();
            if (!c) return;
            const t0 = c.currentTime + o.retardo;
            const osc = c.createOscillator();
            const gan = c.createGain();
            osc.type = o.tipo;
            osc.frequency.setValueAtTime(frec, t0);
            if (o.hasta) osc.frequency.exponentialRampToValueAtTime(o.hasta, t0 + dur);
            gan.gain.setValueAtTime(0.0001, t0);
            gan.gain.exponentialRampToValueAtTime(o.vol, t0 + 0.012);
            gan.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(gan);
            gan.connect(c.destination);
            osc.start(t0);
            osc.stop(t0 + dur + 0.05);
        }

        function ruido(dur, opc) {
            const o = Object.assign({ vol: 0.2, retardo: 0, filtro: 1500 }, opc);
            if (silencio) return;
            const c = contexto();
            if (!c) return;
            const t0 = c.currentTime + o.retardo;
            const muestras = Math.floor(c.sampleRate * dur);
            const buffer = c.createBuffer(1, muestras, c.sampleRate);
            const datos = buffer.getChannelData(0);
            for (let i = 0; i < muestras; i++) datos[i] = Math.random() * 2 - 1;
            const fuente = c.createBufferSource();
            const paso = c.createBiquadFilter();
            const gan = c.createGain();
            fuente.buffer = buffer;
            paso.type = "lowpass";
            paso.frequency.value = o.filtro;
            gan.gain.setValueAtTime(o.vol, t0);
            gan.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            fuente.connect(paso);
            paso.connect(gan);
            gan.connect(c.destination);
            fuente.start(t0);
        }

        return {
            desbloquear: contexto,
            pasar:   () => tono(1320, 0.03, { vol: 0.015 }),
            click:   () => tono(880, 0.07, { tipo: "square", vol: 0.04 }),
            aparece: () => { tono(523, 0.12, { vol: 0.07 }); tono(784, 0.2, { vol: 0.07, retardo: 0.08 }); },
            tic:     (urgente) => tono(urgente ? 1400 : 1000, 0.05, { tipo: "square", vol: urgente ? 0.06 : 0.03 }),
            agotado: () => tono(240, 0.6, { tipo: "sawtooth", vol: 0.08, hasta: 90 }),
            glitch:  () => { for (let i = 0; i < 6; i++) ruido(0.04, { vol: 0.1, retardo: i * 0.08, filtro: 4000 }); },
            apagon:  () => { ruido(0.3, { vol: 0.35, filtro: 700 }); tono(90, 1.1, { vol: 0.3, hasta: 28 }); },
            alarma:  () => {
                for (let i = 0; i < 3; i++) {
                    tono(650, 0.45, { tipo: "sawtooth", vol: 0.05, retardo: i * 0.9, hasta: 1250 });
                    tono(1250, 0.45, { tipo: "sawtooth", vol: 0.05, retardo: i * 0.9 + 0.45, hasta: 650 });
                }
            },
            sello:   () => { ruido(0.12, { vol: 0.35, filtro: 450 }); tono(70, 0.25, { vol: 0.25, hasta: 40 }); },
            bueno:   () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, { tipo: "triangle", vol: 0.1, retardo: i * 0.11 })),
            malo:    () => [392, 370, 349, 330].forEach((f, i) => tono(f, i === 3 ? 0.9 : 0.3, { tipo: "triangle", vol: 0.1, retardo: i * 0.3 })),
            neutro:  () => { tono(440, 0.2, { tipo: "triangle", vol: 0.08 }); tono(392, 0.4, { tipo: "triangle", vol: 0.08, retardo: 0.18 }); }
        };
    })();

    /* ------------------------------------------------------------------ */
    /*  Utilidades de interfaz                                            */
    /* ------------------------------------------------------------------ */
    const mostrar = (el) => el.classList.remove("oculto");
    const ocultar = (el) => el.classList.add("oculto");

    function etiquetaNodo(id) {                  // "clip3" → "Clip 3", "final2" → "Final 2"
        const m = /^([a-z_]+?)(\d+)$/i.exec(id);
        if (!m) return id;
        return m[1].charAt(0).toUpperCase() + m[1].slice(1) + " " + m[2];
    }

    function actualizarContadores() {
        const texto = finalesVistos.length + "/" + TOTAL_FINALES;
        $("hud-cuenta").textContent = texto;
        $("inicio-cuenta").textContent = texto;
        galeria.cuenta.textContent = texto;
    }

    function aplicarSilencio() {
        video.muted = silencio;
        escenario.classList.toggle("silenciado", silencio);
        $("btn-silencio").setAttribute("aria-label", silencio ? "Activar sonido" : "Silenciar");
    }

    /* ------------------------------------------------------------------ */
    /*  Carga y reproducción de clips                                     */
    /* ------------------------------------------------------------------ */
    function empezar() {
        Sonido.desbloquear();                      // el primer clic desbloquea el audio
        ocultar(pantallaInicio);
        ocultar(tarjeta.caja);
        cerrarGaleria();
        estado.recorrido = [];
        cargarNodo(INICIO);
    }

    function cargarNodo(id) {
        const nodo = historia[id];
        if (!nodo) {
            console.error("[pendrive] El nodo «" + id + "» no existe en historia.js");
            return;
        }

        limpiarDecision();
        limpiarEfectos();
        ocultar(marcador.caja);
        ocultar(btnReanudar);
        ocultar(indicadorPausa);

        estado.nodoId = id;
        estado.recorrido.push(id);
        cambiarFase("transicion");
        velo.classList.add("activo");              // fundido a negro

        setTimeout(function () {
            if (estado.nodoId !== id) return;
            cambiarFase("reproduciendo");
            video.src = nodo.video;
            reproducir();
            mostrarRotulo(nodo);
            precargarDestinos(nodo);
        }, 350);
    }

    function reproducir() {
        const promesa = video.play();
        if (promesa && promesa.catch) {
            promesa.catch(function (err) {
                // Política de autoplay: el usuario tiene que interactuar antes.
                // Los errores de carga (vídeo inexistente) los gestiona el evento "error".
                if (err && err.name === "NotAllowedError" && !video.error &&
                    estado.fase === "reproduciendo" && marcador.caja.classList.contains("oculto")) {
                    velo.classList.remove("activo");
                    mostrar(btnReanudar);
                }
            });
        }
    }

    function mostrarRotulo(nodo) {
        if (nodo.final || !nodo.capitulo) return;  // los finales no se anuncian
        $("rotulo-capitulo").textContent = nodo.capitulo;
        $("rotulo-titulo").textContent = nodo.titulo;
        rotulo.classList.remove("visible");
        void rotulo.offsetWidth;                   // reinicia la animación CSS
        rotulo.classList.add("visible");
    }

    function precargar(src) {
        if (!src || estado.precargados[src]) return;
        const v = document.createElement("video");
        v.preload = "auto";
        v.muted = true;
        v.src = src;
        estado.precargados[src] = v;
    }

    function precargarDestinos(nodo) {
        if (!nodo.opciones) return;
        nodo.opciones.forEach(function (op) {
            const destino = historia[op.destino];
            if (destino) precargar(destino.video);
        });
    }

    /* Vídeo que todavía no existe: se muestra qué clip va ahí */
    function mostrarMarcador(nodo) {
        velo.classList.remove("activo");
        rotulo.classList.remove("visible");
        ocultar(btnReanudar);
        ocultar(indicadorPausa);
        marcador.ruta.textContent = nodo.video;
        marcador.titulo.textContent = etiquetaNodo(estado.nodoId) + " · " + nodo.titulo;
        marcador.escena.textContent = nodo.escena || "";
        mostrar(marcador.caja);
        marcador.boton.focus({ preventScroll: true });
    }

    /* ------------------------------------------------------------------ */
    /*  Eventos del <video> (HTMLMediaElement)                            */
    /* ------------------------------------------------------------------ */
    video.addEventListener("playing", function () {
        velo.classList.remove("activo");
        ocultar(indicadorPausa);
        ocultar(btnReanudar);
    });

    video.addEventListener("pause", function () {
        // Solo es una pausa "de verdad" si el vídeo tiene imagen y no ha fallado:
        // al fallar la carga de un vídeo inexistente, Chrome también emite "pause".
        if (estado.fase === "reproduciendo" && !video.ended && !estado.galeriaAbierta &&
            !video.error && video.readyState >= 2) {
            mostrar(indicadorPausa);
        }
    });

    video.addEventListener("ended", alTerminarClip);

    video.addEventListener("error", function () {
        if (!video.getAttribute("src") || estado.fase !== "reproduciendo") return;
        console.warn("[pendrive] No se pudo cargar " + video.getAttribute("src"));
        mostrarMarcador(historia[estado.nodoId]);
    });

    video.addEventListener("click", alternarPausa);

    function alternarPausa() {
        if (estado.fase !== "reproduciendo" || !video.getAttribute("src") || video.error) return;
        if (video.paused) reproducir(); else video.pause();
    }

    function alTerminarClip() {
        if (estado.fase !== "reproduciendo") return;
        ocultar(marcador.caja);
        ocultar(btnReanudar);
        ocultar(indicadorPausa);
        const nodo = historia[estado.nodoId];
        if (nodo.final) mostrarFinal(nodo);
        else mostrarDecision(nodo);
    }

    /* ------------------------------------------------------------------ */
    /*  Panel de decisión                                                 */
    /* ------------------------------------------------------------------ */
    const LETRAS = ["A", "B", "C", "D"];

    function mostrarDecision(nodo) {
        cambiarFase("decidiendo");

        decision.capitulo.textContent = nodo.capitulo + " · " + nodo.titulo;
        decision.pregunta.textContent = nodo.pregunta;
        decision.pregunta.dataset.texto = nodo.pregunta;
        decision.opciones.innerHTML = "";
        ocultar(decision.aviso);

        nodo.opciones.forEach(function (op, i) {
            const btn = document.createElement("button");
            btn.className = "btn-opcion";
            btn.title = "Tecla " + (i + 1) + " o " + LETRAS[i];

            const letra = document.createElement("span");
            letra.className = "opcion-letra";
            letra.textContent = LETRAS[i];

            const texto = document.createElement("span");
            texto.className = "opcion-texto";
            texto.textContent = op.texto;

            btn.append(letra, texto);
            btn.addEventListener("click", function () { elegir(i); });
            btn.addEventListener("mouseenter", Sonido.pasar);
            decision.opciones.appendChild(btn);
        });

        mostrar(decision.panel);
        Sonido.aparece();
        if (nodo.efecto) aplicarEfecto(nodo.efecto);
        if (nodo.tiempo) iniciarTemporizador(nodo);

        const primero = decision.opciones.querySelector("button");
        if (primero) primero.focus({ preventScroll: true });
    }

    function elegir(indice) {
        if (estado.fase !== "decidiendo") return;
        const nodo = historia[estado.nodoId];
        const opcion = nodo.opciones[indice];
        if (!opcion) return;

        cambiarFase("transicion");
        detenerTemporizador();
        Sonido.click();
        marcarElegida(indice);
        setTimeout(function () { cargarNodo(opcion.destino); }, 280);
    }

    function marcarElegida(indice) {
        Array.prototype.forEach.call(decision.opciones.children, function (btn, i) {
            btn.disabled = true;
            btn.classList.add(i === indice ? "elegida" : "descartada");
        });
    }

    function limpiarDecision() {
        detenerTemporizador();
        ocultar(decision.panel);
        ocultar(decision.reloj);
        decision.reloj.classList.remove("urgente");
        decision.opciones.innerHTML = "";
    }

    /* ------------------------------------------------------------------ */
    /*  Temporizador de decisión (opcional, campo "tiempo" del nodo)      */
    /* ------------------------------------------------------------------ */
    function iniciarTemporizador(nodo) {
        const total = nodo.tiempo * 1000;
        let transcurrido = 0;
        let previo = performance.now();
        let ultimoSegundo = nodo.tiempo;

        decision.numero.textContent = nodo.tiempo;
        decision.barra.style.transform = "scaleX(1)";
        mostrar(decision.reloj);

        function paso() {
            // Se acumula el tiempo en pasos cortos: si la galería está abierta o
            // la pestaña estaba en segundo plano (el navegador frena los
            // temporizadores), el reloj no avanza y nadie pierde por ello.
            const ahora = performance.now();
            const delta = Math.max(0, Math.min(ahora - previo, 100));
            previo = ahora;
            if (!estado.galeriaAbierta) transcurrido += delta;

            const restante = Math.max(0, total - transcurrido);
            decision.barra.style.transform = "scaleX(" + (restante / total) + ")";

            const segundo = Math.ceil(restante / 1000);
            if (segundo !== ultimoSegundo) {
                ultimoSegundo = segundo;
                decision.numero.textContent = segundo;
                decision.reloj.classList.toggle("urgente", segundo <= 3);
                if (segundo > 0) Sonido.tic(segundo <= 3);
            }

            if (restante <= 0) tiempoAgotado(nodo);
        }
        estado.reloj = setInterval(paso, 50);
    }

    function detenerTemporizador() {
        if (estado.reloj) clearInterval(estado.reloj);
        estado.reloj = null;
    }

    function tiempoAgotado(nodo) {
        if (estado.fase !== "decidiendo") return;
        cambiarFase("transicion");
        detenerTemporizador();
        const indice = typeof nodo.porDefecto === "number" ? nodo.porDefecto : 0;
        marcarElegida(indice);
        decision.aviso.textContent = nodo.mensajeTiempo || "¡Se acabó el tiempo!";
        mostrar(decision.aviso);
        Sonido.agotado();
        setTimeout(function () { cargarNodo(nodo.opciones[indice].destino); }, 2000);
    }

    /* ------------------------------------------------------------------ */
    /*  Efectos visuales                                                  */
    /* ------------------------------------------------------------------ */
    // Devuelve los milisegundos que hay que esperar antes de mostrar la tarjeta.
    function aplicarEfecto(efecto) {
        escenario.dataset.efecto = efecto;
        switch (efecto) {
            case "glitch":   Sonido.glitch(); return 600;
            case "apagon":   Sonido.apagon(); return 1500;
            case "alarma":   Sonido.alarma(); return 700;
            case "victoria": lanzarConfeti(); Sonido.bueno(); return 250;
            default:         return 150;
        }
    }

    function limpiarEfectos() {
        delete escenario.dataset.efecto;
        capaEfectos.innerHTML = "";
    }

    function lanzarConfeti() {
        const colores = ["#39d98a", "#ffcc4d", "#4dc3ff", "#ff6b81", "#ffffff"];
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 70; i++) {
            const p = document.createElement("span");
            p.className = "confeti";
            p.style.left = (Math.random() * 100) + "%";
            p.style.background = colores[i % colores.length];
            p.style.animationDelay = (Math.random() * 1.2) + "s";
            p.style.animationDuration = (2.4 + Math.random() * 2) + "s";
            p.style.setProperty("--giro", (Math.random() * 720 - 360) + "deg");
            p.style.setProperty("--deriva", (Math.random() * 160 - 80) + "px");
            frag.appendChild(p);
        }
        capaEfectos.appendChild(frag);
    }

    /* ------------------------------------------------------------------ */
    /*  Tarjeta de final                                                  */
    /* ------------------------------------------------------------------ */
    function mostrarFinal(nodo) {
        cambiarFase("final");

        const esNuevo = finalesVistos.indexOf(nodo.numero) === -1;
        if (esNuevo) {
            finalesVistos.push(nodo.numero);
            finalesVistos.sort(function (a, b) { return a - b; });
            guardar(CLAVE_FINALES, finalesVistos);
        }
        actualizarContadores();

        tarjeta.caja.dataset.tipo = nodo.tipo || "neutro";
        tarjeta.numero.textContent = "Final " + nodo.numero + " de " + TOTAL_FINALES;
        tarjeta.nuevo.classList.toggle("oculto", !esNuevo);
        tarjeta.titulo.textContent = nodo.titulo;
        tarjeta.titulo.dataset.texto = nodo.titulo;     // para el efecto glitch
        tarjeta.frase.textContent = nodo.frase || "";

        if (nodo.sello) {
            tarjeta.sello.textContent = nodo.sello;
            mostrar(tarjeta.sello);
        } else {
            ocultar(tarjeta.sello);
        }

        // Recorrido de la partida: Clip 1 → Clip 2 → ... → Final N
        tarjeta.recorrido.innerHTML = "";
        estado.recorrido.forEach(function (id) {
            const li = document.createElement("li");
            li.textContent = historia[id].titulo;
            li.title = etiquetaNodo(id);
            if (historia[id].final) li.className = "recorrido-final";
            tarjeta.recorrido.appendChild(li);
        });

        // Puntos de progreso (uno por final)
        tarjeta.puntos.innerHTML = "";
        for (let n = 1; n <= TOTAL_FINALES; n++) {
            const punto = document.createElement("span");
            punto.className = "punto";
            if (finalesVistos.indexOf(n) !== -1) punto.classList.add("visto");
            if (n === nodo.numero) punto.classList.add("actual");
            tarjeta.puntos.appendChild(punto);
        }
        tarjeta.progreso.textContent = finalesVistos.length === TOTAL_FINALES
            ? "¡Has descubierto los " + TOTAL_FINALES + " finales!"
            : finalesVistos.length + " de " + TOTAL_FINALES + " finales descubiertos";

        const espera = aplicarEfecto(nodo.efecto || "ninguno");

        setTimeout(function () {
            if (estado.fase !== "final") return;
            mostrar(tarjeta.caja);
            if (nodo.sello) Sonido.sello();
            if (nodo.efecto !== "victoria") {
                const sonidoTipo = Sonido[nodo.tipo] || Sonido.neutro;
                setTimeout(sonidoTipo, nodo.sello ? 250 : 0);
            }
            $("btn-rejugar").focus({ preventScroll: true });
        }, espera);
    }

    /* ------------------------------------------------------------------ */
    /*  Galería de finales                                                */
    /* ------------------------------------------------------------------ */
    const ETIQUETA_TIPO = { bueno: "Final bueno", malo: "Final malo", neutro: "Final neutro" };

    function finalesOrdenados() {
        return Object.keys(historia)
            .map(function (id) { return historia[id]; })
            .filter(function (n) { return n.final; })
            .sort(function (a, b) { return a.numero - b.numero; });
    }

    function pintarGaleria() {
        galeria.lista.innerHTML = "";
        finalesOrdenados().forEach(function (nodo) {
            const visto = finalesVistos.indexOf(nodo.numero) !== -1;
            const li = document.createElement("li");
            li.className = "galeria-item " + (visto ? "visto" : "bloqueado");
            if (visto) li.dataset.tipo = nodo.tipo;

            const num = document.createElement("span");
            num.className = "galeria-num";
            num.textContent = "Final " + nodo.numero + (visto ? " · " + ETIQUETA_TIPO[nodo.tipo] : "");

            const titulo = document.createElement("strong");
            titulo.className = "galeria-nombre";
            titulo.textContent = visto ? nodo.titulo : "???";

            const frase = document.createElement("p");
            frase.className = "galeria-frase";
            frase.textContent = visto ? nodo.frase : "Aún no has descubierto este final.";

            li.append(num, titulo, frase);
            galeria.lista.appendChild(li);
        });
        actualizarContadores();
    }

    function abrirGaleria() {
        if (estado.galeriaAbierta) return;
        estado.galeriaAbierta = true;
        estado.reanudarAlCerrar = estado.fase === "reproduciendo" && !video.paused;
        if (estado.reanudarAlCerrar) video.pause();
        pintarGaleria();
        mostrar(galeria.caja);
        $("btn-cerrar-galeria").focus({ preventScroll: true });
    }

    function cerrarGaleria() {
        if (!estado.galeriaAbierta) return;
        estado.galeriaAbierta = false;
        ocultar(galeria.caja);
        if (estado.reanudarAlCerrar && estado.fase === "reproduciendo") reproducir();
        estado.reanudarAlCerrar = false;
    }

    function borrarProgreso() {
        if (!window.confirm("¿Seguro que quieres borrar los finales descubiertos?")) return;
        finalesVistos = [];
        guardar(CLAVE_FINALES, finalesVistos);
        pintarGaleria();
    }

    /* ------------------------------------------------------------------ */
    /*  Barra superior: silencio, pantalla completa, inactividad          */
    /* ------------------------------------------------------------------ */
    function alternarSilencio() {
        silencio = !silencio;
        guardar(CLAVE_SILENCIO, silencio);
        aplicarSilencio();
    }

    const soportaPantallaCompleta = !!(escenario.requestFullscreen || escenario.webkitRequestFullscreen);

    function alternarPantallaCompleta() {
        const activo = document.fullscreenElement || document.webkitFullscreenElement;
        if (activo) {
            (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else if (soportaPantallaCompleta) {
            const p = (escenario.requestFullscreen || escenario.webkitRequestFullscreen).call(escenario);
            if (p && p.catch) p.catch(function () { /* el navegador lo ha denegado */ });
        }
    }

    let temporizadorInactivo = null;
    function marcarActividad() {
        escenario.classList.remove("inactivo");
        clearTimeout(temporizadorInactivo);
        temporizadorInactivo = setTimeout(function () {
            if (estado.fase === "reproduciendo" && !video.paused) escenario.classList.add("inactivo");
        }, 2500);
    }

    /* ------------------------------------------------------------------ */
    /*  Teclado                                                           */
    /* ------------------------------------------------------------------ */
    document.addEventListener("keydown", function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const tecla = e.key.toLowerCase();
        const sobreBoton = e.target && e.target.tagName === "BUTTON";

        if (tecla === "escape" && estado.galeriaAbierta) { cerrarGaleria(); return; }
        if (tecla === "f") { alternarPantallaCompleta(); return; }
        if (tecla === "m") { alternarSilencio(); return; }
        if (estado.galeriaAbierta) return;

        switch (estado.fase) {
            case "inicio":
                if (tecla === "enter" && !sobreBoton) empezar();
                break;
            case "decidiendo":
                if (tecla === "1" || tecla === "a") elegir(0);
                if (tecla === "2" || tecla === "b") elegir(1);
                break;
            case "reproduciendo":
                if (tecla === " " && !sobreBoton) { e.preventDefault(); alternarPausa(); }
                break;
        }
        marcarActividad();
    });

    /* ------------------------------------------------------------------ */
    /*  Comprobación del grafo (ayuda durante el desarrollo)              */
    /* ------------------------------------------------------------------ */
    function validarHistoria() {
        if (!historia[INICIO]) console.error("[pendrive] El nodo de inicio «" + INICIO + "» no existe.");
        Object.keys(historia).forEach(function (id) {
            const nodo = historia[id];
            if (!nodo.video) console.warn("[pendrive] «" + id + "» no tiene vídeo.");
            if (!nodo.final && (!nodo.opciones || nodo.opciones.length === 0)) {
                console.warn("[pendrive] «" + id + "» no es final y no tiene opciones.");
            }
            (nodo.opciones || []).forEach(function (op) {
                if (!historia[op.destino]) console.error("[pendrive] «" + id + "» apunta a «" + op.destino + "», que no existe.");
            });
        });
    }

    /* ------------------------------------------------------------------ */
    /*  Arranque                                                          */
    /* ------------------------------------------------------------------ */
    $("btn-empezar").addEventListener("click", empezar);
    $("btn-rejugar").addEventListener("click", empezar);
    $("btn-ver-finales").addEventListener("click", abrirGaleria);
    $("btn-inicio-finales").addEventListener("click", abrirGaleria);
    $("btn-hud-finales").addEventListener("click", abrirGaleria);
    $("btn-cerrar-galeria").addEventListener("click", cerrarGaleria);
    $("btn-borrar-progreso").addEventListener("click", borrarProgreso);
    $("btn-silencio").addEventListener("click", alternarSilencio);
    $("btn-pantalla").addEventListener("click", alternarPantallaCompleta);
    btnReanudar.addEventListener("click", reproducir);
    marcador.boton.addEventListener("click", alTerminarClip);
    galeria.caja.addEventListener("click", function (e) { if (e.target === galeria.caja) cerrarGaleria(); });

    ["mousemove", "pointerdown", "touchstart"].forEach(function (ev) {
        escenario.addEventListener(ev, marcarActividad, { passive: true });
    });

    if (!soportaPantallaCompleta) $("btn-pantalla").hidden = true;

    validarHistoria();
    aplicarSilencio();
    actualizarContadores();
    cambiarFase("inicio");
    $("btn-empezar").focus({ preventScroll: true });

})();
