# El Misterio del Pendrive — Estado y guion de lo que falta

Grupo 14 · Multimedia · Curso 2026-27

## 1. Estado

La historia tiene **4 clips de decisión y 5 finales**. El ransomware pasó a ser un final, así que
se quitaron los finales del profesor y del llanto.

```
clip1 ─A→ clip2 ─A→ clip3 ─A→ final3  La trampa del vago (ransomware)
  │         │         └─B→ clip4 ─A→ final4  Aprobado con estilo  ⭐ el bueno
  B         B                  └─B→ final5  Atrapado en el aula
  ↓         ↓
final1    final2
```

| Vídeo | Escena | Estado |
|---|---|---|
| `clip1` | El hallazgo (pendrive en la mesa) | ✅ comprimido |
| `clip2` | La interfaz (terminal con contraseña) · 10 s de cuenta atrás | ✅ comprimido |
| `clip3` | El contenido (examen_ordinario / NO ABRIR) | ✅ comprimido |
| `clip4` | El verdadero tesoro (ZIP) | ✅ comprimido |
| `final1` | El que no arriesga… (papelera) | ❌ **por grabar** |
| `final2` | Apagón en el laboratorio | ❌ **por grabar** |
| `final3` | La trampa del vago (ransomware) | ✅ comprimido |
| `final4` | Aprobado con estilo (fotos con el móvil) | ✅ comprimido |
| `final5` | Atrapado en el aula (correo + alerta) | ✅ comprimido |

> Los brutos se renombraron a la numeración nueva (en `brutos/`): el antiguo `clip4` (ransomware)
> es ahora `final3`, `clip5` → `clip4`, `final5` → `final4` y `final6` → `final5`.

**Para probarlo en clase:** abre `index.html` en Chrome, Edge o Firefox. Si eliges la papelera o
sacar el pendrive, sale el recuadro **«Vídeo pendiente»** con un botón **«Simular fin del clip»**
que lleva igualmente a la tarjeta del final. Todo lo demás se ve con los vídeos reales.

---

## 2. Cómo grabar los dos finales que faltan

Mismo formato que el resto: horizontal y el mismo móvil. Duran unos 8–12 s y **pueden terminar en
negro**, porque la tarjeta del final aparece encima enseguida. No metáis textos en el vídeo: los pone
el juego.

### `final1` · El que no arriesga… (final neutro)
- **Viene de:** clip1 (el pendrive en la mesa) → «Tirarlo a la papelera».
- **Planos:** (1) coges el pendrive de la mesa y lo tiras a la papelera (plano detalle de cómo cae).
  (2) Te sientas delante del portátil, abres cualquier código y pones cara de aburrimiento. Un bostezo.
- **Voz en off:** «Bah. Seguro que son fotos de las vacaciones de alguien.» · (tecleando)
  «…NullPointerException. Genial.»
- **Cierre:** tu cara de aburrimiento o la pantalla con el código.
- **El juego añade:** tarjeta «Final 1 · El que no arriesga…» en azul.

### `final2` · Apagón en el laboratorio (final malo)
- **Viene de:** clip2 (la terminal pidiendo contraseña) → «Sacarlo a la fuerza», o se agota la cuenta atrás.
- **Planos:** (1) primer plano de la mano tirando fuerte del pendrive del USB. (2) **Chispazo**
  (sonido al montar). (3) Se apagan las luces: apagad el interruptor del aula o bajad la exposición a
  negro al montar. (4) Voces en la oscuridad.
- **Compañero (fuera de plano):** «¡¿Quién ha sido?!» · **Otro:** «¡No había guardado la práctica!»
- **Cierre:** **a negro**.
- **El juego añade:** parpadeo de fluorescentes, golpe grave y la tarjeta «Apagón en el laboratorio».

---

## 3. Pasos para cerrar y entregar

1. **Brutos:** guardad los dos vídeos como `brutos/final1.mp4` y `brutos/final2.mp4`.
2. **Comprimir** (FFmpeg ya está instalado en este PC; en otro: `winget install Gyan.FFmpeg`):
   ```powershell
   powershell -ExecutionPolicy Bypass -File herramientas\comprimir_videos.ps1
   ```
   Vuelve a comprimir los 9 brutos, los deja en `videos/` y al final imprime los totales para la
   **Tabla 2**. El detalle por clip, para la **Tabla 3**, queda en `herramientas/resultados_compresion.csv`.
3. **Probar** con `index.html` los 5 finales. Ya no debería salir ningún «Vídeo pendiente».
4. **Memoria** (`memoria/` en Overleaf): buscad `\pendiente` y rellenad:
   - Tablas 2 y 3 (con los datos del paso 2) y el tamaño total del proyecto (sección 2.3).
   - La URL del repositorio (sección 6).
   - Confirmad las frases marcadas en «Problemas» y «Pruebas».
5. **Repositorio:** poned la URL en `repositorio.txt`.
6. **Empaquetar:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File herramientas\empaquetar.ps1
   ```
   Genera `pendrive.zip` (index.html, css, js, videos y repositorio.txt) y avisa si falta algún vídeo.

---

## 4. Si queréis cambiar algo

- **Textos, botones, preguntas y frases de los finales:** en `js/historia.js`.
- **Cuenta atrás:** campo `tiempo` del `clip2`. `porDefecto` es la opción que se elige al agotarse
  (0 = A, 1 = B).
- **Efectos de los finales:** campo `efecto` (`apagon`, `alarma`, `victoria`, `glitch`) y `sello`
  (texto del sello).
- **Borrar los finales descubiertos:** galería (icono del trofeo) › «Borrar progreso».
