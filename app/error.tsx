'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Sayfa hatası:', error);
  }, [error]);

  return (
    <main className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4 py-16">
      <div className="max-w-md w-full text-center bg-white rounded-3xl p-8 sm:p-10 shadow-sm border border-gray-100">
        <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-6 shadow-sm">
          ⚠️
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight mb-2">
          Bir Hata Oluştu
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed mb-8">
          Sayfa yüklenirken beklenmeyen bir sorun meydana geldi. Lütfen tekrar deneyin veya ana sayfaya dönün.
        </p>
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full inline-flex items-center justify-center px-6 py-3.5 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-all shadow-md shadow-blue-200 text-sm"
          >
            Tekrar Dene
          </button>
          <Link
            href="/"
            className="w-full inline-flex items-center justify-center px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-2xl hover:bg-gray-200 transition-all text-sm"
          >
            Ana Sayfaya Dön
          </Link>
        </div>
      </div>
    </main>
  );
}
