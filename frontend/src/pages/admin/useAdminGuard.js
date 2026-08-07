import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

export function useAdminGuard() {
  const { user, signedIn, hydrated } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.email === 'deepthi@lushemindsapp.com';
  useEffect(() => {
    if (hydrated && (!signedIn || !isAdmin)) navigate('/', { replace: true });
  }, [hydrated, signedIn, isAdmin, navigate]);
  return { isAdmin, user };
}
