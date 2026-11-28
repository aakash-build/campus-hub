'use client';

import { useEffect, useState } from 'react';
import imageCompression from 'browser-image-compression';
import { supabase } from '@/lib/supabase';

export default function CreatePost() {
  const [user, setUser] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [orgId, setOrgId] = useState('');
  const [form, setForm] = useState({
    title: '', description: '', category: 'Tech',
    venue: '', start_at: '', end_at: '', reg_link: '',
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      setUser(auth.user);
      if (!auth.user) return;

      const { data } = await supabase
        .from('org_members')
        .select('organizations(id, name)')
        .eq('user_id', auth.user.id);

      const list = (data || []).map((m) => m.organizations).filter(Boolean);
      setOrgs(list);
      if (list[0]) setOrgId(list[0].id);
    }
    load();
  }, []);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function pickFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      setMsg('Only JPG, PNG or WebP images are allowed');
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setMsg('');
  }

  async function submit(e) {
    e.preventDefault();
    if (!file) return setMsg('Please choose a poster');
    if (new Date(form.end_at) <= new Date(form.start_at)) {
      return setMsg('End time must be after start time');
    }

    setBusy(true);
    setMsg('');
    try {
      const small = await imageCompression(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1200,
        useWebWorker: true,
        fileType: 'image/webp',
      });

      const path = `${orgId}/${crypto.randomUUID()}.webp`;
      const { error: upErr } = await supabase.storage
        .from('posters')
        .upload(path, small, { contentType: 'image/webp' });
      if (upErr) throw upErr;

      const { data } = supabase.storage.from('posters').getPublicUrl(path);

      const { error } = await supabase.from('posts').insert({
        org_id: orgId,
        title: form.title,
        description: form.description,
        category: form.category,
        venue: form.venue,
        reg_link: form.reg_link || null,
        start_at: new Date(form.start_at).toISOString(),
        end_at: new Date(form.end_at).toISOString(),
        poster_path: path,
        poster_url: data.publicUrl,
      });
      if (error) throw error;

      setMsg('Posted successfully!');
      setFile(null);
      setPreview(null);
      setForm({ title: '', description: '', category: 'Tech', venue: '', start_at: '', end_at: '', reg_link: '' });
    } catch (err) {
      setMsg('Error: ' + err.message);
    }
    setBusy(false);
  }

  if (!user) return <main className="p-4">Please sign in on the home page first.</main>;
  if (orgs.length === 0) return <main className="p-4">Your account is not linked to any club yet.</main>;

  const input = 'w-full border rounded p-2 mb-3';

  return (
    <main className="max-w-xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Create post</h1>
      <form onSubmit={submit}>
        <select value={orgId} onChange={(e) => setOrgId(e.target.value)} className={input}>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>

        <input name="title" value={form.title} onChange={update} placeholder="Event title" required className={input} />
        <textarea name="description" value={form.description} onChange={update} placeholder="Description" className={input} />

        <select name="category" value={form.category} onChange={update} className={input}>
          {['Tech', 'Cultural', 'Sports', 'Placement', 'Incubation', 'Official'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>

        <input name="venue" value={form.venue} onChange={update} placeholder="Venue" className={input} />

        <label className="text-sm">Starts</label>
        <input type="datetime-local" name="start_at" value={form.start_at} onChange={update} required className={input} />
        <label className="text-sm">Ends</label>
        <input type="datetime-local" name="end_at" value={form.end_at} onChange={update} required className={input} />

        <input name="reg_link" value={form.reg_link} onChange={update} placeholder="Registration link (optional)" className={input} />

        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickFile} className="mb-3" />
        {preview && <img src={preview} alt="Poster preview" className="mb-3 max-h-64 rounded" />}

        <button disabled={busy} className="px-4 py-2 bg-black text-white rounded disabled:opacity-50">
          {busy ? 'Posting...' : 'Post event'}
        </button>
        {msg && <p className="mt-3 text-sm">{msg}</p>}
      </form>
    </main>
  );
}