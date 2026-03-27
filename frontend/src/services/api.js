const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res;
}

async function json(path, options = {}) {
  const res = await request(path, options);
  return res.json();
}

// Health
export const checkHealth = () => json('/health');

// Audio
export async function transcribeAudio(audioBlob) {
  const form = new FormData();
  form.append('file', audioBlob, 'recording.wav');
  const res = await fetch(`${API_BASE}/audio/transcribe`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Transcribe failed: ${res.status}`);
  return res.json();
}

export async function compareAudio(audioBlob, expected) {
  const form = new FormData();
  form.append('file', audioBlob, 'recording.wav');
  form.append('expected', expected);
  const res = await fetch(`${API_BASE}/audio/compare?expected=${encodeURIComponent(expected)}`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Compare failed: ${res.status}`);
  return res.json();
}

export async function synthesizeSpeech(text, voice, rate) {
  const params = new URLSearchParams({ text });
  if (voice) params.append('voice', voice);
  if (rate) params.append('rate', rate);
  const res = await fetch(`${API_BASE}/audio/synthesize?${params}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Synthesize failed: ${res.status}`);
  return res.blob();
}

export async function synthesizeSlow(text, voice) {
  const params = new URLSearchParams({ text });
  if (voice) params.append('voice', voice);
  const res = await fetch(`${API_BASE}/audio/synthesize-slow?${params}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Synthesize slow failed: ${res.status}`);
  return res.blob();
}

export const getVoices = () => json('/audio/voices');

// Beginner
export const generateBeginnerExercise = (model, thinking) => {
  const params = new URLSearchParams();
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  const qs = params.toString();
  return json(`/beginner/generate-exercise${qs ? `?${qs}` : ''}`, { method: 'POST' });
};

export const correctPronunciation = (expected, actual, model, thinking) => {
  const params = new URLSearchParams({ expected, actual });
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  return json(`/beginner/correct?${params}`, { method: 'POST' });
};

// Conversation (Intermediate / Advanced)
export const getTopics = (level) => json(`/conversation/topics/${level}`);

export const generateScript = (level, topic, customTopic, model, thinking) => {
  const params = new URLSearchParams({ level, topic });
  if (customTopic) params.append('custom_topic', customTopic);
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  return json(`/conversation/generate-script?${params}`, { method: 'POST' });
};

export const generateResponse = (level, history, userMessage, model, thinking) => {
  const params = new URLSearchParams({ level, conversation_history: history, user_message: userMessage });
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  return json(`/conversation/respond?${params}`, { method: 'POST' });
};

// Listening
export const getListeningTopics = () => json('/listening/topics');

export const generateListeningExercise = (topic, difficulty, model, thinking) => {
  const params = new URLSearchParams({ difficulty });
  if (topic) params.append('topic', topic);
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  return json(`/listening/generate?${params}`, { method: 'POST' });
};

export const evaluateListening = (passage, keyPoints, userAnswer, model, thinking) => {
  const params = new URLSearchParams({ passage, key_points: keyPoints, user_answer: userAnswer });
  if (model) params.append('model', model);
  if (thinking) params.append('thinking', 'true');
  return json(`/listening/evaluate?${params}`, { method: 'POST' });
};
