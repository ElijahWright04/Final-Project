import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../apiConfig';

const PLANTS_URL = `${API_BASE_URL}/plants`;
const LOGIN_URL = `${API_BASE_URL}/api/auth/login`;

const EMPTY_FORM = {
  name: '',
  scientificName: '',
  sunlight: '',
  soil: '',
  heightInches: '',
  bloomSeason: ''
};

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [plants, setPlants] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [formError, setFormError] = useState('');

  async function fetchPlants() {
    try {
      const res = await fetch(PLANTS_URL);
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to load plants.');
        return;
      }
      setPlants(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching plants:', err);
      setFormError('Unable to reach the plants API.');
    }
  }

  useEffect(() => {
    fetchPlants();
  }, []);

  function handleCredentialChange(e) {
    const { name, value } = e.target;
    setCredentials((prev) => ({ ...prev, [name]: value }));
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: credentials.username.trim(),
          password: credentials.password
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(data.error || `Login failed (status ${res.status}).`);
        setIsLoggingIn(false);
        return;
      }

      setToken(data.token || '');
      setCurrentUser(data.user || { username: credentials.username.trim() });
      setIsAuthenticated(true);
      setCredentials({ username: '', password: '' });
    } catch (err) {
      console.error('Login fetch error:', err);
      setLoginError(`Server connection error during login (${LOGIN_URL}).`);
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleLogout() {
    setIsAuthenticated(false);
    setToken('');
    setCurrentUser(null);
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setStatusMessage('');
    setFormError('');
  }

  function handleFormChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(plant) {
    setEditingId(plant._id);
    setFormError('');
    setStatusMessage('');
    setFormData({
      name: plant.name || '',
      scientificName: plant.scientificName || '',
      sunlight: plant.sunlight || '',
      soil: plant.soil || '',
      heightInches: plant.heightInches ?? '',
      bloomSeason: plant.bloomSeason || ''
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setFormError('');
  }

  async function handlePlantSubmit(e) {
    e.preventDefault();
    setFormError('');
    setStatusMessage('');

    const url = editingId ? `${PLANTS_URL}/${editingId}` : PLANTS_URL;
    const method = editingId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || data.message || 'Could not save plant.');
        return;
      }

      setStatusMessage(editingId ? 'Plant updated.' : 'Plant added.');
      setFormData(EMPTY_FORM);
      setEditingId(null);
      await fetchPlants();
    } catch (err) {
      console.error('Error saving plant:', err);
      setFormError('Server connection error while saving plant.');
    }
  }

  async function handleDelete(id) {
    setFormError('');
    setStatusMessage('');

    try {
      const res = await fetch(`${PLANTS_URL}/${id}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || data.message || 'Could not delete plant.');
        return;
      }

      if (editingId === id) {
        cancelEdit();
      }
      setStatusMessage('Plant deleted.');
      await fetchPlants();
    } catch (err) {
      console.error('Error deleting plant:', err);
      setFormError('Server connection error while deleting plant.');
    }
  }

  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: '420px', margin: '24px auto', padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
        <h2>Admin Portal Login</h2>
        <p style={{ fontSize: '0.9rem' }}>
          Demo credentials: <strong>gardener</strong> / <strong>PlantPass123!</strong>
        </p>
        {loginError && (
          <p style={{ color: '#c62828', fontWeight: 'bold' }}>{loginError}</p>
        )}
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            name="username"
            placeholder="Username"
            value={credentials.username}
            onChange={handleCredentialChange}
            required
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={credentials.password}
            onChange={handleCredentialChange}
            required
          />
          <button type="submit" disabled={isLoggingIn}>
            {isLoggingIn ? 'Logging In...' : 'Log In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2>Admin Portal {currentUser?.username ? `(${currentUser.username})` : ''}</h2>
        <button type="button" onClick={handleLogout}>Log Out</button>
      </div>

      {statusMessage && <p style={{ color: '#2e7d32', fontWeight: 'bold' }}>{statusMessage}</p>}
      {formError && <p style={{ color: '#c62828', fontWeight: 'bold' }}>{formError}</p>}

      <form onSubmit={handlePlantSubmit} style={{ display: 'grid', gap: '10px', marginBottom: '24px', maxWidth: '500px' }}>
        <h3>{editingId ? 'Edit Plant' : 'Add New Plant'}</h3>
        <input
          type="text"
          name="name"
          placeholder="Common Name"
          value={formData.name}
          onChange={handleFormChange}
          required
        />
        <input
          type="text"
          name="scientificName"
          placeholder="Scientific Name"
          value={formData.scientificName}
          onChange={handleFormChange}
          required
        />
        <input
          type="text"
          name="sunlight"
          placeholder="Sunlight (e.g., Full Sun)"
          value={formData.sunlight}
          onChange={handleFormChange}
        />
        <input
          type="text"
          name="soil"
          placeholder="Soil (e.g., Loam)"
          value={formData.soil}
          onChange={handleFormChange}
        />
        <input
          type="number"
          name="heightInches"
          placeholder="Height (inches)"
          value={formData.heightInches}
          onChange={handleFormChange}
        />
        <input
          type="text"
          name="bloomSeason"
          placeholder="Bloom Season (e.g., Summer)"
          value={formData.bloomSeason}
          onChange={handleFormChange}
        />
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit">{editingId ? 'Update Plant' : 'Add Plant'}</button>
          {editingId && (
            <button type="button" onClick={cancelEdit}>Cancel</button>
          )}
        </div>
      </form>

      <div>
        <h3>Manage Plants ({plants.length})</h3>
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {plants.map((plant) => (
            <li
              key={plant._id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px',
                border: '1px solid #ddd',
                borderRadius: '6px'
              }}
            >
              <span>
                <strong>{plant.name}</strong> (<em>{plant.scientificName}</em>)
                {plant.sunlight ? ` — ${plant.sunlight}` : ''}
                {plant.heightInches ? `, ${plant.heightInches} in` : ''}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => startEdit(plant)}>Edit</button>
                <button type="button" onClick={() => handleDelete(plant._id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}