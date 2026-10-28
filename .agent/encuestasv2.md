# Plan de Implementación: Sistema Integral de Encuestas y Tests Clínicos v2

> **Documento:** `encuestasv2.md`  
> **Ubicación:** `.agent/encuestasv2.md`  
> **Fecha de creación:** Octubre 2026  
> **Estado:** Propuesta de Arquitectura y Plan de Implementación  
> **Aplicación:** KineApp (Kinesiología Digital)

---

## 1. Resumen Ejecutivo y Objetivos

El presente documento define la arquitectura y el plan de implementación paso a paso para la **versión 2 del sistema de encuestas y evaluaciones clínicas** de KineApp.

Actualmente, KineApp cuenta con un módulo de evaluaciones clínicas almacenadas en el modelo `PatientTest` de Prisma, que abarca cuatro cuestionarios específicos: **FABQ**, **TAMPA**, **PCS** y **SPADI**, administrados desde la pestaña de tests del perfil del paciente por el kinesiólogo (Admin).

A partir del análisis de los materiales provistos en `.agent/encuestas/`, se identifican **dos flujos operativos claramente diferenciados**:

1. **Flujo Paciente / Mobile (Wellness Diario):**
   - **Encuesta:** `WhatsApp Image 2026-10-27 at 16.43.54.jpeg` (**Cuestionario Wellness Diario**).
   - **Público:** Pacientes que acceden mediante su DNI para consultar su rutina y registrar su entrenamiento.
   - **Momento:** Debe presentarse **en cada sesión de entrenamiento**, de forma interactiva y amigable antes de empezar el entrenamiento diario
   - **Destino:** Queda registrado en la base de datos y visible de inmediato para el kinesiólogo (Admin).

2. **Flujo Admin / Consulta Kinésica (Batería de Tests Clínicos y Funcionales):**
   - **Encuestas:** Documentos PDF provistos en `.agent/encuestas/`:
     - **WOMAC:** Índice de osteoartritis de cadera y rodilla (dolor, rigidez y capacidad funcional).
     - **QuickDASH:** Discapacidades de hombro, codo y mano (versión argentina abreviada 11 ítems + módulos opcionales).
     - **DASH Completo:** Discapacidades de brazo, hombro y mano (versión argentina 30 ítems + módulos opcionales).
     - **ACL-RSI:** Retorno al deporte tras reconstrucción del Ligamento Cruzado Anterior (evaluación psicológica 12 ítems).
     - **SAPS:** Escala autoadministrada de satisfacción del paciente post reemplazo de cadera/rodilla (4 ítems).
     - **Back-PAQ Argentina:** Cuestionario de actitudes y creencias sobre el dolor de espalda (34 ítems divididos en 5 dominios).
   - **Público:** Administrado por el Admin (kinesiólogo) mediante una entrevista clínica al paciente en consulta.
   - **Destino:** Pestaña de Tests del paciente, con historial, scoring automático, gráficos de evolución temporal y comparativas.

---

## 2. Inventario y Análisis Detallado de las Nuevas Encuestas

A continuación se detalla la estructura psicométrica, ítems, escalas y algoritmos de puntuación de cada cuestionario analizado.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                CLASIFICACIÓN DE ENCUESTAS V2                                │
├─────────────────────────────────────────┬───────────────────────────────────────────────────┤
│ AUTOADMINISTRADA POR EL PACIENTE        │ ADMINISTRADA POR EL ADMIN (KINESIÓLOGO)           │
│ (En cada sesión de entrenamiento)       │ (En consulta / anamnesis clínica)                 │
├─────────────────────────────────────────┼───────────────────────────────────────────────────┤
│ • Cuestionario Wellness Diario          │ • WOMAC (Artrosis Cadera/Rodilla - 24 ítems)      │
│   (5 variables: Sueño, Fatiga, Dolor,   │ • QuickDASH (Miembro Superior - 11 ítems + trab/dep)│
│    Estrés, Ánimo + Observaciones)       │ • DASH Completo (Miembro Superior - 30 ítems)     │
│                                         │ • ACL-RSI (Retorno al Deporte LCA - 12 ítems)     │
│                                         │ • SAPS (Satisfacción Cirugía - 4 ítems)           │
│                                         │ • Back-PAQ Argentina (Dolor Lumbar - 34 ítems)    │
│                                         │ • Tests existentes (SPADI, FABQ, TAMPA, PCS)      │
└─────────────────────────────────────────┴───────────────────────────────────────────────────┘
```

---

### 2.1. Cuestionario Wellness Diario (Vista Paciente)
*Fuente:* `WhatsApp Image 2026-10-27 at 16.43.54.jpeg`

* **Objetivo:** Monitoreo diario del estado fisiológico y psicosocial del paciente antes o después del entrenamiento para modular cargas y prevenir sobreentrenamiento o recaídas.
* **Escala:** 1 a 5 (Código de color semafórico: 1 = Muy malo / Muy alto problema, 5 = Excelente / Sin problema).
* **Variables / Ítems:**
  1. **Sueño:** 1 (Muy malo) · 2 (Malo) · 3 (Regular) · 4 (Bueno) · 5 (Excelente).
  2. **Fatiga:** 1 (Muy fatigado) · 2 (Fatigado) · 3 (Moderado) · 4 (Poco fatigado) · 5 (Fresco).
  3. **Dolor Muscular:** 1 (Muy alto) · 2 (Alto) · 3 (Moderado) · 4 (Bajo) · 5 (Sin dolor).
  4. **Estrés:** 1 (Muy alto) · 2 (Alto) · 3 (Moderado) · 4 (Bajo) · 5 (Muy bajo).
  5. **Estado de Ánimo:** 1 (Muy malo) · 2 (Malo) · 3 (Regular) · 4 (Bueno) · 5 (Excelente).
  6. **Observaciones:** Campo de texto libre opcional para que el paciente anote sensaciones, molestias puntuales o comentarios para el profesional.
* **Puntuación:**
  * **Suma directa:** Rango entre 5 y 25 puntos.
  * **Score Normalizado:** `((Suma - 5) / 20) * 100` (Rango 0% a 100%, donde 100% es óptimo bienestar).
  * **Subscores:** Cada una de las 5 dimensiones registradas de forma independiente para análisis de tendencias.

---

### 2.2. WOMAC (Western Ontario and McMaster Universities Osteoarthritis Index)
*Fuente:* `WOMAC_cuestionario.PDF`

* **Objetivo:** Evaluación clínica de pacientes con artrosis de cadera y/o rodilla en los últimos 2 días.
* **Escala:** 0 a 4 (0: Ninguno/a · 1: Poco/a · 2: Bastante · 3: Mucho/a · 4: Muchísimo/a).
* **Estructura (24 ítems en 3 dimensiones):**
  * **Apartado A - Dolor (5 ítems):**
    1. Al andar por un terreno llano.
    2. Al subir o bajar escaleras.
    3. Por la noche en la cama.
    4. Al estar sentado o tumbado.
    5. Al estar de pie.
    * *Rango subscore:* 0 a 20 puntos.
  * **Apartado B - Rigidez (2 ítems):**
    1. Rigidez después de despertarse por la mañana.
    2. Rigidez durante el resto del día después de estar sentado, tumbado o descansando.
    * *Rango subscore:* 0 a 8 puntos.
  * **Apartado C - Capacidad Funcional / Dificultad (17 ítems):**
    1. Bajar escaleras.
    2. Subir escaleras.
    3. Levantarse después de estar sentado.
    4. Estar de pie.
    5. Agacharse para coger algo del suelo.
    6. Andar por un terreno llano.
    7. Entrar y salir de un coche.
    8. Ir de compras.
    9. Ponerse las medias o los calcetines.
    10. Levantarse de la cama.
    11. Quitarse las medias o los calcetines.
    12. Estar tumbado en la cama.
    13. Entrar y salir de la ducha/bañera.
    14. Estar sentado.
    15. Sentarse y levantarse del retrete.
    16. Hacer tareas domésticas pesadas.
    17. Hacer tareas domésticas ligeras.
    * *Rango subscore:* 0 a 68 puntos.
* **Puntuación Total:**
  * Suma total de 0 a 96 puntos.
  * **Porcentaje de afectación:** `(Suma total / 96) * 100` (A mayor valor, peor sintomatología y mayor discapacidad).

---

### 2.3. QuickDASH (Versión Breve Argentina)
*Fuente:* `QuickDASH_Spanish_Argentina_2012.PDF`

* **Objetivo:** Evaluar síntomas y capacidad funcional en patologías de hombro, brazo o mano durante la última semana.
* **Escala:** 1 a 5 (1: Ninguna dificultad/síntoma · 5: Incapaz de realizarla / Muy intensa).
* **Estructura (11 ítems principales + 2 módulos opcionales):**
  * **Ítems Principales (11):**
    1. Abrir un frasco nuevo o con tapa muy apretada.
    2. Realizar tareas pesadas de la casa (lavar pisos, paredes).
    3. Llevar una bolsa del supermercado o maletín.
    4. Lavarse la espalda.
    5. Usar un cuchillo para cortar comida.
    6. Actividades recreativas con impacto/esfuerzo (golf, tenis, martillo).
    7. Interferencia en actividades sociales con familia/amigos.
    8. Limitación en trabajo u otras actividades cotidianas.
    9. Severidad del dolor en brazo, hombro o mano.
    10. Hormigueo o pinchazos en brazo, hombro o mano.
    11. Dificultad para dormir debido al dolor.
  * **Módulos Opcionales (4 ítems c/u):**
    * *Módulo de Trabajo:* 4 ítems sobre técnica habitual, dolor en el trabajo, rendimiento y tiempo de jornada.
    * *Módulo de Deportes / Artes:* 4 ítems sobre técnica al practicar deporte/instrumento, dolor durante la práctica, rendimiento y tiempo dedicado.
* **Fórmula Oficial de Cálculo:**
  $$\text{Puntaje QuickDASH} = \left[ \frac{\sum \text{respuestas}}{n} - 1 \right] \times 25$$
  *(donde $n$ es el número de respuestas completadas; requiere al menos 10 de los 11 ítems respondidos).*
  * Rango: 0 a 100 (0 = sin discapacidad, 100 = máxima discapacidad).
  * Los módulos opcionales se calculan con idéntica fórmula si los 4 ítems fueron completados.

---

### 2.4. DASH Completo (Versión Argentina)
*Fuente:* `DASH_Spanish_Argentina.PDF`

* **Objetivo:** Evaluación comprehensiva de 30 ítems para discapacidades del miembro superior.
* **Escala:** 1 a 5 (1: Ninguna dificultad/síntoma · 5: Incapaz/Severo).
* **Estructura (30 ítems principales + 2 módulos opcionales):**
  * Ítems 1 al 21: Actividades de la vida diaria específicas (escribir, girar llave, preparar comida, empujar puerta pesada, estante alto, tareas pesadas, jardín, cama, bolsa, levantar >5kg, bombita de luz, lavar/secar pelo, lavar espalda, pullover, cuchillo, juegos recreativos suaves, impacto, actividades libres, transporte, actividad sexual).
  * Ítem 22: Interferencia social.
  * Ítem 23: Limitación laboral/cotidiana.
  * Ítems 24 al 28: Gravedad de síntomas (dolor general, dolor con esfuerzo, hormigueo, debilidad, rigidez).
  * Ítem 29: Dificultad para dormir.
  * Ítem 30: Impacto psicológico y autopercepción de confianza/capacidad.
  * *Módulos opcionales:* Trabajo (4 ítems) y Deportes/Artes (4 ítems).
* **Fórmula Oficial de Cálculo:**
  $$\text{Puntaje DASH} = \left[ \frac{\sum \text{respuestas}}{n} - 1 \right] \times 25$$
  *(requiere un mínimo de 27 de los 30 ítems completados).* Rango: 0 a 100.

---

### 2.5. ACL-RSI (Escala de Retorno al Deporte tras Reconstrucción de LCA)
*Fuente:* `ACL RSI esp.pdf`

* **Objetivo:** Medir la respuesta psicológica y la preparación del paciente para regresar a la actividad deportiva tras una lesión o cirugía de ligamento cruzado anterior.
* **Escala:** 0 a 10 (Escala visual/numérica análoga continua con anclas de significado en los extremos 0 y 10).
* **Estructura (12 ítems):**
  1. Rendimiento deportivo al mismo nivel (0: Nada Seguro · 10: Totalmente Seguro).
  2. Probabilidad de volverse a lesionar (0: Totalmente Probable · 10: Totalmente Improbable).
  3. Inquietud al volver al deporte (0: Me inquieta muchísimo · 10: No me inquieta en absoluto).
  4. Seguridad de que la rodilla no fallará (0: Nada Seguro · 10: Totalmente Seguro).
  5. Practicar deporte sin preocuparse por la rodilla (0: Nada Seguro · 10: Totalmente Seguro).
  6. Frustración de tener que pensar en la rodilla (0: Muy Frustrante · 10: Nada Frustrante).
  7. Miedo a recaer de la lesión (0: Muchísimo Miedo · 10: Nada de Miedo).
  8. Confianza en que la rodilla aguantará bajo presión (0: No Confío en absoluto · 10: Confío Totalmente).
  9. Miedo a lesionarse accidentalmente (0: Muchísimo Miedo · 10: Nada de Miedo).
  10. Idea de nueva cirugía/rehabilitación impide el deporte (0: Me la impide Siempre · 10: No me lo impide Nunca).
  11. Confianza en capacidad para rendir deportivamente (0: Nada Seguro · 10: Totalmente Seguro).
  12. Tranquilidad con relación a la práctica deportiva (0: Nada Tranquilo · 10: Totalmente Tranquilo).
* **Fórmula de Cálculo:**
  $$\text{Score ACL-RSI} = \left( \frac{\sum_{i=1}^{12} \text{item}_i}{120} \right) \times 100$$
  * Rango: 0% a 100% (A mayor porcentaje, mayor preparación psicológica y menor miedo a la re-lesión; valores >56-65% se asocian clínicamente con retorno seguro al deporte competitivo).

---

### 2.6. SAPS (Self-Administered Patient Satisfaction Scale)
*Fuente:* `1852-7434-raaot-87-06-765.PDF`

* **Objetivo:** Medir el grado de satisfacción del paciente intervenido de reemplazo total de cadera (RTC) o rodilla (RTR).
* **Escala:** 4 opciones Likert ponderadas:
  * 25 puntos: Muy insatisfecho
  * 50 puntos: Algo insatisfecho
  * 75 puntos: Algo satisfecho
  * 100 puntos: Muy satisfecho
* **Estructura (4 ítems):**
  1. ¿Qué tan satisfecho está usted con los resultados de su cirugía?
  2. ¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar su dolor?
  3. ¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar la habilidad de hacer su trabajo en casa o en el jardín?
  4. ¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar su habilidad para actividades recreativas?
* **Fórmula de Cálculo:**
  $$\text{Score SAPS} = \frac{\text{Item}_1 + \text{Item}_2 + \text{Item}_3 + \text{Item}_4}{4}$$
  * Rango: 25 a 100 puntos (Valores cercanos a 100 indican excelente satisfacción con los resultados de la intervención).

---

### 2.7. Back-PAQ Argentina (Back Pain Attitudes Questionnaire)
*Fuente:* `Scan_20261002_120014.pdf`

* **Objetivo:** Identificar creencias erróneas, actitudes desadaptativas y grado de catastrofismo o sobreprotección en pacientes con dolor de espalda o lumbar.
* **Escala:** 1 a 5 (1: Falso · 2: Tal vez falso · 3: Incierto · 4: Tal vez verdadero · 5: Verdadero).
* **Estructura (34 ítems agrupados en 5 dominios temáticos):**
  * **Dominio 1: Su propia espalda (ítems 1 al 6):** Fuerza de la columna, diseño para la vida diaria, flexión, sedestación, carga de peso y vulnerabilidad.
  * **Dominio 2: El cuidado de su espalda (ítems 7 al 12):** Necesidad de músculos fuertes, postura, desgaste por uso, evitación del dolor y miedo al daño diferido.
  * **Dominio 3: Dolor de espalda en general (ítems 13 al 20):** Dolor vs daño estructural, pinchazos, influencia de emociones y estrés, capacidad de actividad con dolor e incomprensión social.
  * **Dominio 4: Conducta recomendada ante dolor (ítems 21 al 27):** Reposo hasta cese del dolor, ignorar dolor, necesidad de diagnóstico anatómico exacto, evitación de ejercicio, balance riesgo/beneficio de ejercicio activo.
  * **Dominio 5: Recuperación y pronóstico (ítems 28 al 34):** Velocidad de recuperación, preocupación como barrera, atención enfocada, expectativas positivas, debilidad permanente y desesperanza.
* **Cálculo:** Subtotales por dominio y score general normalizado para detectar dianas terapéuticas de educación en neurociencia del dolor.

---

## 3. Arquitectura del Modelo de Datos (Prisma & Base de Datos)

### 3.1. Esquema Actual vs. Propuesta
Actualmente en `prisma/schema.prisma`:
```prisma
enum TestType {
  FABQ
  TAMPA
  PCS
  SPADI
}

model PatientTest {
  id          String   @id @default(uuid())
  pacienteId  String
  paciente    Paciente @relation(fields: [pacienteId], references: [id], onDelete: Cascade)
  testType    TestType
  responses   Json     // { itemKey: score, ... }
  totalScore  Int
  subScores   Json?    // { FABQpa: 12, FABQw: 28 }
  createdAt   DateTime @default(now())

  @@index([pacienteId])
  @@index([testType])
}
```

### 3.2. Actualización del Enum y Modelo Prisma
Para dar soporte a todas las encuestas y permitir almacenar notas en el Wellness sin alterar esquemas rígidos, se actualiza el `TestType`:

```prisma
enum TestType {
  // Tests Existentes
  FABQ
  TAMPA
  PCS
  SPADI

  // Nuevas Encuestas Clínicas (Admin)
  WOMAC
  QUICKDASH
  DASH
  ACL_RSI
  SAPS
  BACK_PAQ

  // Nueva Encuesta Diaria (Paciente)
  WELLNESS
}
```

* **Campos del modelo `PatientTest`:**
  * `responses`: Almacena un objeto JSON con las respuestas `{ [itemId]: number, notes?: string }`. En el caso de `WELLNESS`, guardará:
    ```json
    {
      "sleep": 4,
      "fatigue": 3,
      "soreness": 4,
      "stress": 3,
      "mood": 5,
      "notes": "Molestia leve en el tendón rotuliano al finalizar la última serie"
    }
    ```
  * `totalScore`: Entero (o redondeo de porcentaje). Para QuickDASH/DASH/ACL-RSI/WOMAC/Wellness almacena el puntaje global final (0-100).
  * `subScores`: Objeto JSON con los puntajes de las subescalas (ej. `{ pain: 14, stiffness: 3, function: 22 }` en WOMAC, o `{ work: 25, sports: 50 }` en QuickDASH).
  * `createdAt`: Fecha y hora de realización del test.

### 3.3. Estrategia de Migración en PostgreSQL (Neon)
Para evitar bloqueos o fallos en el enum de PostgreSQL existente:
1. Crear migración mediante SQL:
   ```sql
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'WOMAC';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'QUICKDASH';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'DASH';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'ACL_RSI';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'SAPS';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'BACK_PAQ';
   ALTER TYPE "TestType" ADD VALUE IF NOT EXISTS 'WELLNESS';
   ```
2. Ejecutar `npx prisma generate` para sincronizar los tipos de TypeScript en el cliente de Prisma.

---

## 4. Diseño del Flujo del Paciente: Cuestionario Wellness Diario

### 4.1. Ubicación y Disparador en la UI
En la pantalla del paciente (`app/(paciente)/home/page.tsx`), el paciente interactúa con su rutina y sus ejercicios. El botón prominente inferior es:
`"Terminar Sesión de Hoy"`

```
┌─────────────────────────────────────────────────────────────┐
│                    PANTALLA HOME PACIENTE                   │
│                                                             │
│   Hola, Juan 👋                                             │
│   Progreso: [██████████░░░░░] 60% (6/10 sesiones)           │
│                                                             │
│   [ Rutina: Readaptación de Rodilla ▼ ]                     │
│     - Día 1: Sentadillas, Extensiones, Isometría...         │
│                                                             │
│  ═════════════════════════════════════════════════════════  │
│  [  Terminar Sesión de Hoy  ] ◄── Al hacer clic             │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│          MODAL INTERACTIVO: CUESTIONARIO WELLNESS           │
│                                                             │
│   ¿Cómo te sentiste en el entrenamiento de hoy?             │
│                                                             │
│   😴 Sueño:           [ 1 ] [ 2 ] [ 3 ] [ 4 ] [ ★5 ]        │
│   🔋 Fatiga:          [ 1 ] [ 2 ] [ 3 ] [ ★4 ] [ 5 ]        │
│   ⚡ Dolor Muscular:  [ 1 ] [ 2 ] [ ★3 ] [ 4 ] [ 5 ]        │
│   🧠 Estrés:          [ 1 ] [ 2 ] [ 3 ] [ ★4 ] [ 5 ]        │
│   😊 Estado de Ánimo: [ 1 ] [ 2 ] [ 3 ] [ 4 ] [ ★5 ]        │
│                                                             │
│   Observaciones (opcional):                                 │
│   [ Escribí cualquier molestia o comentario...       ]      │
│                                                             │
│   [ Cancelar ]            [ Guardar y Finalizar Sesión ✓ ]  │
└─────────────────────────────────────────────────────────────┘
```

### 4.2. Componente `DailyWellnessModal.tsx`
* **Diseño Mobile First:**
  * Tarjetas táctiles ergonómicas para smartphone.
  * Colores semafóricos interactivos idénticos a la imagen de referencia:
    * `1`: Rojo (`#ef4444`) - Muy malo / Muy alto problema
    * `2`: Naranja (`#f97316`) - Malo / Alto problema
    * `3`: Amarillo (`#eab308`) - Regular / Moderado
    * `4`: Verde Claro (`#84cc16`) - Bueno / Poco problema
    * `5`: Verde Esmeralda (`#10b981`) - Excelente / Sin problema
  * Sub-etiquetas dinámicas que muestran la descripción según la opción seleccionada (ej. al tocar 4 en Sueño, muestra *"Bueno"*).
  * Campo de texto con autoexpand para observaciones.
* **Transacción Atómica en el Backend:**
  Al presionar *"Guardar y Finalizar Sesión"*:
  1. Se envía una petición a `/api/pacientes/[id]/session-with-wellness`.
  2. En una transacción `prisma.$transaction`:
     * Se crea el registro `PatientTest` (`testType: 'WELLNESS'`, `responses`, `totalScore`, `subScores`).
     * Se actualiza el `Paciente` (`sessionsCount: { increment: 1 }`, `lastSessionDate: now`).
  3. Se actualiza el estado de la UI a *"Sesión de Hoy Completada ✓"* y se dispara un toast de felicitaciones con confeti sutil.

---

## 5. Diseño del Flujo del Admin: Batería de Tests en Consulta

### 5.1. Pestaña de Tests (`components/TestsTab.tsx`)
Actualmente permite alternar entre **"Historial"** y **"Nueva Evaluación"**. Con la versión 2, se introducen las siguientes mejoras:

1. **Categorización de Tests en el Selector:**
   Dado que ahora son 11 cuestionarios en total, un selector plano de botones se vuelve poco práctico. Se agruparán mediante categorías con pestañas o badges:
   * **Monitoreo Diario:** `WELLNESS`
   * **Columna / Tronco:** `Back-PAQ`, `FABQ`
   * **Miembro Superior:** `QuickDASH`, `DASH`, `SPADI`
   * **Miembro Inferior:** `WOMAC`, `ACL-RSI`, `SAPS`
   * **Psicosocial / Dolor:** `TAMPA` (Kinesiofobia), `PCS` (Catastrofismo)

2. **Formulario de Evaluación (`components/TestForm.tsx`):**
   * **Cuestionarios Extensos (WOMAC, DASH, Back-PAQ):**
     * Indicador de progreso de llenado (ej: *18/34 preguntas respondidas*).
     * Navegación por apartados/secciones colapsables para no obligar a un scroll infinito (ej. en WOMAC: Apartado A Dolor, Apartado B Rigidez, Apartado C Capacidad Funcional).
     * Módulos Opcionales (Trabajo y Deporte en DASH / QuickDASH) con switch de activación `[x] Evaluar módulo de trabajo`.
   * **ACL-RSI (Escala 0 a 10):**
     * Renderizado optimizado con slider numérico o botones compactos del 0 al 10 con anclas verbales claras en los extremos.
   * **Cálculo en Vivo:**
     * Muestra en tiempo real en la parte superior el puntaje total estimado y las subescalas calculadas a medida que el kinesiólogo va marcando respuestas.

3. **Visualización y Gráficos:**
   * **Para Tests Clínicos:** Gráfico multilínea por pregunta a lo largo de las distintas fechas de evaluación para comprobar la mejoría del paciente.
   * **Para Wellness:** Gráfico de evolución temporal con selector de variables (ver evolución de Fatiga vs. Dolor Muscular a lo largo del mes).
   * **Badge de Observaciones:** En el historial de tests, si un test tiene notas (como las observaciones de Wellness), se despliega un tooltip o modal con el comentario del paciente.

---

## 6. Especificación de la Lógica y Fórmulas (`lib/test-definitions.ts`)

A continuación se detalla la parametrización de tipos y funciones que se incorporarán a `lib/test-definitions.ts`:

```typescript
export type TestType = 
  | 'FABQ' 
  | 'TAMPA' 
  | 'PCS' 
  | 'SPADI' 
  | 'WOMAC' 
  | 'QUICKDASH' 
  | 'DASH' 
  | 'ACL_RSI' 
  | 'SAPS' 
  | 'BACK_PAQ' 
  | 'WELLNESS';

export interface TestItem {
  id: string;
  label: string;
  subScale?: string;
  category?: string;
}

export interface TestScale {
  segments: number;
  labels: string[];
  values: number[];
}

export interface TestDefinition {
  type: TestType;
  title: string;
  description: string;
  category: 'DIARIO' | 'COLUMNA' | 'SUPERIOR' | 'INFERIOR' | 'PSICOSOCIAL';
  scale: TestScale;
  items: TestItem[];
  subScales?: Record<string, {
    name: string;
    calculate: (responses: Record<string, any>) => number;
  }>;
  calculateTotal: (responses: Record<string, any>, subScores?: Record<string, number>) => number;
}
```

### Tabla Resumen de Cálculos y Fórmulas

| Test | Cant. Ítems | Escala | Fórmula Score Total | Interpretación |
| :--- | :---: | :---: | :--- | :--- |
| **WELLNESS** | 5 + notas | 1 a 5 | $\left(\frac{\sum - 5}{20}\right) \times 100$ | 100% = Máximo bienestar |
| **WOMAC** | 24 | 0 a 4 | $\left(\frac{\sum}{96}\right) \times 100$ | 0% = Sin dolor/dificultad, 100% = Máxima afectación |
| **QUICKDASH** | 11 (+8 opc) | 1 a 5 | $\left[\frac{\sum}{n} - 1\right] \times 25$ | 0 = Sin discapacidad, 100 = Máxima discapacidad |
| **DASH** | 30 (+8 opc) | 1 a 5 | $\left[\frac{\sum}{n} - 1\right] \times 25$ | 0 = Sin discapacidad, 100 = Máxima discapacidad |
| **ACL-RSI** | 12 | 0 a 10 | $\left(\frac{\sum}{120}\right) \times 100$ | 100% = Total confianza y preparación para volver a jugar |
| **SAPS** | 4 | 25, 50, 75, 100 | $\frac{\sum}{4}$ | 100 = Máxima satisfacción quirúrgica |
| **BACK-PAQ** | 34 | 1 a 5 | $\sum \text{ítems}$ (o por dominios) | Identifica creencias erróneas sobre la columna |
| **SPADI** | 13 | 0 a 10 | $\frac{\text{Dolor} + \text{Discapacidad}}{2}$ | Existente en la app (0-100%) |
| **FABQ** | 16 | 0 a 6 | Act. Física (0-24) + Trabajo (0-42) | Existente en la app |
| **TAMPA** | 11 | 0 a 4 | $\sum \text{ítems}$ | Existente en la app |
| **PCS** | 13 | 0 a 4 | $\sum \text{ítems}$ | Existente en la app |

---

## 7. Plan de Implementación Paso a Paso (Fases de Desarrollo)

### Fase 1: Capa de Datos y Base de Datos (Prisma)
1. Modificar `prisma/schema.prisma` agregando los nuevos tipos al enum `TestType` (`WOMAC`, `QUICKDASH`, `DASH`, `ACL_RSI`, `SAPS`, `BACK_PAQ`, `WELLNESS`).
2. Generar el script de migración SQL seguro y ejecutar la actualización en la base de datos de Neon.
3. Ejecutar `npx prisma generate` y validar la integridad con los tipos generados de TypeScript.

### Fase 2: Módulo de Definiciones (`lib/test-definitions.ts`)
1. Declarar las definiciones completas de cada cuestionario con sus preguntas textuales tomadas de los documentos oficiales en `.agent/encuestas/`.
2. Implementar las funciones de cálculo de subscores y scores totales de cada cuestionario con sus correspondientes tests unitarios o validaciones.
3. Definir las categorías (`DIARIO`, `COLUMNA`, `SUPERIOR`, `INFERIOR`, `PSICOSOCIAL`) y exportar la lista enriquecida para los selectores de UI.

### Fase 3: Flujo del Paciente - Cuestionario Wellness Diario
1. Crear el componente `components/DailyWellnessModal.tsx` optimizado para pantallas táctiles y móviles:
   * 5 dimensiones con botones táctiles coloridos y descriptores textuales interactivos.
   * Input de observaciones para notas al kinesiólogo.
2. Modificar el endpoint `/api/pacientes/[id]/session` (o crear `/api/pacientes/[id]/session-with-wellness`) para recibir las respuestas del wellness y realizar el registro del test y la finalización de sesión en una transacción `prisma.$transaction`.
3. Integrar el modal en `app/(paciente)/home/page.tsx` dentro del botón *"Terminar Sesión de Hoy"*:
   * Al hacer clic, si la sesión no fue completada hoy, abre el modal de Wellness.
   * Al confirmar, envía los datos, finaliza la sesión y actualiza el contador.

### Fase 4: Flujo del Admin - Carga y Visualización de Encuestas v2
1. Actualizar `components/TestForm.tsx`:
   * Soporte para agrupamiento de preguntas por apartados (WOMAC, Back-PAQ).
   * Soporte para escala de 0 a 10 con etiquetas de extremos (ACL-RSI).
   * Soporte para escala de satisfacción porcentual (SAPS).
   * Módulos opcionales toggleables (QuickDASH y DASH).
2. Actualizar `components/TestsTab.tsx`:
   * Selector categorizado de tests con badges temáticos.
   * Visualización del historial de evaluaciones que incluya tanto los tests clínicos como los registros diarios de Wellness completados por el paciente.
   * Vista de detalle de un test seleccionado con desglose de respuestas y observaciones cualitativas.
   * Gráfico de evolución adaptativo según el test seleccionado.

### Fase 5: Pruebas, Validación y Estética UI/UX
1. Probar el flujo completo del paciente desde login con DNI, visualización de rutina, llenado de Wellness y finalización de sesión.
2. Probar el flujo del admin cargando cada uno de los nuevos tests (WOMAC, QuickDASH, DASH, ACL-RSI, SAPS, Back-PAQ).
3. Verificar persistencia correcta de datos en Neon PostgreSQL (campos `responses`, `totalScore`, `subScores`).
4. Validar el diseño Mobile First en modo oscuro y claro, garantizando fluidez táctil y animaciones suaves.

---

## 8. Consideraciones Técnicas, Seguridad y Rendimiento

1. **Eficiencia en Consultas:**
   * La tabla `PatientTest` ya cuenta con índices en `@@index([pacienteId])` y `@@index([testType])`, asegurando que el filtrado por paciente y tipo de encuesta sea de alta velocidad sin sobrecargar la base de datos.
2. **Validación de Datos en Backend:**
   * La API `/api/pacientes/[id]/tests` validará que los valores ingresados se encuentren dentro de los rangos válidos de cada test mediante la llamada a `calculateScores()`.
3. **Privacidad y Control Clínico:**
   * Únicamente el kinesiólogo autenticado y el paciente con su propio DNI pueden registrar/consultar información relacionada con sus evaluaciones.
4. **Retrocompatibilidad:**
   * Las evaluaciones históricas existentes de SPADI, FABQ, TAMPA y PCS permanecen 100% intactas y compatibles con los nuevos gráficos y componentes visuales.
