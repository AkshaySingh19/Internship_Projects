import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import PostCard from "../components/PostCard";
import { useAuth } from "../context/AuthContext";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ProfilePage() {
  const { id } = useParams();
  const { user, setUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Edit profile form (for own profile)
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [followError, setFollowError] = useState("");

  const isOwnProfile = user && String(user._id) === String(id);
  const isFollowing =
    user &&
    profile &&
    (profile.followers || []).some((fid) => String(fid) === String(user._id));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setEditing(false);

    Promise.all([api.get(`/users/${id}`), api.get(`/posts/user/${id}`)])
      .then(([userRes, postRes]) => {
        if (!active) return;
        const prof = userRes.data.user;
        setProfile(prof);
        setUsername(prof.username || "");
        setBio(prof.bio || "");
        setPosts(postRes.data.posts || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || "Could not load profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  // Optimistic follow/unfollow with automatic rollback on server error
  async function handleFollowToggle() {
    if (!profile || !user) return;
    setFollowError("");

    const prevFollowers = profile.followers || [];
    const prevFollowing = user.following || [];

    const nextFollowers = isFollowing
      ? prevFollowers.filter((fid) => String(fid) !== String(user._id))
      : [...prevFollowers, user._id];
    const nextFollowing = isFollowing
      ? prevFollowing.filter((fid) => String(fid) !== String(profile._id))
      : [...prevFollowing, profile._id];

    setProfile({ ...profile, followers: nextFollowers });
    setUser({ ...user, following: nextFollowing });

    try {
      const res = await api.post(`/users/${profile._id}/follow`);
      setUser((u) => ({ ...u, following: res.data.currentUserFollowing }));
    } catch (err) {
      setProfile({ ...profile, followers: prevFollowers });
      setUser({ ...user, following: prevFollowing });
      setFollowError(err.response?.data?.message || "Failed to update follow status.");
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaveError("");

    if (avatarFile) {
      if (!avatarFile.type.startsWith("image/")) {
        setSaveError("Avatar must be an image file (JPG, PNG, WEBP, GIF).");
        return;
      }
      if (avatarFile.size > MAX_IMAGE_BYTES) {
        setSaveError("Avatar image must be 5 MB or smaller.");
        return;
      }
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("username", username.trim());
      formData.append("bio", bio);
      if (avatarFile) {
        formData.append("avatar", avatarFile);
      }

      const res = await api.put("/users/profile", formData);
      setProfile(res.data.user);
      setUser(res.data.user);
      setAvatarFile(null);
      setEditing(false);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-red-600">
        {error || "Profile not found."}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Profile Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={profile.username}
                className="h-20 w-20 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-700">
                {profile.username[0].toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                @{profile.username}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {profile.bio || "No bio yet."}
              </p>
              <div className="mt-2 flex gap-4 text-xs font-semibold text-slate-500">
                <span>{profile.followers?.length || 0} Followers</span>
                <span>{profile.following?.length || 0} Following</span>
                <span>{posts.length} Posts</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="rounded-md border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {editing ? "Cancel" : "Edit Profile"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleFollowToggle}
                  className={`rounded-md px-4 py-1.5 text-sm font-semibold cursor-pointer ${
                    isFollowing
                      ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      : "bg-indigo-600 text-white hover:bg-indigo-500"
                  }`}
                >
                  {isFollowing ? "Unfollow" : "Follow"}
                </button>
                <Link
                  to={`/chat?user=${profile._id}`}
                  className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  Message
                </Link>
              </>
            )}
          </div>
        </div>

        {followError && (
          <p className="mt-3 text-xs text-red-600">{followError}</p>
        )}

        {/* Edit Profile Form */}
        {isOwnProfile && editing && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-6 space-y-4 border-t border-slate-100 pt-5"
          >
            <h2 className="text-sm font-bold text-slate-900">Edit Profile</h2>

            {saveError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {saveError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Username
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Bio
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                New Avatar (image only, max 5 MB)
              </label>
              <input
                type="file"
                onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                className="mt-1 text-xs text-slate-600"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}
      </section>

      {/* User's Posts */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Posts by @{profile.username}
        </h2>
        {posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No posts yet.
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onDeleted={(deletedId) =>
                setPosts((prev) => prev.filter((p) => p._id !== deletedId))
              }
            />
          ))
        )}
      </section>
    </div>
  );
}
