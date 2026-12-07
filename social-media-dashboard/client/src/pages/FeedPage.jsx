import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import PostCard from "../components/PostCard";
import { useAuth } from "../context/AuthContext";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function FeedPage() {
  const { user, setUser } = useAuth();

  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [mode, setMode] = useState("following");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Create-post form
  const [text, setText] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [postError, setPostError] = useState("");
  const [posting, setPosting] = useState(false);

  // People to discover & follow
  const [people, setPeople] = useState([]);
  const [followError, setFollowError] = useState("");

  async function loadFeed(nextPage = 1, append = false, feedMode = mode) {
    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const res = await api.get("/posts", {
        params: { page: nextPage, limit: 10, mode: feedMode },
      });
      const fetched = res.data.posts || [];
      setPosts((prev) => (append ? [...prev, ...fetched] : fetched));
      setHasMore(Boolean(res.data.hasMore));
      setPage(nextPage);
    } catch {
      if (!append) setPosts([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    loadFeed(1, false, mode);
  }, [mode]);

  useEffect(() => {
    api
      .get("/users")
      .then((res) => setPeople(res.data.users || []))
      .catch(() => setPeople([]));
  }, []);

  async function handleCreatePost(e) {
    e.preventDefault();
    setPostError("");

    if (!text.trim()) {
      setPostError("Please write something before posting.");
      return;
    }

    if (imageFile) {
      if (!imageFile.type.startsWith("image/")) {
        setPostError("Only image files are allowed.");
        return;
      }
      if (imageFile.size > MAX_IMAGE_BYTES) {
        setPostError("Image must be 5 MB or smaller.");
        return;
      }
    }

    setPosting(true);
    try {
      const formData = new FormData();
      formData.append("text", text.trim());
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const res = await api.post("/posts", formData);
      setPosts((prev) => [res.data.post, ...prev]);
      setText("");
      setImageFile(null);
    } catch (err) {
      setPostError(err.response?.data?.message || "Could not create post.");
    } finally {
      setPosting(false);
    }
  }

  // Optimistic follow/unfollow in the Discover sidebar
  async function handleToggleFollow(targetUser) {
    setFollowError("");
    const currentlyFollowing = (user?.following || []).some(
      (id) => String(id) === String(targetUser._id)
    );

    const prevFollowing = user.following || [];
    const nextFollowing = currentlyFollowing
      ? prevFollowing.filter((id) => String(id) !== String(targetUser._id))
      : [...prevFollowing, targetUser._id];

    setUser({ ...user, following: nextFollowing });

    try {
      const res = await api.post(`/users/${targetUser._id}/follow`);
      setUser((u) => ({ ...u, following: res.data.currentUserFollowing }));
      if (mode === "following") {
        loadFeed(1, false, "following");
      }
    } catch (err) {
      setUser({ ...user, following: prevFollowing });
      setFollowError(err.response?.data?.message || "Could not update follow status.");
    }
  }

  const otherPeople = people.filter((p) => String(p._id) !== String(user?._id));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {/* Create Post Box */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Create Post</h1>

          {postError && (
            <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {postError}
            </div>
          )}

          <form onSubmit={handleCreatePost} className="mt-3 space-y-3">
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`What's on your mind, @${user?.username}?`}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />

              <button
                type="submit"
                disabled={posting}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
              >
                {posting ? "Posting..." : "Post"}
              </button>
            </div>
          </form>
        </section>

        {/* Feed Mode Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("following")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "following"
                ? "bg-indigo-600 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            Following Feed
          </button>
          <button
            type="button"
            onClick={() => setMode("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "all"
                ? "bg-indigo-600 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            Explore All
          </button>
        </div>

        {/* Feed Posts */}
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading posts...
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No posts in your feed yet. Follow people on the right or switch to Explore All!
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post._id}
                post={post}
                onDeleted={(deletedId) =>
                  setPosts((prev) => prev.filter((p) => p._id !== deletedId))
                }
              />
            ))}

            {hasMore && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => loadFeed(page + 1, true, mode)}
                  className="rounded-md border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sidebar: Discover People */}
      <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Discover People</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Follow accounts to see their posts in your feed.
        </p>

        {followError && (
          <p className="mt-2 text-xs text-red-600">{followError}</p>
        )}

        <div className="mt-4 space-y-3">
          {otherPeople.length === 0 ? (
            <p className="text-xs text-slate-500">No other users registered yet.</p>
          ) : (
            otherPeople.map((person) => {
              const isFollowing = (user?.following || []).some(
                (id) => String(id) === String(person._id)
              );
              return (
                <div
                  key={person._id}
                  className="flex items-center justify-between gap-2"
                >
                  <Link
                    to={`/profile/${person._id}`}
                    className="flex items-center gap-2.5 min-w-0"
                  >
                    {person.avatar ? (
                      <img
                        src={person.avatar}
                        alt={person.username}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                        {person.username[0].toUpperCase()}
                      </div>
                    )}
                    <span className="truncate text-sm font-medium text-slate-800 hover:text-indigo-600">
                      @{person.username}
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleToggleFollow(person)}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      isFollowing
                        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        : "bg-indigo-600 text-white hover:bg-indigo-500"
                    }`}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
