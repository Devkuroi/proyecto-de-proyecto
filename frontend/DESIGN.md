# DESIGN.md - EducaSync

## Identidad
- **Producto:** EducaSync (Plataforma de Conciliación de Carga Académica y Programación Docente).
- **Audiencia:** Directores académicos, jefes de departamento, coordinadores, programadores y docentes universitarios.
- **Logo:** Marca tipográfica `EducaSync` en fuente display con peso semibold, sin icono decorativo inventado.
- **Tono visual:** Institucional sobrio y editorial, pensado para lectura sostenida de horarios, alertas de cruce claras y control de carga docente sin fatiga visual.

## Dials
Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

## Paleta de Colores
- **Tema oscuro único por defecto (estilo iOS):**
  - Fondo principal: `#000000` (negro sólido)
  - Superficie: `#1C1C1E` y `#2C2C2E`
  - Borde estructural sutil: `#38383A`
  - Borde de controles interactivos: `#8E8E93` (contraste no textual > 4.2:1)
  - Texto principal: `#F5F5F7` (contraste > 15.6:1)
  - Texto secundario: `#AEAEB2` (contraste > 6.3:1)
- **Colores base + Acento (1):**
  - Acento institucional primario: `#F87171` (texto/enlaces sobre oscuro) y `#B91C1C` / `#DC2626` (acciones primarias y foco)
  - Estado cumplido / disponible: `#86EFAC` sobre `#143320`
  - Estado alerta / pendiente / excedido: `#FCD34D` sobre `#3B2608` (advertencia) y `#FCA5A5` sobre `#3F1215` (error o cruce)

## Tipografía
- **Titulares y marca:** `Source Serif 4` empaquetada localmente con `@fontsource/source-serif-4` y respaldo `Georgia`.
- **Interfaz y tablas de horarios:** `IBM Plex Sans` empaquetada localmente con `@fontsource/ibm-plex-sans` y `font-variant-numeric: tabular-nums` para alineación exacta de horas, fechas y códigos de ficha.

## Motivo de Identidad y Composición
- **Motivo:** Tipografía editorial limpia (`Source Serif 4`) y números tabulares en grillas horarias.
- **Layout:** Navegación lateral fija en escritorio, columna compacta en tablet (901 px a 1120 px) y barra superior colapsable en móvil, reflejando únicamente los módulos implementados. Variación de ritmo (`RHYTHM 2`) combinando paneles apilados, franja de resumen y espacios de trabajo divididos formulario-listado.
- **Indicadores de avance y estado:** La barra de porcentaje de carga usa relleno neutro (`--ink`) para comunicar proporción numérica; el estado (`Pendiente`, `Cumplido`, `Excedido`) se comunica siempre en etiqueta de texto con color semántico.
- **Estados obligatorios:** Toda vista con datos implementa estado de carga, estado vacío con acción directa (distinguiendo búsquedas filtradas) y estado de error recuperable.
- **Accesibilidad:** Contraste mínimo WCAG AA en texto y >= 3:1 en bordes interactivos, foco visible personalizado, gestión de foco en modales y navegación completa por teclado.
