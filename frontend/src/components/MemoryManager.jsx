import React, { useState, useEffect } from 'react';
import { getMemories, createMemory } from '../services/api';

export default function MemoryManager() {
  const [memories, setMemories] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  // Fetch memories when component loads
  useEffect(() => {
    fetchMemories();
  }, []);

  const fetchMemories = async () => {
    try {
      const data = await getMemories();
      setMemories(data);
    } catch (error) {
      console.error('Error fetching memories:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    try {
      await createMemory({ title, description });
      setTitle('');
      setDescription('');
      fetchMemories(); // Refresh list
    } catch (error) {
      console.error('Error creating memory:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto p-6 bg-white rounded-2xl border border-[#DDEBDD] mt-10 text-[#37384F]">
      <h2 className="text-2xl font-bold mb-4 text-gray-800">Memento Vault</h2>

      {/* Form to create a memory */}
      <form onSubmit={handleSubmit} className="space-y-4 mb-8">
        <div>
          <label className="block text-sm font-medium text-gray-700">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 block w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#89BE88] focus:border-[#89BE88]"
            placeholder="A core memory..."
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#89BE88] focus:border-[#89BE88]"
            placeholder="What happened?"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#6FA66D] text-white p-2 rounded-lg hover:bg-[#5F965E] transition"
        >
          {loading ? 'Saving...' : 'Add Memory'}
        </button>
      </form>

      {/* List of displayed memories */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-700">Saved Memories</h3>
        {memories.length === 0 ? (
          <p className="text-gray-500">No memories found. Add one above!</p>
        ) : (
          memories.map((mem) => (
            <div key={mem.id} className="p-4 border border-[#DDEBDD] rounded-xl bg-[#F4F8F2]">
              <h4 className="font-bold text-gray-800">{mem.title}</h4>
              <p className="text-gray-600 text-sm mt-1">{mem.description || 'No description provided.'}</p>
              <span className="text-xs text-gray-400 mt-2 block">
                {new Date(mem.created_at).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
