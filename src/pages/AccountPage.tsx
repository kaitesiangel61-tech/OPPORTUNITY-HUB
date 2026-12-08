import React, { useState } from 'react';
import {
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Download, LogOut, Trash2 } from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { fetchUserSubmissions } from '../lib/opportunities';
import { useRouter } from '../lib/router';
import { FIELD_LIMITS, isValidHttpsUrl } from '../lib/validation';

export const AccountPage: React.FC = () => {
  const { firebaseUser, profile, role, refreshUser, signOut } = useAuth();
  const { navigate } = useRouter();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? firebaseUser?.displayName ?? '');
  const [photoUrl, setPhotoUrl] = useState(firebaseUser?.photoURL ?? '');
  const [nameBusy, setNameBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [exportBusy, setExportBusy] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!firebaseUser) return null;

  const handleUpdateDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const cleanName = displayName.trim();
    const cleanPhoto = photoUrl.trim();
    if (
      cleanName.length < FIELD_LIMITS.USER_DISPLAY_NAME_MIN ||
      cleanName.length > FIELD_LIMITS.USER_DISPLAY_NAME_MAX
    ) {
      setError(
        `Display name must be between ${FIELD_LIMITS.USER_DISPLAY_NAME_MIN} and ${FIELD_LIMITS.USER_DISPLAY_NAME_MAX} characters.`
      );
      return;
    }
    if (cleanPhoto && !isValidHttpsUrl(cleanPhoto)) {
      setError('Profile picture URL must start with https://.');
      return;
    }

    setNameBusy(true);
    const userPath = `users/${firebaseUser.uid}`;
    try {
      await updateProfile(firebaseUser, {
        displayName: cleanName,
        photoURL: cleanPhoto || '',
      });
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
      await refreshUser();
      setStatusMessage('Profile updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    } finally {
      setNameBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (!firebaseUser.email) {
      setError('No email address is attached to this account.');
      return;
    }
    if (!currentPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(firebaseUser, cred);
      await updatePassword(firebaseUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setStatusMessage('Password updated successfully.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('Your current password is incorrect.');
      } else if (code === 'auth/weak-password') {
        setError('Please choose a stronger new password.');
      } else {
        setError('Could not update your password right now. Please try again.');
      }
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleExportData = async () => {
    setError(null);
    setStatusMessage(null);
    setExportBusy(true);

    try {
      const submissions = await fetchUserSubmissions(firebaseUser.uid);
      const savedSnap = await getDocs(
        query(collection(db, 'savedOpportunities'), where('uid', '==', firebaseUser.uid))
      );

      const exportPayload = {
        exportedAt: new Date().toISOString(),
        account: {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          emailVerified: firebaseUser.emailVerified,
          displayName: profile?.displayName ?? firebaseUser.displayName,
          role,
          createdAt: profile?.createdAt?.toDate ? profile.createdAt.toDate().toISOString() : null,
        },
        submissions: submissions.map((s) => ({
          ...s,
          deadline: s.deadline?.toDate ? s.deadline.toDate().toISOString() : null,
          publishedAt: s.publishedAt?.toDate ? s.publishedAt.toDate().toISOString() : null,
          createdAt: s.createdAt?.toDate ? s.createdAt.toDate().toISOString() : null,
          updatedAt: s.updatedAt?.toDate ? s.updatedAt.toDate().toISOString() : null,
        })),
        savedOpportunities: savedSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            opportunityId: data.opportunityId,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null,
          };
        }),
      };

      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'opportunity-hub-my-data.json';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      setStatusMessage('Your account data has been exported as JSON.');
    } catch {
      setError('Could not export your data right now.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (!firebaseUser.email) return;
    if (deletePhrase.trim() !== 'DELETE') {
      setError('Please type DELETE in all caps to confirm account deletion.');
      return;
    }
    if (!deletePassword) {
      setError('Please enter your password to confirm account deletion.');
      return;
    }

    setDeleteBusy(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, deletePassword);
      await reauthenticateWithCredential(firebaseUser, cred);

      // Delete user's saved bookmarks
      const savedSnap = await getDocs(
        query(collection(db, 'savedOpportunities'), where('uid', '==', firebaseUser.uid))
      );
      for (const savedDoc of savedSnap.docs) {
        await deleteDoc(doc(db, 'savedOpportunities', savedDoc.id));
      }

      // Delete user's pending submissions (published/reviewed items remain subject to retention policy)
      const pendingSnap = await getDocs(
        query(
          collection(db, 'opportunities'),
          where('submittedBy', '==', firebaseUser.uid),
          where('status', '==', 'pending')
        )
      );
      for (const oppDoc of pendingSnap.docs) {
        await deleteDoc(doc(db, 'opportunities', oppDoc.id));
      }

      // Delete user profile document
      await deleteDoc(doc(db, 'users', firebaseUser.uid));

      // Delete Firebase Auth user
      await deleteUser(firebaseUser);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('Incorrect password. Your account was not deleted.');
      } else {
        setError('Could not complete account deletion. Please sign in again and retry.');
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={profile?.displayName || firebaseUser.displayName || 'Member'}
            photoUrl={firebaseUser.photoURL}
            size="lg"
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-[#3B2818]">
              {profile?.displayName || firebaseUser.displayName || 'My account'}
            </h1>
            <p className="text-sm text-[#5C4028] m-0">
              {firebaseUser.email} · Role: <strong className="capitalize">{role}</strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 bg-[#FFFDF9] text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#EFE6D8] border border-[#2E7D4F]/35 text-sm text-[#3B2818] flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D4F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Display Name */}
      <section
        aria-labelledby="profile-heading"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <h2 id="profile-heading" className="text-xl font-bold text-[#3B2818]">
          Profile details
        </h2>
        <form onSubmit={handleUpdateDisplayName} className="space-y-4">
          <div>
            <label htmlFor="account-display-name" className="block text-sm font-semibold mb-1.5">
              Display name
            </label>
            <input
              id="account-display-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.USER_DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
          </div>
          <div>
            <label htmlFor="account-photo-url" className="block text-sm font-semibold mb-1.5">
              Profile picture URL (optional, https://)
            </label>
            <input
              id="account-photo-url"
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818]"
            />
            <p className="text-xs text-[#5C4028] mt-1 mb-0">
              Leave blank to display your initials avatar automatically.
            </p>
          </div>
          <button
            type="submit"
            disabled={nameBusy}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
          >
            {nameBusy ? 'Saving...' : 'Save profile'}
          </button>
        </form>
      </section>

      {/* Change Password */}
      <section
        aria-labelledby="password-heading"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <h2 id="password-heading" className="text-xl font-bold text-[#3B2818]">
          Change password
        </h2>
        <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
          <div>
            <label htmlFor="current-password" className="block text-sm font-semibold mb-1.5">
              Current password
            </label>
            <PasswordInput
              id="current-password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="new-password" className="block text-sm font-semibold mb-1.5">
              New password (minimum 6 characters)
            </label>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="confirm-new-password" className="block text-sm font-semibold mb-1.5">
              Confirm new password
            </label>
            <PasswordInput
              id="confirm-new-password"
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={passwordBusy}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#2E7D4F] text-white text-sm font-semibold hover:bg-[#14402A] disabled:opacity-60"
          >
            {passwordBusy ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </section>

      {/* Export My Data */}
      <section
        aria-labelledby="export-heading"
        className="bg-[#FFFDF9] border border-[#5C4028]/18 rounded-2xl p-6 shadow-sm space-y-3"
      >
        <h2 id="export-heading" className="text-xl font-bold text-[#3B2818]">
          Export my data
        </h2>
        <p className="text-sm text-[#5C4028] m-0">
          Download a JSON file containing your profile, submitted opportunities, and saved bookmarks.
        </p>
        <button
          type="button"
          disabled={exportBusy}
          onClick={handleExportData}
          className="min-h-[44px] px-5 py-2 rounded-lg border border-[#5C4028]/25 text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8] inline-flex items-center gap-2 disabled:opacity-60"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{exportBusy ? 'Preparing export...' : 'Export data as JSON'}</span>
        </button>
      </section>

      {/* Delete Account */}
      <section
        aria-labelledby="delete-heading"
        className="bg-[#FFFDF9] border border-red-300 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <h2 id="delete-heading" className="text-xl font-bold text-red-900">
          Delete account
        </h2>
        <p className="text-sm text-[#5C4028] m-0">
          Deleting your account permanently removes your profile, saved opportunities, and pending submissions. This action cannot be undone.
        </p>

        {!showDeleteConfirm ? (
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="min-h-[44px] px-5 py-2 rounded-lg border border-red-300 text-red-800 text-sm font-semibold hover:bg-red-50 inline-flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Delete my account</span>
          </button>
        ) : (
          <form onSubmit={handleDeleteAccount} className="space-y-4 pt-2 border-t border-red-200">
            <div>
              <label htmlFor="delete-phrase" className="block text-sm font-semibold mb-1.5">
                Type <strong>DELETE</strong> to confirm
              </label>
              <input
                id="delete-phrase"
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-red-300 bg-white"
              />
            </div>

            <div>
              <label htmlFor="delete-password" className="block text-sm font-semibold mb-1.5">
                Enter your current password
              </label>
              <PasswordInput
                id="delete-password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="border-red-300"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={deleteBusy}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-60"
              >
                {deleteBusy ? 'Deleting account...' : 'Permanently delete account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeletePassword('');
                  setDeletePhrase('');
                }}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#5C4028]/25 text-[#3B2818] text-sm font-semibold hover:bg-[#EFE6D8]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
