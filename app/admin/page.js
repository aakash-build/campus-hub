'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function Admin() {
  const [isAdmin, setIsAdmin] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [posts, setPosts] = useState([]);
  const [newOrg, setNewOrg] = useState({ name: '', type: 'club' });
  const [link, setLink] = useState({ email: '', orgId: '' });
  const [msg, setMsg] = useState('');

  async function load() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return setIsAdmin(false);

    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', auth.user.id)
      .single();
    if (prof?.role !== 'admin') return setIsAdmin(false);
    setIsAdmin(true);

    const { data: o } = await supabase.from('organizations').select('*').order('created_at');
    setOrgs(o || []);

    const { data: p } = await supabase
      .from('posts')
      .select('*, organizations(name)')
      .order('start_at', { ascending: false });
    setPosts(p || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createOrg(e) {
    e.preventDefault();
    const { error } = await supabase
      .from('organizations')
      .insert({ name: newOrg.name, type: newOrg.type, approved: true });
    setMsg(error ? 'Error: ' + error.message : 'Club created');
    setNewOrg({ name: '', type: 'club' });
    load();
  }

  async function toggleApprove(org) {
    await supabase.from('organizations').update({ approved: !org.approved }).eq('id', org.id);
    load();
  }

  async function linkUser(e) {
    e.preventDefault();
    const { data: prof } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', link.email.trim().toLowerCase())
      .maybeSingle();
    if (!prof) return setMsg('No user with that email. Ask them to sign in once first.');

    const { error } = await supabase
      .from('org_members')
      .insert({ user_id: prof.id, org_id: link.orgId });
    setMsg(error ? 'Error: ' + error.message : 'User linked to club');
  }

  async function togglePin(post) {
    await supabase.from('posts').update({ pinned: !post.pinned }).eq('id', post.id);
    load();
  }

  async function removePost(post) {
    if (!confirm(`Delete "${post.title}"?`)) return;
    await supabase.from('posts').delete().eq('id', post.id);
    if (post.poster_path) {
      await supabase.storage.from('posters').remove([post.poster_path]);
    }
    load();
  }

  if (isAdmin === null) return <main className="p-4">Loading...</main>;
  if (!isAdmin) return <main className="p-4">Admins only.</main>;

  const input = 'border rounded p-2 mr-2 mb-2';

  return (
    <main className="max-w-2xl mx-auto p-4">
      <div className="flex justify-between mb-4">
        <h1 className="text-2xl font-bold">Admin</h1>
        <Link href="/admin" className="underline">Admin</Link>
        <Link href="/" className="underline text-sm">Home</Link>
      </div>
      {msg && <p className="text-sm mb-3">{msg}</p>}

      <h2 className="font-semibold mt-4 mb-2">Create club</h2>
      <form onSubmit={createOrg}>
        <input value={newOrg.name} onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })}
          placeholder="Club name" required className={input} />
        <select value={newOrg.type} onChange={(e) => setNewOrg({ ...newOrg, type: e.target.value })} className={input}>
          {['club', 'tnp', 'klic', 'admin'].map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className="px-3 py-2 bg-black text-white rounded">Create</button>
      </form>

      <h2 className="font-semibold mt-6 mb-2">Link a user to a club</h2>
      <form onSubmit={linkUser}>
        <input value={link.email} onChange={(e) => setLink({ ...link, email: e.target.value })}
          placeholder="User email" required className={input} />
        <select value={link.orgId} onChange={(e) => setLink({ ...link, orgId: e.target.value })}
          required className={input}>
          <option value="">Choose club</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <button className="px-3 py-2 bg-black text-white rounded">Link</button>
      </form>

      <h2 className="font-semibold mt-6 mb-2">Clubs</h2>
      {orgs.map((o) => (
        <div key={o.id} className="border rounded p-2 mb-2 flex justify-between items-center">
          <span>{o.name} <span className="text-xs text-gray-500">({o.type})</span></span>
          <button onClick={() => toggleApprove(o)} className="text-sm underline">
            {o.approved ? 'Approved ✓ (click to unapprove)' : 'Approve'}
          </button>
        </div>
      ))}

      <h2 className="font-semibold mt-6 mb-2">All posts</h2>
      {posts.map((p) => (
        <div key={p.id} className="border rounded p-2 mb-2 flex justify-between items-center">
          <span>{p.pinned && '📌 '}{p.title} <span className="text-xs text-gray-500">· {p.organizations?.name}</span></span>
          <span className="text-sm">
            <button onClick={() => togglePin(p)} className="underline mr-3">{p.pinned ? 'Unpin' : 'Pin'}</button>
            <button onClick={() => removePost(p)} className="underline text-red-600">Delete</button>
          </span>
        </div>
      ))}
    </main>
  );
}