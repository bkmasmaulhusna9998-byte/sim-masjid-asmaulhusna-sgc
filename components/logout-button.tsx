'use client';

export default function LogoutButton() {
  return (
    <button
      type="button"
      className="btn secondary sm"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        location.href = '/login';
      }}
    >
      Keluar
    </button>
  );
}
