'use client';

import React, { useEffect, useState } from 'react';
import CustomPushComposer from '@/components/admin/CustomPushComposer';
import {
  SchoolStore,
  StoredAboutContent,
  StoredCampusPost,
  StoredCircular,
  StoredCurriculumContent,
  StoredFeesPageContent,
  StoredGalleryItem,
  StoredNewsItem,
  StoredQuickLink,
  StoredTopper,
} from '@/lib/store/schoolData';

type CMSTab =
  | 'campus'
  | 'news'
  | 'circulars'
  | 'gallery'
  | 'push'
  | 'toppers'
  | 'about'
  | 'curriculum'
  | 'fees'
  | 'links';

export default function AdminCMSPage() {
  const [activeRole, setActiveRole] = useState<string>('superadmin');
  const [activeTab, setActiveTab] = useState<CMSTab>('campus');
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [newsList, setNewsList] = useState<StoredNewsItem[]>([]);
  const [circularsList, setCircularsList] = useState<StoredCircular[]>([]);
  const [campusList, setCampusList] = useState<StoredCampusPost[]>([]);
  const [galleryList, setGalleryList] = useState<StoredGalleryItem[]>([]);
  const [toppersList, setToppersList] = useState<StoredTopper[]>([]);
  const [aboutForm, setAboutForm] = useState<StoredAboutContent>(() => SchoolStore.getAboutContent());
  const [curriculumForm, setCurriculumForm] = useState<StoredCurriculumContent>(() =>
    SchoolStore.getCurriculumContent()
  );
  const [academicLinksForm, setAcademicLinksForm] = useState<StoredQuickLink[]>(() =>
    SchoolStore.getAcademicLinks()
  );
  const [downloadsForm, setDownloadsForm] = useState<StoredQuickLink[]>(() =>
    SchoolStore.getDownloads()
  );
  const [feesForm, setFeesForm] = useState<StoredFeesPageContent>(() =>
    SchoolStore.getFeesContent()
  );

  // Forms
  const [newNews, setNewNews] = useState({ category: 'ADMISSIONS', title: '', summary: '' });
  const [newCircular, setNewCircular] = useState({ title: '', isNew: true });
  const [newCampus, setNewCampus] = useState({
    title: '',
    category: 'Campus Life',
    description: '',
    photoUrlInput: '',
    photos: [] as string[],
  });
  const [uploadingCampusPhotos, setUploadingCampusPhotos] = useState(0);
  const [publishingCampus, setPublishingCampus] = useState(false);
  const [editingCampusId, setEditingCampusId] = useState<string | null>(null);
  const [newGallery, setNewGallery] = useState<{
    title: string;
    category: StoredGalleryItem['category'];
    image: string;
    caption: string;
  }>({
    title: '',
    category: 'campus',
    image: '',
    caption: '',
  });
  const [newTopper, setNewTopper] = useState({
    name: '',
    standard: 'Class X (CBSE)',
    score: '',
    badge: 'School Topper',
    photoUrl: '',
  });

  const syncAll = () => {
    setActiveRole(SchoolStore.getActiveAdminSession().role);
    setNewsList(SchoolStore.getNews());
    setCircularsList(SchoolStore.getCirculars());
    setCampusList(SchoolStore.getCampusPosts());
    setGalleryList(SchoolStore.getGallery());
    setToppersList(SchoolStore.getToppers());
    setAboutForm(SchoolStore.getAboutContent());
    setCurriculumForm(SchoolStore.getCurriculumContent());
  };

  useEffect(() => {
    syncAll();
    fetch(`/api/cms/feed?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          if (Array.isArray(data.news) && data.news.length > 0) SchoolStore.hydrateNews(data.news);
          if (Array.isArray(data.circulars) && data.circulars.length > 0)
            SchoolStore.hydrateCirculars(data.circulars);
          if (Array.isArray(data.campusPosts) && data.campusPosts.length > 0)
            SchoolStore.hydrateCampusPosts(data.campusPosts);
          if (Array.isArray(data.gallery) && data.gallery.length > 0)
            SchoolStore.hydrateGallery(data.gallery);
          syncAll();
        }
      })
      .catch(() => {});
    const events = [
      'mcs_store_mcs_news',
      'mcs_store_mcs_circulars',
      'mcs_store_mcs_campus_posts',
      'mcs_store_mcs_gallery',
      'mcs_store_mcs_toppers',
      'mcs_store_mcs_about_content',
      'mcs_store_mcs_curriculum_content',
    ];
    events.forEach((ev) => window.addEventListener(ev, syncAll));
    return () => events.forEach((ev) => window.removeEventListener(ev, syncAll));
  }, []);

  const showNotification = (msg: string) => {
    setSaveSuccess(msg);
    setTimeout(() => setSaveSuccess(null), 3500);
  };

  const handleImageFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveError(null);
    const reader = new FileReader();
    reader.onerror = () => setSaveError(`Could not read "${file.name}". Please use JPG or PNG.`);
    reader.onload = (ev) => {
      const rawUrl = ev.target?.result;
      if (typeof rawUrl !== 'string') return;
      const img = new Image();
      img.onerror = () => setSaveError(`Unsupported image "${file.name}".`);
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onLoaded(canvas.toDataURL('image/jpeg', 0.75));
        } else {
          onLoaded(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAddNews = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNews.title.trim()) return;
    SchoolStore.addNews({
      id: Date.now().toString(),
      category: newNews.category,
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      title: newNews.title.trim(),
      summary: newNews.summary.trim() || 'Official notice from Public School.',
    });
    setNewNews({ category: 'ADMISSIONS', title: '', summary: '' });
    showNotification('News announcement published live.');
    syncAll();
  };

  const handleAddCircular = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircular.title.trim()) return;
    SchoolStore.addCircular({
      id: Date.now().toString(),
      title: newCircular.title.trim(),
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      isNew: newCircular.isNew,
    });
    setNewCircular({ title: '', isNew: true });
    showNotification('Official circular published & notification dispatched to student app.');
    syncAll();
  };

  const handleCampusPhotosSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (files.length === 0) return;
    setSaveError(null);
    setUploadingCampusPhotos((n) => n + files.length);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onerror = () => {
        setSaveError(`Could not read photo file "${file.name}". Please use JPG or PNG.`);
        setUploadingCampusPhotos((n) => Math.max(0, n - 1));
      };
      reader.onload = (ev) => {
        const rawUrl = ev.target?.result;
        if (typeof rawUrl !== 'string') {
          setSaveError(`Invalid image format for "${file.name}".`);
          setUploadingCampusPhotos((n) => Math.max(0, n - 1));
          return;
        }
        const img = new Image();
        img.onerror = () => {
          setSaveError(`Unsupported image "${file.name}". Please upload JPG, PNG, or WebP.`);
          setUploadingCampusPhotos((n) => Math.max(0, n - 1));
        };
        img.onload = () => {
          try {
            const maxDim = 800;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const compressed = canvas.toDataURL('image/jpeg', 0.72);
              setNewCampus((prev) => ({
                ...prev,
                photos: [...prev.photos, compressed].slice(0, 6),
              }));
            }
          } finally {
            setUploadingCampusPhotos((n) => Math.max(0, n - 1));
          }
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddCampusPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampus.title.trim() || uploadingCampusPhotos > 0 || publishingCampus) return;
    setSaveError(null);
    setPublishingCampus(true);
    const pendingUrl = newCampus.photoUrlInput.trim();
    const finalPhotos = [...newCampus.photos, ...(pendingUrl ? [pendingUrl] : [])].slice(0, 6);
    const existingPost = editingCampusId
      ? campusList.find((p) => p.id === editingCampusId)
      : null;

    const payload: StoredCampusPost = {
      id: editingCampusId || `cmp-${Date.now()}`,
      title: newCampus.title.trim(),
      category: newCampus.category,
      description:
        newCampus.description.trim() || 'Campus update from Public School.',
      photos: finalPhotos,
      date:
        existingPost?.date ||
        new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      createdAt: existingPost?.createdAt || new Date().toISOString(),
    };

    const result = await SchoolStore.addCampusPostRemote(payload);
    setPublishingCampus(false);

    if (!result.ok) {
      setSaveError(result.error || 'Failed to save to live server. Please re-login and try again.');
      syncAll();
      return;
    }

    setEditingCampusId(null);
    setNewCampus({
      title: '',
      category: 'Campus Life',
      description: '',
      photoUrlInput: '',
      photos: [],
    });
    showNotification(
      `School Campus ${existingPost ? 'updated' : 'published'} (${finalPhotos.length} photo(s) saved on server) & pushed to Student Android App.`
    );
    syncAll();
  };

  const handleAddGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGallery.title.trim() || !newGallery.image.trim()) return;
    setSaveError(null);
    const res = await SchoolStore.addGalleryItemRemote({
      id: `gal-${Date.now()}`,
      title: newGallery.title.trim(),
      category: newGallery.category,
      image: newGallery.image.trim(),
      caption: newGallery.caption.trim(),
    });
    if (!res.ok) {
      setSaveError(res.error || 'Failed to save gallery photo to live server.');
      syncAll();
      return;
    }
    setNewGallery({ title: '', category: 'campus', image: '', caption: '' });
    showNotification('Campus photo saved live to Website /gallery & Android App Gallery.');
    syncAll();
  };

  const handleAddTopper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopper.name.trim() || !newTopper.score.trim()) return;
    SchoolStore.addTopper({
      id: `top-${Date.now()}`,
      name: newTopper.name.trim(),
      standard: newTopper.standard,
      score: newTopper.score.includes('%') ? newTopper.score.trim() : `${newTopper.score.trim()}%`,
      badge: newTopper.badge,
      photoUrl: newTopper.photoUrl.trim() || undefined,
    });
    setNewTopper({
      name: '',
      standard: 'Class X (CBSE)',
      score: '',
      badge: 'School Topper',
      photoUrl: '',
    });
    showNotification('Board Topper added live to homepage honour roll.');
    syncAll();
  };

  const handleSaveAbout = (e: React.FormEvent) => {
    e.preventDefault();
    SchoolStore.saveAboutContent(aboutForm);
    showNotification('/about page content saved and published live.');
  };

  const handleSaveCurriculum = (e: React.FormEvent) => {
    e.preventDefault();
    SchoolStore.saveCurriculumContent(curriculumForm);
    showNotification('/curriculum page content saved and published live.');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
      {/* Header & Tabs */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
              Website Content Management (CMS)
            </h1>
            <p className="text-xs text-[#6E6E73] mt-0.5">
              Publish live updates to News, Circulars, Gallery Photos, Board Toppers, About Us, and Curriculum.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F5F5F7] rounded-2xl overflow-x-auto no-scrollbar">
          {[
            { id: 'campus', label: `School Campus (${campusList.length})`, appOnly: true },
            { id: 'news', label: `Notice Board / News (${newsList.length})`, appOnly: true },
            { id: 'circulars', label: `Circulars (${circularsList.length})`, appOnly: true },
            { id: 'gallery', label: `Gallery (${galleryList.length})`, appOnly: true },
            { id: 'push', label: 'Push Notification', appOnly: true },
            { id: 'toppers', label: `Toppers (${toppersList.length})`, appOnly: false },
            { id: 'about', label: 'Edit /about', appOnly: false },
            { id: 'curriculum', label: 'Edit /curriculum', appOnly: false },
            { id: 'fees', label: 'Edit /fees', appOnly: false },
            { id: 'links', label: 'Links & Downloads', appOnly: false },
          ]
            .filter((tab) => activeRole !== 'app_admin' || tab.appOnly)
            .map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as CMSTab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-[#1D1D1F] shadow-2xs'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold">
          ✓ {saveSuccess}
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 text-xs font-semibold">
          ✗ {saveError}
        </div>
      )}

      {/* 0. SCHOOL CAMPUS FEED TAB (Synced to Student Android App + Push Notifications) */}
      {activeTab === 'campus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
            <div className="space-y-1">
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0071E3] text-[10px] font-semibold">
                📱 Student App &bull; Push Notification Enabled
              </span>
              <h2 className="text-base font-semibold text-[#1D1D1F]">
                Post School Campus Update
              </h2>
              <p className="text-[11px] text-[#6E6E73]">
                Students see this in the &ldquo;School Campus&rdquo; feed and receive a push alert even when the app is closed.
              </p>
            </div>

            <form onSubmit={handleAddCampusPost} className="space-y-3 text-xs">
              <select
                value={newCampus.category}
                onChange={(e) => setNewCampus({ ...newCampus, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              >
                <option value="Campus Life">Campus Life</option>
                <option value="Sports & Athletics">Sports &amp; Athletics</option>
                <option value="Celebration">Celebration &amp; Events</option>
                <option value="Academic Highlight">Academic Highlight</option>
                <option value="Notice">Important Update</option>
              </select>

              <input
                type="text"
                required
                placeholder="Headline (e.g. Annual Science Exhibition 2026)"
                value={newCampus.title}
                onChange={(e) => setNewCampus({ ...newCampus, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />

              <textarea
                rows={4}
                required
                placeholder="Describe what's happening in school..."
                value={newCampus.description}
                onChange={(e) => setNewCampus({ ...newCampus, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />

              <div className="p-3.5 rounded-2xl bg-[#F5F5F7] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block font-semibold text-[#1D1D1F]">
                    Campus Photos (Optional, up to 6)
                  </label>
                  <span className="text-[10px] font-semibold text-[#0071E3]">
                    {uploadingCampusPhotos > 0
                      ? 'Preparing photo...'
                      : newCampus.photos.length > 0
                      ? `${newCampus.photos.length} photo(s) attached`
                      : ''}
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleCampusPhotosSelect}
                  className="block w-full text-[11px] text-[#6E6E73] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-white file:text-[#1D1D1F] file:font-semibold"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Or paste photo URL (https://... or /images/...)"
                    value={newCampus.photoUrlInput}
                    onChange={(e) => setNewCampus({ ...newCampus, photoUrlInput: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-black/10 bg-white text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const url = newCampus.photoUrlInput.trim();
                      if (!url) return;
                      setNewCampus((prev) => ({
                        ...prev,
                        photoUrlInput: '',
                        photos: [...prev.photos, url].slice(0, 6),
                      }));
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-black/10 font-semibold"
                  >
                    Add
                  </button>
                </div>

                {newCampus.photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {newCampus.photos.map((src, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-black/10 bg-white">
                        <img src={src} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setNewCampus((prev) => ({
                              ...prev,
                              photos: prev.photos.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white text-[10px] font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={uploadingCampusPhotos > 0 || publishingCampus}
                  className="flex-1 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white font-semibold"
                >
                  {uploadingCampusPhotos > 0
                    ? 'Compressing Photo(s)...'
                    : publishingCampus
                    ? 'Uploading to Server...'
                    : editingCampusId
                    ? 'Save Updated Campus Post →'
                    : 'Publish to School Campus + Notify App →'}
                </button>
                {editingCampusId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCampusId(null);
                      setNewCampus({
                        title: '',
                        category: 'Campus Life',
                        description: '',
                        photoUrlInput: '',
                        photos: [],
                      });
                    }}
                    className="px-4 py-2.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-black/[0.06] space-y-3">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Published School Campus Updates</h2>
            {campusList.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#F5F5F7] text-center text-xs text-[#6E6E73]">
                No campus updates posted yet. Add your first school activity or photo update on the left.
              </div>
            ) : (
              <div className="space-y-3">
                {campusList.map((post) => (
                  <div key={post.id} className="p-4 rounded-2xl bg-[#F5F5F7]/70 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-semibold text-[#0071E3] uppercase">
                          {post.category} &bull; {post.date} &bull; {post.photos?.length || 0} photo(s)
                        </span>
                        <p className="text-sm font-semibold text-[#1D1D1F] mt-0.5">{post.title}</p>
                        <p className="text-xs text-[#6E6E73] mt-1 leading-relaxed">{post.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCampusId(post.id);
                            setNewCampus({
                              title: post.title,
                              category: post.category,
                              description: post.description,
                              photoUrlInput: '',
                              photos: post.photos || [],
                            });
                            setSaveError(null);
                          }}
                          className="text-[#0071E3] text-xs font-semibold px-2 py-1 rounded-lg bg-white border border-black/10"
                        >
                          Edit / Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            SchoolStore.deleteCampusPost(post.id);
                            syncAll();
                          }}
                          className="text-rose-600 text-xs font-bold p-1"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    {post.photos && post.photos.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {post.photos.map((photo, idx) => (
                          <img
                            key={idx}
                            src={photo}
                            alt={post.title}
                            className="w-full h-20 object-cover rounded-xl border border-black/10"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'push' && <CustomPushComposer />}

      {/* 1. GALLERY TAB (With Image URL + Device Upload + Preview) */}
      {activeTab === 'gallery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Add Campus Photo / Moment</h2>
            <form onSubmit={handleAddGallery} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Moment Caption / Title *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter photo title"
                  value={newGallery.title}
                  onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Category</label>
                <select
                  value={newGallery.category}
                  onChange={(e) =>
                    setNewGallery({
                      ...newGallery,
                      category: e.target.value as StoredGalleryItem['category'],
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] outline-none"
                >
                  <option value="campus">Campus</option>
                  <option value="academics">Academics</option>
                  <option value="sports">Sports</option>
                  <option value="cultural">Cultural</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-[#6E6E73]">Image URL *</label>
                  <label className="cursor-pointer text-[11px] font-semibold text-[#0071E3] hover:underline">
                    Upload Image File
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleImageFileSelect(e, (url) => setNewGallery({ ...newGallery, image: url }))
                      }
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  required
                  placeholder="https://... or /images/campus.jpg"
                  value={newGallery.image}
                  onChange={(e) => setNewGallery({ ...newGallery, image: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none font-mono"
                />
              </div>

              {newGallery.image && (
                <div className="rounded-2xl overflow-hidden border border-black/[0.08] bg-[#F5F5F7]">
                  <img
                    src={newGallery.image}
                    alt="Gallery preview"
                    className="w-full h-36 object-cover"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Short Caption (Optional)</label>
                <input
                  type="text"
                  placeholder="Optional description"
                  value={newGallery.caption}
                  onChange={(e) => setNewGallery({ ...newGallery, caption: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-xs shadow-2xs"
              >
                Save to Gallery &rarr;
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Live Gallery Photos ({galleryList.length})
            </h2>
            {galleryList.length === 0 ? (
              <p className="text-xs text-[#6E6E73] py-6">No gallery images added yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {galleryList.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl overflow-hidden border border-black/[0.08] bg-[#F5F5F7]/40"
                  >
                    <img src={item.image} alt={item.title} className="w-full h-36 object-cover" />
                    <div className="p-3 bg-white flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase text-[#0071E3]">
                          {item.category}
                        </span>
                        <p className="text-xs font-semibold text-[#1D1D1F]">{item.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          SchoolStore.deleteGalleryItem(item.id);
                          syncAll();
                          showNotification('Photo removed from gallery.');
                        }}
                        className="text-rose-600 text-xs font-semibold px-2 py-0.5 rounded-full hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. BOARD TOPPERS TAB (With Student Photo URL + Device Upload + Preview) */}
      {activeTab === 'toppers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Add Board Topper</h2>
            <form onSubmit={handleAddTopper} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter student name"
                  value={newTopper.name}
                  onChange={(e) => setNewTopper({ ...newTopper, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Standard / Class</label>
                  <select
                    value={newTopper.standard}
                    onChange={(e) => setNewTopper({ ...newTopper, standard: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] outline-none"
                  >
                    <option value="Class X (CBSE)">Class X (CBSE)</option>
                    <option value="Class XII Science">Class XII Science</option>
                    <option value="Class XII Commerce">Class XII Commerce</option>
                    <option value="Class XII Arts">Class XII Arts</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Score % *</label>
                  <input
                    type="text"
                    required
                    placeholder="98.4%"
                    value={newTopper.score}
                    onChange={(e) => setNewTopper({ ...newTopper, score: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Distinction Badge</label>
                <select
                  value={newTopper.badge}
                  onChange={(e) => setNewTopper({ ...newTopper, badge: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] outline-none"
                >
                  <option value="School Topper">School Topper</option>
                  <option value="Stream Topper">Stream Topper</option>
                  <option value="Merit List">Merit List</option>
                  <option value="Distinction">Distinction</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-[#6E6E73]">Student Photo URL</label>
                  <label className="cursor-pointer text-[11px] font-semibold text-[#0071E3] hover:underline">
                    Upload Student Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleImageFileSelect(e, (url) => setNewTopper({ ...newTopper, photoUrl: url }))
                      }
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="https://... or /images/topper.jpg"
                  value={newTopper.photoUrl}
                  onChange={(e) => setNewTopper({ ...newTopper, photoUrl: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] focus:bg-white outline-none font-mono"
                />
              </div>

              {newTopper.photoUrl && (
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F5F5F7]">
                  <img
                    src={newTopper.photoUrl}
                    alt="Topper preview"
                    className="w-14 h-14 rounded-full object-cover border border-black/10"
                  />
                  <span className="text-[11px] text-[#6E6E73]">Photo preview ready</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-xs shadow-2xs"
              >
                Add Topper &rarr;
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Published Toppers ({toppersList.length})
            </h2>
            {toppersList.length === 0 ? (
              <p className="text-xs text-[#6E6E73] py-6">
                No toppers published yet. Add real board toppers on the left to show them on the homepage.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {toppersList.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-2xl bg-[#F5F5F7]/70 border border-black/[0.06] flex items-center gap-3 relative"
                  >
                    {t.photoUrl ? (
                      <img
                        src={t.photoUrl}
                        alt={t.name}
                        className="w-14 h-14 rounded-full object-cover border border-black/10 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#1D1D1F] text-white flex items-center justify-center font-semibold text-lg shrink-0">
                        {t.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-semibold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        {t.badge}
                      </span>
                      <p className="font-semibold text-xs text-[#1D1D1F] mt-1 truncate">{t.name}</p>
                      <p className="text-[11px] text-[#6E6E73]">{t.standard}</p>
                      <p className="text-sm font-bold text-[#0071E3] mt-0.5">{t.score}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        SchoolStore.deleteTopper(t.id);
                        syncAll();
                      }}
                      className="text-rose-600 text-xs font-semibold px-2 py-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. EDIT /about PAGE TAB */}
      {activeTab === 'about' && (
        <form onSubmit={handleSaveAbout} className="bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-6 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F]">Edit Public /about Page</h2>
              <p className="text-xs text-[#6E6E73]">Changes go live immediately on /about.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  SchoolStore.resetAboutContent();
                  syncAll();
                  showNotification('About page reset to defaults.');
                }}
                className="px-4 py-2 rounded-full bg-[#F5F5F7] text-[#6E6E73] font-semibold"
              >
                Reset
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0071E3] text-white font-semibold"
              >
                Save /about Live
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Badge</label>
              <input
                value={aboutForm.heroBadge}
                onChange={(e) => setAboutForm({ ...aboutForm, heroBadge: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Title</label>
              <input
                value={aboutForm.heroTitle}
                onChange={(e) => setAboutForm({ ...aboutForm, heroTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={aboutForm.heroSubtitle}
                onChange={(e) => setAboutForm({ ...aboutForm, heroSubtitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
          </div>

          {/* Mission / Vision / Values */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2">
              <p className="font-semibold text-[#1D1D1F]">Mission Card</p>
              <input
                value={aboutForm.missionTitle}
                onChange={(e) => setAboutForm({ ...aboutForm, missionTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
              <textarea
                rows={3}
                value={aboutForm.missionText}
                onChange={(e) => setAboutForm({ ...aboutForm, missionText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
            </div>
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2">
              <p className="font-semibold text-[#1D1D1F]">Vision Card</p>
              <input
                value={aboutForm.visionTitle}
                onChange={(e) => setAboutForm({ ...aboutForm, visionTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
              <textarea
                rows={3}
                value={aboutForm.visionText}
                onChange={(e) => setAboutForm({ ...aboutForm, visionText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
            </div>
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2">
              <p className="font-semibold text-[#1D1D1F]">Values Card</p>
              <input
                value={aboutForm.valuesTitle}
                onChange={(e) => setAboutForm({ ...aboutForm, valuesTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
              <textarea
                rows={3}
                value={aboutForm.valuesText}
                onChange={(e) => setAboutForm({ ...aboutForm, valuesText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white"
              />
            </div>
          </div>

          {/* Leadership */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1D1F]">Leadership Messages</h3>
              <button
                type="button"
                onClick={() =>
                  setAboutForm({
                    ...aboutForm,
                    leadership: [
                      ...aboutForm.leadership,
                      { name: 'Leader Name', role: 'Role', creds: 'Credentials', message: 'Message' },
                    ],
                  })
                }
                className="text-xs font-semibold text-[#0071E3]"
              >
                + Add Leader
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aboutForm.leadership.map((ldr, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2 relative">
                  <button
                    type="button"
                    onClick={() =>
                      setAboutForm({
                        ...aboutForm,
                        leadership: aboutForm.leadership.filter((_, i) => i !== idx),
                      })
                    }
                    className="absolute top-3 right-3 text-rose-600 font-bold"
                  >
                    ✕
                  </button>
                  <input
                    value={ldr.name}
                    onChange={(e) => {
                      const next = [...aboutForm.leadership];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setAboutForm({ ...aboutForm, leadership: next });
                    }}
                    placeholder="Name"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 font-semibold"
                  />
                  <input
                    value={ldr.role}
                    onChange={(e) => {
                      const next = [...aboutForm.leadership];
                      next[idx] = { ...next[idx], role: e.target.value };
                      setAboutForm({ ...aboutForm, leadership: next });
                    }}
                    placeholder="Role"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                  />
                  <input
                    value={ldr.creds}
                    onChange={(e) => {
                      const next = [...aboutForm.leadership];
                      next[idx] = { ...next[idx], creds: e.target.value };
                      setAboutForm({ ...aboutForm, leadership: next });
                    }}
                    placeholder="Credentials"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                  />
                  <textarea
                    rows={2}
                    value={ldr.message}
                    onChange={(e) => {
                      const next = [...aboutForm.leadership];
                      next[idx] = { ...next[idx], message: e.target.value };
                      setAboutForm({ ...aboutForm, leadership: next });
                    }}
                    placeholder="Message"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Teaching Faculty (Class-Wise with Photo URL & Experience) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#1D1D1F]">
                  Teachers Directory (Class-Wise on /about)
                </h3>
                <p className="text-[11px] text-[#6E6E73]">
                  Add faculty details, photo URL (or upload), teaching experience, and classes taught.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAboutForm({
                    ...aboutForm,
                    teachers: [
                      ...(aboutForm.teachers || []),
                      {
                        id: `tch-${Date.now()}`,
                        name: '',
                        photoUrl: '',
                        designation: '',
                        experience: '',
                        classesTaught: '',
                      },
                    ],
                  })
                }
                className="px-3.5 py-1.5 rounded-full bg-sky-50 text-[#0071E3] text-xs font-semibold"
              >
                + Add Teacher
              </button>
            </div>

            {(aboutForm.teachers || []).length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#F5F5F7] text-xs text-[#6E6E73]">
                No teachers added yet. Click &quot;+ Add Teacher&quot; to publish faculty profiles on /about.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(aboutForm.teachers || []).map((t, idx) => (
                  <div key={t.id || idx} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2.5 relative">
                    <button
                      type="button"
                      onClick={() =>
                        setAboutForm({
                          ...aboutForm,
                          teachers: (aboutForm.teachers || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-3 right-3 text-rose-600 font-bold"
                    >
                      ✕
                    </button>

                    <div className="flex items-center gap-3 pr-6">
                      {t.photoUrl ? (
                        <img
                          src={t.photoUrl}
                          alt={t.name || 'Teacher'}
                          className="w-12 h-12 rounded-full object-cover border border-black/10 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#1D1D1F] text-white flex items-center justify-center font-semibold shrink-0">
                          {(t.name || 'T').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1">
                        <label className="block text-[10px] font-semibold text-[#6E6E73]">Teacher Full Name *</label>
                        <input
                          required
                          placeholder="Enter teacher name"
                          value={t.name}
                          onChange={(e) => {
                            const next = [...(aboutForm.teachers || [])];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setAboutForm({ ...aboutForm, teachers: next });
                          }}
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/10 font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-[#6E6E73]">Subject / Designation</label>
                        <input
                          placeholder="e.g. PGT Mathematics"
                          value={t.designation || ''}
                          onChange={(e) => {
                            const next = [...(aboutForm.teachers || [])];
                            next[idx] = { ...next[idx], designation: e.target.value };
                            setAboutForm({ ...aboutForm, teachers: next });
                          }}
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/10"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#6E6E73]">Teaching Experience *</label>
                        <input
                          required
                          placeholder="e.g. 8 Years"
                          value={t.experience}
                          onChange={(e) => {
                            const next = [...(aboutForm.teachers || [])];
                            next[idx] = { ...next[idx], experience: e.target.value };
                            setAboutForm({ ...aboutForm, teachers: next });
                          }}
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/10"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E6E73]">Classes Taught (Class-Wise) *</label>
                      <input
                        required
                        placeholder="e.g. Class 6 to Class 10 (Mathematics & Science)"
                        value={t.classesTaught}
                        onChange={(e) => {
                          const next = [...(aboutForm.teachers || [])];
                          next[idx] = { ...next[idx], classesTaught: e.target.value };
                          setAboutForm({ ...aboutForm, teachers: next });
                        }}
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/10"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-semibold text-[#6E6E73]">Photo URL</label>
                        <label className="cursor-pointer text-[10px] font-semibold text-[#0071E3] hover:underline">
                          Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              handleImageFileSelect(e, (url) => {
                                const next = [...(aboutForm.teachers || [])];
                                next[idx] = { ...next[idx], photoUrl: url };
                                setAboutForm({ ...aboutForm, teachers: next });
                              })
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                      <input
                        placeholder="https://... or /images/teacher.jpg"
                        value={t.photoUrl || ''}
                        onChange={(e) => {
                          const next = [...(aboutForm.teachers || [])];
                          next[idx] = { ...next[idx], photoUrl: e.target.value };
                          setAboutForm({ ...aboutForm, teachers: next });
                        }}
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/10 font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Facilities */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1D1F]">Campus Facilities</h3>
              <button
                type="button"
                onClick={() =>
                  setAboutForm({
                    ...aboutForm,
                    facilities: [...aboutForm.facilities, { title: 'New Facility', desc: 'Description' }],
                  })
                }
                className="text-xs font-semibold text-[#0071E3]"
              >
                + Add Facility
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {aboutForm.facilities.map((fac, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-2 relative">
                  <button
                    type="button"
                    onClick={() =>
                      setAboutForm({
                        ...aboutForm,
                        facilities: aboutForm.facilities.filter((_, i) => i !== idx),
                      })
                    }
                    className="absolute top-3 right-3 text-rose-600 font-bold"
                  >
                    ✕
                  </button>
                  <input
                    value={fac.title}
                    onChange={(e) => {
                      const next = [...aboutForm.facilities];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setAboutForm({ ...aboutForm, facilities: next });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={fac.desc}
                    onChange={(e) => {
                      const next = [...aboutForm.facilities];
                      next[idx] = { ...next[idx], desc: e.target.value };
                      setAboutForm({ ...aboutForm, facilities: next });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                  />
                </div>
              ))}
            </div>
          </div>
        </form>
      )}

      {/* 4. EDIT /curriculum PAGE TAB */}
      {activeTab === 'curriculum' && (
        <form onSubmit={handleSaveCurriculum} className="bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-6 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1D1D1F]">Edit Public /curriculum Page</h2>
              <p className="text-xs text-[#6E6E73]">Changes go live immediately on /curriculum.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  SchoolStore.resetCurriculumContent();
                  syncAll();
                  showNotification('Curriculum page reset to defaults.');
                }}
                className="px-4 py-2 rounded-full bg-[#F5F5F7] text-[#6E6E73] font-semibold"
              >
                Reset
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0071E3] text-white font-semibold"
              >
                Save /curriculum Live
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Badge</label>
              <input
                value={curriculumForm.heroBadge}
                onChange={(e) => setCurriculumForm({ ...curriculumForm, heroBadge: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Title</label>
              <input
                value={curriculumForm.heroTitle}
                onChange={(e) => setCurriculumForm({ ...curriculumForm, heroTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#6E6E73] mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={curriculumForm.heroSubtitle}
                onChange={(e) => setCurriculumForm({ ...curriculumForm, heroSubtitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1D1F]">Academic Stages</h3>
              <button
                type="button"
                onClick={() =>
                  setCurriculumForm({
                    ...curriculumForm,
                    stages: [
                      ...curriculumForm.stages,
                      { title: 'New Stage', focus: 'Core Focus', subjects: ['Subject 1'] },
                    ],
                  })
                }
                className="text-xs font-semibold text-[#0071E3]"
              >
                + Add Stage
              </button>
            </div>

            {curriculumForm.stages.map((stage, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3 relative">
                <button
                  type="button"
                  onClick={() =>
                    setCurriculumForm({
                      ...curriculumForm,
                      stages: curriculumForm.stages.filter((_, i) => i !== idx),
                    })
                  }
                  className="absolute top-3 right-3 text-rose-600 font-bold"
                >
                  ✕
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-6">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Stage Title</label>
                    <input
                      value={stage.title}
                      onChange={(e) => {
                        const next = [...curriculumForm.stages];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setCurriculumForm({ ...curriculumForm, stages: next });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Pedagogical Focus</label>
                    <input
                      value={stage.focus}
                      onChange={(e) => {
                        const next = [...curriculumForm.stages];
                        next[idx] = { ...next[idx], focus: e.target.value };
                        setCurriculumForm({ ...curriculumForm, stages: next });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                    Subjects &amp; Streams (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={stage.subjects.join('\n')}
                    onChange={(e) => {
                      const next = [...curriculumForm.stages];
                      next[idx] = {
                        ...next[idx],
                        subjects: e.target.value.split('\n').filter((s) => s.trim().length > 0),
                      };
                      setCurriculumForm({ ...curriculumForm, stages: next });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* 5. NEWS TAB */}
      {activeTab === 'news' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-black/[0.06] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Publish News / Notice Board Announcement
            </h2>
            <p className="text-[11px] text-[#6E6E73]">
              📱 Updates homepage Latest News &amp; sends instant Push Notification to Student App Notice Board.
            </p>
            <form onSubmit={handleAddNews} className="space-y-3 text-xs">
              <select
                value={newNews.category}
                onChange={(e) => setNewNews({ ...newNews, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              >
                <option value="ADMISSIONS">ADMISSIONS</option>
                <option value="ACHIEVEMENT">ACHIEVEMENT</option>
                <option value="CAMPUS EVENT">CAMPUS EVENT</option>
                <option value="ACADEMIC">ACADEMIC</option>
              </select>
              <input
                type="text"
                required
                placeholder="Headline / Title"
                value={newNews.title}
                onChange={(e) => setNewNews({ ...newNews, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
              <textarea
                rows={3}
                placeholder="Brief summary..."
                value={newNews.summary}
                onChange={(e) => setNewNews({ ...newNews, summary: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#0071E3] text-white font-semibold"
              >
                Publish News &rarr;
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-black/[0.06] space-y-3">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Active News</h2>
            <div className="space-y-2.5">
              {newsList.map((item) => (
                <div key={item.id} className="p-3.5 rounded-2xl bg-[#F5F5F7]/70 flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold text-[#0071E3] uppercase">
                      {item.category} &bull; {item.date}
                    </span>
                    <p className="text-xs font-semibold text-[#1D1D1F] mt-0.5">{item.title}</p>
                    <p className="text-[11px] text-[#6E6E73] mt-1">{item.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      SchoolStore.deleteNews(item.id);
                      syncAll();
                    }}
                    className="text-rose-600 text-xs font-bold p-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. CIRCULARS TAB */}
      {activeTab === 'circulars' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-black/[0.06] space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Post Official Circular</h2>
            <p className="text-[11px] text-[#6E6E73]">
              📱 Updates Official Circulars &amp; sends instant Push Notification to Student App.
            </p>
            <form onSubmit={handleAddCircular} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Circular title"
                value={newCircular.title}
                onChange={(e) => setNewCircular({ ...newCircular, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
              <label className="flex items-center gap-2 font-medium text-[#1D1D1F]">
                <input
                  type="checkbox"
                  checked={newCircular.isNew}
                  onChange={(e) => setNewCircular({ ...newCircular, isNew: e.target.checked })}
                />
                <span>Display &quot;New!&quot; badge</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#0071E3] text-white font-semibold"
              >
                Post Circular &rarr;
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-black/[0.06] space-y-3">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Active Circulars</h2>
            <div className="space-y-2">
              {circularsList.map((circ) => (
                <div key={circ.id} className="p-3.5 rounded-2xl bg-[#F5F5F7]/70 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {circ.isNew && (
                        <span className="text-[10px] font-semibold text-[#0071E3] bg-sky-100 px-2 py-0.5 rounded-full">
                          New
                        </span>
                      )}
                      <p className="text-xs font-semibold text-[#1D1D1F]">{circ.title}</p>
                    </div>
                    <span className="text-[10px] text-[#6E6E73] mt-0.5 block">Date: {circ.date}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      SchoolStore.deleteCircular(circ.id);
                      syncAll();
                    }}
                    className="text-rose-600 text-xs font-bold p-1"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'links' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Academic Links Editor */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#1D1D1F]">Academic Links</h3>
              <button
                type="button"
                onClick={() =>
                  setAcademicLinksForm([...academicLinksForm, { title: '', url: '/' }])
                }
                className="px-3 py-1.5 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#0071E3]"
              >
                + Add Link
              </button>
            </div>
            <div className="space-y-2.5">
              {academicLinksForm.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Link Title"
                    value={item.title}
                    onChange={(e) => {
                      const next = [...academicLinksForm];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setAcademicLinksForm(next);
                    }}
                    className="sm:col-span-7 px-3 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs"
                  />
                  <input
                    placeholder="https://... or /page"
                    value={item.url}
                    onChange={(e) => {
                      const next = [...academicLinksForm];
                      next[idx] = { ...next[idx], url: e.target.value };
                      setAcademicLinksForm(next);
                    }}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAcademicLinksForm(academicLinksForm.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 text-rose-600 font-bold text-xs p-2"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                SchoolStore.saveAcademicLinks(
                  academicLinksForm.filter((l) => l.title.trim() && l.url.trim())
                );
                showNotification('Academic Links updated & synced to homepage.');
              }}
              className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
            >
              Save Academic Links
            </button>
          </div>

          {/* Downloads Editor */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#1D1D1F]">Downloads</h3>
              <button
                type="button"
                onClick={() =>
                  setDownloadsForm([...downloadsForm, { title: '', url: '/' }])
                }
                className="px-3 py-1.5 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#0071E3]"
              >
                + Add Download
              </button>
            </div>
            <div className="space-y-2.5">
              {downloadsForm.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Download Title"
                    value={item.title}
                    onChange={(e) => {
                      const next = [...downloadsForm];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDownloadsForm(next);
                    }}
                    className="sm:col-span-7 px-3 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs"
                  />
                  <input
                    placeholder="https://... or /page"
                    value={item.url}
                    onChange={(e) => {
                      const next = [...downloadsForm];
                      next[idx] = { ...next[idx], url: e.target.value };
                      setDownloadsForm(next);
                    }}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDownloadsForm(downloadsForm.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 text-rose-600 font-bold text-xs p-2"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                SchoolStore.saveDownloads(
                  downloadsForm.filter((l) => l.title.trim() && l.url.trim())
                );
                showNotification('Downloads list updated & synced to homepage.');
              }}
              className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
            >
              Save Downloads
            </button>
          </div>
        </div>
      )}

      {activeTab === 'fees' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.06] shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-[#1D1D1F]">
                Edit Public Fee Structure (/fees)
              </h3>
              <p className="text-xs text-[#6E6E73]">
                Changes sync live to the public /fees page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                SchoolStore.saveFeesContent(feesForm);
                showNotification('Public /fees schedule saved & synced to Firestore!');
              }}
              className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
            >
              Save /fees Page
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Eyebrow Label</label>
              <input
                value={feesForm.eyebrow}
                onChange={(e) => setFeesForm({ ...feesForm, eyebrow: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Page Title</label>
              <input
                value={feesForm.title}
                onChange={(e) => setFeesForm({ ...feesForm, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#6E6E73] mb-1">Subtitle</label>
              <textarea
                rows={2}
                value={feesForm.subtitle}
                onChange={(e) => setFeesForm({ ...feesForm, subtitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Schedule Header</label>
              <input
                value={feesForm.scheduleTitle}
                onChange={(e) => setFeesForm({ ...feesForm, scheduleTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6E6E73] mb-1">Schedule Note</label>
              <input
                value={feesForm.scheduleNote}
                onChange={(e) => setFeesForm({ ...feesForm, scheduleNote: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#1D1D1F]">Fee Structure Rows</h4>
              <button
                type="button"
                onClick={() =>
                  setFeesForm({
                    ...feesForm,
                    rows: [
                      ...feesForm.rows,
                      {
                        grade: 'New Class Tier',
                        admissionFee: '₹0',
                        tuitionPerQuarter: '₹0',
                        annualComposite: '₹0',
                        includes: '',
                      },
                    ],
                  })
                }
                className="px-3.5 py-1.5 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#0071E3]"
              >
                + Add Class Row
              </button>
            </div>

            {feesForm.rows.map((row, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-[#F5F5F7]/70 border border-black/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs items-center"
              >
                <input
                  placeholder="Academic Stage"
                  value={row.grade}
                  onChange={(e) => {
                    const next = [...feesForm.rows];
                    next[idx] = { ...next[idx], grade: e.target.value };
                    setFeesForm({ ...feesForm, rows: next });
                  }}
                  className="sm:col-span-3 px-3 py-2 rounded-xl border border-black/10 bg-white font-semibold"
                />
                <input
                  placeholder="Admission Fee"
                  value={row.admissionFee}
                  onChange={(e) => {
                    const next = [...feesForm.rows];
                    next[idx] = { ...next[idx], admissionFee: e.target.value };
                    setFeesForm({ ...feesForm, rows: next });
                  }}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-black/10 bg-white"
                />
                <input
                  placeholder="Tuition / Quarter"
                  value={row.tuitionPerQuarter}
                  onChange={(e) => {
                    const next = [...feesForm.rows];
                    next[idx] = { ...next[idx], tuitionPerQuarter: e.target.value };
                    setFeesForm({ ...feesForm, rows: next });
                  }}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-black/10 bg-white"
                />
                <input
                  placeholder="Annual Total"
                  value={row.annualComposite}
                  onChange={(e) => {
                    const next = [...feesForm.rows];
                    next[idx] = { ...next[idx], annualComposite: e.target.value };
                    setFeesForm({ ...feesForm, rows: next });
                  }}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-black/10 bg-white"
                />
                <input
                  placeholder="Key Inclusions"
                  value={row.includes}
                  onChange={(e) => {
                    const next = [...feesForm.rows];
                    next[idx] = { ...next[idx], includes: e.target.value };
                    setFeesForm({ ...feesForm, rows: next });
                  }}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-black/10 bg-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFeesForm({
                      ...feesForm,
                      rows: feesForm.rows.filter((_, i) => i !== idx),
                    })
                  }
                  className="sm:col-span-1 text-rose-600 font-bold p-2"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
