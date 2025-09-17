import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Minus, Download, Upload, Link2, Eye, EyeOff, X, RotateCcw, Lock, Unlock, Hash, Trophy, MoreVertical as AlphabeticalSort, GripVertical, GripHorizontal } from 'lucide-react';
import ExportButton from './components/ExportButton';

type CriteriaType = 'positive' | 'negative' | 'notes';
type SortType = 'order' | 'score' | 'alphabetical';

interface Criteria {
  id: string;
  name: string;
  type: CriteriaType;
  weight: number;
  locked: boolean;
  order: number;
}

interface Item {
  id: string;
  name: string;
  locked: boolean;
  order: number;
}

interface Score {
  itemId: string;
  criteriaId: string;
  value: number | string;
}

interface AppState {
  items: Item[];
  criteria: Criteria[];
  scores: Score[];
  showWeights: boolean;
}

function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [criteria, setCriteria] = useState<Criteria[]>([]);
  const [scores, setScores] = useState<Score[]>([]);
  const [showWeights, setShowWeights] = useState(false);
  const [sortType, setSortType] = useState<SortType>('order');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingCell, setEditingCell] = useState<{itemId: string, criteriaId: string} | null>(null);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [draggedCriteria, setDraggedCriteria] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Load data from localStorage or URL hash on mount
  useEffect(() => {
    const loadData = () => {
      // First try to load from URL hash
      const hash = window.location.hash.slice(1);
      if (hash) {
        try {
          const decodedData = atob(hash);
          const urlData = JSON.parse(decodedData);
          setItems((urlData.items || []).map((item: any, index: number) => ({
            ...item,
            locked: item.locked || false,
            order: item.order !== undefined ? item.order : index
          })));
          setCriteria((urlData.criteria || []).map((criteria: any, index: number) => ({
            ...criteria,
            locked: criteria.locked || false,
            order: criteria.order !== undefined ? criteria.order : index
          })));
          setScores(urlData.scores || []);
          setShowWeights(urlData.showWeights || false);
          return;
        } catch (e) {
          console.warn('Failed to load data from URL hash:', e);
        }
      }

      // Fallback to localStorage
      const saved = localStorage.getItem('ratrix-data');
      if (saved) {
        try {
          const data = JSON.parse(saved);
          setItems((data.items || []).map((item: any, index: number) => ({
            ...item,
            locked: item.locked || false,
            order: item.order !== undefined ? item.order : index
          })));
          setCriteria((data.criteria || []).map((criteria: any, index: number) => ({
            ...criteria,
            locked: criteria.locked || false,
            order: criteria.order !== undefined ? criteria.order : index
          })));
          setScores(data.scores || []);
          setShowWeights(data.showWeights || false);
        } catch (e) {
          console.warn('Failed to load data from localStorage:', e);
        }
      }
    };

    loadData();
  }, []);

  // Auto-save to localStorage
  useEffect(() => {
    const data = { items, criteria, scores, showWeights };
    localStorage.setItem('ratrix-data', JSON.stringify(data));
  }, [items, criteria, scores, showWeights]);

  const generateId = () => Math.random().toString(36).substr(2, 9);

  const addItem = () => {
    const maxOrder = items.length > 0 ? Math.max(...items.map(i => i.order)) : -1;
    const newItem: Item = {
      id: generateId(),
      name: `Item ${items.length + 1}`,
      locked: false,
      order: maxOrder + 1
    };
    setItems([...items, newItem]);
  };

  const addCriteria = (type: CriteriaType) => {
    const maxOrder = criteria.length > 0 ? Math.max(...criteria.map(c => c.order)) : -1;
    const newCriteria: Criteria = {
      id: generateId(),
      name: type === 'notes' ? `Notes ${criteria.filter(c => c.type === 'notes').length + 1}` : 
            `${type.charAt(0).toUpperCase() + type.slice(1)} ${criteria.filter(c => c.type === type).length + 1}`,
      type,
      weight: 1,
      locked: false,
      order: maxOrder + 1
    };
    setCriteria([...criteria, newCriteria]);
  };

  const updateItemName = (id: string, name: string) => {
    setItems(items.map(item => item.id === id ? { ...item, name } : item));
  };

  const updateCriteriaName = (id: string, name: string) => {
    setCriteria(criteria.map(c => c.id === id ? { ...c, name } : c));
  };

  const updateCriteriaWeight = (id: string, weight: number) => {
    setCriteria(criteria.map(c => c.id === id ? { ...c, weight: Math.max(0.1, weight) } : c));
  };

  const toggleItemLock = (id: string) => {
    setItems(items.map(item => item.id === id ? { ...item, locked: !item.locked } : item));
  };

  const toggleCriteriaLock = (id: string) => {
    setCriteria(criteria.map(c => c.id === id ? { ...c, locked: !c.locked } : c));
  };

  const handleItemDragStart = (e: React.DragEvent, itemId: string) => {
    if (sortType !== 'order') return;
    setDraggedItem(itemId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleItemDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedItem && sortType === 'order') {
      setDragOverIndex(index);
    }
  };

  const handleItemDragEnd = () => {
    setDraggedItem(null);
    setDragOverIndex(null);
  };

  const handleItemDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (!draggedItem || sortType !== 'order') return;

    const sortedItems = getSortedItems();
    const draggedItemData = sortedItems.find(item => item.id === draggedItem);
    const targetItem = sortedItems[targetIndex];
    
    if (!draggedItemData || !targetItem || draggedItemData.locked || targetItem.locked) return;

    const draggedIndex = sortedItems.findIndex(item => item.id === draggedItem);
    
    // Reorder items
    const newItems = [...sortedItems];
    newItems.splice(draggedIndex, 1);
    newItems.splice(targetIndex, 0, draggedItemData);
    
    // Update orders
    const updatedItems = newItems.map((item, index) => ({
      ...item,
      order: index
    }));
    
    setItems(updatedItems);
    setDraggedItem(null);
    setDragOverIndex(null);
  };

  const handleCriteriaDragStart = (e: React.DragEvent, criteriaId: string) => {
    setDraggedCriteria(criteriaId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCriteriaDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleCriteriaDragEnd = () => {
    setDraggedCriteria(null);
  };

  const handleCriteriaDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedCriteria || draggedCriteria === targetId) return;

    const sortedCriteria = getSortedCriteria();
    const draggedCriteriaData = sortedCriteria.find(c => c.id === draggedCriteria);
    const targetCriteriaData = sortedCriteria.find(c => c.id === targetId);
    
    if (!draggedCriteriaData || !targetCriteriaData || draggedCriteriaData.locked || targetCriteriaData.locked) return;

    const draggedIndex = sortedCriteria.findIndex(c => c.id === draggedCriteria);
    const targetIndex = sortedCriteria.findIndex(c => c.id === targetId);
    
    // Reorder criteria
    const newCriteria = [...sortedCriteria];
    newCriteria.splice(draggedIndex, 1);
    newCriteria.splice(targetIndex, 0, draggedCriteriaData);
    
    // Update orders
    const updatedCriteria = newCriteria.map((criteria, index) => ({
      ...criteria,
      order: index
    }));
    
    setCriteria(updatedCriteria);
    setDraggedCriteria(null);
  };

  const deleteItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
    setScores(scores.filter(score => score.itemId !== id));
  };

  const deleteCriteria = (id: string) => {
    setCriteria(criteria.filter(c => c.id !== id));
    setScores(scores.filter(score => score.criteriaId !== id));
  };

  const getScore = (itemId: string, criteriaId: string): number | string => {
    const score = scores.find(s => s.itemId === itemId && s.criteriaId === criteriaId);
    return score ? score.value : 0;
  };

  const updateScore = (itemId: string, criteriaId: string, value: number | string) => {
    const existingIndex = scores.findIndex(s => s.itemId === itemId && s.criteriaId === criteriaId);
    const newScore: Score = { itemId, criteriaId, value };
    
    if (existingIndex >= 0) {
      const newScores = [...scores];
      newScores[existingIndex] = newScore;
      setScores(newScores);
    } else {
      setScores([...scores, newScore]);
    }
  };

  const adjustScore = useCallback((itemId: string, criteriaId: string, delta: number) => {
    const currentScore = getScore(itemId, criteriaId);
    const numericScore = typeof currentScore === 'number' ? currentScore : 0;
    updateScore(itemId, criteriaId, numericScore + delta);
  }, [scores]);

  const calculateWeightedScore = (itemId: string): number => {
    let positiveScore = 0;
    let negativeScore = 0;

    criteria.forEach(c => {
      if (c.type === 'notes') return;
      
      const score = getScore(itemId, c.id);
      const numericScore = typeof score === 'number' ? score : 0;
      const weightedScore = numericScore * c.weight;
      
      if (c.type === 'positive') {
        positiveScore += weightedScore;
      } else if (c.type === 'negative') {
        negativeScore += weightedScore;
      }
    });

    return positiveScore - negativeScore;
  };

  const calculateColumnMean = (criteriaId: string): number => {
    if (items.length === 0) return 0;
    
    const total = items.reduce((sum, item) => {
      const score = getScore(item.id, criteriaId);
      return sum + (typeof score === 'number' ? score : 0);
    }, 0);
    
    return total / items.length;
  };

  const getSortedItems = (): Item[] => {
    const itemsCopy = [...items];
    
    switch (sortType) {
      case 'order':
        return itemsCopy.sort((a, b) => a.order - b.order);
      case 'score':
        return itemsCopy.sort((a, b) => calculateWeightedScore(b.id) - calculateWeightedScore(a.id));
      case 'alphabetical':
        return itemsCopy.sort((a, b) => a.name.localeCompare(b.name));
      default:
        return itemsCopy;
    }
  };

  const getSortedCriteria = (): Criteria[] => {
    return [...criteria].sort((a, b) => a.order - b.order);
  };

  const exportData = () => {
    const data = { items, criteria, scores, showWeights };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ratrix-data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        setItems((data.items || []).map((item: any, index: number) => ({
          ...item,
          locked: item.locked || false,
          order: item.order !== undefined ? item.order : index
        })));
        setCriteria((data.criteria || []).map((criteria: any, index: number) => ({
          ...criteria,
          locked: criteria.locked || false,
          order: criteria.order !== undefined ? criteria.order : index
        })));
        setScores(data.scores || []);
        setShowWeights(data.showWeights || false);
      } catch (error) {
        alert('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const copyLink = async () => {
    const data = { items, criteria, scores, showWeights };
    const encodedData = btoa(JSON.stringify(data));
    const url = `${window.location.origin}${window.location.pathname}#${encodedData}`;
    
    try {
      await navigator.clipboard.writeText(url);
      alert('Link copied to clipboard!');
    } catch (error) {
      prompt('Copy this link:', url);
    }
  };

  const clearAll = () => {
    if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
      setItems([]);
      setCriteria([]);
      setScores([]);
      setShowWeights(false);
      window.location.hash = '';
    }
  };

  const getCriteriaTypeColor = (type: CriteriaType) => {
    switch (type) {
      case 'positive': return 'text-green-400';
      case 'negative': return 'text-red-400';
      case 'notes': return 'text-blue-400';
    }
  };

  const getCriteriaTypeBg = (type: CriteriaType) => {
    switch (type) {
      case 'positive': return 'bg-green-900/20 border-green-700';
      case 'negative': return 'bg-red-900/20 border-red-700';
      case 'notes': return 'bg-blue-900/20 border-blue-700';
    }
  };

  const getSortIcon = (type: SortType) => {
    switch (type) {
      case 'order': return <Hash size={16} />;
      case 'score': return <Trophy size={16} />;
      case 'alphabetical': return <AlphabeticalSort size={16} />;
    }
  };

  const sortedItems = getSortedItems();
  const sortedCriteria = getSortedCriteria();

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-white">Ratrix</h1>
            
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-gray-700 rounded-lg p-1">
                {(['order', 'score', 'alphabetical'] as SortType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => setSortType(type)}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                      sortType === type 
                        ? 'bg-blue-600 text-white' 
                        : 'text-gray-300 hover:text-white hover:bg-gray-600'
                    }`}
                    title={`Sort by ${type}`}
                  >
                    {getSortIcon(type)}
                    {type === 'order' ? 'Order' : type === 'score' ? 'Score' : 'A-Z'}
                  </button>
                ))}
              </div>
              
              <button
                onClick={() => setShowWeights(!showWeights)}
                className="flex items-center gap-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
              >
                {showWeights ? <EyeOff size={16} /> : <Eye size={16} />}
                Weights
              </button>
              
              <button
                onClick={exportData}
                className="flex items-center gap-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
              >
                <Download size={16} />
                Export
              </button>
              
              <ExportButton />
              
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-sm"
              >
                <Upload size={16} />
                Import
              </button>
              
              <button
                onClick={copyLink}
                className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors text-sm"
              >
                <Link2 size={16} />
                Copy Link
              </button>

              <button
                onClick={clearAll}
                className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors text-sm"
              >
                <RotateCcw size={16} />
                Clear All
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-4">
        {/* Add Controls */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={addItem}
              className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              <Plus size={16} />
              Add Item
            </button>
            
            <button
              onClick={() => addCriteria('positive')}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
            >
              <Plus size={16} />
              Positive Criteria
            </button>
            
            <button
              onClick={() => addCriteria('negative')}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
            >
              <Plus size={16} />
              Negative Criteria
            </button>
            
            <button
              onClick={() => addCriteria('notes')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Plus size={16} />
              Notes
            </button>
          </div>
        </div>

        {/* Matrix Table */}
        {(items.length > 0 || criteria.length > 0) && (
          <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="px-4 py-3 text-left font-medium text-gray-300 min-w-[200px]">
                    Items
                  </th>
                  {sortedCriteria.map((c, index) => (
                    <th 
                      key={c.id} 
                      className={`px-4 py-3 text-center min-w-[120px] relative ${getCriteriaTypeBg(c.type)} ${
                        draggedCriteria === c.id ? 'opacity-50' : ''
                      } ${!c.locked ? 'cursor-move' : ''}`}
                      draggable={!c.locked}
                      onDragStart={(e) => handleCriteriaDragStart(e, c.id)}
                      onDragOver={handleCriteriaDragOver}
                      onDragEnd={handleCriteriaDragEnd}
                      onDrop={(e) => handleCriteriaDrop(e, c.id)}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-center gap-2 mb-2">
                          {!c.locked && (
                            <div 
                              className="text-gray-400 hover:text-gray-200 transition-colors cursor-move drag-handle"
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <GripHorizontal size={14} />
                            </div>
                          )}
                          <button
                            onClick={() => toggleCriteriaLock(c.id)}
                            className={`transition-colors ${c.locked ? 'text-yellow-400' : 'text-gray-500 hover:text-gray-300'}`}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            {c.locked ? <Lock size={14} /> : <Unlock size={14} />}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) => updateCriteriaName(c.id, e.target.value)}
                          className={`w-full bg-transparent text-center font-medium ${getCriteriaTypeColor(c.type)} border-none outline-none`}
                          onMouseDown={(e) => e.stopPropagation()}
                          onTouchStart={(e) => e.stopPropagation()}
                        />
                        {showWeights && c.type !== 'notes' && (
                          <div className="flex items-center justify-center gap-1 text-xs">
                            <span className="text-gray-400">W:</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0.1"
                              value={c.weight}
                              onChange={(e) => updateCriteriaWeight(c.id, parseFloat(e.target.value) || 0.1)}
                              className="w-16 bg-gray-700 text-center rounded px-1 py-0.5"
                              onMouseDown={(e) => e.stopPropagation()}
                              onTouchStart={(e) => e.stopPropagation()}
                            />
                          </div>
                        )}
                        <button
                          onClick={() => deleteCriteria(c.id)}
                          className="absolute top-1 right-1 text-gray-500 hover:text-red-400 transition-colors"
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-center font-medium text-yellow-400 min-w-[100px]">
                    Score
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((item, index) => (
                  <tr 
                    key={item.id} 
                    className={`border-b border-gray-700 hover:bg-gray-750 ${
                      draggedItem === item.id ? 'opacity-50' : ''
                    } ${dragOverIndex === index ? 'bg-blue-900/20' : ''}`}
                    draggable={!item.locked && sortType === 'order'}
                    onDragStart={(e) => handleItemDragStart(e, item.id)}
                    onDragOver={(e) => handleItemDragOver(e, index)}
                    onDragEnd={handleItemDragEnd}
                    onDrop={(e) => handleItemDrop(e, index)}
                  >
                    <td className="px-4 py-3 relative">
                      <div className="flex items-center gap-2">
                        {!item.locked && sortType === 'order' && (
                          <div 
                            className="text-gray-400 hover:text-gray-200 transition-colors cursor-move drag-handle"
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <GripVertical size={16} />
                          </div>
                        )}
                        <button
                          onClick={() => toggleItemLock(item.id)}
                          className={`transition-colors ${item.locked ? 'text-yellow-400' : 'text-gray-500 hover:text-gray-300'}`}
                        >
                          {item.locked ? <Lock size={14} /> : <Unlock size={14} />}
                        </button>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItemName(item.id, e.target.value)}
                          className="flex-1 bg-transparent text-white font-medium border-none outline-none"
                          onMouseDown={(e) => e.stopPropagation()}
                          onTouchStart={(e) => e.stopPropagation()}
                        />
                        <button
                          onClick={() => deleteItem(item.id)}
                          className="text-gray-500 hover:text-red-400 transition-colors"
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </td>
                    {sortedCriteria.map(c => (
                      <td key={c.id} className="px-4 py-3 text-center">
                        {c.type === 'notes' ? (
                          <textarea
                            value={getScore(item.id, c.id) as string}
                            onChange={(e) => updateScore(item.id, c.id, e.target.value)}
                            className="w-full bg-gray-700 rounded px-2 py-1 text-sm resize-none"
                            rows={2}
                            placeholder="Notes..."
                            onMouseDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                adjustScore(item.id, c.id, -1);
                              }}
                              className="w-6 h-6 bg-gray-600 hover:bg-gray-500 rounded flex items-center justify-center transition-colors"
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <Minus size={14} />
                            </button>
                            <input
                              type="number"
                              step="0.1"
                              value={getScore(item.id, c.id) as number}
                              onChange={(e) => updateScore(item.id, c.id, parseFloat(e.target.value) || 0)}
                              onFocus={() => setEditingCell({itemId: item.id, criteriaId: c.id})}
                              onBlur={() => setEditingCell(null)}
                              className="w-16 bg-gray-700 text-center rounded px-1 py-0.5 text-sm"
                              onMouseDown={(e) => e.stopPropagation()}
                              onTouchStart={(e) => e.stopPropagation()}
                            />
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                adjustScore(item.id, c.id, 1);
                              }}
                              className="w-6 h-6 bg-gray-600 hover:bg-gray-500 rounded flex items-center justify-center transition-colors"
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-center font-medium text-yellow-400">
                      {calculateWeightedScore(item.id).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
              {criteria.some(c => c.type !== 'notes') && (
                <tfoot>
                  <tr className="border-t border-gray-600 bg-gray-750">
                    <td className="px-4 py-3 font-medium text-gray-300">
                      Column Means
                    </td>
                    {sortedCriteria.map(c => (
                      <td key={c.id} className="px-4 py-3 text-center font-medium text-gray-300">
                        {c.type === 'notes' ? '—' : calculateColumnMean(c.id).toFixed(2)}
                      </td>
                    ))}
                    <td className="px-4 py-3"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {items.length === 0 && criteria.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <h3 className="text-lg font-medium mb-2">Welcome to Ratrix</h3>
            <p>Start by adding items and criteria to build your comparison matrix.</p>
          </div>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={importData}
        className="hidden"
      />
    </div>
  );
}

export default App;