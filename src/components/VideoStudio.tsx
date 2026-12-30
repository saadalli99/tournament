import React, { useState, useEffect } from 'react';
import { useTournaments } from '../context/TournamentContext';
import {
  Video,
  Sparkles,
  Download,
  Share2,
  Film,
  Play,
  RotateCcw,
  Monitor,
  Smartphone,
  Flame,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2
} from 'lucide-react';

interface GeneratedVideo {
  id: string;
  url: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  createdAt: string;
}

interface VideoStudioProps {
  initialPrompt?: string;
  onOpenCashier?: () => void;
}

const PROMPT_PRESETS = [
  {
    title: 'Free Fire Bermuda Grand Finals',
    game: 'Free Fire',
    prompt: 'Cinematic 4K eSports hype trailer for Free Fire Bermuda Grand Finals, dramatic lightning, neon crimson red stage, cheering stadium crowd, intense fast-paced action.'
  },
  {
    title: 'PUBG Mobile Erangel Military Rush',
    game: 'PUBG Mobile',
    prompt: 'Epic cinematic slow-motion PUBG Mobile squad rush through colored smoke grenade on Erangel Military Base bridge, intense tactical battlefield warfare.'
  },
  {
    title: 'Netflix Tournament Trophy Ceremony',
    game: 'eSports',
    prompt: 'Grand championship ceremony in an ultra-modern dark eSports arena, glittering golden trophy under Netflix crimson red spotlights, confetti explosion, cheering pro gaming champions.'
  },
  {
    title: 'AWM Sniper One-Shot Climax',
    game: 'PUBG Mobile',
    prompt: 'High octane cinematic sniper camera tracking an AWM bullet flying through rainstorm in a dark neon cyberpunk battleground, hyper-realistic reflections.'
  }
];

const DEFAULT_SAMPLE_VIDEOS: GeneratedVideo[] = [
  {
    id: 'sample-ff-16x9',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    prompt: 'Free Fire Bermuda Grand Finals - Cinematic 4K arena trailer with crimson lighting, cheering crowd, and neon battle stage.',
    aspectRatio: '16:9',
    duration: '10s',
    createdAt: 'Featured (16:9)'
  },
  {
    id: 'sample-pubg-9x16',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    prompt: 'PUBG Mobile Squad Rush - Tactical smoke assault through Erangel Military Base bridge in vertical mobile reel format.',
    aspectRatio: '9:16',
    duration: '10s',
    createdAt: 'Mobile Reel (9:16)'
  }
];

const VIDEO_DRAFT_KEY = 'netflix_video_studio_draft';

export const VideoStudio: React.FC<VideoStudioProps> = ({ initialPrompt = '' }) => {
  const { showToast } = useTournaments();
  const savedDraft = React.useMemo(() => {
    try {
      const raw = localStorage.getItem(VIDEO_DRAFT_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }, []);

  const [prompt, setPrompt] = useState(initialPrompt || savedDraft.prompt || PROMPT_PRESETS[0].prompt);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>(
    savedDraft.aspectRatio === '9:16' ? '9:16' : '16:9'
  );
  const [duration, setDuration] = useState<'5s' | '10s'>(
    savedDraft.duration === '5s' ? '5s' : '10s'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationSeconds, setGenerationSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VIDEO_DRAFT_KEY, JSON.stringify({ prompt, aspectRatio, duration }));
    } catch {
      // Ignore storage errors
    }
  }, [prompt, aspectRatio, duration]);

  // History of generated videos (defaults to demo trailers)
  const [history, setHistory] = useState<GeneratedVideo[]>(() => {
    try {
      const saved = localStorage.getItem('netflix_generated_videos');
      return saved ? JSON.parse(saved) : DEFAULT_SAMPLE_VIDEOS;
    } catch {
      return DEFAULT_SAMPLE_VIDEOS;
    }
  });

  const [currentVideo, setCurrentVideo] = useState<GeneratedVideo | null>(() => {
    return history[0] || DEFAULT_SAMPLE_VIDEOS[0];
  });

  useEffect(() => {
    try {
      localStorage.setItem('netflix_generated_videos', JSON.stringify(history));
    } catch {
      // Ignore quota storage limits
    }
  }, [history]);

  // Generation timer
  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      setGenerationSeconds(0);
      interval = setInterval(() => {
        setGenerationSeconds(prev => prev + 1);
      }, 1000);
    } else {
      setGenerationSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setErrorMessage('Please enter a description for your video.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          duration
        })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Live AI video generation requires the Node.js backend server. On static hosting (like GitHub Pages), you can still browse and play the featured trailers.'
        );
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Video generation failed. Please try again.');
      }

      const newVideo: GeneratedVideo = {
        id: `vid-${Date.now()}`,
        url: data.videoUrl,
        prompt: prompt.trim(),
        aspectRatio,
        duration,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setCurrentVideo(newVideo);
      setHistory(prev => [newVideo, ...prev]);
    } catch (err: any) {
      console.warn('[Video Generation Notice]:', err);
      setErrorMessage(
        err.message || 'Video generation encountered an error. Please verify your connection and try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (video: GeneratedVideo) => {
    const a = document.createElement('a');
    a.href = video.url;
    a.download = `netflix-tournament-trailer-${video.id}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#262626]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E50914] mb-1.5">
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>AI Studio · Gemini Omni Flash 1.2</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight font-['Outfit']">
            AI VIDEO STUDIO
          </h1>
          <p className="text-sm text-[#888888] mt-1 max-w-2xl">
            Generate cinematic 4K eSports tournament trailers, clan hype videos, and match intros directly from text prompts using Google Gemini Omni Flash.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1F1F1F] rounded-lg border border-[#333333] text-xs">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping" />
            <span className="text-[#AAAAAA]">Engine:</span>
            <span className="font-mono text-white font-bold">gemini-omni-1.2-flash</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Input Form & Controls (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Prompt Section */}
          <div className="bg-[#181818] border border-[#2B2B2B] rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Film className="w-4 h-4 text-[#E50914]" />
                Video Description / Prompt
              </label>
              <span className="text-[11px] text-[#666666] font-mono">
                {prompt.length} characters
              </span>
            </div>

            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              disabled={isGenerating}
              rows={4}
              placeholder="Describe your eSports trailer, characters, arena atmosphere, lighting, camera angles, or gameplay action..."
              className="w-full bg-[#121212] border border-[#2F2F2F] focus:border-[#E50914] focus:ring-1 focus:ring-[#E50914] rounded-lg p-3 text-sm text-white placeholder-[#555555] resize-none outline-none transition-all disabled:opacity-50"
            />

            {/* Quick Inspiration Presets */}
            <div className="mt-4">
              <span className="text-[11px] font-semibold text-[#888888] uppercase tracking-wider block mb-2">
                Suggested eSports Trailer Prompts:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PROMPT_PRESETS.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrompt(p.prompt)}
                    disabled={isGenerating}
                    className="text-left p-2.5 bg-[#1F1F1F] hover:bg-[#262626] border border-[#2B2B2B] hover:border-[#E50914]/50 rounded-lg transition-colors group text-xs disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between text-[#CCCCCC] group-hover:text-white font-medium mb-1">
                      <span>{p.title}</span>
                      <span className="text-[10px] text-[#E50914] font-bold uppercase">{p.game}</span>
                    </div>
                    <p className="text-[11px] text-[#777777] line-clamp-2 leading-relaxed">
                      {p.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Aspect Ratio & Format Controls */}
          <div className="bg-[#181818] border border-[#2B2B2B] rounded-xl p-5 shadow-lg">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Video className="w-4 h-4 text-[#E50914]" />
              Video Settings
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Aspect Ratio Selector */}
              <div>
                <label className="text-[11px] font-semibold text-[#888888] uppercase tracking-wider block mb-2">
                  Aspect Ratio
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAspectRatio('16:9')}
                    disabled={isGenerating}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-bold uppercase transition-all ${
                      aspectRatio === '16:9'
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-md shadow-[#E50914]/20'
                        : 'bg-[#1F1F1F] border-[#2F2F2F] text-[#888888] hover:text-white'
                    }`}
                  >
                    <Monitor className="w-4 h-4" />
                    <span>16:9 Landscape</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAspectRatio('9:16')}
                    disabled={isGenerating}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-bold uppercase transition-all ${
                      aspectRatio === '9:16'
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-md shadow-[#E50914]/20'
                        : 'bg-[#1F1F1F] border-[#2F2F2F] text-[#888888] hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>9:16 Portrait</span>
                  </button>
                </div>
                <span className="text-[10px] text-[#666666] mt-1.5 block">
                  {aspectRatio === '16:9' ? 'Best for YouTube, Desktops, Match Streams' : 'Best for Mobile, TikTok, Reels, Shorts'}
                </span>
              </div>

              {/* Clip Duration Selector */}
              <div>
                <label className="text-[11px] font-semibold text-[#888888] uppercase tracking-wider block mb-2">
                  Duration
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDuration('5s')}
                    disabled={isGenerating}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-bold uppercase transition-all ${
                      duration === '5s'
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-md shadow-[#E50914]/20'
                        : 'bg-[#1F1F1F] border-[#2F2F2F] text-[#888888] hover:text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>5 Seconds</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDuration('10s')}
                    disabled={isGenerating}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-xs font-bold uppercase transition-all ${
                      duration === '10s'
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-md shadow-[#E50914]/20'
                        : 'bg-[#1F1F1F] border-[#2F2F2F] text-[#888888] hover:text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>10 Seconds</span>
                  </button>
                </div>
                <span className="text-[10px] text-[#666666] mt-1.5 block">
                  Rendered at 720p HD resolution with temporal smoothing
                </span>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mt-4 p-3 bg-red-950/40 border border-red-800/60 rounded-lg flex items-start gap-2 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold">Generation Error: </span>
                  {errorMessage}
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="mt-5">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="w-full py-4 bg-[#E50914] hover:bg-[#B81D24] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold uppercase tracking-wider rounded-lg shadow-xl shadow-[#E50914]/25 transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                    <span>Generating Video with Gemini Omni Flash... ({generationSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 text-white" />
                    <span>Generate Video Trailer</span>
                  </>
                )}
              </button>
              {isGenerating && (
                <p className="text-[11px] text-[#888888] text-center mt-2.5 animate-pulse">
                  Rendering frames with gemini-omni-1.2-flash. Video synthesis usually takes 20 to 60 seconds...
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Player & Output Showcase (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Video Player Screen */}
          <div className="bg-[#181818] border border-[#2B2B2B] rounded-xl overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[#262626] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                <Play className="w-4 h-4 text-[#E50914]" />
                <span>Trailer Preview</span>
              </div>
              {currentVideo && (
                <span className="text-[10px] font-mono bg-[#222222] text-[#888888] px-2 py-0.5 rounded border border-[#333333]">
                  {currentVideo.aspectRatio} · {currentVideo.duration}
                </span>
              )}
            </div>

            <div className="p-4 flex items-center justify-center bg-[#0D0D0D] min-h-[340px]">
              {isGenerating ? (
                <div className="text-center p-8 max-w-sm">
                  <div className="relative w-16 h-16 mx-auto mb-4">
                    <div className="absolute inset-0 rounded-full border-4 border-[#E50914]/20 animate-pulse" />
                    <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#E50914] animate-spin" />
                    <Film className="w-6 h-6 text-[#E50914] absolute inset-0 m-auto" />
                  </div>
                  <h4 className="text-sm font-bold text-white uppercase font-['Outfit'] mb-1">
                    Synthesizing Video Trailer
                  </h4>
                  <p className="text-xs text-[#888888] mb-3">
                    Gemini Omni Flash is computing motion, lighting, and visual consistency for your prompt.
                  </p>
                  <span className="font-mono text-xs text-[#E50914] bg-[#1F1F1F] px-3 py-1 rounded-full border border-[#2B2B2B]">
                    Elapsed: {generationSeconds}s
                  </span>
                </div>
              ) : currentVideo ? (
                <div className="w-full flex flex-col items-center">
                  <div
                    className={`w-full overflow-hidden rounded-lg bg-black flex items-center justify-center ${
                      currentVideo.aspectRatio === '9:16'
                        ? 'max-w-[240px] aspect-[9/16]'
                        : 'aspect-[16/9]'
                    }`}
                  >
                    <video
                      src={currentVideo.url}
                      controls
                      autoPlay
                      loop
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="w-full mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleDownload(currentVideo)}
                      className="flex-1 py-2 px-3 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase rounded-lg transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download MP4</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard?.writeText) {
                          navigator.clipboard
                            .writeText(currentVideo.prompt)
                            .then(() => showToast('Prompt copied to clipboard!'))
                            .catch(() => showToast('Could not access clipboard.'));
                        } else {
                          showToast('Clipboard not supported in this browser.');
                        }
                      }}
                      title="Copy Prompt"
                      className="py-2 px-3 bg-[#222222] hover:bg-[#2C2C2C] text-white text-xs font-medium rounded-lg border border-[#333333] transition-colors flex items-center gap-1.5"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Prompt</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center p-8 max-w-sm">
                  <div className="w-14 h-14 rounded-full bg-[#1F1F1F] flex items-center justify-center mx-auto mb-3 border border-[#2B2B2B]">
                    <Video className="w-6 h-6 text-[#555555]" />
                  </div>
                  <h4 className="text-sm font-bold text-white uppercase font-['Outfit'] mb-1">
                    No Video Generated Yet
                  </h4>
                  <p className="text-xs text-[#888888]">
                    Enter a prompt and click "Generate Video Trailer" to synthesize your first high-definition tournament clip.
                  </p>
                </div>
              )}
            </div>

            {currentVideo && (
              <div className="p-4 bg-[#141414] border-t border-[#262626]">
                <span className="text-[10px] text-[#666666] uppercase tracking-wider font-bold block mb-1">
                  Active Prompt:
                </span>
                <p className="text-xs text-[#AAAAAA] line-clamp-3">
                  "{currentVideo.prompt}"
                </p>
              </div>
            )}
          </div>

          {/* Video History Gallery */}
          {history.length > 0 && (
            <div className="bg-[#181818] border border-[#2B2B2B] rounded-xl p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-[#E50914]" />
                  Session History ({history.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-[10px] text-[#666666] hover:text-red-400 uppercase transition-colors"
                >
                  Clear History
                </button>
              </div>

              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {history.map(item => (
                  <div
                    key={item.id}
                    onClick={() => setCurrentVideo(item)}
                    className={`p-2.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      currentVideo?.id === item.id
                        ? 'bg-[#222222] border-[#E50914]'
                        : 'bg-[#141414] border-[#262626] hover:border-[#383838]'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-white font-medium truncate">
                        {item.prompt}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-[#888888]">
                        <span className="font-mono text-[#E50914] font-bold">{item.aspectRatio}</span>
                        <span>·</span>
                        <span>{item.duration}</span>
                        <span>·</span>
                        <span>{item.createdAt}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleDownload(item);
                      }}
                      title="Download Video"
                      className="p-1.5 bg-[#252525] hover:bg-[#E50914] text-white rounded transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
