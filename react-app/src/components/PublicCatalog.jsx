import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../apiConfig';

const PLANTS_URL = `${API_BASE_URL}/plants`;

export default function PublicCatalog() {
  const [plants, setPlants] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sunlightFilter, setSunlightFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPlants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(PLANTS_URL);
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          (data && (data.error || data.message)) || `Server responded with status ${response.status}`
        );
      }

      if (!Array.isArray(data)) {
        throw new Error('Unexpected catalog response format.');
      }

      setPlants(data);
    } catch (err) {
      console.error('PublicCatalog fetch error:', err);
      setPlants([]);
      setError(err?.message || 'Failed to load public catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlants();
  }, [loadPlants]);

  const safePlants = Array.isArray(plants) ? plants : [];

  const sunlightOptions = [
    'All',
    ...Array.from(
      new Set(
        safePlants
          .map((p) => (p && typeof p.sunlight === 'string' ? p.sunlight.trim() : ''))
          .filter(Boolean)
      )
    )
  ];

  const filteredPlants = safePlants.filter((plant) => {
    if (!plant || typeof plant !== 'object') return false;
    const query = searchTerm.trim().toLowerCase();
    const name = String(plant.name || '').toLowerCase();
    const scientificName = String(plant.scientificName || '').toLowerCase();
    const soil = String(plant.soil || '').toLowerCase();
    const bloom = String(plant.bloomSeason || '').toLowerCase();
    const sunlight = String(plant.sunlight || '').trim();

    const matchesSearch =
      !query ||
      name.includes(query) ||
      scientificName.includes(query) ||
      soil.includes(query) ||
      bloom.includes(query);

    const matchesSun = sunlightFilter === 'All' || sunlight === sunlightFilter;

    return matchesSearch && matchesSun;
  });

  return (
    <section style={{ padding: '20px', maxWidth: '960px', margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '16px'
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Public Plant Catalog</h2>
          <p style={{ margin: '4px 0 0', opacity: 0.85 }}>
            Browse available native species and growing requirements.
          </p>
        </div>
        <button type="button" onClick={loadPlants} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh Catalog'}
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '18px'
        }}
      >
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search name, scientific name, soil, bloom..."
          style={{ flex: '1 1 240px', padding: '8px 10px' }}
        />
        <select
          value={sunlightFilter}
          onChange={(e) => setSunlightFilter(e.target.value)}
          style={{ padding: '8px 10px' }}
        >
          {sunlightOptions.map((option) => (
            <option key={option} value={option}>
              {option === 'All' ? 'Sunlight: All' : option}
            </option>
          ))}
        </select>
      </div>

      {loading && <p>Loading native plants...</p>}

      {!loading && error && (
        <div
          style={{
            padding: '16px',
            borderRadius: '8px',
            backgroundColor: '#fdecea',
            color: '#9b1c1c',
            border: '1px solid #f5c2c7'
          }}
        >
          <strong>Error:</strong> Could not load plant catalog: {error}
          <div style={{ marginTop: '10px' }}>
            <button type="button" onClick={loadPlants}>
              Try Again
            </button>
          </div>
        </div>
      )}

      {!loading && !error && filteredPlants.length === 0 && (
        <p>No plants match your current filter.</p>
      )}

      {!loading && !error && filteredPlants.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '14px'
          }}
        >
          {filteredPlants.map((plant, idx) => (
            <article
              key={plant._id || `${plant.name || 'plant'}-${idx}`}
              style={{
                border: '1px solid #d0d7de',
                borderRadius: '8px',
                padding: '14px',
                backgroundColor: '#ffffff',
                color: '#1f2328'
              }}
            >
              <h3 style={{ margin: '0 0 4px' }}>{plant.name || 'Unnamed Plant'}</h3>
              <p style={{ margin: '0 0 10px', fontStyle: 'italic', color: '#57606a' }}>
                {plant.scientificName || 'Scientific name unavailable'}
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Sunlight:</strong> {plant.sunlight || 'Not specified'}
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Soil:</strong> {plant.soil || 'Not specified'}
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Height:</strong>{' '}
                {plant.heightInches !== undefined && plant.heightInches !== null && plant.heightInches !== ''
                  ? `${plant.heightInches} in`
                  : 'Not specified'}
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Bloom Season:</strong> {plant.bloomSeason || 'Not specified'}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}