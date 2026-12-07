import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/axios";

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get("/analytics", { params: { days } })
      .then((res) => setData(res.data))
      .catch((err) =>
        setError(err.response?.data?.message || "Failed to load analytics.")
      )
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || "Could not load analytics."}
      </div>
    );
  }

  const { summary, dailySeries, topPosts } = data;
  const hasNoPosts = summary.totalPosts === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics Dashboard</h1>
          <p className="text-sm text-slate-500">
            Engagement stats for your posts and followers.
          </p>
        </div>

        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Posts</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{summary.totalPosts}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Likes</p>
          <p className="mt-2 text-3xl font-bold text-rose-600">{summary.totalLikes}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Comments</p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{summary.totalComments}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Followers</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{summary.followers}</p>
        </div>
      </section>

      {hasNoPosts ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            No post engagement data yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create your first post on the feed to start seeing daily engagement trends
            and top posts here.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Go to Feed
          </Link>
        </div>
      ) : (
        <>
          {/* Line Chart */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Likes &amp; Comments per Day (Last {days} days)
            </h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={20} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="likes"
                    name="Likes"
                    stroke="#e11d48"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="comments"
                    name="Comments"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Top 5 Posts */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Top 5 Posts by Engagement
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Post</th>
                    <th className="py-2 pr-4">Likes</th>
                    <th className="py-2 pr-4">Comments</th>
                    <th className="py-2">Total Engagement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topPosts.map((post) => (
                    <tr key={post._id}>
                      <td className="py-2.5 pr-4 text-slate-800 max-w-md truncate">
                        {post.text}
                      </td>
                      <td className="py-2.5 pr-4">{post.likesCount}</td>
                      <td className="py-2.5 pr-4">{post.commentsCount}</td>
                      <td className="py-2.5 font-semibold text-indigo-600">
                        {post.engagement}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
