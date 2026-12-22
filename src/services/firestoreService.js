import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase-db';

const FIREBASE_TIMEOUT_MS = 8000;

function withTimeout(promise, errorMessage = 'Database operation timed out. Please check your connection.') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(errorMessage)), FIREBASE_TIMEOUT_MS))
  ]);
}

export const createNotebookEntryTemplate = (payload) => ({
  id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  title: '',
  saltName: payload.saltName,
  formula: payload.formula,
  metalIon: payload.metalIon,
  flameColorName: payload.flameColorName,
  flameHex: payload.flameHex,
  gasFlow: payload.gasFlow,
  airFlow: payload.airFlow,
  flameSize: payload.flameSize,
  flameType: payload.flameType,
  observationNotes: '',
  hypothesis: '',
  conclusion: '',
  diagramDataUrl: '',
});

export async function ensureProfile(user, partial = {}) {
  const profileRef = doc(db, 'users', user.uid, 'profile', 'main');
  const snap = await getDoc(profileRef);
  if (!snap.exists()) {
    const newProfile = {
      name: partial.name || user.displayName || 'Student',
      email: user.email || '',
      institution: partial.institution || '',
      joinedDate: serverTimestamp(),
      photoURL: user.photoURL || '',
      ownerUid: user.uid,
    };
    try {
      await setDoc(profileRef, newProfile);
    } catch (e) {
      console.warn('Could not create profile on backend, but proceeding locally:', e);
    }
    return { id: profileRef.id, ...newProfile };
  } else {
    const data = snap.data();
    const updates = {};
    let needsUpdate = false;

    if (partial.name && data.name !== partial.name) { updates.name = partial.name; needsUpdate = true; }
    if (partial.institution && data.institution !== partial.institution) { updates.institution = partial.institution; needsUpdate = true; }
    if (user.photoURL && data.photoURL !== user.photoURL) { updates.photoURL = user.photoURL; needsUpdate = true; }
    
    if (needsUpdate) {
      try {
        await updateDoc(profileRef, updates);
      } catch (e) {
        console.warn('Could not update profile fields on backend:', e);
      }
    }
    return { id: snap.id, ...data, ...updates };
  }
}


export function subscribeCustomSalts(uid, callback, onError) {
  const colRef = collection(db, 'users', uid, 'customSalts');
  return onSnapshot(
    colRef,
    (snap) => {
      const salts = snap.docs.map((d) => ({ id: d.id, ...d.data(), isCustom: true }));
      callback(salts);
    },
    (error) => {
      console.error('Failed to subscribe to custom salts:', error);
      if (onError) onError(error);
    }
  );
}

export async function addCustomSalt(uid, salt) {
  const promise = setDoc(doc(db, 'users', uid, 'customSalts', salt.id), {
    ...salt,
    addedDate: serverTimestamp(),
    ownerUid: uid,
  });
  await withTimeout(promise, 'Failed to save custom salt due to network timeout.');
}

export async function removeCustomSalt(uid, saltId) {
  const promise = deleteDoc(doc(db, 'users', uid, 'customSalts', saltId));
  await withTimeout(promise, 'Failed to delete custom salt due to network timeout.');
}

export function subscribeCustomAcids(uid, callback, onError) {
  const colRef = collection(db, 'users', uid, 'customAcids');
  return onSnapshot(colRef, (snap) => {
    const acids = snap.docs.map((d) => ({ id: d.id, ...d.data(), isCustom: true }));
    callback(acids);
  }, onError);
}

export async function addCustomAcid(uid, acid) {
  const promise = setDoc(doc(db, 'users', uid, 'customAcids', acid.id), {
    ...acid,
    addedDate: serverTimestamp(),
    ownerUid: uid,
  });
  await withTimeout(promise, 'Failed to save custom acid.');
}

export async function updateCustomAcid(uid, acidId, updates) {
  const promise = updateDoc(doc(db, 'users', uid, 'customAcids', acidId), updates);
  await withTimeout(promise, 'Failed to update custom acid.');
}

export async function deleteCustomAcid(uid, acidId) {
  const promise = deleteDoc(doc(db, 'users', uid, 'customAcids', acidId));
  await withTimeout(promise, 'Failed to delete custom acid.');
}

export function subscribeCustomBases(uid, callback, onError) {
  const colRef = collection(db, 'users', uid, 'customBases');
  return onSnapshot(colRef, (snap) => {
    const bases = snap.docs.map((d) => ({ id: d.id, ...d.data(), isCustom: true }));
    callback(bases);
  }, onError);
}

export async function addCustomBase(uid, base) {
  const promise = setDoc(doc(db, 'users', uid, 'customBases', base.id), {
    ...base,
    addedDate: serverTimestamp(),
    ownerUid: uid,
  });
  await withTimeout(promise, 'Failed to save custom base.');
}

export async function updateCustomBase(uid, baseId, updates) {
  const promise = updateDoc(doc(db, 'users', uid, 'customBases', baseId), updates);
  await withTimeout(promise, 'Failed to update custom base.');
}

export async function deleteCustomBase(uid, baseId) {
  const promise = deleteDoc(doc(db, 'users', uid, 'customBases', baseId));
  await withTimeout(promise, 'Failed to delete custom base.');
}

export async function fetchNotebookEntries(uid) {
  const q = query(collection(db, 'users', uid, 'notebookEntries'), orderBy('createdAt', 'desc'));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.warn('Failed to fetch notebook entries from server, trying cache:', error);
    try {
      const snap = await getDocsFromCache(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (cacheError) {
      console.error('Failed to fetch notebook entries from cache:', cacheError);
      throw error;
    }
  }
}

export async function upsertNotebookEntry(uid, entry) {
  const promise = setDoc(
    doc(db, 'users', uid, 'notebookEntries', entry.id),
    { ...entry, updatedAt: new Date().toISOString(), ownerUid: uid },
    { merge: true }
  );
  await withTimeout(promise, 'Failed to save notebook entry due to network timeout.');
}

export async function deleteNotebookEntry(uid, entryId) {
  const promise = deleteDoc(doc(db, 'users', uid, 'notebookEntries', entryId));
  await withTimeout(promise, 'Failed to delete notebook entry due to network timeout.');
}

export async function saveQuizScore(uid, score, institution = '') {
  const payload = { ...score, ownerUid: uid, institution, date: serverTimestamp() };
  const p1 = addDoc(collection(db, 'users', uid, 'quizScores'), payload);
  const p2 = addDoc(collection(db, 'leaderboard'), payload);
  await withTimeout(Promise.all([p1, p2]), 'Failed to save quiz score due to network timeout.');
}

export function subscribeLeaderboard(mode, callback, onError) {
  const q = query(
    collection(db, 'leaderboard'),
    where('mode', '==', mode),
    orderBy('percentage', 'desc'),
    orderBy('timeTaken', 'asc'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export async function fetchProfileStats(uid) {
  const notebookRef = collection(db, 'users', uid, 'notebookEntries');
  const quizRef = collection(db, 'users', uid, 'quizScores');
  const saltsRef = collection(db, 'users', uid, 'customSalts');

  let notebook, quiz, salts;
  try {
    [notebook, quiz, salts] = await Promise.all([
      getDocs(notebookRef),
      getDocs(quizRef),
      getDocs(saltsRef),
    ]);
  } catch (error) {
    console.warn('Failed to fetch profile stats from server, trying cache:', error);
    try {
      [notebook, quiz, salts] = await Promise.all([
        getDocsFromCache(notebookRef),
        getDocsFromCache(quizRef),
        getDocsFromCache(saltsRef),
      ]);
    } catch (cacheError) {
      console.error('Failed to fetch profile stats from cache:', cacheError);
      throw error;
    }
  }

  const notebookEntries = notebook.docs.map((d) => d.data());
  const saltCounts = notebookEntries.reduce((acc, entry) => {
    const key = entry.formula || entry.saltName;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const favorite = Object.entries(saltCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
  const bestQuiz = quiz.docs.reduce((best, docSnap) => {
    const val = docSnap.data().percentage || 0;
    return Math.max(best, val);
  }, 0);
  return {
    totalExperiments: notebook.size,
    totalQuizzes: quiz.size,
    bestQuizScore: bestQuiz,
    favoriteSalt: favorite,
    totalCustomSalts: salts.size,
  };
}

export async function updateUserProfile(uid, updates) {
  const promise = setDoc(doc(db, 'users', uid, 'profile', 'main'), updates, { merge: true });
  await withTimeout(promise, 'Failed to update profile due to network timeout.');
}
