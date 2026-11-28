'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function MyPosts() {
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const { data: auth } = await supabase.auth.getUser();
    setUser(auth.user);
    if (!auth.user) return;

    // clubs I belong to
    const { data: mem } = await supabase
      .from('org_members')
      .select('org_id')
      .eq('user_id', auth.user.id);
    const orgIds = (mem || []).map((m) => m.org_id);
    if (orgIds.length === 0) return;

    // posts of those clubs
    const { data } = await supabase
      .from('posts')
      .select('*, organizations(name)')
      .in('org_id', orgIds)
      .order('start_at', { ascending: false });
    setPosts(data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(post) {
    if (!confirm(`Delete "${post.title}"?`)) return;

    // 1. delete the row
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (error) return setMsg('Error: ' + error.message);

    // 2. delete the poster file
    if (post.poster_path) {
      await supabase.storage.from('posters').remove([post.poster_path]);
    }

    setPosts(posts.filter((p) => p.id !== post.id));
    setMsg('Deleted');
  }

  if (!user) return <main className="p-4">Please sign in on the home page first.</main>;

  return (
    <main className="max-w-xl mx-auto p-4">
      <div className="flex justify-between mb-4">
        <h1 className="text-2xl font-bold">My posts</h1>
        <Link href="/" className="underline text-sm">Home</Link>
      </div>

      {msg && <p className="text-sm mb-3">{msg}</p>}
      {posts.length === 0 && <p>No posts yet.</p>}

      {posts.map((p) => (
        <div key={p.id} className="border rounded p-3 mb-3 flex gap-3 items-center">
          {p.poster_url && (
            <img src={p.poster_url} alt="" className="w-16 h-16 object-cover rounded" />
          )}
          <div className="flex-1">
            <p className="font-semibold">{p.title}</p>
            <p className="text-sm text-gray-600">
              {p.organizations?.name} · {new Date(p.start_at).toLocaleDateString()}
            </p>
          </div>
          <button onClick={() => remove(p)} className="text-sm text-red-600 underline">
            Delete
          </button>
        </div>
      ))}
    </main>
  );
}