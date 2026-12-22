import { useEffect, useState } from 'react';
import { deleteUser, sendPasswordResetEmail } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, writeBatch } from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firebase-db';
import { useAuth } from '../contexts/AuthContext';
import { updateUserProfile } from '../services/firestoreService';
import { useToast } from '../components/common/ToastProvider';

export default function Profile() {
  const { user, profile, profileStats: stats } = useAuth();
  const { pushToast } = useToast();
  const [name, setName] = useState(profile?.name || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setName(profile?.name || '');
      setInstitution(profile?.institution || '');
    }, 0);
    return () => clearTimeout(timer);
  }, [profile]);

  if (!user) return null;
  const initials = (profile?.name || user.email || 'S')
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSave = async () => {
    try {
      setLoading(true);
      await updateUserProfile(user.uid, { name, institution });
      pushToast('✅ Profile updated');
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to load your data — please refresh', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      await sendPasswordResetEmail(auth, user.email);
      pushToast('✅ Password reset email sent');
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to send password reset email', 'error');
    }
  };

  const deleteCollection = async (path) => {
    const snap = await getDocs(collection(db, ...path));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Delete account and all data? This cannot be undone.')) return;
    try {
      // Delete the auth user first: it's the step most likely to fail (Firebase
      // requires a recent login), and failing here must not leave the account
      // stripped of its Firestore data while the login itself still exists.
      await deleteUser(user);
      await deleteCollection(['users', user.uid, 'customSalts']);
      await deleteCollection(['users', user.uid, 'notebookEntries']);
      await deleteCollection(['users', user.uid, 'quizScores']);
      await deleteDoc(doc(db, 'users', user.uid, 'profile', 'main'));
    } catch (error) {
      console.error(error);
      if (error.code === 'auth/requires-recent-login') {
        pushToast('❌ Please log out and log back in, then try deleting your account again', 'error');
      } else {
        pushToast('❌ Failed to delete account — please check your connection', 'error');
      }
    }
  };

  return (
    <div className="flex-1 p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="rounded-2xl border border-brand-border bg-brand-panel p-5 space-y-4">
          <div className="flex items-center gap-3">
            {profile?.photoURL ? (
              <img src={profile.photoURL} alt="Profile" className="w-14 h-14 rounded-full" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-brand-accent/20 text-brand-accent flex items-center justify-center font-bold">
                {initials}
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold">Profile</h1>
              <p className="text-sm text-slate-400">{user.email}</p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <input value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg bg-brand-bg border border-brand-border px-3 py-2" placeholder="Student Name" />
            <input value={institution} onChange={(e) => setInstitution(e.target.value)} className="rounded-lg bg-brand-bg border border-brand-border px-3 py-2" placeholder="Institution" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleSave} disabled={loading} className="px-3 py-2 rounded-lg bg-brand-accent text-slate-900 font-semibold disabled:opacity-50 disabled:cursor-not-allowed">Save Profile</button>
            <button onClick={handleChangePassword} className="px-3 py-2 rounded-lg border border-brand-border text-slate-200">Change Password</button>
            <button onClick={handleDeleteAccount} className="px-3 py-2 rounded-lg border border-red-500/50 text-red-300">Delete Account</button>
          </div>
          <p className="text-xs text-slate-500">Joined: {profile?.joinedDate?.toDate ? profile.joinedDate.toDate().toLocaleDateString() : '-'}</p>
        </div>

        <div className="rounded-2xl border border-brand-border bg-brand-panel p-5">
          <h2 className="font-semibold mb-3">Statistics</h2>
          {!stats ? (
            <p className="text-slate-400 text-sm">Loading statistics...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
              <div>Total experiments: {stats.totalExperiments}</div>
              <div>Total quizzes taken: {stats.totalQuizzes}</div>
              <div>Best quiz score: {stats.bestQuizScore}%</div>
              <div>Favourite salt: {stats.favoriteSalt}</div>
              <div>Total custom salts: {stats.totalCustomSalts}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
