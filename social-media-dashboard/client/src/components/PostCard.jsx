import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function PostCard({ post, onDeleted }) {
  const { user } = useAuth();

  const [likes, setLikes] = useState(post.likes || []);
  const [comments, setComments] = useState(post.comments || []);
  const [commentText, setCommentText] = useState("");
  const [likeError, setLikeError] = useState("");
  const [commentError, setCommentError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const isAuthor = user && String(post.author?._id) === String(user._id);
  const isLiked = user && likes.some((id) => String(id) === String(user._id));

  // Optimistically toggle like immediately and undo if the server returns an error
  async function handleToggleLike() {
    if (!user) return;
    setLikeError("");

    const previousLikes = likes;
    const nextLikes = isLiked
      ? likes.filter((id) => String(id) !== String(user._id))
      : [...likes, user._id];
    setLikes(nextLikes);

    try {
      const res = await api.post(`/posts/${post._id}/like`);
      setLikes(res.data.likes);
    } catch (err) {
      setLikes(previousLikes);
      setLikeError(err.response?.data?.message || "Could not update like");
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setCommentError("");

    try {
      const res = await api.post(`/posts/${post._id}/comments`, { text: trimmed });
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText("");
    } catch (err) {
      setCommentError(err.response?.data?.message || "Could not post comment");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.delete(`/posts/${post._id}`);
      if (onDeleted) onDeleted(post._id);
    } catch (err) {
      setDeleting(false);
      setLikeError(err.response?.data?.message || "Could not delete post");
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={`/profile/${post.author?._id}`}
          className="flex items-center gap-3 group"
        >
          {post.author?.avatar ? (
            <img
              src={post.author.avatar}
              alt={post.author.username}
              className="h-10 w-10 rounded-full object-cover bg-slate-100"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
              {(post.author?.username || "?")[0].toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-semibold text-slate-900 group-hover:text-indigo-600">
              @{post.author?.username || "unknown"}
            </p>
            <p className="text-xs text-slate-400">
              {new Date(post.createdAt).toLocaleString()}
            </p>
          </div>
        </Link>

        {isAuthor && (
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50 cursor-pointer"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
        {post.text}
      </p>

      {post.image && (
        <img
          src={post.image}
          alt="Post attachment"
          className="mt-3 max-h-96 w-full rounded-lg bg-slate-100 object-cover"
        />
      )}

      {likeError && (
        <p className="mt-2 text-xs text-red-600">{likeError}</p>
      )}

      {/* Actions */}
      <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-sm">
        <button
          type="button"
          onClick={handleToggleLike}
          className={`rounded-md px-3 py-1 text-xs font-semibold transition cursor-pointer ${
            isLiked
              ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          {isLiked ? "Liked" : "Like"} ({likes.length})
        </button>

        <span className="text-xs text-slate-500">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>
      </div>

      {/* Comments */}
      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        {comments.map((comment) => (
          <div key={comment._id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <Link
              to={`/profile/${comment.author?._id}`}
              className="font-semibold text-slate-900 hover:text-indigo-600"
            >
              @{comment.author?.username || "user"}
            </Link>{" "}
            <span className="text-slate-700">{comment.text}</span>
          </div>
        ))}

        {commentError && (
          <p className="text-xs text-red-600">{commentError}</p>
        )}

        <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a comment..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
          >
            Comment
          </button>
        </form>
      </div>
    </article>
  );
}
