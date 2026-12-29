"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { TestType, TestCategory, TEST_TYPES_LIST, getTestDefinition } from "@/lib/test-definitions";
import TestForm from "./TestForm";

interface PatientTest {
  id: string;
  pacienteId: string;
  testType: TestType;
  responses: Record<string, any>;
  totalScore: number;
  subScores: Record<string, number> | null;
  createdAt: string;
}

interface TestsTabProps {
  pacienteId: string;
  onDirtyChange?: (dirty: boolean) => void;
}

const CATEGORIES: { id: TestCategory | 'ALL'; label: string; icon: string }[] = [
  { id: 'ALL', label: 'Todos', icon: 'apps' },
  { id: 'DIARIO', label: 'Wellness Diario', icon: 'self_improvement' },
  { id: 'COLUMNA', label: 'Columna', icon: 'accessibility_new' },
  { id: 'SUPERIOR', label: 'Miembro Superior', icon: 'front_hand' },
  { id: 'INFERIOR', label: 'Miembro Inferior', icon: 'directions_walk' },
  { id: 'PSICOSOCIAL', label: 'Psicosocial', icon: 'psychology' },
];

export default function TestsTab({ pacienteId, onDirtyChange }: TestsTabProps) {
  const [tests, setTests] = useState<PatientTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'history' | 'new'>('history');
  const [selectedTestType, setSelectedTestType] = useState<TestType>('WELLNESS');
  const [selectedCategory, setSelectedCategory] = useState<TestCategory | 'ALL'>('ALL');
  const [filterType, setFilterType] = useState<TestType | 'ALL'>('ALL');
  
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [prevTestsCount, setPrevTestsCount] = useState(0);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [detailModalTest, setDetailModalTest] = useState<PatientTest | null>(null);

  const formatTestDate = (dateString: string) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  };

  useEffect(() => {
    if (tests.length !== prevTestsCount) {
      setSelectedTestIds(prev => {
        const newIds = tests.map(t => t.id);
        if (prev.length === 0 && prevTestsCount === 0) {
          return newIds;
        }
        const stillSelected = prev.filter(id => newIds.includes(id));
        const brandNew = newIds.filter(id => !prev.includes(id));
        return [...stillSelected, ...brandNew];
      });
      setPrevTestsCount(tests.length);
    }
  }, [tests, prevTestsCount]);

  const fetchTests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/tests`);
      if (res.ok) {
        const data = await res.json();
        setTests(data);
      }
    } catch (error) {
      console.error("Error fetching tests:", error);
    } finally {
      setLoading(false);
    }
  }, [pacienteId]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  useEffect(() => {
    onDirtyChange?.(activeTab === 'new');
  }, [activeTab, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const handleSave = () => {
    fetchTests();
    setActiveTab('history');
  };

  const handleDelete = async (testId: string) => {
    if (!confirm("¿Estás seguro de eliminar esta evaluación?")) return;
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/tests/${testId}`, { method: 'DELETE' });
      if (res.ok) fetchTests();
    } catch (error) {
      console.error("Error deleting test:", error);
    }
  };

  // Filtered by Category + Test Type
  const filteredTests = useMemo(() => {
    return tests.filter(t => {
      const def = getTestDefinition(t.testType);
      const matchesCategory = selectedCategory === 'ALL' || def.category === selectedCategory;
      const matchesType = filterType === 'ALL' || t.testType === filterType;
      return matchesCategory && matchesType;
    });
  }, [tests, selectedCategory, filterType]);

  // Available tests in current category
  const availableTestTypes = useMemo(() => {
    if (selectedCategory === 'ALL') return TEST_TYPES_LIST;
    return TEST_TYPES_LIST.filter(t => t.category === selectedCategory);
  }, [selectedCategory]);

  // Prepare chart data
  const chartTestType = useMemo(() => {
    if (filterType !== 'ALL') return filterType;
    if (selectedCategory === 'DIARIO') return 'WELLNESS';
    if (selectedCategory === 'COLUMNA') return 'BACK_PAQ';
    if (selectedCategory === 'SUPERIOR') return 'QUICKDASH';
    if (selectedCategory === 'INFERIOR') return 'WOMAC';
    if (selectedCategory === 'PSICOSOCIAL') return 'TAMPA';
    // Default to first available or WELLNESS
    const firstPresent = tests[0]?.testType;
    return firstPresent || 'WELLNESS';
  }, [filterType, selectedCategory, tests]);

  const chartDef = getTestDefinition(chartTestType as TestType);

  const typeTests = useMemo(() => {
    return tests
      .filter(t => t.testType === chartTestType)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [tests, chartTestType]);

  const chartTests = useMemo(() => {
    return typeTests.filter(t => selectedTestIds.includes(t.id));
  }, [typeTests, selectedTestIds]);

  const chartData = useMemo(() => {
    return chartDef.items.map(item => {
      const node: any = {
        id: item.id,
        label: item.id.toUpperCase(),
        fullName: item.label,
      };
      chartTests.forEach(t => {
        node[t.id] = Number(t.responses[item.id]) || 0;
      });
      return node;
    });
  }, [chartDef, chartTests]);

  const COLORS = ['#ff6d00', '#3b82f6', '#10b981', '#8b5cf6', '#f43f5e', '#eab308', '#06b6d4', '#ec4899'];

  const currentTypeTestIds = typeTests.map(t => t.id);
  const isAllSelected = currentTypeTestIds.length > 0 && currentTypeTestIds.every(id => selectedTestIds.includes(id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedTestIds(prev => prev.filter(id => !currentTypeTestIds.includes(id)));
    } else {
      setSelectedTestIds(prev => {
        const others = prev.filter(id => !currentTypeTestIds.includes(id));
        return [...others, ...currentTypeTestIds];
      });
    }
  };

  const handleToggleTest = (id: string) => {
    setSelectedTestIds(prev =>
      prev.includes(id)
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl shadow-2xl max-w-sm z-50">
          <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-1">{item.label}</p>
          <p className="text-xs text-white mb-2 leading-relaxed">{item.fullName}</p>
          <div className="space-y-1.5 border-t border-white/10 pt-2">
            {payload.map((entry: any, index: number) => (
              <div key={index} className="flex justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-[11px] text-slate-300 font-medium">{entry.name}</span>
                </div>
                <span className="text-xs font-black text-white">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Tab Switcher: Historial vs Nueva Evaluación */}
      <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-2xl">
        <button 
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
            activeTab === 'history' 
              ? 'bg-white dark:bg-card-dark text-primary shadow-sm border border-slate-200/50 dark:border-slate-800' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <span className="material-symbols-outlined text-base">history</span>
          Historial y Evolución ({tests.length})
        </button>
        <button 
          onClick={() => setActiveTab('new')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
            activeTab === 'new' 
              ? 'bg-white dark:bg-card-dark text-primary shadow-sm border border-slate-200/50 dark:border-slate-800' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <span className="material-symbols-outlined text-base">add_circle</span>
          Nueva Evaluación Clínica
        </button>
      </div>

      {activeTab === 'history' ? (
        <div className="space-y-6">
          {/* Category Filter Pills */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setFilterType('ALL');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 border ${
                  selectedCategory === cat.id
                    ? 'bg-primary text-white border-primary shadow-sm'
                    : 'bg-white dark:bg-card-dark text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>

          {/* Sub-filter by specific TestType if in category */}
          {availableTestTypes.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                onClick={() => setFilterType('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                  filterType === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                Todos los tipos
              </button>
              {availableTestTypes.map(t => (
                <button
                  key={t.type}
                  onClick={() => setFilterType(t.type)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                    filterType === t.type
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {t.shortTitle || t.type}
                </button>
              ))}
            </div>
          )}

          {/* Chart Visualization */}
          {typeTests.length > 0 && (
            <div className="bg-white dark:bg-card-dark p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-primary/10 text-primary uppercase">
                      {chartDef.category}
                    </span>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                      Evolución por Pregunta: {chartDef.shortTitle || chartTestType}
                    </h4>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Comparando {chartTests.length} de {typeTests.length} evaluaciones registradas
                  </p>
                </div>

                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">tune</span>
                  Filtrar fechas ({chartTests.length})
                </button>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#888888" opacity={0.1} vertical={false} />
                    <XAxis 
                      dataKey="label" 
                      fontSize={9} 
                      tick={{ fill: '#888' }} 
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      fontSize={9} 
                      tick={{ fill: '#888' }} 
                      axisLine={false}
                      tickLine={false}
                      domain={[0, chartDef.scale.values[chartDef.scale.values.length - 1] || 10]}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend 
                      iconType="circle" 
                      wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }}
                    />
                    {chartTests.map((t, index) => {
                      const formattedDate = formatTestDate(t.createdAt);
                      return (
                        <Line 
                          key={t.id}
                          type="monotone"
                          dataKey={t.id}
                          name={formattedDate}
                          stroke={COLORS[index % COLORS.length]}
                          strokeWidth={2.5}
                          dot={{ r: 3.5, strokeWidth: 2, fill: COLORS[index % COLORS.length] }}
                          activeDot={{ r: 6, strokeWidth: 0 }}
                        />
                      );
                    })}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* History List */}
          <div className="space-y-3">
            {loading ? (
              <div className="py-12 flex justify-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredTests.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white dark:bg-card-dark rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <span className="material-symbols-outlined text-3xl text-slate-400 mb-2">assignment_late</span>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No se encontraron evaluaciones registradas</p>
                <p className="text-xs text-slate-400 mt-1">Podés crear una nueva evaluación haciendo clic en &quot;Nueva Evaluación Clínica&quot;.</p>
              </div>
            ) : (
              filteredTests.map(test => {
                const def = getTestDefinition(test.testType);
                const hasNotes = !!test.responses?.notes;

                return (
                  <div 
                    key={test.id} 
                    className="p-4 bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 group hover:border-primary/30 transition-all shadow-sm"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 font-bold">
                        <span className="material-symbols-outlined text-lg">
                          {test.testType === 'WELLNESS' ? 'self_improvement' : 'clinical_notes'}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {def.title}
                          </p>
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 uppercase">
                            {def.category}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="text-[11px] text-slate-400">
                            {formatTestDate(test.createdAt)}
                          </span>
                          <span className="text-[11px] text-slate-400">·</span>
                          <span className="text-[11px] font-bold text-primary">
                            Score: {Math.round(test.totalScore)}
                            {test.testType === 'WELLNESS' || test.testType === 'ACL_RSI' || test.testType === 'SPADI' || test.testType === 'WOMAC' || test.testType === 'QUICKDASH' || test.testType === 'DASH' ? '%' : ' pts'}
                          </span>
                        </div>

                        {/* Wellness mini indicators */}
                        {test.testType === 'WELLNESS' && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400 font-medium">
                              Sueño: <b className="text-white">{test.responses.sleep ?? '-'}</b>/5
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400 font-medium">
                              Fatiga: <b className="text-white">{test.responses.fatigue ?? '-'}</b>/5
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400 font-medium">
                              Dolor: <b className="text-white">{test.responses.soreness ?? '-'}</b>/5
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400 font-medium">
                              Estrés: <b className="text-white">{test.responses.stress ?? '-'}</b>/5
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400 font-medium">
                              Ánimo: <b className="text-white">{test.responses.mood ?? '-'}</b>/5
                            </span>
                          </div>
                        )}

                        {/* Note badge */}
                        {hasNotes && (
                          <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-1.5">
                            <span className="material-symbols-outlined text-amber-400 text-sm flex-shrink-0 mt-0.5">comment</span>
                            <p className="text-[11px] text-amber-300 italic line-clamp-2">
                              &quot;{test.responses.notes}&quot;
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 self-end sm:self-center">
                      <button 
                        onClick={() => setDetailModalTest(test)}
                        className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-sm">visibility</span>
                        Ver detalle
                      </button>

                      <button 
                        onClick={() => handleDelete(test.id)}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                        title="Eliminar test"
                      >
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* New Evaluation Screen */
        <div className="space-y-6">
          <div>
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3">
              Seleccionar Test o Encuesta a Administrar
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {TEST_TYPES_LIST.map(t => (
                <button 
                  key={t.type}
                  onClick={() => setSelectedTestType(t.type)}
                  className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                    selectedTestType === t.type 
                      ? 'bg-primary/10 border-primary shadow-sm ring-1 ring-primary/30' 
                      : 'bg-white dark:bg-card-dark border-slate-200 dark:border-slate-800 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-black ${selectedTestType === t.type ? 'text-primary' : 'text-slate-800 dark:text-white'}`}>
                      {t.shortTitle || t.type}
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 uppercase">
                      {t.category}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed">
                    {t.description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <TestForm 
            pacienteId={pacienteId} 
            testType={selectedTestType} 
            onSave={handleSave} 
            onCancel={() => setActiveTab('history')}
          />
        </div>
      )}

      {/* ===== FILTER MODAL ===== */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setIsFilterModalOpen(false)}>
          <div 
            className="bg-white dark:bg-card-dark w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-white/[0.02]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Filtrar Fechas: {chartDef.shortTitle || chartTestType}</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">Seleccioná los tests que querés comparar en el gráfico</p>
              </div>
              <button 
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-all"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* List */}
            <div className="p-5 space-y-4 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
              {typeTests.length === 0 ? (
                <p className="text-center py-6 text-slate-500 dark:text-slate-400 text-xs italic">
                  No hay tests registrados de tipo {chartTestType}.
                </p>
              ) : (
                <>
                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-white/10 transition-colors">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer accent-primary"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Seleccionar todas las evaluaciones
                    </span>
                  </label>

                  <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800/50">
                    {typeTests.map(test => {
                      const isChecked = selectedTestIds.includes(test.id);
                      const formattedDate = formatTestDate(test.createdAt);
                      return (
                        <label 
                          key={test.id} 
                          className="flex items-center justify-between p-3 border border-slate-100 dark:border-slate-800/30 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleTest(test.id)}
                              className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer accent-primary"
                            />
                            <div>
                              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{formattedDate}</p>
                              <p className="text-[9px] text-slate-400">Score: <span className="font-bold text-primary">{Math.round(test.totalScore)}%</span></p>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-white/[0.02] flex justify-end">
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="w-full py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 cursor-pointer transition-all"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== TEST DETAIL MODAL ===== */}
      {detailModalTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setDetailModalTest(null)}>
          <div 
            className="bg-white dark:bg-card-dark w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            {(() => {
              const def = getTestDefinition(detailModalTest.testType);
              return (
                <>
                  <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-white/[0.02] flex-shrink-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary/10 text-primary uppercase">
                          {def.category}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {def.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatTestDate(detailModalTest.createdAt)} · Score: <b className="text-primary">{Math.round(detailModalTest.totalScore)}%</b>
                      </p>
                    </div>
                    <button 
                      onClick={() => setDetailModalTest(null)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-all"
                    >
                      <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                  </div>

                  {/* Responses list */}
                  <div className="p-5 space-y-3 overflow-y-auto custom-scrollbar flex-1">
                    {detailModalTest.responses?.notes && (
                      <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1">
                        <p className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-base">edit_note</span>
                          Observaciones registradas:
                        </p>
                        <p className="text-xs text-amber-200/90 italic leading-relaxed">
                          &quot;{detailModalTest.responses.notes}&quot;
                        </p>
                      </div>
                    )}

                    <div className="space-y-2">
                      {def.items.map((item, idx) => {
                        const val = detailModalTest.responses[item.id];
                        const optIdx = def.scale.values.indexOf(val);
                        const optLabel = item.optionsLabels && optIdx !== -1 ? item.optionsLabels[optIdx] : null;


                        return (
                          <div 
                            key={item.id} 
                            className="p-3 bg-slate-50 dark:bg-white/[0.02] border border-slate-100 dark:border-slate-800/50 rounded-xl flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                                {idx + 1}
                              </span>
                              <span className="text-slate-700 dark:text-slate-300 truncate">
                                {item.label}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              {optLabel && (
                                <span className="text-[10px] text-slate-400">
                                  {optLabel}
                                </span>
                              )}
                              <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-black text-xs">
                                {val !== undefined ? val : '-'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Modal Footer */}
                  <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-white/[0.02] flex justify-end flex-shrink-0">
                    <button
                      onClick={() => setDetailModalTest(null)}
                      className="px-5 py-2.5 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors"
                    >
                      Cerrar
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
