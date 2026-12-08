import { useEffect } from 'react';
import { AppRouter } from './routes/AppRouter';
import { useAuthStore } from './store/authStore';

export function App() {
  useEffect(() => {
    useAuthStore.getState().hydrateSession();
  }, []);

  return <AppRouter />;
}

export default App;
