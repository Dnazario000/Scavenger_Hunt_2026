import { useEffect, useState } from 'react';

type Challenge = {
  challenge_id: number;
  question_text: string;
  challenge_type: string;
  options_json: string | null;
  correct_answer: string;
  difficulty_level: string;
  clue_value: string;
  display_order: number;
};

type FormData = {
  question_text: string;
  challenge_type: string;
  options_json: string;
  correct_answer: string;
  difficulty_level: string;
  clue_value: string;
  display_order: string;
};

const emptyForm: FormData = {
  question_text: '',
  challenge_type: 'multiple_choice',
  options_json: '[]',
  correct_answer: '',
  difficulty_level: 'easy',
  clue_value: '',
  display_order: '0',
};

export default function AdminChallenges({ token }: { token: string }) {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  async function loadChallenges() {
    try {
      const res = await fetch('http://localhost:4000/api/admin/challenges', {
        headers: {
          Authorization: `Bearer ${token}`,

        }
      });
      const data = await res.json();
      setChallenges(data);
    } catch {
      setMessage('Failed to load challenges');
    }
  }

  useEffect(() => {
    loadChallenges();
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function startEdit(challenge: Challenge) {
    setEditingId(challenge.challenge_id);
    setForm({
      question_text: challenge.question_text,
      challenge_type: challenge.challenge_type,
      options_json: challenge.options_json ?? '[]',
      correct_answer: challenge.correct_answer,
      difficulty_level: challenge.difficulty_level,
      clue_value: challenge.clue_value,
      display_order: String(challenge.display_order),
    });
    setMessage('');
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage('');
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage('');

    try {
      JSON.parse(form.options_json || '[]');
    } catch {
      setMessage('options_json must be valid JSON, like ["A","B","C"]');
      return;
    }

    const payload = {
      ...form,
      display_order: Number(form.display_order),
      options_json: form.options_json || null,
    };

    try {
      const url =
        editingId === null
          ? 'http://localhost:4000/api/admin/challenges'
          : `http://localhost:4000/api/admin/challenges/${editingId}`;

      const method = editingId === null ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error || 'Failed to save challenge');
        return;
      }

      setMessage(editingId === null ? 'Challenge created' : 'Challenge updated');
      resetForm();
      loadChallenges();
    } catch {
      setMessage('Failed to save challenge');
    }
  }

  async function handleDelete(id: number) {
    const confirmed = window.confirm('Delete this challenge?');
    if (!confirmed) return;

    try {
      const res = await fetch(`http://localhost:4000/api/admin/challenges/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        }
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error || 'Failed to delete challenge');
        return;
      }

      setMessage('Challenge deleted');
      if (editingId === id) resetForm();
      loadChallenges();
    } catch {
      setMessage('Failed to delete challenge');
    }
  }

  return (
    <div className="card">
      <h2>Admin Challenge Editor</h2>

      <form onSubmit={handleSubmit} className="admin-form">
        <label>
          Question Text
          <textarea
            name="question_text"
            value={form.question_text}
            onChange={handleChange}
            rows={3}
          />
        </label>

        <label>
          Challenge Type
          <select
            name="challenge_type"
            value={form.challenge_type}
            onChange={handleChange}
          >
            <option value="multiple_choice">multiple_choice</option>
            <option value="true_false">true_false</option>
            <option value="crypto">crypto</option>
          </select>
        </label>

        <label>
          Options JSON
          <textarea
            name="options_json"
            value={form.options_json}
            onChange={handleChange}
            rows={3}
          />
        </label>

        <label>
          Correct Answer
          <input
            type="text"
            name="correct_answer"
            value={form.correct_answer}
            onChange={handleChange}
          />
        </label>

        <label>
          Difficulty
          <select
            name="difficulty_level"
            value={form.difficulty_level}
            onChange={handleChange}
          >
            <option value="easy">easy</option>
            <option value="medium">medium</option>
            <option value="hard">hard</option>
          </select>
        </label>

        <label>
          Clue Value
          <input
            type="text"
            name="clue_value"
            value={form.clue_value}
            onChange={handleChange}
          />
        </label>

        <label>
          Display Order
          <input
            type="number"
            name="display_order"
            value={form.display_order}
            onChange={handleChange}
          />
        </label>

        <div className="admin-actions">
          <button type="submit">
            {editingId === null ? 'Create Challenge' : 'Update Challenge'}
          </button>

          {editingId !== null && (
            <button type="button" onClick={resetForm} className="secondary-button">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {message && <p>{message}</p>}

      <div className="challenge-list">
        {challenges.map((challenge) => (
          <div key={challenge.challenge_id} className="challenge-item">
            <div>
              <strong>
                #{challenge.display_order} — {challenge.challenge_type}
              </strong>
              <div>{challenge.question_text}</div>
              <div className="small-text">Answer: {challenge.correct_answer}</div>
              <div className="small-text">Difficulty: {challenge.difficulty_level}</div>
            </div>

            <div className="admin-actions">
              <button type="button" onClick={() => startEdit(challenge)}>
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleDelete(challenge.challenge_id)}
                className="danger-button"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}