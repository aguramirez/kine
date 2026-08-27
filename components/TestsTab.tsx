"use client";

import { useState, useEffect, useCallback } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Dot } from 'recharts';
import { TestType, TEST_DEFINITIONS, TEST_TYPES_LIST, calculateScores, getTestDefinition } from "@/lib/test-definitions";
import TestForm from "./TestForm";

interface PatientTest {
  id: string;
  pacienteId: string;
  testType: TestType;
  responses: Record<string, number>;
  totalScore: number;
  subScores: Record<string, number> | null;
  createdAt: string;
}

interface TestsTabProps {
  pacienteId: string;
}

export default function TestsTab({ pacienteId }: TestsTabProps) {
  const [tests, setTests] = useState<PatientTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'history' | 'new'>('history');
  const [selectedTestType, setSelectedTestType] = useState<TestType>('SPADI');
  const [filterType, setFilterType] = useState<TestType | 'ALL'>('ALL');
  
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [prevTestsCount, setPrevTestsCount] = useState(0);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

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

  const handleSave = () => {
    fetchTests();
    setActiveTab('history');
  };

  const handleDelete = async (testId: string) => {
    if (!confirm("¿Estás seguro de eliminar este test?")) return;
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/tests/${testId}`, { method: 'DELETE' });
      if (res.ok) fetchTests();
    } catch (error) {
      console.error("Error deleting test:", error);
    }
  };

  const filteredTests = tests.filter(t => filterType === 'ALL' || t.testType === filterType);
  
  // Prepare data for the multi-line chart
  const currentTestType = filterType === 'ALL' ? 'SPADI' : filterType;
  const definition = getTestDefinition(currentTestType as TestType);
  
  const typeTests = tests
    .filter(t => t.testType === currentTestType)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const chartTests = typeTests.filter(t => selectedTestIds.includes(t.id));

  const chartData = definition.items.map(item => {
    const node: any = {
      id: item.id,
      label: item.id.toUpperCase(),
      fullName: item.label,
    };
    chartTests.forEach(t => {
      node[t.id] = t.responses[item.id] || 0;
    });
    return node;
  });

  const COLORS = ['#ff6d00', '#3b82f6', '#10b981', '#8b5cf6', '#f43f5e', '#eab308'];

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
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl shadow-xl max-w-xs">
          <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-1">{item.label}</p>
          <p className="text-xs text-white mb-2 leading-relaxed">{item.fullName}</p>
          <div className="space-y-1 border-t border-white/10 pt-2">
            {payload.map((entry: any, index: number) => (
              <div key={index} className="flex justify-between items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-[10px] text-slate-400">{entry.name}</span>
                </div>
                <span className="text-[10px] font-bold text-white">{entry.value}</span>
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
      {/* Tab Switcher */}
      <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl">
        <button 
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'history' ? 'bg-white dark:bg-white/10 text-primary shadow-sm' : 'text-slate-500'}`}
        >
          Historial
        </button>
        <button 
          onClick={() => setActiveTab('new')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'new' ? 'bg-white dark:bg-white/10 text-primary shadow-sm' : 'text-slate-500'}`}
        >
          Nueva Evaluación
        </button>
      </div>

      {activeTab === 'history' ? (
        <div className="space-y-6">
          {/* Filters & Chart */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div className="flex gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto">
              <button 
                onClick={() => setFilterType('ALL')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border ${filterType === 'ALL' ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-white/5 text-slate-500 border-slate-200 dark:border-slate-800'}`}
              >
                Todos
              </button>
              {TEST_TYPES_LIST.map(t => (
                <button 
                  key={t.type}
                  onClick={() => setFilterType(t.type)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border ${filterType === t.type ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-white/5 text-slate-500 border-slate-200 dark:border-slate-800'}`}
                >
                  {t.type}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Visualization */}
          {typeTests.length > 0 && (
            <div className="bg-white dark:bg-card-dark p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Evolución por Pregunta: {currentTestType}</p>
                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">tune</span>
                  Filtrar Tests ({chartTests.length}/{typeTests.length})
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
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
                      domain={[0, definition.scale.values[definition.scale.values.length - 1]]}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend 
                      iconType="circle" 
                      wrapperStyle={{ fontSize: '9px', paddingTop: '10px' }}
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
                          strokeWidth={2}
                          dot={{ r: 3, strokeWidth: 2, fill: COLORS[index % COLORS.length] }}
                          activeDot={{ r: 5, strokeWidth: 0 }}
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
              <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
            ) : filteredTests.length === 0 ? (
              <p className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">No se encontraron tests registrados.</p>
            ) : (
              filteredTests.map(test => {
                const def = getTestDefinition(test.testType);
                return (
                  <div key={test.id} className="p-4 bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between group">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{def.title}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{new Date(test.createdAt).toLocaleDateString()} · Score: <span className="text-primary font-bold">{Math.round(test.totalScore)}%</span></p>
                    </div>
                    <button 
                      onClick={() => handleDelete(test.id)}
                      className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                    >
                      <span className="material-symbols-outlined text-lg">delete</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Test Selector for new evaluation */}
          <div className="grid grid-cols-2 gap-3">
            {TEST_TYPES_LIST.map(t => (
              <button 
                key={t.type}
                onClick={() => setSelectedTestType(t.type)}
                className={`p-3 rounded-2xl border text-left transition-all ${selectedTestType === t.type ? 'bg-primary/5 border-primary shadow-sm' : 'bg-white dark:bg-white/5 border-slate-200 dark:border-slate-800'}`}
              >
                <p className={`text-xs font-bold ${selectedTestType === t.type ? 'text-primary' : 'text-slate-700 dark:text-slate-300'}`}>{t.type}</p>
                <p className="text-[9px] text-slate-500 mt-1 line-clamp-1">{t.title}</p>
              </button>
            ))}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setIsFilterModalOpen(false)}>
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]" />
          <div 
            className="bg-white dark:bg-card-dark w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-[slideUp_0.3s_ease-out] z-10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-white/[0.02]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Filtrar Tests - {currentTestType}</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">Seleccioná los tests que querés ver en el gráfico</p>
              </div>
              <button 
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* List */}
            <div className="p-5 space-y-4 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
              {typeTests.length === 0 ? (
                <p className="text-center py-6 text-slate-500 dark:text-slate-400 text-xs italic">
                  No hay tests registrados de tipo {currentTestType}.
                </p>
              ) : (
                <>
                  {/* Select All Checkbox */}
                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-white/10 transition-colors">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer accent-primary"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Seleccionar todas
                    </span>
                  </label>

                  {/* Individual Test Checkboxes */}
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
    </div>
  );
}
