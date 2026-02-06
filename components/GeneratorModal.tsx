
import React, { useState } from 'react';
import { X, Sparkles, Loader2, Image as ImageIcon } from 'lucide-react';
import { AspectRatio } from '../types';

interface GeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (prompt: string, aspectRatio: AspectRatio) => Promise<void>;
}

export const GeneratorModal: React.FC<GeneratorModalProps> = ({ isOpen, onClose, onGenerate }) => {
  const [prompt, setPrompt] = useState('');
  const [ratio, setRatio] = useState<AspectRatio>(AspectRatio.SQUARE);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      await onGenerate(prompt, ratio);
      setPrompt('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to generate image. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const ratios = [
    { value: AspectRatio.SQUARE, label: 'Square (1:1)' },
    { value: AspectRatio.PORTRAIT, label: 'Portrait (3:4)' },
    { value: AspectRatio.LANDSCAPE, label: 'Landscape (4:3)' },
    { value: AspectRatio.WIDE, label: 'Wide (16:9)' },
    { value: AspectRatio.TALL, label: 'Story (9:16)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
          <div className="flex items-center gap-2 text-white">
            <Sparkles className="text-yellow-400" size={20} />
            <h2 className="text-lg font-semibold">Generate with Gemini</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
            disabled={isGenerating}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Prompt</label>
                <textarea
                    id="gen-prompt"
                    name="prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the image you want to create... e.g., 'A futuristic city made of crystal at sunset'"
                    className="w-full h-32 bg-black/40 border border-white/10 rounded-xl p-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                    disabled={isGenerating}
                />
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Aspect Ratio</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ratios.map((r) => (
                        <button
                            key={r.value}
                            type="button"
                            onClick={() => setRatio(r.value)}
                            className={`px-3 py-2 text-xs rounded-lg border transition-all ${
                                ratio === r.value 
                                ? 'bg-primary text-white border-primary' 
                                : 'bg-transparent text-gray-400 border-white/10 hover:border-white/30'
                            }`}
                            disabled={isGenerating}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg">
                    {error}
                </div>
            )}

            <div className="flex justify-end pt-2">
                <button
                    type="submit"
                    disabled={!prompt.trim() || isGenerating}
                    className={`flex items-center justify-center w-full py-3 rounded-xl font-medium transition-all ${
                        !prompt.trim() || isGenerating
                        ? 'bg-white/5 text-gray-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-primary to-blue-600 text-white hover:shadow-lg hover:shadow-primary/25'
                    }`}
                >
                    {isGenerating ? (
                        <>
                            <Loader2 size={18} className="animate-spin mr-2" />
                            Dreaming...
                        </>
                    ) : (
                        <>
                            <Sparkles size={18} className="mr-2" />
                            Generate Image
                        </>
                    )}
                </button>
            </div>
        </form>
      </div>
    </div>
  );
};
