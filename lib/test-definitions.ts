// Test Definitions for KineApp v2
// Verified letter-by-letter against source PDFs and documents from .agent/encuestas/

export type TestType = 
  | 'FABQ' 
  | 'TAMPA' 
  | 'PCS' 
  | 'SPADI'
  | 'WELLNESS'
  | 'WOMAC'
  | 'QUICKDASH'
  | 'DASH'
  | 'ACL_RSI'
  | 'SAPS'
  | 'BACK_PAQ';

export type TestCategory = 'DIARIO' | 'COLUMNA' | 'SUPERIOR' | 'INFERIOR' | 'PSICOSOCIAL';

export interface TestItem {
  id: string;
  label: string;
  subScale?: string;
  optionsLabels?: string[];
  isOptional?: boolean;
}

export interface TestScale {
  segments: number;
  labels: string[];
  values: number[];
}

export interface TestDefinition {
  type: TestType;
  title: string;
  shortTitle?: string;
  description: string;
  category: TestCategory;
  items: TestItem[];
  scale: TestScale;
  subScales?: Record<string, {
    name: string;
    calculate: (responses: Record<string, any>) => number;
  }>;
  calculateTotal: (responses: Record<string, any>, subScores?: Record<string, number>) => number;
}

// ==========================================
// 1. CUESTIONARIO WELLNESS DIARIO (WhatsApp Image 2026-10-27 at 16.43.54.jpeg)
// ==========================================
export const WELLNESS_DEFINITION: TestDefinition = {
  type: 'WELLNESS',
  title: 'Cuestionario Wellness Diario',
  shortTitle: 'Wellness Diario',
  description: 'ESCALA: 1 a 5 (1 = muy malo / muy alto problema | 5 = excelente / sin problema)',
  category: 'DIARIO',
  scale: {
    segments: 5,
    labels: ['1: Muy malo / Muy alto problema', '2: Malo / Alto problema', '3: Regular / Moderado', '4: Bueno / Poco problema', '5: Excelente / Sin problema'],
    values: [1, 2, 3, 4, 5]
  },
  items: [
    {
      id: 'sleep',
      label: 'SUEÑO',
      optionsLabels: ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente']
    },
    {
      id: 'fatigue',
      label: 'FATIGA',
      optionsLabels: ['Muy fatigado', 'Fatigado', 'Moderado', 'Poco fatigado', 'Fresco']
    },
    {
      id: 'soreness',
      label: 'DOLOR MUSCULAR',
      optionsLabels: ['Muy alto', 'Alto', 'Moderado', 'Bajo', 'Sin dolor']
    },
    {
      id: 'stress',
      label: 'ESTRÉS',
      optionsLabels: ['Muy alto', 'Alto', 'Moderado', 'Bajo', 'Muy bajo']
    },
    {
      id: 'mood',
      label: 'ESTADO DE ÁNIMO',
      optionsLabels: ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente']
    }
  ],
  subScales: {
    sleep: { name: 'Sueño', calculate: (r) => Number(r.sleep) || 1 },
    fatigue: { name: 'Fatiga', calculate: (r) => Number(r.fatigue) || 1 },
    soreness: { name: 'Dolor Muscular', calculate: (r) => Number(r.soreness) || 1 },
    stress: { name: 'Estrés', calculate: (r) => Number(r.stress) || 1 },
    mood: { name: 'Estado de Ánimo', calculate: (r) => Number(r.mood) || 1 },
  },
  calculateTotal: (res) => {
    const sum = (Number(res.sleep) || 1) + 
                (Number(res.fatigue) || 1) + 
                (Number(res.soreness) || 1) + 
                (Number(res.stress) || 1) + 
                (Number(res.mood) || 1);
    return Math.round(((sum - 5) / 20) * 100);
  }
};

// ==========================================
// 2. WOMAC (WOMAC_cuestionario.PDF)
// ==========================================
const WOMAC_PAIN_LABELS = ['Ninguno', 'Poco', 'Bastante', 'Mucho', 'Muchísimo'];
const WOMAC_STIFFNESS_LABELS = ['Ninguna', 'Poca', 'Bastante', 'Mucha', 'Muchísima'];
const WOMAC_FUNCTION_LABELS = ['Ninguna', 'Poca', 'Bastante', 'Mucha', 'Muchísima'];

export const WOMAC_DEFINITION: TestDefinition = {
  type: 'WOMAC',
  title: 'CUESTIONARIO WOMAC PARA ARTROSIS',
  shortTitle: 'WOMAC Artrosis',
  description: 'Evalúa dolor, rigidez y capacidad funcional en caderas y/o rodillas en los últimos 2 días.',
  category: 'INFERIOR',
  scale: {
    segments: 5,
    labels: ['Ninguno / Ninguna', 'Poco / Poca', 'Bastante', 'Mucho / Mucha', 'Muchísimo / Muchísima'],
    values: [0, 1, 2, 3, 4]
  },
  items: [
    // Apartado A: Dolor (5 ítems)
    { id: 'w_p1', label: 'Al andar por un terreno llano.', subScale: 'pain', optionsLabels: WOMAC_PAIN_LABELS },
    { id: 'w_p2', label: 'Al subir o bajar escaleras.', subScale: 'pain', optionsLabels: WOMAC_PAIN_LABELS },
    { id: 'w_p3', label: 'Por la noche en la cama.', subScale: 'pain', optionsLabels: WOMAC_PAIN_LABELS },
    { id: 'w_p4', label: 'Al estar sentado o tumbado.', subScale: 'pain', optionsLabels: WOMAC_PAIN_LABELS },
    { id: 'w_p5', label: 'Al estar de pie.', subScale: 'pain', optionsLabels: WOMAC_PAIN_LABELS },
    
    // Apartado B: Rigidez (2 ítems)
    { id: 'w_s1', label: '¿Cuánta rigidez nota después de despertarse por la mañana?', subScale: 'stiffness', optionsLabels: WOMAC_STIFFNESS_LABELS },
    { id: 'w_s2', label: '¿Cuánta rigidez nota durante el resto del día después de estar sentado, tumbado o descansando?', subScale: 'stiffness', optionsLabels: WOMAC_STIFFNESS_LABELS },
    
    // Apartado C: Capacidad Funcional (17 ítems)
    { id: 'w_f1', label: '1. Bajar las escaleras.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f2', label: '2. Subir las escaleras', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f3', label: '3. Levantarse después de estar sentado.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f4', label: '4. Estar de pie.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f5', label: '5. Agacharse para coger algo del suelo.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f6', label: '6. Andar por un terreno llano.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f7', label: '7. Entrar y salir de un coche.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f8', label: '8. Ir de compras.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f9', label: '9. Ponerse las medias o los calcetines.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f10', label: '10. Levantarse de la cama.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f11', label: '11. Quitarse las medias o los calcetines.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f12', label: '12. Estar tumbado en la cama.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f13', label: '13. Entrar y salir de la ducha/bañera.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f14', label: '14. Estar sentado.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f15', label: '15. Sentarse y levantarse del retrete.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f16', label: '16. Hacer tareas domésticas pesadas.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
    { id: 'w_f17', label: '17. Hacer tareas domésticas ligeras.', subScale: 'function', optionsLabels: WOMAC_FUNCTION_LABELS },
  ],
  subScales: {
    pain: {
      name: 'Apartado A: Dolor (¿Cuánto dolor tiene?)',
      calculate: (res) => ['w_p1', 'w_p2', 'w_p3', 'w_p4', 'w_p5'].reduce((acc, id) => acc + (Number(res[id]) || 0), 0)
    },
    stiffness: {
      name: 'Apartado B: Rigidez',
      calculate: (res) => ['w_s1', 'w_s2'].reduce((acc, id) => acc + (Number(res[id]) || 0), 0)
    },
    function: {
      name: 'Apartado C: Capacidad Funcional (¿Qué grado de dificultad tiene al...?)',
      calculate: (res) => ['w_f1', 'w_f2', 'w_f3', 'w_f4', 'w_f5', 'w_f6', 'w_f7', 'w_f8', 'w_f9', 'w_f10', 'w_f11', 'w_f12', 'w_f13', 'w_f14', 'w_f15', 'w_f16', 'w_f17'].reduce((acc, id) => acc + (Number(res[id]) || 0), 0)
    }
  },
  calculateTotal: (res, subs) => {
    const rawSum = (subs?.pain || 0) + (subs?.stiffness || 0) + (subs?.function || 0);
    return Math.round((rawSum / 96) * 100);
  }
};

// ==========================================
// 3. QUICKDASH (QuickDASH_Spanish_Argentina_2012.PDF)
// ==========================================
const QD_DIFF_LABELS = ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZARLA'];
const QD_DIFF_MODULE_LABELS = ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZAR'];

export const QUICKDASH_DEFINITION: TestDefinition = {
  type: 'QUICKDASH',
  title: 'QuickDASH - Medición de Resultados (Versión Argentina)',
  shortTitle: 'QuickDASH',
  description: 'Síntomas y capacidad para realizar actividades durante la última semana.',
  category: 'SUPERIOR',
  scale: {
    segments: 5,
    labels: ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZARLA'],
    values: [1, 2, 3, 4, 5]
  },
  items: [
    { 
      id: 'qd_1', 
      label: '1. Abrir un frasco nuevo o con tapa muy apretada.',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_2', 
      label: '2. Realizar tareas pesadas de la casa (por ej. lavar el piso, lavar paredes, etc.).',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_3', 
      label: '3. Llevar una bolsa del supermercado o un maletín.',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_4', 
      label: '4. Lavarse la espalda.',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_5', 
      label: '5. Usar un cuchillo para cortar la comida.',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_6', 
      label: '6. Actividades recreativas que requieren algo de esfuerzo o impacto para su brazo, hombro o mano (por ej. jugar al golf o al tenis, usar un martillo, etc.).',
      optionsLabels: QD_DIFF_LABELS
    },
    { 
      id: 'qd_7', 
      label: '7. Durante la última semana, ¿en qué medida ha interferido su problema en el hombro, brazo o mano, en sus actividades sociales normales con la familia, sus amigos, vecinos o grupos? (Marque un círculo en el número.)',
      optionsLabels: ['Absolutamente nada', 'Un poco', 'Moderadamente', 'Bastante', 'Muchísimo']
    },
    { 
      id: 'qd_8', 
      label: '8. Durante la última semana, ¿ha estado Ud. limitado/a para realizar su trabajo u otras actividades cotidianas debido a su problema en el brazo, hombro o mano? (Marque un círculo en el número.)',
      optionsLabels: ['Absolutamente nada', 'Un poco', 'Moderadamente', 'Bastante limitado/a', 'Incapaz de realizar']
    },
    { 
      id: 'qd_9', 
      label: '9. Dolor en el brazo, hombro o mano.',
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA']
    },
    { 
      id: 'qd_10', 
      label: '10. Sensación de hormigueo (pinchazos) en su brazo, hombro o mano.',
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA']
    },
    { 
      id: 'qd_11', 
      label: '11. Durante la última semana, ¿cuánta dificultad ha tenido para dormir debido a dolor en el brazo, hombro o mano?',
      optionsLabels: ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZAR']
    },
    // Módulo de Trabajo (Opcional)
    {
      id: 'qd_w1',
      label: '1. para hacer su trabajo de la manera habitual?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_w2',
      label: '2. para hacer su trabajo habitual debido al dolor del hombro, brazo o mano?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_w3',
      label: '3. para realizar su trabajo tan bien como le gustaría?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_w4',
      label: '4. para trabajar el tiempo habitual?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    // Módulo de Actividades Especiales: Deportes/Artes (Opcional)
    {
      id: 'qd_s1',
      label: '1. para usar su técnica habitual al tocar su instrumento o practicar su deporte?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_s2',
      label: '2. para tocar su instrumento habitual o practicar su deporte debido a dolor en el brazo, hombro o mano?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_s3',
      label: '3. para tocar su instrumento o practicar su deporte tan bien como le gustaría?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
    {
      id: 'qd_s4',
      label: '4. para tocar su instrumento o practicar su deporte el tiempo habitual?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: QD_DIFF_MODULE_LABELS
    },
  ],
  subScales: {
    trabajo: {
      name: 'Módulo de Trabajo (Opcional) — ¿Tuvo Ud. alguna dificultad...',
      calculate: (res) => {
        const keys = ['qd_w1', 'qd_w2', 'qd_w3', 'qd_w4'];
        const valid = keys.filter(k => res[k] !== undefined && res[k] !== null);
        if (valid.length < 4) return 0;
        const sum = valid.reduce((acc, k) => acc + Number(res[k]), 0);
        return Math.round(((sum / 4) - 1) * 25);
      }
    },
    deportes: {
      name: 'Módulo de Actividades especiales: deportes/artes (Opcional) — ¿Tuvo alguna dificultad:',
      calculate: (res) => {
        const keys = ['qd_s1', 'qd_s2', 'qd_s3', 'qd_s4'];
        const valid = keys.filter(k => res[k] !== undefined && res[k] !== null);
        if (valid.length < 4) return 0;
        const sum = valid.reduce((acc, k) => acc + Number(res[k]), 0);
        return Math.round(((sum / 4) - 1) * 25);
      }
    }
  },
  calculateTotal: (res) => {
    const keys = ['qd_1', 'qd_2', 'qd_3', 'qd_4', 'qd_5', 'qd_6', 'qd_7', 'qd_8', 'qd_9', 'qd_10', 'qd_11'];
    let sum = 0;
    let n = 0;
    keys.forEach(k => {
      if (res[k] !== undefined && res[k] !== null) {
        sum += Number(res[k]);
        n++;
      }
    });
    if (n < 10) return 0;
    const score = ((sum / n) - 1) * 25;
    return Math.round(Math.max(0, Math.min(100, score)));
  }
};

// ==========================================
// 4. DASH (DASH_Spanish_Argentina.PDF)
// ==========================================
const DASH_DIFF_LABELS = ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZARLA'];
const DASH_MODULE_LABELS = ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZAR'];

export const DASH_DEFINITION: TestDefinition = {
  type: 'DASH',
  title: 'DASH - Discapacidades de Brazo, Hombro y Mano (Versión Argentina)',
  shortTitle: 'DASH Completo',
  description: 'Síntomas y capacidad para realizar ciertas actividades o tareas durante la última semana.',
  category: 'SUPERIOR',
  scale: {
    segments: 5,
    labels: ['NINGUNA DIFICULTAD', 'DIFICULTAD LEVE', 'DIFICULTAD MODERADA', 'MUCHA DIFICULTAD', 'INCAPAZ DE REALIZARLA'],
    values: [1, 2, 3, 4, 5]
  },
  items: [
    { id: 'd_1', label: '1. Abrir un frasco nuevo o con tapa muy apretada.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_2', label: '2. Escribir.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_3', label: '3. Girar una llave.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_4', label: '4. Preparar la comida.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_5', label: '5. Empujar para abrir una puerta pesada.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_6', label: '6. Colocar un objeto en una estantería situada por encima de su cabeza.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_7', label: '7. Realizar tareas pesadas de la casa (por ej. lavar el piso, lavar paredes, etc.).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_8', label: '8. Arreglar el jardín.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_9', label: '9. Hacer la cama.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_10', label: '10. Cargar una bolsa del supermercado o un maletín.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_11', label: '11. Cargar un objeto pesado (más de 5 kilos).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_12', label: '12. Cambiar una bombita del techo o situada más alta que su cabeza.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_13', label: '13. Lavarse o secarse el pelo.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_14', label: '14. Lavarse la espalda.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_15', label: '15. Ponerse un pullover o sweater.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_16', label: '16. Usar un cuchillo para cortar la comida.', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_17', label: '17. Actividades recreativas que requieren poco esfuerzo (por ej. jugar a las cartas, tejer, etc.).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_18', label: '18. Actividades recreativas que requieren algo de esfuerzo o impacto para su brazo, hombro o mano (por ej. jugar al golf o al tenis, usar un martillo, etc.).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_19', label: '19. Actividades recreativas en las que se mueva libremente su brazo (p. ej. jugar al platillo “frisbee”, badminton, nadar, etc.).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_20', label: '20. Arreglárselas con el transporte (ir de un lugar a otro).', optionsLabels: DASH_DIFF_LABELS },
    { id: 'd_21', label: '21. Actividad sexual.', optionsLabels: DASH_DIFF_LABELS },
    { 
      id: 'd_22', 
      label: '22. Durante la última semana, ¿en qué medida ha interferido su problema en el hombro, brazo o mano, en sus actividades sociales normales con la familia, sus amigos, vecinos o grupos? (Marque un círculo en el número.)', 
      optionsLabels: ['Absolutamente nada', 'Un poco', 'Moderadamente', 'Bastante', 'Muchísimo'] 
    },
    { 
      id: 'd_23', 
      label: '23. Durante la última semana, ¿ha estado Ud. limitado/a para realizar su trabajo u otras actividades cotidianas debido a su problema en el brazo, hombro o mano? (Marque un círculo en el número.)', 
      optionsLabels: ['Absolutamente nada', 'Un poco', 'Moderadamente', 'Bastante limitado/a', 'Incapaz de realizar'] 
    },
    { 
      id: 'd_24', 
      label: '24. Dolor en el brazo, hombro o mano.', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA'] 
    },
    { 
      id: 'd_25', 
      label: '25. Dolor en el brazo, hombro o mano cuando realiza alguna actividad específica.', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA'] 
    },
    { 
      id: 'd_26', 
      label: '26. Sensación de hormigueo (pinchazos) en su brazo, hombro o mano.', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA'] 
    },
    { 
      id: 'd_27', 
      label: '27. Debilidad o falta de fuerza en el brazo, hombro o mano.', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA'] 
    },
    { 
      id: 'd_28', 
      label: '28. Rigidez o falta de movilidad en el brazo, hombro o mano.', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'MUY INTENSA'] 
    },
    { 
      id: 'd_29', 
      label: '29. Durante la última semana, ¿cuánta dificultad ha tenido para dormir debido a dolor en el brazo, hombro o mano?', 
      optionsLabels: ['NINGUNA', 'LEVE', 'MODERADA', 'INTENSA', 'TANTA DIFICULTAD QUE ME IMPIDE DORMIR'] 
    },
    { 
      id: 'd_30', 
      label: '30. Me siento menos capaz, confiado/a o útil debido a mi problema en el brazo, hombro o mano.', 
      optionsLabels: ['TOTALMENTE FALSO', 'FALSO', 'NI DE ACUERDO NI EN DESACUERDO', 'CIERTO', 'TOTALMENTE CIERTO'] 
    },
    // Módulo de Trabajo (Opcional)
    {
      id: 'd_w1',
      label: '1. para usar la técnica habitual que su trabajo requiere?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_w2',
      label: '2. para hacer su trabajo habitual debido al dolor del hombro, brazo o mano?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_w3',
      label: '3. para realizar su trabajo tan bien como le gustaría?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_w4',
      label: '4. para emplear la cantidad habitual de tiempo para hacer su trabajo?',
      subScale: 'trabajo',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    // Módulo de Actividades Especiales: Deportes/Artes (Opcional)
    {
      id: 'd_s1',
      label: '1. para usar su técnica habitual al tocar su instrumento o practicar su deporte?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_s2',
      label: '2. para tocar su instrumento habitual o practicar su deporte debido a dolor en el brazo, hombro o mano?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_s3',
      label: '3. para tocar su instrumento o practicar su deporte tan bien como le gustaría?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
    {
      id: 'd_s4',
      label: '4. para emplear la cantidad de tiempo habitual para tocar su instrumento o practicar su deporte?',
      subScale: 'deportes',
      isOptional: true,
      optionsLabels: DASH_MODULE_LABELS
    },
  ],
  subScales: {
    trabajo: {
      name: 'Módulo de Trabajo (Opcional) — ¿Tuvo Ud. alguna dificultad...',
      calculate: (res) => {
        const keys = ['d_w1', 'd_w2', 'd_w3', 'd_w4'];
        const valid = keys.filter(k => res[k] !== undefined && res[k] !== null);
        if (valid.length < 4) return 0;
        const sum = valid.reduce((acc, k) => acc + Number(res[k]), 0);
        return Math.round(((sum / 4) - 1) * 25);
      }
    },
    deportes: {
      name: 'Módulo de Actividades especiales: deportes/artes (Opcional) — ¿Tuvo alguna dificultad...',
      calculate: (res) => {
        const keys = ['d_s1', 'd_s2', 'd_s3', 'd_s4'];
        const valid = keys.filter(k => res[k] !== undefined && res[k] !== null);
        if (valid.length < 4) return 0;
        const sum = valid.reduce((acc, k) => acc + Number(res[k]), 0);
        return Math.round(((sum / 4) - 1) * 25);
      }
    }
  },
  calculateTotal: (res) => {
    let sum = 0;
    let n = 0;
    for (let i = 1; i <= 30; i++) {
      const val = res[`d_${i}`];
      if (val !== undefined && val !== null) {
        sum += Number(val);
        n++;
      }
    }
    if (n < 27) return 0;
    const score = ((sum / n) - 1) * 25;
    return Math.round(Math.max(0, Math.min(100, score)));
  }
};

// ==========================================
// 5. ACL-RSI (ACL RSI esp.pdf)
// ==========================================
export const ACL_RSI_DEFINITION: TestDefinition = {
  type: 'ACL_RSI',
  title: 'Escala de Retorno a la Práctica del Deporte después de una Reconstrucción del LCA (SP ACL-RSI)',
  shortTitle: 'ACL-RSI LCA',
  description: 'Conocer la sensación de riesgo a volverse a lesionar la rodilla. Marque de 0 a 10 aquella opción que se acerque más a su situación actual.',
  category: 'INFERIOR',
  scale: {
    segments: 11,
    labels: ['0', '10'],
    values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  items: [
    { 
      id: 'acl_1', 
      label: '1- ¿Está seguro de que su rendimiento deportivo estará al mismo nivel que antes?',
      optionsLabels: ['Nada Seguro', '', '', '', '', '', '', '', '', '', 'Totalmente Seguro']
    },
    { 
      id: 'acl_2', 
      label: '2- ¿Le parece probable volverse lesionar la rodilla, si retoma la práctica deportiva?',
      optionsLabels: ['Totalmente Probable', '', '', '', '', '', '', '', '', '', 'Totalmente Improbable']
    },
    { 
      id: 'acl_3', 
      label: '3- ¿Le inquieta volver a practicar su deporte?',
      optionsLabels: ['Me inquieta muchísimo', '', '', '', '', '', '', '', '', '', 'No me inquieta en absoluto']
    },
    { 
      id: 'acl_4', 
      label: '4- ¿Está seguro de que su rodilla no fallará durante la práctica deportiva?',
      optionsLabels: ['Nada Seguro', '', '', '', '', '', '', '', '', '', 'Totalmente Seguro']
    },
    { 
      id: 'acl_5', 
      label: '5- ¿Está seguro de que puede practicar deporte sin tener que preocuparse por la rodilla?',
      optionsLabels: ['Nada Seguro', '', '', '', '', '', '', '', '', '', 'Totalmente Seguro']
    },
    { 
      id: 'acl_6', 
      label: '6- ¿En relación con su actividad deportiva, es frustrante tener que pensar en su rodilla?',
      optionsLabels: ['Muy Frustrante', '', '', '', '', '', '', '', '', '', 'Nada Frustrante']
    },
    { 
      id: 'acl_7', 
      label: '7- ¿Le da miedo recaer de su lesión de rodilla a causa de la práctica deportiva?',
      optionsLabels: ['Muchísimo Miedo', '', '', '', '', '', '', '', '', '', 'Nada de Miedo']
    },
    { 
      id: 'acl_8', 
      label: '8- ¿Confía que la rodilla aguantará bien cuando la someta a presión?',
      optionsLabels: ['No Confío En absoluto', '', '', '', '', '', '', '', '', '', 'Confío Totalmente']
    },
    { 
      id: 'acl_9', 
      label: '9- ¿Le da miedo lesionarse accidentalmente la rodilla durante la práctica deportiva?',
      optionsLabels: ['Muchísimo Miedo', '', '', '', '', '', '', '', '', '', 'Nada de Miedo']
    },
    { 
      id: 'acl_10', 
      label: '10- ¿La idea de una nueva intervención quirúrgica y la consiguiente rehabilitación le impide practicar su deporte?',
      optionsLabels: ['Me la impide Siempre', '', '', '', '', '', '', '', '', '', 'No me lo impide Nunca']
    },
    { 
      id: 'acl_11', 
      label: '11- ¿Se siente seguro respecto a su capacidad para rendir durante la práctica de su deporte?',
      optionsLabels: ['Nada Seguro', '', '', '', '', '', '', '', '', '', 'Totalmente Seguro']
    },
    { 
      id: 'acl_12', 
      label: '12- ¿Se siente tranquilo con relación a la práctica de su deporte?',
      optionsLabels: ['Nada Tranquilo', '', '', '', '', '', '', '', '', '', 'Totalmente Tranquilo']
    },
  ],
  calculateTotal: (res) => {
    let sum = 0;
    for (let i = 1; i <= 12; i++) {
      sum += Number(res[`acl_${i}`]) || 0;
    }
    return Math.round((sum / 120) * 100);
  }
};

// ==========================================
// 6. SAPS (1852-7434-raaot-87-06-765.PDF)
// ==========================================
const SAPS_LABELS = ['Muy insatisfecho', 'Algo insatisfecho', 'Algo satisfecho', 'Muy satisfecho'];

export const SAPS_DEFINITION: TestDefinition = {
  type: 'SAPS',
  title: 'Escala SAPS (Self-Administered Patient Satisfaction Scale)',
  shortTitle: 'SAPS Satisfacción',
  description: 'Grado de satisfacción de los pacientes luego de un reemplazo total de cadera o de rodilla.',
  category: 'INFERIOR',
  scale: {
    segments: 4,
    labels: ['25: Muy insatisfecho', '50: Algo insatisfecho', '75: Algo satisfecho', '100: Muy satisfecho'],
    values: [25, 50, 75, 100]
  },
  items: [
    { id: 'saps_1', label: '¿Qué tan satisfecho está usted con los resultados de su cirugía?', optionsLabels: SAPS_LABELS },
    { id: 'saps_2', label: '¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar su dolor?', optionsLabels: SAPS_LABELS },
    { id: 'saps_3', label: '¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar la habilidad de hacer su trabajo en casa o en el jardín?', optionsLabels: SAPS_LABELS },
    { id: 'saps_4', label: '¿Qué tan satisfecho está usted con los resultados de su cirugía para mejorar su habilidad para actividades recreativas?', optionsLabels: SAPS_LABELS },
  ],
  calculateTotal: (res) => {
    const sum = (Number(res.saps_1) || 25) + 
                (Number(res.saps_2) || 25) + 
                (Number(res.saps_3) || 25) + 
                (Number(res.saps_4) || 25);
    return Math.round(sum / 4);
  }
};

// ==========================================
// 7. BACK-PAQ (Scan_20261002_120014.pdf)
// ==========================================
const BACK_PAQ_LABELS = ['Falso', 'Tal vez falso', 'Incierto', 'Tal vez verdadero', 'Verdadero'];

export const BACK_PAQ_DEFINITION: TestDefinition = {
  type: 'BACK_PAQ',
  title: 'Back-PAQ Argentina (Back Pain Attitudes Questionnaire)',
  shortTitle: 'Back-PAQ Espalda',
  description: 'Cuestionario de actitudes y creencias sobre el dolor de espalda.',
  category: 'COLUMNA',
  scale: {
    segments: 5,
    labels: ['Falso', 'Tal vez falso', 'Incierto', 'Tal vez verdadero', 'Verdadero'],
    values: [1, 2, 3, 4, 5]
  },
  items: [
    // Dominio 1: ESTAS PREGUNTAS SON ACERCA DE SU PROPIA ESPALDA (1-6)
    { id: 'bp_1', label: 'Su espalda es una de las partes más fuertes de su cuerpo', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_2', label: 'Su espalda está bien diseñada para las actividades de la vida diaria', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_3', label: 'Flexionar la espalda es bueno para la misma', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_4', label: 'Estar sentado es malo para su espalda', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_5', label: 'Levantar peso sin doblar las rodillas no es seguro para su espalda', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_6', label: 'Es fácil lesionarse la espalda', subScale: 'propiaEspalda', optionsLabels: BACK_PAQ_LABELS },
    
    // Dominio 2: ESTAS PREGUNTAS SON ACERCA DEL CUIDADO DE SU ESPALDA (7-12)
    { id: 'bp_7', label: 'Es importante tener músculos fuertes para soportar su espalda', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_8', label: 'Una buena postura es importante para proteger su espalda', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_9', label: 'Si usa su espalda demasiado, se va a desgastar', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_10', label: 'Si una actividad o movimiento genera dolor de espalda, debería evitarlo en el futuro', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_11', label: 'Podría lesionar su espalda si no tiene cuidado', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_12', label: 'Puede lesionar su espalda y darse cuenta de la lesión más tarde', subScale: 'cuidadoEspalda', optionsLabels: BACK_PAQ_LABELS },
    
    // Dominio 3: ESTAS PREGUNTAS SON ACERCA DEL DOLOR DE ESPALDA EN GENERAL (13-20)
    { id: 'bp_13', label: 'El dolor de espalda significa que se ha lesionado su espalda', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_14', label: 'Un pinchazo en la espalda puede ser el primer signo de una lesión seria', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_15', label: 'Los pensamientos y sentimientos pueden influir en la intensidad del dolor de espalda', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_16', label: 'El estrés en su vida (económico, laboral, social) puede empeorar el dolor de espalda', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_17', label: 'Cuando tiene dolor de espalda, puede realizar actividades que aumenten el dolor sin dañar la espalda', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_18', label: 'Tener dolor de espalda hace que sea difícil disfrutar de la vida', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_19', label: 'Es peor tener dolor en la espalda que en los brazos o en las piernas', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_20', label: 'Es difícil entender como es el dolor de espalda si nunca lo tuviste', subScale: 'dolorGeneral', optionsLabels: BACK_PAQ_LABELS },
    
    // Dominio 4: ESTAS PREGUNTAS SON ACERCA DE LO QUE DEBERÍA HACER SI TIENE DOLOR DE ESPALDA (21-27)
    { id: 'bp_21', label: 'Si tiene dolor de espalda, debería descansar hasta que el dolor desaparezca', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_22', label: 'Si ignora el dolor de espalda, podría causarle daño a su espalda', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_23', label: 'Es importante ver a un profesional de la salud cuando tenga dolor de espalda', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_24', label: 'Para tratar el dolor de espalda de manera efectiva, necesita saber exactamente qué es lo que está mal', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_25', label: 'Si tiene dolor de espalda debería evitar hacer ejercicio', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_26', label: 'Cuando tiene dolor de espalda los riesgos del ejercicio intenso son mayores que los beneficios', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_27', label: 'Si tiene dolor de espalda debería tratar de mantenerse activo', subScale: 'conductaDolor', optionsLabels: BACK_PAQ_LABELS },
    
    // Dominio 5: ESTAS PREGUNTAS SON ACERCA DE LA RECUPERACIÓN DEL DOLOR DE ESPALDA (28-34)
    { id: 'bp_28', label: 'La mayoría de los dolores de espalda mejoran rápidamente, lo suficiente como para retomar las actividades normales', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_29', label: 'Preocuparse por su espalda puede retrasar la recuperación del dolor de espalda', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_30', label: 'Concentrarse en cosas más allá de su espalda, ayuda en la recuperación del dolor de espalda', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_31', label: 'La expectativa de que el dolor mejore ayuda en la recuperación del dolor de espalda', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_32', label: 'Una vez que ha tenido dolor de espalda siempre queda alguna debilidad', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_33', label: 'Existen muchas probabilidades de que un episodio de dolor de espalda no se resuelva', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
    { id: 'bp_34', label: 'Una vez que se tiene un problema de espalda, no hay mucho que uno pueda hacer al respecto', subScale: 'recuperacion', optionsLabels: BACK_PAQ_LABELS },
  ],
  subScales: {
    propiaEspalda: {
      name: 'ESTAS PREGUNTAS SON ACERCA DE SU PROPIA ESPALDA (6-30)',
      calculate: (res) => [1, 2, 3, 4, 5, 6].reduce((acc, i) => acc + (Number(res[`bp_${i}`]) || 1), 0)
    },
    cuidadoEspalda: {
      name: 'ESTAS PREGUNTAS SON ACERCA DEL CUIDADO DE SU ESPALDA (6-30)',
      calculate: (res) => [7, 8, 9, 10, 11, 12].reduce((acc, i) => acc + (Number(res[`bp_${i}`]) || 1), 0)
    },
    dolorGeneral: {
      name: 'ESTAS PREGUNTAS SON ACERCA DEL DOLOR DE ESPALDA EN GENERAL (8-40)',
      calculate: (res) => [13, 14, 15, 16, 17, 18, 19, 20].reduce((acc, i) => acc + (Number(res[`bp_${i}`]) || 1), 0)
    },
    conductaDolor: {
      name: 'ESTAS PREGUNTAS SON ACERCA DE LO QUE DEBERÍA HACER SI TIENE DOLOR DE ESPALDA (7-35)',
      calculate: (res) => [21, 22, 23, 24, 25, 26, 27].reduce((acc, i) => acc + (Number(res[`bp_${i}`]) || 1), 0)
    },
    recuperacion: {
      name: 'ESTAS PREGUNTAS SON ACERCA DE LA RECUPERACIÓN DEL DOLOR DE ESPALDA (7-35)',
      calculate: (res) => [28, 29, 30, 31, 32, 33, 34].reduce((acc, i) => acc + (Number(res[`bp_${i}`]) || 1), 0)
    }
  },
  calculateTotal: (res) => {
    let sum = 0;
    for (let i = 1; i <= 34; i++) {
      sum += Number(res[`bp_${i}`]) || 1;
    }
    return sum;
  }
};

// ==========================================
// 8. TESTS PREEXISTENTES (FABQ, TAMPA, PCS, SPADI)
// ==========================================
export const FABQ_DEFINITION: TestDefinition = {
  type: 'FABQ',
  title: 'FABQ (Kovacs) - Fear-Avoidance Beliefs Questionnaire',
  shortTitle: 'FABQ Miedo-Evitación',
  description: 'Cuestionario de creencias de miedo-evitación para evaluar las creencias sobre el trabajo y la actividad física.',
  category: 'COLUMNA',
  scale: {
    segments: 7,
    labels: ['Totalmente en desacuerdo', '', '', 'Ni de acuerdo ni en desacuerdo', '', '', 'Totalmente de acuerdo'],
    values: [0, 1, 2, 3, 4, 5, 6]
  },
  items: [
    { id: 'fabq_1', label: 'Mi dolor fue causado por una actividad física.' },
    { id: 'fabq_2', label: 'La actividad física hace que mi dolor empeore.' },
    { id: 'fabq_3', label: 'La actividad física podría dañar mi espalda.' },
    { id: 'fabq_4', label: 'No debería hacer actividades físicas que (puedan) hacer que mi dolor empeore.' },
    { id: 'fabq_5', label: 'No puedo hacer actividades físicas que (puedan) hacer que mi dolor empeore.' },
    { id: 'fabq_6', label: 'Mi dolor fue causado por mi trabajo o por un accidente laboral.' },
    { id: 'fabq_7', label: 'Mi trabajo agravó mi dolor.' },
    { id: 'fabq_8', label: 'Tengo un reclamo de compensación por mi dolor.' },
    { id: 'fabq_9', label: 'Mi trabajo es demasiado pesado para mí.' },
    { id: 'fabq_10', label: 'Mi trabajo hace o haría que mi dolor empeore.' },
    { id: 'fabq_11', label: 'Mi trabajo podría dañar mi espalda.' },
    { id: 'fabq_12', label: 'No debería hacer mi trabajo normal con mi dolor actual.' },
    { id: 'fabq_13', label: 'No puedo hacer mi trabajo normal con mi dolor actual.' },
    { id: 'fabq_14', label: 'No puedo hacer mi trabajo normal hasta que mi dolor sea tratado.' },
    { id: 'fabq_15', label: 'No creo que vuelva a mi trabajo normal en 3 meses.' },
    { id: 'fabq_16', label: 'No creo que alguna vez pueda volver a ese trabajo.' },
  ],
  subScales: {
    physical: {
      name: 'Actividad Física',
      calculate: (res) => (Number(res.fabq_2) || 0) + (Number(res.fabq_3) || 0) + (Number(res.fabq_4) || 0) + (Number(res.fabq_5) || 0)
    },
    work: {
      name: 'Trabajo',
      calculate: (res) => (Number(res.fabq_6) || 0) + (Number(res.fabq_7) || 0) + (Number(res.fabq_9) || 0) + (Number(res.fabq_10) || 0) + (Number(res.fabq_11) || 0) + (Number(res.fabq_12) || 0) + (Number(res.fabq_15) || 0)
    }
  },
  calculateTotal: (res, subs) => (subs?.physical || 0) + (subs?.work || 0)
};

export const TAMPA_DEFINITION: TestDefinition = {
  type: 'TAMPA',
  title: 'TAMPA Scale of Kinesiophobia (TSK)',
  shortTitle: 'TAMPA Kinesiofobia',
  description: 'Escala para medir el miedo irracional al movimiento o a la re-lesión física.',
  category: 'PSICOSOCIAL',
  scale: {
    segments: 5,
    labels: ['Nada', 'Casi nunca', 'A veces', 'Muchas veces', 'Siempre'],
    values: [0, 1, 2, 3, 4]
  },
  items: [
    { id: 't_1', label: 'Tengo miedo de lesionarme si hago ejercicio.' },
    { id: 't_2', label: 'Si superara el dolor, este aumentaría.' },
    { id: 't_3', label: 'Mi cuerpo me dice que tengo algo grave.' },
    { id: 't_4', label: 'El dolor siempre significa que hay una lesión.' },
    { id: 't_5', label: 'Tengo miedo de lesionarme accidentalmente.' },
    { id: 't_6', label: 'La forma más segura de evitar que el dolor aumente es tener cuidado.' },
    { id: 't_7', label: 'No me dolería tanto si no tuviera algo grave.' },
    { id: 't_8', label: 'El dolor me dice cuándo debo detener la actividad.' },
    { id: 't_9', label: 'No es seguro hacer actividades físicas con mi condición.' },
    { id: 't_10', label: 'No puedo hacer todo lo que hacen las personas normales.' },
    { id: 't_11', label: 'Nadie debería hacer actividades físicas cuando tiene dolor.' },
  ],
  calculateTotal: (res) => {
    let sum = 0;
    for (let i = 1; i <= 11; i++) sum += Number(res[`t_${i}`]) || 0;
    return sum;
  }
};

export const PCS_DEFINITION: TestDefinition = {
  type: 'PCS',
  title: 'PCS - Pain Catastrophizing Scale',
  shortTitle: 'PCS Catastrofismo',
  description: 'Escala para evaluar los pensamientos y sentimientos catastróficos ante el dolor.',
  category: 'PSICOSOCIAL',
  scale: {
    segments: 5,
    labels: ['Nada', 'Casi nunca', 'A veces', 'Muchas veces', 'Siempre'],
    values: [0, 1, 2, 3, 4]
  },
  items: [
    { id: 'p_1', label: 'Me preocupa todo el tiempo si el dolor va a terminar.' },
    { id: 'p_2', label: 'Siento que no puedo soportarlo más.' },
    { id: 'p_3', label: 'Es terrible y pienso que nunca va a mejorar.' },
    { id: 'p_4', label: 'Es espantoso y siento que me sobrepasa.' },
    { id: 'p_5', label: 'Siento que no puedo soportarlo más.' },
    { id: 'p_6', label: 'Tengo miedo de que el dolor empeore.' },
    { id: 'p_7', label: 'Pienso en otras situaciones dolorosas.' },
    { id: 'p_8', label: 'Deseo desesperadamente que el dolor se vaya.' },
    { id: 'p_9', label: 'No puedo sacarme el dolor de la cabeza.' },
    { id: 'p_10', label: 'Pienso constantemente en lo mucho que me duele.' },
    { id: 'p_11', label: 'Pienso constantemente en cuánto deseo que el dolor cese.' },
    { id: 'p_12', label: 'Siento que no hay nada que pueda hacer para reducirlo.' },
    { id: 'p_13', label: 'Me pregunto si podría ocurrir algo grave.' },
  ],
  calculateTotal: (res) => {
    let sum = 0;
    for (let i = 1; i <= 13; i++) sum += Number(res[`p_${i}`]) || 0;
    return sum;
  }
};

export const SPADI_DEFINITION: TestDefinition = {
  type: 'SPADI',
  title: 'SPADI - Shoulder Pain and Disability Index',
  shortTitle: 'SPADI Hombro',
  description: 'Índice de dolor y discapacidad funcional en afecciones de hombro.',
  category: 'SUPERIOR',
  scale: {
    segments: 11,
    labels: ['Sin dolor / Sin dificultad', 'El peor dolor imaginable / Dificultad extrema'],
    values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  items: [
    { id: 'p1', label: '¿Cuál es la intensidad de su dolor en su grado máximo?' },
    { id: 'p2', label: '¿Cuál es la intensidad de su dolor cuando duerme sobre el lado afectado?' },
    { id: 'p3', label: '¿Cuál es la intensidad de su dolor al alcanzar algo en un estante alto?' },
    { id: 'p4', label: '¿Cuál es la intensidad de su dolor al tocarse la nuca?' },
    { id: 'p5', label: '¿Cuál es la intensidad de su dolor al empujar con el brazo afectado?' },
    { id: 'd1', label: 'Lavarse el pelo' },
    { id: 'd2', label: 'Lavarse la espalda' },
    { id: 'd3', label: 'Ponerse una camiseta o jersey' },
    { id: 'd4', label: 'Ponerse una camisa que se abroche por delante' },
    { id: 'd5', label: 'Ponerse los pantalones' },
    { id: 'd6', label: 'Alcanzar un objeto en un estante alto' },
    { id: 'd7', label: 'Llevar un objeto pesado (4.5 kg)' },
    { id: 'd8', label: 'Quitarse algo del bolsillo trasero' },
  ],
  subScales: {
    pain: {
      name: 'Dolor (0-50)',
      calculate: (res) => ['p1', 'p2', 'p3', 'p4', 'p5'].reduce((a, id) => a + (Number(res[id]) || 0), 0)
    },
    disability: {
      name: 'Discapacidad (0-80)',
      calculate: (res) => ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'].reduce((a, id) => a + (Number(res[id]) || 0), 0)
    }
  },
  calculateTotal: (res, subs) => {
    const painSum = subs?.pain || 0;
    const disSum = subs?.disability || 0;
    const painScore = (painSum / 50) * 100;
    const disScore = (disSum / 80) * 100;
    return Math.round((painScore + disScore) / 2);
  }
};

// ==========================================
// REGISTRO GLOBAL DE DEFINICIONES
// ==========================================
export const TEST_DEFINITIONS: Record<TestType, TestDefinition> = {
  WELLNESS: WELLNESS_DEFINITION,
  WOMAC: WOMAC_DEFINITION,
  QUICKDASH: QUICKDASH_DEFINITION,
  DASH: DASH_DEFINITION,
  ACL_RSI: ACL_RSI_DEFINITION,
  SAPS: SAPS_DEFINITION,
  BACK_PAQ: BACK_PAQ_DEFINITION,
  SPADI: SPADI_DEFINITION,
  FABQ: FABQ_DEFINITION,
  TAMPA: TAMPA_DEFINITION,
  PCS: PCS_DEFINITION
};

export const TEST_TYPES_LIST = [
  { type: "WELLNESS" as TestType, title: WELLNESS_DEFINITION.title, shortTitle: WELLNESS_DEFINITION.shortTitle, category: WELLNESS_DEFINITION.category, description: WELLNESS_DEFINITION.description },
  { type: "WOMAC" as TestType, title: WOMAC_DEFINITION.title, shortTitle: WOMAC_DEFINITION.shortTitle, category: WOMAC_DEFINITION.category, description: WOMAC_DEFINITION.description },
  { type: "QUICKDASH" as TestType, title: QUICKDASH_DEFINITION.title, shortTitle: QUICKDASH_DEFINITION.shortTitle, category: QUICKDASH_DEFINITION.category, description: QUICKDASH_DEFINITION.description },
  { type: "DASH" as TestType, title: DASH_DEFINITION.title, shortTitle: DASH_DEFINITION.shortTitle, category: DASH_DEFINITION.category, description: DASH_DEFINITION.description },
  { type: "ACL_RSI" as TestType, title: ACL_RSI_DEFINITION.title, shortTitle: ACL_RSI_DEFINITION.shortTitle, category: ACL_RSI_DEFINITION.category, description: ACL_RSI_DEFINITION.description },
  { type: "SAPS" as TestType, title: SAPS_DEFINITION.title, shortTitle: SAPS_DEFINITION.shortTitle, category: SAPS_DEFINITION.category, description: SAPS_DEFINITION.description },
  { type: "BACK_PAQ" as TestType, title: BACK_PAQ_DEFINITION.title, shortTitle: BACK_PAQ_DEFINITION.shortTitle, category: BACK_PAQ_DEFINITION.category, description: BACK_PAQ_DEFINITION.description },
  { type: "SPADI" as TestType, title: SPADI_DEFINITION.title, shortTitle: SPADI_DEFINITION.shortTitle, category: SPADI_DEFINITION.category, description: SPADI_DEFINITION.description },
  { type: "FABQ" as TestType, title: FABQ_DEFINITION.title, shortTitle: FABQ_DEFINITION.shortTitle, category: FABQ_DEFINITION.category, description: FABQ_DEFINITION.description },
  { type: "TAMPA" as TestType, title: TAMPA_DEFINITION.title, shortTitle: TAMPA_DEFINITION.shortTitle, category: TAMPA_DEFINITION.category, description: TAMPA_DEFINITION.description },
  { type: "PCS" as TestType, title: PCS_DEFINITION.title, shortTitle: PCS_DEFINITION.shortTitle, category: PCS_DEFINITION.category, description: PCS_DEFINITION.description },
];

export function getTestDefinition(testType: TestType): TestDefinition {
  return TEST_DEFINITIONS[testType] || SPADI_DEFINITION;
}

export function calculateScores(testType: TestType, answers: Record<string, any>): Record<string, number> {
  const def = getTestDefinition(testType);
  const subScores: Record<string, number> = {};

  if (def.subScales) {
    Object.entries(def.subScales).forEach(([key, sub]) => {
      subScores[key] = sub.calculate(answers);
    });
  }

  const total = def.calculateTotal(answers, subScores);
  return { total, ...subScores };
}
