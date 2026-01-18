
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  GoogleGenAI, 
  Type, 
  Modality, 
  GenerateContentResponse,
  LiveServerMessage
} from "@google/genai";
import { 
  MessageSquare, 
  Image as ImageIcon, 
  Video as VideoIcon, 
  Mic, 
  Search, 
  Settings, 
  ChevronRight, 
  Send,
  Loader2,
  Download,
  Zap,
  Cpu
} from 'lucide-react';

// --- Utils ---
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: any) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 transition-all duration-200 hover:bg-white/5 ${active ? 'sidebar-active' : 'text-gray-400 hover:text-white'}`}
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </button>
);

// 1. Chat Module
const ChatModule = () => {
  const [messages, setMessages] = useState<{role: string, text: string}[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatRef = useRef<any>(null);

  useEffect(() => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    chatRef.current = ai.chats.create({
      model: 'gemini-3-pro-preview',
      config: {
        systemInstruction: 'Bạn là một trợ lý AI cao cấp, chuyên gia về lập trình và giải quyết vấn đề.',
      },
    });
  }, []);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const response = await chatRef.current.sendMessage({ message: userMsg });
      setMessages(prev => [...prev, { role: 'assistant', text: response.text || '' }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'assistant', text: 'Xin lỗi, có lỗi xảy ra khi kết nối.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-gray-500 space-y-4">
            <Cpu size={48} className="text-sky-500/20" />
            <p className="text-lg">Bắt đầu cuộc hội thoại với Gemini 3 Pro</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] p-4 rounded-2xl ${m.role === 'user' ? 'bg-sky-600 text-white' : 'bg-white/5 border border-white/10'}`}>
              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
            </div>
          </div>
        ))}
        {loading && <div className="flex justify-start"><Loader2 className="animate-spin text-sky-500" /></div>}
      </div>
      <div className="p-4 border-t border-white/10 bg-[#0a0a0a]">
        <div className="flex items-center space-x-2 glass p-2 rounded-xl">
          <input 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Hỏi bất cứ điều gì..."
            className="flex-1 bg-transparent border-none focus:ring-0 text-white placeholder-gray-500 px-4"
          />
          <button onClick={handleSend} className="bg-sky-600 hover:bg-sky-500 p-2 rounded-lg text-white transition-colors">
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

// 2. Image Module
const ImageModule = () => {
  const [prompt, setPrompt] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const generateImage = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
        config: { imageConfig: { aspectRatio: "1:1" } }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setImages(prev => [`data:image/png;base64,${part.inlineData.data}`, ...prev]);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 h-full overflow-y-auto bg-[#0a0a0a]">
      <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
        <ImageIcon className="text-purple-500" />
        Image Forge
      </h2>
      <div className="glass p-6 rounded-2xl mb-8">
        <div className="flex flex-col space-y-4">
          <textarea 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Mô tả hình ảnh bạn muốn tạo... (ví dụ: Một phi hành gia cưỡi ngựa trên sao Hỏa, phong cách cyberpunk)"
            className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-4 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none text-white transition-all"
          />
          <button 
            onClick={generateImage}
            disabled={loading}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Zap size={18} />}
            {loading ? 'Đang rèn...' : 'Tạo hình ảnh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {images.map((img, idx) => (
          <div key={idx} className="group relative rounded-xl overflow-hidden border border-white/10 glass">
            <img src={img} className="w-full h-auto" />
            <a 
              href={img} 
              download={`nexus-ai-${idx}.png`}
              className="absolute top-2 right-2 bg-black/50 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <Download size={16} />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
};

// 3. Video Module
const VideoModule = () => {
  const [prompt, setPrompt] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const generateVideo = async () => {
    if (!prompt.trim() || loading) return;
    
    // Check for Key selection
    if (!await (window as any).aistudio.hasSelectedApiKey()) {
      await (window as any).aistudio.openSelectKey();
      return;
    }

    setLoading(true);
    setStatus('Khởi tạo mô hình Veo 3.1...');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: { numberOfVideos: 1, resolution: '720p', aspectRatio: '16:9' }
      });

      setStatus('Đang kiến tạo video (có thể mất vài phút)...');
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({operation: operation});
      }

      setStatus('Đang tải tài nguyên...');
      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
      const blob = await response.blob();
      setVideoUrl(URL.createObjectURL(blob));
    } catch (err) {
      console.error(err);
      setStatus('Lỗi: Yêu cầu thực thể không tồn tại hoặc lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setStatus('');
    }
  };

  return (
    <div className="p-8 h-full flex flex-col items-center justify-center bg-[#0a0a0a]">
      <div className="max-w-3xl w-full">
        <h2 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <VideoIcon className="text-red-500" />
          Video Studio
        </h2>
        <p className="text-gray-400 mb-8">Tạo cinematic video từ văn bản với mô hình Veo mới nhất.</p>
        
        <div className="glass p-8 rounded-3xl space-y-6">
          <textarea 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Diễn tả cảnh phim bạn muốn tạo..."
            className="w-full h-40 bg-white/5 border border-white/10 rounded-2xl p-6 focus:border-red-500 outline-none text-white text-lg"
          />
          
          {loading ? (
            <div className="flex flex-col items-center space-y-4 py-4">
              <Loader2 className="animate-spin text-red-500" size={48} />
              <p className="text-red-400 animate-pulse font-medium">{status}</p>
            </div>
          ) : (
            <button 
              onClick={generateVideo}
              className="w-full bg-red-600 hover:bg-red-500 py-4 rounded-2xl font-bold text-lg shadow-lg shadow-red-900/20 transition-all flex items-center justify-center gap-3"
            >
              <Zap size={20} />
              Generate Cinematic Video
            </button>
          )}

          <div className="pt-4 text-center">
            <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-xs text-gray-500 hover:text-gray-300 underline">
              Lưu ý: Cần API Key từ dự án có bật thanh toán (Billing)
            </a>
          </div>
        </div>

        {videoUrl && (
          <div className="mt-8 glass rounded-3xl overflow-hidden shadow-2xl">
            <video src={videoUrl} controls className="w-full aspect-video" />
          </div>
        )}
      </div>
    </div>
  );
};

// 4. Live Module
const LiveModule = () => {
  const [isActive, setIsActive] = useState(false);
  const [transcript, setTranscript] = useState<{role: string, text: string}[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const nextStartTimeRef = useRef(0);

  const startLive = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsActive(true);
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
            
            // Stream video frames
            setInterval(() => {
              if (videoRef.current && canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                canvasRef.current.width = videoRef.current.videoWidth;
                canvasRef.current.height = videoRef.current.videoHeight;
                ctx?.drawImage(videoRef.current, 0, 0);
                canvasRef.current.toBlob(async (blob) => {
                  if (blob) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const base64 = (reader.result as string).split(',')[1];
                      sessionPromise.then(s => s.sendRealtimeInput({ media: { data: base64, mimeType: 'image/jpeg' } }));
                    };
                    reader.readAsDataURL(blob);
                  }
                }, 'image/jpeg', 0.5);
              }
            }, 1000);
          },
          onmessage: async (msg: LiveServerMessage) => {
            const base64 = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64 && audioContextRef.current) {
              const ctx = audioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: 'Bạn đang tham gia cuộc gọi video trực tiếp. Hãy thân thiện và quan sát khung hình camera gửi tới.'
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
    }
  };

  const stopLive = () => {
    sessionRef.current?.close();
    setIsActive(false);
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
    }
  };

  return (
    <div className="h-full flex flex-col p-8 bg-[#0a0a0a]">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-3xl font-bold flex items-center gap-3">
          <Mic className="text-emerald-500" />
          Live Session
        </h2>
        <button 
          onClick={isActive ? stopLive : startLive}
          className={`px-8 py-3 rounded-full font-bold transition-all ${isActive ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500 animate-pulse-cyan'}`}
        >
          {isActive ? 'Kết thúc cuộc gọi' : 'Bắt đầu trực tiếp'}
        </button>
      </div>

      <div className="flex-1 flex gap-8">
        <div className="flex-1 relative glass rounded-3xl overflow-hidden border-2 border-white/5">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          {!isActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <p className="text-gray-400 text-lg">Camera sẽ hiển thị tại đây khi bắt đầu</p>
            </div>
          )}
        </div>
        
        <div className="w-80 glass rounded-3xl p-6 flex flex-col">
          <h3 className="text-lg font-semibold mb-4 text-emerald-500">Trạng thái mô hình</h3>
          <div className="flex-1 space-y-4 text-sm text-gray-400">
            <div className="p-4 bg-white/5 rounded-xl border border-white/5">
              <p className="text-white font-medium mb-1">Mô hình:</p>
              <p>Gemini 2.5 Flash Native Audio</p>
            </div>
            <div className="p-4 bg-white/5 rounded-xl border border-white/5">
              <p className="text-white font-medium mb-1">Độ trễ:</p>
              <p>{isActive ? '< 200ms (Cực thấp)' : 'N/A'}</p>
            </div>
            <div className="flex-1 flex items-end justify-center pb-4">
              <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="ml-2">{isActive ? 'Đang kết nối' : 'Ngoại tuyến'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 5. Search Module
const SearchModule = () => {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState('');
  const [sources, setSources] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: query,
        config: { tools: [{ googleSearch: {} }] }
      });
      setResult(response.text || '');
      setSources(response.candidates?.[0]?.groundingMetadata?.groundingChunks || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 h-full overflow-y-auto bg-[#0a0a0a]">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-3xl font-bold mb-8 flex items-center gap-3">
          <Search className="text-sky-400" />
          Smart Fact-Checker
        </h2>
        
        <div className="flex gap-4 mb-12">
          <div className="flex-1 glass p-2 rounded-2xl flex items-center">
            <Search className="ml-4 text-gray-500" />
            <input 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Hỏi về sự kiện mới nhất, tin tức, hoặc dữ liệu thực tế..."
              className="flex-1 bg-transparent border-none focus:ring-0 px-4 text-lg"
            />
          </div>
          <button 
            onClick={handleSearch}
            className="bg-sky-600 hover:bg-sky-500 px-8 rounded-2xl font-bold flex items-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" /> : 'Search'}
          </button>
        </div>

        {result && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="glass p-8 rounded-3xl leading-relaxed text-lg border border-sky-500/10">
              {result}
            </div>
            
            {sources.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Nguồn tham khảo:</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sources.map((src, i) => src.web && (
                    <a 
                      key={i} 
                      href={src.web.uri} 
                      target="_blank" 
                      className="p-4 glass rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between group"
                    >
                      <span className="truncate mr-4 text-sky-300 font-medium">{src.web.title || src.web.uri}</span>
                      <ChevronRight size={16} className="text-gray-600 group-hover:text-white" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// --- Main App ---

const App = () => {
  const [activeTab, setActiveTab] = useState('chat');

  const renderContent = () => {
    switch (activeTab) {
      case 'chat': return <ChatModule />;
      case 'image': return <ImageModule />;
      case 'video': return <VideoModule />;
      case 'live': return <LiveModule />;
      case 'search': return <SearchModule />;
      default: return <ChatModule />;
    }
  };

  return (
    <div className="flex h-screen w-full">
      {/* Sidebar */}
      <aside className="w-64 glass flex flex-col border-r border-white/5">
        <div className="p-6 flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-sky-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Zap size={24} className="text-white fill-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">NEXUS AI</h1>
        </div>
        
        <nav className="flex-1 mt-4">
          <SidebarItem icon={MessageSquare} label="AI Assistant" active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} />
          <SidebarItem icon={ImageIcon} label="Image Forge" active={activeTab === 'image'} onClick={() => setActiveTab('image')} />
          <SidebarItem icon={VideoIcon} label="Video Studio" active={activeTab === 'video'} onClick={() => setActiveTab('video')} />
          <SidebarItem icon={Mic} label="Live Session" active={activeTab === 'live'} onClick={() => setActiveTab('live')} />
          <SidebarItem icon={Search} label="Smart Search" active={activeTab === 'search'} onClick={() => setActiveTab('search')} />
        </nav>
        
        <div className="p-6 border-t border-white/5">
          <div className="flex items-center gap-3 p-3 glass rounded-xl cursor-pointer hover:bg-white/5">
            <div className="w-8 h-8 rounded-full bg-sky-900/50 border border-sky-500/30 flex items-center justify-center text-sky-400 text-xs font-bold">SN</div>
            <div className="flex-1">
              <p className="text-xs font-bold text-white">Senior Eng</p>
              <p className="text-[10px] text-gray-500">Local Instance</p>
            </div>
            <Settings size={14} className="text-gray-500" />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4 z-50">
          <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-emerald-500 uppercase">System Online</span>
          </div>
        </div>
        {renderContent()}
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
