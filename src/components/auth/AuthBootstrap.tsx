import { useAuth } from '../../hooks/useAuth';
import CartSync from './CartSync';

/** Initializes the Supabase auth listener once for the whole app. */
export default function AuthBootstrap() {
  useAuth();
  return <CartSync />;
}
