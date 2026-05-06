/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  Download, 
  RefreshCw, 
  ArrowRight, 
  CheckCircle2, 
  Briefcase, 
  User, 
  Zap, 
  Moon,
  ChevronLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";

// Initialization - will fail fast if API key is missing
const getAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required for image generation.');
  }
  return new GoogleGenAI({ apiKey });
};

// --- Constants & Types ---

type AppState = 'landing' | 'upload' | 'style' | 'generating' | 'result';

interface HeadshotStyle {
  id: string;
  name: string;
  description: string;
  prompt: string;
  icon: typeof Briefcase;
}

const HEADSHOT_STYLES: HeadshotStyle[] = [
  {
    id: 'corporate',
    name: 'Corporate Elite',
    description: 'Classic studio setting for boardrooms and LinkedIn.',
    prompt: 'A professional corporate headshot. Photorealistic. Grey studio backdrop, Rembrandt lighting, subject wearing a tailored dark blazer. Sharp focus on facial features, neutral professional expression, polished skin texture.',
    icon: Briefcase
  },
  {
    id: 'tech',
    name: 'Modern Tech',
    description: 'Clean, bright office aesthetic for startups and tech.',
    prompt: 'A modern professional headshot. Photorealistic. Modern bright office background with soft bokeh, natural window lighting, subject wearing a premium minimalist quarter-zip. High-end digital camera quality, approachable expression.',
    icon: Zap
  },
  {
    id: 'outdoor',
    name: 'Natural Executive',
    description: 'Warm outdoor light for a personal yet professional feel.',
    prompt: 'A high-end professional portrait. Photorealistic. Outdoor park setting during golden hour, soft sunset light, blurred greenery background. Subject wearing a clean linen button-down. Warm, organic tones, sharp focus on eyes.',
    icon: User
  },
  {
    id: 'noir',
    name: 'Midnight Noir',
    description: 'Dramatic black and white for a bold creative look.',
    prompt: 'A dramatic professional headshot in black and white. High contrast, deep blacks, crisp highlights. Side lighting creates depth. Dark atmospheric studio background. Sophisticated and bold artistic style.',
    icon: Moon
  }
];

// --- Utilities ---

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Extract base64 part
      resolve(result.split(',')[1]);
    };
    reader.onerror = error => reject(error);
  });
};

// --- Components ---

export default function App() {
  const [state, setState] = useState<AppState>('landing');
  const [selfie, setSelfie] = useState<{ file: File; base64: string } | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<HeadshotStyle | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>('');

  const reset = () => {
    setState('landing');
    setSelfie(null);
    setSelectedStyle(null);
    setResultImage(null);
    setError(null);
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles && acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      const base64 = await fileToBase64(file);
      setSelfie({ file, base64 });
      setState('style');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    multiple: false
  } as any);

  const generateHeadshot = async () => {
    if (!selfie || !selectedStyle) return;

    setState('generating');
    setError(null);
    setIsProcessing(true);

    try {
      const ai = getAI();
      
      // Step 1: Analyze the selfie to get subject characteristics
      setGenerationStep('Analyzing facial structure and lighting...');
      const analysisResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { inlineData: { data: selfie.base64, mimeType: selfie.file.type } },
              { text: "Describe this person's physical appearance in detail for an artist to recreate their portrait. Focus on: gender, estimated age, hair color/style, eye color, skin tone, facial shape, and any notable features like glasses or facial hair. Be concise but specific. Do NOT mention the background or clothing." }
            ]
          }
        ]
      });
      const subjectDescription = analysisResponse.text || "a professional individual";

      // Step 2: Generate the final headshot
      setGenerationStep('Applying professional lighting and studio setting...');
      
      const finalPrompt = `${selectedStyle.prompt} The subject is: ${subjectDescription}. Recreate this person exactly but in this professional setting. Ensure the likeness is maintained. High resolution, 8k, professional photography.`;

      const generationResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: finalPrompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1"
          }
        }
      });

      // Find the image part
      let foundImage = false;
      for (const part of generationResponse.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setResultImage(`data:image/png;base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error('Model failed to return an image. Please try again.');
      }

      setState('result');
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "An unexpected error occurred. Please check your API key and try again.");
      setState('style');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-[#141414] font-sans selection:bg-[#E2D1C3] flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-50 px-6 pt-[env(safe-area-inset-top,24px)] pb-4 flex justify-between items-center bg-white/60 backdrop-blur-xl border-b border-black/5">
        <div 
          className="flex items-center gap-2 cursor-pointer group"
          onClick={reset}
        >
          <div className="w-8 h-8 rounded-full bg-[#141414] flex items-center justify-center text-white group-hover:scale-110 transition-transform">
            <Camera size={14} />
          </div>
          <span className="text-lg font-black tracking-tighter uppercase whitespace-nowrap">Aura Studio</span>
        </div>
        
        {state !== 'landing' && (
          <button 
            onClick={reset}
            className="h-8 px-3 rounded-full bg-black/5 text-[10px] font-bold tracking-widest uppercase flex items-center gap-2 active:scale-95 transition-transform"
          >
            <RefreshCw size={10} />
            Reset
          </button>
        )}
      </header>

      <main className="flex-1 pt-24 pb-[calc(env(safe-area-inset-bottom,20px)+80px)] px-5 overflow-y-auto overflow-x-hidden">
        <AnimatePresence mode="wait">
          {state === 'landing' && (
            <motion.section 
              key="landing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center text-center py-8 min-h-[70vh] justify-center"
            >
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="mb-8 px-4 py-1.5 rounded-full border border-black/10 text-[10px] font-bold tracking-[0.3em] uppercase"
              >
                Premier AI Studio
              </motion.div>
              <h1 className="text-6xl md:text-8xl font-black tracking-tighter leading-[0.85] mb-8 italic-serif">
                Identity, <br /> <span className="text-[#A39181]">Redefined.</span>
              </h1>
              <p className="text-base text-[#666] max-w-sm mb-12 leading-relaxed px-4">
                Professional portraiture powered by hyper-realistic generative intelligence. 
                Transcend the studio.
              </p>
              
              <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent pt-12 pb-[env(safe-area-inset-bottom,24px)]">
                <button 
                  onClick={() => setState('upload')}
                  className="w-full h-16 bg-[#141414] text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-3 active:scale-95 transition-transform shadow-2xl shadow-black/20"
                >
                  Enter Studio <ArrowRight size={20} />
                </button>
              </div>
            </motion.section>
          )}

          {state === 'upload' && (
            <motion.section 
              key="upload"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-xl mx-auto"
            >
              <div className="mb-8">
                <h2 className="text-3xl font-bold mb-2 italic-serif">Source Capture</h2>
                <p className="text-sm text-[#666]">Upload a selfie from your gallery or use your camera.</p>
              </div>

              <div 
                {...getRootProps()} 
                className={`
                  aspect-[3/4] border-2 border-dashed rounded-[32px] flex flex-col items-center justify-center cursor-pointer transition-all duration-500
                  ${isDragActive ? 'border-[#A39181] bg-[#A39181]/5 scale-[0.98]' : 'border-black/5 bg-white hover:border-[#A39181]'}
                `}
              >
                <input {...getInputProps()} />
                <div className="w-20 h-20 rounded-3xl bg-[#F5F5F5] flex items-center justify-center mb-6 text-[#141414]">
                  <Upload size={32} />
                </div>
                <p className="text-xl font-bold mb-1">Select Photo</p>
                <p className="text-[#999] text-xs">Tap to choose or drag & drop</p>
              </div>

              <div className="mt-8 space-y-3">
                <div className="p-5 bg-white border border-black/5 rounded-2xl flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-widest">Natural Light</h4>
                    <p className="text-[10px] text-[#999]">Ensure focus on facial features</p>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {state === 'style' && (
            <motion.section 
              key="style"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto pb-24"
            >
              <div className="mb-8">
                <h2 className="text-3xl font-bold mb-2 italic-serif">Curated Style</h2>
                <p className="text-sm text-[#666]">Select the blueprint for your transformation.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {HEADSHOT_STYLES.map((style) => (
                  <motion.div
                    key={style.id}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setSelectedStyle(style)}
                    className={`
                      relative p-5 rounded-[24px] cursor-pointer border-2 transition-all flex flex-col justify-between aspect-square
                      ${selectedStyle?.id === style.id ? 'border-[#141414] bg-[#141414] text-white shadow-xl shadow-black/10' : 'border-black/5 bg-white'}
                    `}
                  >
                    <div className={`
                      w-10 h-10 rounded-xl flex items-center justify-center transition-colors
                      ${selectedStyle?.id === style.id ? 'bg-white/10 text-white' : 'bg-black/5 text-[#141414]'}
                    `}>
                      <style.icon size={20} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold mb-1 leading-tight">{style.name}</h3>
                      <p className={`text-[9px] leading-tight line-clamp-2 ${selectedStyle?.id === style.id ? 'text-white/60' : 'text-[#999]'}`}>
                        {style.description}
                      </p>
                    </div>
                    {selectedStyle?.id === style.id && (
                      <div className="absolute top-3 right-3 text-white">
                        <CheckCircle2 size={16} />
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent pt-10 pb-[env(safe-area-inset-bottom,24px)]">
                <button 
                  disabled={!selectedStyle}
                  onClick={generateHeadshot}
                  className={`
                    w-full h-16 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 scale-transition
                    ${selectedStyle ? 'bg-[#A39181] text-white shadow-2xl shadow-[#A39181]/40 active:scale-95' : 'bg-[#EEE] text-[#999] cursor-not-allowed'}
                  `}
                >
                  <Sparkles size={20} />
                  Apply Identity
                </button>
              </div>
            </motion.section>
          )}

          {state === 'generating' && (
            <motion.section 
              key="generating"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center min-h-[70vh] text-center"
            >
              <div className="relative mb-12">
                <div className="w-24 h-24 rounded-full border-4 border-black/5 border-t-[#A39181] animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#A39181]/10 flex items-center justify-center">
                      <Camera size={20} className="text-[#A39181]" />
                    </div>
                  </motion.div>
                </div>
              </div>
              
              <h2 className="text-3xl font-bold mb-4 italic-serif">Mastering.</h2>
              <div className="px-4 py-1 rounded-full bg-[#141414] text-[10px] text-white font-mono tracking-widest uppercase mb-4">
                {generationStep}
              </div>
              <p className="text-[#999] text-xs max-w-[240px] leading-relaxed">
                Applying professional lighting grids and studio-grade textures...
              </p>
            </motion.section>
          )}

          {state === 'result' && resultImage && (
            <motion.section 
              key="result"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center max-w-xl mx-auto"
            >
              <div className="relative w-full aspect-square rounded-[40px] overflow-hidden shadow-3xl bg-[#F5F5F5] mb-10 group">
                <img 
                  src={resultImage} 
                  alt="Final Identity" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-6 left-6 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-black text-white tracking-[0.2em] uppercase">
                  Studio Out 01
                </div>
              </div>

              <div className="w-full text-center mb-10">
                <h2 className="text-4xl font-bold mb-3 italic-serif">New Identity.</h2>
                <p className="text-sm text-[#666] px-6">
                  Perfected for executive use. Mastered with {selectedStyle?.name} blueprint.
                </p>
              </div>

              <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent pt-10 pb-[env(safe-area-inset-bottom,24px)] flex flex-col gap-3">
                <a 
                  href={resultImage} 
                  download={`Aura-Studio-${selectedStyle?.id}.png`}
                  className="w-full h-16 bg-[#141414] text-white rounded-2xl font-bold flex items-center justify-center gap-3 active:scale-95 transition-transform"
                >
                  <Download size={20} />
                  Acquire Result
                </a>
                
                <button 
                  onClick={() => setState('style')}
                  className="w-full h-14 bg-black/5 text-[#141414] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <RefreshCw size={14} />
                  New Session
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&family=Playfair+Display:ital,wght@1,900&display=swap');
        
        body {
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }

        .italic-serif {
          font-family: 'Playfair Display', serif;
          font-style: italic;
        }

        .shadow-3xl {
          box-shadow: 0 30px 60px -12px rgba(0,0,0,0.25);
        }

        ::-webkit-scrollbar {
          display: none;
        }
      `}} />
    </div>
  );
}
