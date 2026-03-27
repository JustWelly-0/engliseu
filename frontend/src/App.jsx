import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Beginner from './pages/Beginner';
import Conversation from './pages/Conversation';
import Listening from './pages/Listening';
import Settings from './pages/Settings';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/beginner" element={<Beginner />} />
      <Route path="/intermediate" element={<Conversation />} />
      <Route path="/advanced" element={<Conversation />} />
      <Route path="/listening" element={<Listening />} />
      <Route path="/settings" element={<Settings />} />
    </Routes>
  );
}
