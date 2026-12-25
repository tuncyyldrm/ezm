'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Admin panel hatası:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full text-center bg-white rounded-2xl p-8 shadow-sm border border-slate-200">
        <div className="text-4xl mb-4">⚠️</div>
        <h1 className="text-xl font-black text-slate-900 mb-2">
          Yönetim Paneli Hatası
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Veriler yüklenirken bir sorun oluştu. Bağlantınızı ve yetkilerinizi kontrol edip tekrar deneyin.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 transition"
          >
            Tekrar Dene
          </button>
          <Link
            href="/admin"
            className="px-5 py-2.5 bg-slate-100 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-200 transition"
          >
            Panele Dön
          </Link>
        </div>
      </div>
    </div>
  );
}
