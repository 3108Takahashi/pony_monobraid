// Firebase Google Auth + Cloudflare D1 Cloud Save Client
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';

const cfg = window.FIREBASE_CONFIG;
const isConfigured = !!(cfg && cfg.apiKey && !cfg.apiKey.startsWith('REPLACE_'));

let auth = null;
let currentUser = null;
const listeners = new Set();

function notify(status, extra = {}) {
  for (const fn of listeners) {
    try {
      fn({ user: currentUser, status, ...extra });
    } catch (err) {
      console.warn('CloudSave listener error:', err);
    }
  }
}

if (isConfigured) {
  try {
    const app = initializeApp(cfg);
    auth = getAuth(app);
    onAuthStateChanged(auth, async (user) => {
      currentUser = user || null;
      if (currentUser) {
        const uid = currentUser.uid;
        notify('signed_in');
        try {
          const result = await loadCloudSave();
          // Guard against sign-out or account switch while awaiting cloud load
          if (!currentUser || currentUser.uid !== uid) return;
          if (result) {
            notify('cloud_loaded', { save: result.save, ponyEvo: result.ponyEvo });
          }
        } catch (err) {
          if (!currentUser || currentUser.uid !== uid) return;
          console.warn('Cloud load failed:', err);
          notify('cloud_error', { error: err.message });
        }
      } else {
        notify('signed_out');
      }
    });
  } catch (err) {
    console.warn('Firebase init error:', err);
  }
}

async function getIdToken() {
  if (!currentUser) return null;
  return currentUser.getIdToken();
}

async function loginWithGoogle() {
  if (!isConfigured || !auth) {
    throw new Error('firebase-config.js にFirebase設定を入力するとGoogleログインが使えます');
  }
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    // Fallback for strict mobile webviews where popup is blocked
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request') {
      await signInWithRedirect(auth, provider);
    } else {
      throw err;
    }
  }
}

async function logout() {
  if (!auth) return;
  await signOut(auth);
}

async function loadCloudSave() {
  const token = await getIdToken();
  if (!token) return null;
  const res = await fetch('/api/save', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { save: data.save || null, ponyEvo: data.ponyEvo || null };
}

async function uploadCloudSave(saveObj) {
  const token = await getIdToken();
  if (!token) return false;
  notify('syncing');
  try {
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ save: saveObj })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    notify('synced');
    return true;
  } catch (err) {
    notify('cloud_error', { error: err.message });
    throw err;
  }
}

async function deleteCloudSave() {
  const token = await getIdToken();
  if (!token) return false;
  const res = await fetch('/api/save', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.ok;
}

window.CloudSave = {
  isConfigured,
  getUser: () => currentUser,
  onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  loginWithGoogle,
  logout,
  loadCloudSave,
  uploadCloudSave,
  deleteCloudSave
};
