'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const CATEGORIES = ['All', 'Tech', 'Cultural', 'Sports', 'Placement', 'Incubation', 'Official'];

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [user, setUser] = useState(null);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('posts')
        .select('*, organizations(name)')
        .gte('end_at', new Date().toISOString())
        .order('pinned', { ascending: false })
        .order('start_at');
      setPosts(data || []);

      const { data: auth } = await supabase.auth.getUser();
      setUser(auth.user);
    }
    load();
  }, []);

  async function login() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  }

  async function logout() {
    await supabase.auth.signOut();
    setUser(null);
  }

  const shown = posts.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      p.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="max-w-xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Campus Hub</h1>
        {user ? (
          <div className="flex gap-3 text-sm items-center">
            <Link href="/create" className="underline">Create post</Link>
            <Link href="/my-posts" className="underline">My posts</Link>
            <button onClick={logout} className="underline">Logout</button>
          </div>
        ) : (
          <button onClick={login} className="px-3 py-1 bg-black text-white rounded text-sm">
            Club login
          </button>
        )}
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search events"
        className="w-full border rounded p-2 mb-3"
      />

      <div className="flex gap-2 overflow-x-auto mb-4">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1 rounded-full border text-sm whitespace-nowrap ${
              category === c ? 'bg-black text-white' : ''
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {shown.length === 0 && <p>No upcoming events.</p>}

      {shown.map((post) => (
        <div key={post.id} className="border rounded p-4 mb-4">
          {post.pinned && <p className="text-xs font-semibold mb-1">📌 Pinned</p>}
          {post.poster_url && (
            <a href={post.poster_url} target="_blank">
              <img src={post.poster_url} alt={post.title} className="w-full rounded mb-3" />
            </a>
          )}
          <h2 className="font-semibold">{post.title}</h2>
          <p className="text-sm text-gray-600">
            {post.organizations?.name} · {post.category}
          </p>
          <p className="text-sm">{post.venue}</p>
          <p className="text-sm">{new Date(post.start_at).toLocaleString()}</p>
          {post.description && <p className="text-sm mt-2">{post.description}</p>}
          {post.reg_link && (
            <a href={post.reg_link} target="_blank" className="text-sm underline block mt-2">
              Register
            </a>
          )}
        </div>
      ))}
    </main>
  );
}