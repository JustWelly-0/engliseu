import { Routes, Route } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Home from './pages/Home';
import Beginner from './pages/Beginner';
import Conversation from './pages/Conversation';
import Listening from './pages/Listening';
import Settings from './pages/Settings';
import LoadingScreen from './components/LoadingScreen';

export default function App() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <LoadingScreen visible={loading} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/beginner" element={<Beginner />} />
        <Route path="/intermediate" element={<Conversation />} />
        <Route path="/advanced" element={<Conversation />} />
        <Route path="/listening" element={<Listening />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </>
  );
}
