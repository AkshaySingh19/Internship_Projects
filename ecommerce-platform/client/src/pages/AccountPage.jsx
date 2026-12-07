import { useAuth } from "../context/AuthContext";

export default function AccountPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">My Account</h1>
      <p className="mt-1 text-sm text-slate-500">
        This is a protected route. Only logged-in users can view it.
      </p>

      <dl className="mt-5 divide-y divide-slate-100 text-sm">
        <div className="flex justify-between py-2.5">
          <dt className="font-medium text-slate-500">Name</dt>
          <dd className="text-slate-900">{user?.name}</dd>
        </div>
        <div className="flex justify-between py-2.5">
          <dt className="font-medium text-slate-500">Email</dt>
          <dd className="text-slate-900">{user?.email}</dd>
        </div>
        <div className="flex justify-between py-2.5">
          <dt className="font-medium text-slate-500">Role</dt>
          <dd className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
            {user?.role}
          </dd>
        </div>
      </dl>
    </div>
  );
}
