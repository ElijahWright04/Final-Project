import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../apiConfig';

const PLANTS_URL = `${API_BASE_URL}/plants`;

export default function AdvancedPlantCatalog() {
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search, multiple filters, sorting, and favorites state
  const [searchTerm, setSearchTerm] = useState('');
  const [sunlightFilter, setSunlightFilter] = useState('All');
  const [soilFilter, setSoilFilter] = useState('All');
  const [bloomFilter, setBloomFilter] = useState('All');
  const [sortBy, setSortBy] = useState('name-asc');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('nativePlantFavorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('nativePlantFavorites', JSON.stringify(favorites));
  }, [favorites]);

  const loadPlants = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(PLANTS_URL);
      if (!res.ok) {
        throw new Error(`Server responded with status ${res.status}`);
      }
      const data = await res.json();
      setPlants(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(`Could not load plant catalog: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlants();
  }, []);

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSunlightFilter('All');
    setSoilFilter('All');
    setBloomFilter('All');
    setSortBy('name-asc');
    setOnlyFavorites(false);
  };

  // Build unique filter options dynamically from plant records
  const sunlightOptions = ['All', ...new Set(plants.map((p) => p.sunlight).filter(Boolean))];
  const soilOptions = ['All', ...new Set(plants.map((p) => p.soil).filter(Boolean))];
  const bloomOptions = ['All', ...new Set(plants.map((p) => p.bloomSeason).filter(Boolean))];

  // Apply search, multiple growing-condition filters, favorites filter, and sorting
  const processedPlants = plants
    .filter((plant) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (plant.name && plant.name.toLowerCase().includes(q)) ||
        (plant.scientificName && plant.scientificName.toLowerCase().includes(q)) ||
        (plant.soil && plant.soil.toLowerCase().includes(q));

      const matchesSunlight = sunlightFilter === 'All' || plant.sunlight === sunlightFilter;
      const matchesSoil = soilFilter === 'All' || plant.soil === soilFilter;
      const matchesBloom = bloomFilter === 'All' || plant.bloomSeason === bloomFilter;
      const matchesFav = !onlyFavorites || favorites.includes(plant._id);

      return matchesSearch && matchesSunlight && matchesSoil && matchesBloom && matchesFav;
    })
    .sort((a, b) => {
      if (sortBy === 'name-asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'name-desc') return (b.name || '').localeCompare(a.name || '');
      if (sortBy === 'height-asc') return (Number(a.heightInches) || 0) - (Number(b.heightInches) || 0);
      if (sortBy === 'height-desc') return (Number(b.heightInches) || 0) - (Number(a.heightInches) || 0);
      return 0;
    });

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h2>Explorer & Advanced Catalog</h2>
        <button
          type="button"
          onClick={loadPlants}
          style={{ padding: '8px 14px', background: '#495057', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Refresh Catalog
        </button>
      </div>

      {/* Controls: Search, Multiple Filters, Sort, Favorites */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', background: '#f8f9fa', padding: '16px', borderRadius: '6px', border: '1px solid #dee2e6', marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Search name, scientific, soil..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ padding: '8px' }}
        />

        <select value={sunlightFilter} onChange={(e) => setSunlightFilter(e.target.value)} style={{ padding: '8px' }}>
          {sunlightOptions.map((opt) => (
            <option key={opt} value={opt}>
              Sunlight: {opt}
            </option>
          ))}
        </select>

        <select value={soilFilter} onChange={(e) => setSoilFilter(e.target.value)} style={{ padding: '8px' }}>
          {soilOptions.map((opt) => (
            <option key={opt} value={opt}>
              Soil: {opt}
            </option>
          ))}
        </select>

        <select value={bloomFilter} onChange={(e) => setBloomFilter(e.target.value)} style={{ padding: '8px' }}>
          {bloomOptions.map((opt) => (
            <option key={opt} value={opt}>
              Bloom: {opt}
            </option>
          ))}
        </select>

        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ padding: '8px' }}>
          <option value="name-asc">Sort: Name (A–Z)</option>
          <option value="name-desc">Sort: Name (Z–A)</option>
          <option value="height-asc">Sort: Height (Shortest First)</option>
          <option value="height-desc">Sort: Height (Tallest First)</option>
        </select>

        <button
          type="button"
          onClick={() => setOnlyFavorites((prev) => !prev)}
          style={{
            padding: '8px 12px',
            background: onlyFavorites ? '#e03131' : '#fff',
            color: onlyFavorites ? '#fff' : '#212529',
            border: '1px solid #ced4da',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          {onlyFavorites ? `Showing Favorites (${favorites.length})` : `Favorites (${favorites.length})`}
        </button>

        <button
          type="button"
          onClick={resetFilters}
          style={{ padding: '8px 12px', background: '#e9ecef', color: '#212529', border: '1px solid #ced4da', borderRadius: '4px', cursor: 'pointer' }}
        >
          Reset Filters
        </button>
      </div>

      {/* Loading Indicator */}
      {loading && (
        <div style={{ padding: '20px', textAlign: 'center', background: '#eef6ff', borderRadius: '6px', marginBottom: '16px' }}>
          Loading native plants...
        </div>
      )}

      {/* Improved Error Handling */}
      {!loading && error && (
        <div style={{ padding: '16px', background: '#ffe3e3', color: '#a61e4d', border: '1px solid #ffa8a8', borderRadius: '6px', marginBottom: '16px' }}>
          <strong>Error:</strong> {error}
          <div style={{ marginTop: '10px' }}>
            <button
              type="button"
              onClick={loadPlants}
              style={{ padding: '6px 12px', background: '#c92a2a', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {!loading && !error && (
        <>
          <p style={{ color: '#495057' }}>
            Showing <strong>{processedPlants.length}</strong> of <strong>{plants.length}</strong> plants
          </p>

          {processedPlants.length === 0 ? (
            <div style={{ padding: '24px', border: '1px dashed #adb5bd', borderRadius: '6px', textAlign: 'center' }}>
              No plants match your current filters. Try clicking <strong>Reset Filters</strong>.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {processedPlants.map((plant) => {
                const isFav = favorites.includes(plant._id);
                return (
                  <div
                    key={plant._id}
                    style={{
                      border: '1px solid #dee2e6',
                      borderRadius: '6px',
                      padding: '14px',
                      background: '#fff',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px'
                    }}
                  >
                    <div>
                      <h3 style={{ margin: '0 0 4px 0' }}>
                        {plant.name} <span style={{ fontSize: '0.85em', fontStyle: 'italic', color: '#6c757d' }}>({plant.scientificName})</span>
                      </h3>
                      <div style={{ fontSize: '0.9em', color: '#343a40' }}>
                        <strong>Sunlight:</strong> {plant.sunlight || 'N/A'} |{' '}
                        <strong>Soil:</strong> {plant.soil || 'N/A'} |{' '}
                        <strong>Height:</strong> {plant.heightInches ? `${plant.heightInches} in` : 'N/A'} |{' '}
                        <strong>Bloom:</strong> {plant.bloomSeason || 'N/A'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(plant._id)}
                      style={{
                        padding: '8px 12px',
                        background: isFav ? '#e03131' : '#f1f3f5',
                        color: isFav ? '#fff' : '#212529',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {isFav ? '★ Favorited' : '☆ Favorite'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
