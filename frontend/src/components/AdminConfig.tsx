import { useEffect, useState } from 'react';

type AdminConfigData = {
  prize_label: string;
  prize_lat: string;
  prize_lng: string;
  max_radius: string;
};

export default function AdminConfig({ token }: { token: string }) {
  const [config, setConfig] = useState<AdminConfigData>({
    prize_label: '',
    prize_lat: '',
    prize_lng: '',
    max_radius: '',
  });

  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('http://localhost:4000/api/admin/config', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => {
        setConfig({
          prize_label: data.prize_label ?? '',
          prize_lat: data.prize_lat ?? '',
          prize_lng: data.prize_lng ?? '',
          max_radius: data.max_radius ?? '',
        });
      })
      .catch(() => {
        setMessage('Failed to load config');
      });
  }, [token]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setConfig((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage('');

    try {
      const res = await fetch('http://localhost:4000/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(config),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error || 'Failed to save config');
        return;
      }

      setMessage('Config saved successfully');
    } catch {
      setMessage('Failed to save config');
    }
  }

  return (
    <div className="card">
      <h2>Admin Prize Settings</h2>

      <form onSubmit={handleSave} className="admin-form">
        <label>
          Prize Label
          <input
            type="text"
            name="prize_label"
            value={config.prize_label}
            onChange={handleChange}
          />
        </label>

        <label>
          Prize Latitude
          <input
            type="text"
            name="prize_lat"
            value={config.prize_lat}
            onChange={handleChange}
          />
        </label>

        <label>
          Prize Longitude
          <input
            type="text"
            name="prize_lng"
            value={config.prize_lng}
            onChange={handleChange}
          />
        </label>

        <label>
          Max Radius
          <input
            type="text"
            name="max_radius"
            value={config.max_radius}
            onChange={handleChange}
          />
        </label>

        <button type="submit">Save Settings</button>
      </form>

      {message && <p>{message}</p>}
    </div>
  );
}