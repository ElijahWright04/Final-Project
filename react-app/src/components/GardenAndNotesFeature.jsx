import React, { useState, useEffect, useMemo } from 'react';
import { API_BASE_URL } from '../apiConfig';

const PLANTS_URL = `${API_BASE_URL}/plants`;

export default function GardenAndNotesFeature() {
  const [plants, setPlants] = useState([]);
  const [selectedPlantId, setSelectedPlantId] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState('');
  const [noteError, setNoteError] = useState('');

  const [gardenIds, setGardenIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nativeGardenPlanIds');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [copyFeedback, setCopyFeedback] = useState('');

  useEffect(() => {
    localStorage.setItem('nativeGardenPlanIds', JSON.stringify(gardenIds));
  }, [gardenIds]);

  const fetchPlants = async () => {
    try {
      const res = await fetch(PLANTS_URL);
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setPlants(data);
        if (data.length > 0 && !selectedPlantId) {
          setSelectedPlantId(data[0]._id);
        }
      }
    } catch (err) {
      console.error('Error loading plants:', err);
    }
  };

  useEffect(() => {
    fetchPlants();
  }, []);

  const toggleGardenPlant = (id) => {
    setGardenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const gardenPlants = useMemo(
    () => plants.filter((p) => gardenIds.includes(p._id)),
    [plants, gardenIds]
  );

  const gardenStats = useMemo(() => {
    const heights = gardenPlants
      .map((p) => Number(p.heightInches))
      .filter((h) => !Number.isNaN(h) && h > 0);
    const avgHeight =
      heights.length > 0
        ? Math.round(heights.reduce((sum, h) => sum + h, 0) / heights.length)
        : 0;

    const sunCounts = gardenPlants.reduce((acc, p) => {
      const key = p.sunlight || 'Unspecified';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return {
      count: gardenPlants.length,
      avgHeight,
      sunSummary: Object.entries(sunCounts)
        .map(([label, count]) => `${label}: ${count}`)
        .join(', ') || 'None'
    };
  }, [gardenPlants]);

  const handleCopyChecklist = async () => {
    const summaryText =
      gardenPlants.length === 0
        ? 'Native Garden Plan (0 plants)'
        : `Native Garden Plan (${gardenStats.count} plants, Avg Height: ${gardenStats.avgHeight} in, Sunlight: ${gardenStats.sunSummary})\n` +
          gardenPlants
            .map((p) => `- ${p.name} (${p.scientificName}) — ${p.sunlight || 'N/A'}, ${p.soil || 'N/A'}`)
            .join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopyFeedback('Copied garden checklist to clipboard!');
    } catch {
      setCopyFeedback('Could not copy automatically; checklist ready above.');
    }
  };

  const activePlant = plants.find((p) => p._id === selectedPlantId) || null;

  const handleAddNote = async (e) => {
    e.preventDefault();
    setNoteStatus('');
    setNoteError('');

    if (!selectedPlantId) {
      setNoteError('Please select a plant first.');
      return;
    }
    if (noteText.trim().length < 2) {
      setNoteError('Please enter a note of at least 2 characters.');
      return;
    }

    try {
      const res = await fetch(`${PLANTS_URL}/${selectedPlantId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: noteAuthor.trim() || 'Gardener',
          text: noteText.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setNoteError(data.error || 'Failed to add note.');
        return;
      }

      setPlants((prev) =>
        prev.map((p) => (p._id === selectedPlantId ? { ...p, notes: data } : p))
      );
      setNoteText('');
      setNoteStatus('Care/field note saved to database.');
    } catch (err) {
      setNoteError('Network error while saving note.');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
      <h2>Garden Planner & Field Notes</h2>

      {/* Feature 2: Native Garden Planner & Summary */}
      <section style={{ padding: '16px', border: '1px solid #ced4da', borderRadius: '6px', background: '#f8f9fa', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ margin: 0 }}>1. Native Garden Planner</h3>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleCopyChecklist}
              style={{ padding: '6px 12px', background: '#198754', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              Copy Plan Summary
            </button>
            <button
              type="button"
              onClick={() => { setGardenIds([]); setCopyFeedback(''); }}
              style={{ padding: '6px 12px', background: '#6c757d', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              Clear Plan
            </button>
          </div>
        </div>

        <p style={{ marginTop: '10px', fontSize: '0.95em' }}>
          <strong>Selected Plants:</strong> {gardenStats.count} |{' '}
          <strong>Avg. Height:</strong> {gardenStats.avgHeight} in |{' '}
          <strong>Sunlight Breakdown:</strong> {gardenStats.sunSummary}
        </p>
        {copyFeedback && <p style={{ color: '#198754', margin: '6px 0' }}>{copyFeedback}</p>}

        <div style={{ display: 'grid', gap: '8px', marginTop: '12px' }}>
          {plants.map((plant) => {
            const inGarden = gardenIds.includes(plant._id);
            return (
              <div
                key={plant._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  background: '#fff',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px'
                }}
              >
                <div>
                  <strong>{plant.name}</strong> <em>({plant.scientificName})</em>{' '}
                  <small style={{ color: '#495057' }}>
                    — {plant.sunlight || 'N/A'}, {plant.heightInches ? `${plant.heightInches} in` : 'height N/A'}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGardenPlant(plant._id)}
                  style={{
                    padding: '6px 12px',
                    background: inGarden ? '#dc3545' : '#0d6efd',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  {inGarden ? 'Remove from Garden' : 'Add to Garden'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature 1: Plant Field & Care Notes */}
      <section style={{ padding: '16px', border: '1px solid #ced4da', borderRadius: '6px', background: '#fff' }}>
        <h3 style={{ marginTop: 0 }}>2. Plant Care & Field Notes</h3>

        <div style={{ marginBottom: '12px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>
            Select a Plant:
          </label>
          <select
            value={selectedPlantId}
            onChange={(e) => { setSelectedPlantId(e.target.value); setNoteStatus(''); setNoteError(''); }}
            style={{ padding: '8px', width: '100%', maxWidth: '400px' }}
          >
            {plants.map((plant) => (
              <option key={plant._id} value={plant._id}>
                {plant.name} ({plant.scientificName})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleAddNote} style={{ display: 'grid', gap: '10px', maxWidth: '500px', marginBottom: '16px' }}>
          <input
            type="text"
            placeholder="Your name / tag (optional, defaults to Gardener)"
            value={noteAuthor}
            onChange={(e) => setNoteAuthor(e.target.value)}
            style={{ padding: '8px' }}
          />
          <textarea
            rows={3}
            placeholder="Add a watering, soil, bloom, or pollinator observation..."
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            required
            style={{ padding: '8px' }}
          />
          <button
            type="submit"
            style={{ padding: '8px 14px', background: '#0d6efd', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', width: 'fit-content' }}
          >
            Save Note
          </button>
        </form>

        {noteError && <p style={{ color: '#dc3545' }}>{noteError}</p>}
        {noteStatus && <p style={{ color: '#198754' }}>{noteStatus}</p>}

        <h4>Notes for {activePlant ? activePlant.name : 'Selected Plant'}</h4>
        {!activePlant || !activePlant.notes || activePlant.notes.length === 0 ? (
          <p style={{ color: '#6c757d' }}>No notes recorded for this plant yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '8px' }}>
            {activePlant.notes.map((n, idx) => (
              <li key={n._id || idx} style={{ padding: '10px', border: '1px solid #e9ecef', borderRadius: '4px', background: '#f8f9fa' }}>
                <strong>{n.author || 'Gardener'}:</strong> {n.text}
                {n.createdAt && (
                  <div style={{ fontSize: '0.8em', color: '#6c757d', marginTop: '4px' }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
