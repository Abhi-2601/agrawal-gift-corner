import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '../hooks/useAuth';

export default function AuthCallbackPage() {
  const session = useAuthStore((state) => state.session);
  const isLoading = useAuthStore((state) => state.isLoading);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [timedOut, setTimedOut] = useState(false);

  const requestedPath = searchParams.get('next') || '/profile';
  const nextPath = requestedPath.startsWith('/') && !requestedPath.startsWith('//')
    ? requestedPath
    : '/profile';

  useEffect(() => {
    if (session) {
      navigate(nextPath, { replace: true });
    }
  }, [session, nextPath, navigate]);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 12000);
    return () => window.clearTimeout(timer);
  }, []);

  if (timedOut && !session && !isLoading) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-playfair text-2xl font-bold text-ink">Sign in could not be completed</h1>
        <p className="mt-2 text-sm text-secondary-text">Please try signing in again.</p>
        <Link to="/login" className="btn-primary mt-5">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-20 text-center">
      <Loader2 size={28} className="mx-auto animate-spin text-burgundy" />
      <h1 className="mt-4 font-playfair text-2xl font-bold text-ink">Completing sign in…</h1>
      <p className="mt-2 text-sm text-secondary-text">Please wait while we connect your Google account.</p>
      <Link to="/login" className="btn-secondary mt-5 text-xs">Back to sign in</Link>
    </div>
  );
}
