
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ProcessingStatus, RefinedParagraph } from './types';
import * as geminiService from './services/geminiService';
import Spinner from './components/Spinner';

const sampleChapter = `The old clock tower stood silent, its face obscured by ivy. Elias adjusted the pack on his shoulders, the worn leather groaning in protest. He'd been walking for what felt like days, the same grey sky pressing down on him. The village was supposed to be just over this ridge, but every ridge seemed to reveal another just like it. His mission was simple, yet felt monumental: deliver the sealed letter to the elder. He couldn't shake the feeling that he was being followed. A twig snapped behind him. He spun around, hand instinctively going to the hilt of his short sword. Nothing. Just the wind whispering through the gnarled trees.

He pushed on, his boots sinking into the muddy path. The air grew colder, and a fine mist began to settle, clinging to his cloak like a shroud. He remembered his grandmother's stories of these woods, tales of mischievous sprites and darker things. He had dismissed them as folklore, but out here, alone, they felt chillingly real. The weight of the letter seemed to grow heavier with each step, a constant reminder of the promise he'd made.

Finally, through the thickening fog, he saw it. A single flickering light, a beacon in the gloom. The village. A wave of relief washed over him, so potent it almost buckled his knees. He picked up his pace, the light growing brighter, promising warmth and an end to his journey. He hoped the elder was waiting. He hoped the contents of the letter were worth the journey.`;

type ProcessLogState = 'pending' | 'active' | 'done';
interface ProcessLog {
  analysis: ProcessLogState;
  deconstruction: ProcessLogState;
  refinement: ProcessLogState;
  assembly: ProcessLogState;
}

const App: React.FC = () => {
  const [chapterText, setChapterText] = useState<string>(sampleChapter);
  const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  
  const [analysis, setAnalysis] = useState<string>('');
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [refinedParagraphs, setRefinedParagraphs] = useState<RefinedParagraph[]>([]);
  const [copied, setCopied] = useState<boolean>(false);

  const [processLog, setProcessLog] = useState<ProcessLog>({
    analysis: 'pending',
    deconstruction: 'pending',
    refinement: 'pending',
    assembly: 'pending',
  });

  const isProcessing = useMemo(() => 
    status === ProcessingStatus.ANALYZING || status === ProcessingStatus.REFINING, 
  [status]);

  const progress = useMemo(() => {
    if (status === ProcessingStatus.IDLE) return 0;
    if (status === ProcessingStatus.DONE) return 100;
    
    let calculatedProgress = 0;
    if (processLog.analysis === 'active') calculatedProgress = 5;
    if (processLog.analysis === 'done') calculatedProgress = 10;
    if (processLog.deconstruction === 'done') calculatedProgress += 5;
    if (processLog.refinement === 'active' || processLog.refinement === 'done') {
      const refinementProgress = (refinedParagraphs.length / (paragraphs.length || 1)) * 80;
      calculatedProgress += refinementProgress;
    }
    if (processLog.assembly === 'active') calculatedProgress = 98;

    return Math.min(calculatedProgress, 100);
  }, [processLog, refinedParagraphs, paragraphs, status]);


  const handleRefine = useCallback(async () => {
    if (!chapterText.trim()) {
      setError("Chapter text cannot be empty.");
      return;
    }
    
    // Reset states
    setStatus(ProcessingStatus.ANALYZING);
    setError(null);
    setAnalysis('');
    setParagraphs([]);
    setRefinedParagraphs([]);
    setProcessLog({
      analysis: 'active',
      deconstruction: 'pending',
      refinement: 'pending',
      assembly: 'pending',
    });

    try {
      // 1. Analyze the whole chapter for context
      const chapterAnalysis = await geminiService.analyzeChapter(chapterText);
      setAnalysis(chapterAnalysis);
      setProcessLog(prev => ({ ...prev, analysis: 'done', deconstruction: 'active' }));
      
      const originalParagraphs = chapterText.split('\n').filter(p => p.trim() !== '');
      setParagraphs(originalParagraphs);
      setProcessLog(prev => ({ ...prev, deconstruction: 'done', refinement: 'active' }));

      setStatus(ProcessingStatus.REFINING);

      // 2. Fire off all paragraph refinement requests in parallel
      const refinementPromises = originalParagraphs.map((para, index) =>
        geminiService.refineParagraph(para, chapterAnalysis)
          .then(refinedText => {
            const newRefinedPara: RefinedParagraph = { id: index, original: para, refined: refinedText };
            setRefinedParagraphs(prev => [...prev, newRefinedPara].sort((a,b) => a.id - b.id));
          })
      );

      // 3. Wait for all promises to resolve
      await Promise.all(refinementPromises);
      setProcessLog(prev => ({ ...prev, refinement: 'done', assembly: 'active' }));

      // 4. Final assembly step (simulated for UX)
      await new Promise(res => setTimeout(res, 500));
      setProcessLog(prev => ({ ...prev, assembly: 'done' }));
      
      // 5. Mark the process as complete
      setStatus(ProcessingStatus.DONE);

    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred.");
      setStatus(ProcessingStatus.ERROR);
    }
  }, [chapterText]);

  const handleReset = () => {
    setChapterText(sampleChapter);
    setStatus(ProcessingStatus.IDLE);
    setError(null);
    setAnalysis('');
    setParagraphs([]);
    setRefinedParagraphs([]);
    setCopied(false);
    setProcessLog({
      analysis: 'pending',
      deconstruction: 'pending',
      refinement: 'pending',
      assembly: 'pending',
    });
  };
  
  const handleCopyToClipboard = () => {
    const finalText = refinedParagraphs
      .map(p => p.refined)
      .join('\n\n');
    navigator.clipboard.writeText(finalText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const ProcessLogItem: React.FC<{
    status: ProcessLogState;
    text: string;
    details?: string;
  }> = ({ status, text, details }) => {
    const getIcon = () => {
      switch (status) {
        case 'active': return <Spinner className="w-5 h-5 text-sky-400" />;
        case 'done': return <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>;
        case 'pending': return <div className="w-5 h-5 flex items-center justify-center"><div className="w-2 h-2 rounded-full bg-slate-600"></div></div>;
      }
    };
    
    return (
      <li className={`flex items-start gap-3 transition-all duration-300 ${status === 'pending' ? 'text-slate-500' : 'text-slate-200'}`}>
        <div className="mt-1">{getIcon()}</div>
        <div className="flex-1">
          <span className={`${status === 'active' && 'font-semibold text-sky-400'}`}>{text}</span>
          {details && <span className="ml-2 text-slate-400">{details}</span>}
        </div>
      </li>
    );
  };
  
  const getDynamicStatusMessage = () => {
    if (processLog.analysis === 'active') return 'Reading the chapter to understand its core essence...';
    if (processLog.deconstruction === 'active') return 'Breaking down the narrative into processable chunks...';
    if (processLog.refinement === 'active') return 'Dispatching paragraphs to our AI team for parallel refinement...';
    if (processLog.assembly === 'active') return 'Assembling the newly refined chapter...';
    if (status === ProcessingStatus.DONE) return 'Refinement complete!';
    return 'An error occurred.';
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-300 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-white bg-clip-text text-transparent bg-gradient-to-r from-sky-400 to-blue-500 pb-2">
            AI Chapter Refiner
          </h1>
          <p className="mt-2 text-lg text-slate-400">
            Deconstruct, analyze, and intelligently rewrite your story, one paragraph at a time.
          </p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Input and Controls */}
          <div className="flex flex-col gap-6">
            <div className="bg-slate-800/50 rounded-lg p-6 shadow-lg">
              <label htmlFor="chapter-input" className="block text-lg font-semibold mb-3 text-white">
                Paste Your Chapter
              </label>
              <textarea
                id="chapter-input"
                value={chapterText}
                onChange={(e) => setChapterText(e.target.value)}
                placeholder="Enter your story chapter here..."
                className="w-full h-96 bg-slate-900 border border-slate-700 rounded-md p-4 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors text-slate-300 resize-none"
                disabled={isProcessing}
              />
            </div>
            <div className="flex items-center gap-4">
               {status === ProcessingStatus.IDLE || status === ProcessingStatus.ERROR ? (
                <button
                    onClick={handleRefine}
                    disabled={isProcessing}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-sky-600 text-white font-semibold rounded-md hover:bg-sky-500 disabled:bg-slate-600 disabled:cursor-not-allowed transition-all shadow-md transform hover:scale-105"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
                    Refine Chapter
                </button>
               ) : (
                <button
                    onClick={handleReset}
                    className="w-full px-6 py-3 bg-slate-700 text-white font-semibold rounded-md hover:bg-slate-600 transition-colors shadow-md"
                >
                    Start Over
                </button>
               )}
            </div>
             {error && <div className="bg-red-900/50 border border-red-700 text-red-300 p-4 rounded-md">{error}</div>}
          </div>

          {/* Right Column: Output */}
          <div className="bg-slate-800/50 rounded-lg p-6 shadow-lg min-h-[30rem] flex flex-col">
            <h2 className="text-xl font-semibold mb-4 text-white">Refinement Process</h2>
            {status === ProcessingStatus.IDLE && (
              <div className="flex-grow flex items-center justify-center text-center text-slate-500">
                <p>Your refined chapter will appear here step-by-step.</p>
              </div>
            )}
            
            {isProcessing && (
              <div className="flex-grow flex flex-col justify-center items-center text-center text-slate-400 space-y-6">
                <div className="w-full bg-slate-900/50 border border-slate-700 rounded-lg p-6">
                    <ul className="space-y-4 text-left">
                        <ProcessLogItem status={processLog.analysis} text="Analyze Chapter Context" />
                        <ProcessLogItem status={processLog.deconstruction} text="Deconstruct into Paragraphs" details={processLog.deconstruction === 'done' ? `(${paragraphs.length} found)` : ''} />
                        <ProcessLogItem status={processLog.refinement} text="Parallel Paragraph Refinement" details={processLog.refinement !== 'pending' ? `(${refinedParagraphs.length}/${paragraphs.length})` : ''} />
                        <ProcessLogItem status={processLog.assembly} text="Assemble Final Chapter" />
                    </ul>
                </div>
                 <div className="w-full text-center">
                    <p className="text-lg text-slate-300 h-6">{getDynamicStatusMessage()}</p>
                    <div className="w-full bg-slate-700 rounded-full h-2.5 mt-4">
                        <div className="bg-gradient-to-r from-sky-500 to-blue-500 h-2.5 rounded-full" style={{ width: `${progress}%`, transition: 'width 0.5s ease-in-out' }}></div>
                    </div>
                 </div>
              </div>
            )}
            
            {(status === ProcessingStatus.DONE || (status === ProcessingStatus.ERROR && analysis)) && (
              <div className="flex-grow space-y-6 overflow-y-auto pr-2">
                {analysis && (
                  <div className="p-4 bg-slate-900/70 rounded-md border border-slate-700 animate-fade-in">
                    <h3 className="font-bold text-sky-400 mb-2">Chapter Analysis</h3>
                    <p className="text-slate-300 whitespace-pre-wrap">{analysis}</p>
                  </div>
                )}
                
                {refinedParagraphs.length > 0 && (
                  <div className="animate-fade-in" style={{animationDelay: '200ms'}}>
                    <h3 className="font-bold text-sky-400 mb-2">Refined Chapter</h3>
                    <div className="prose prose-invert prose-p:text-slate-300 prose-p:my-3 text-slate-300 space-y-4">
                      {refinedParagraphs
                        .map((p) => (
                          <p key={p.id}>{p.refined}</p>
                      ))}
                    </div>
                  </div>
                )}

                {status === ProcessingStatus.DONE && (
                  <div className="sticky bottom-0 bg-slate-800/50 py-4 backdrop-blur-sm">
                    <button 
                      onClick={handleCopyToClipboard} 
                      className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white font-semibold rounded-md hover:bg-emerald-500 transition-colors shadow-md"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                      {copied ? 'Copied!' : 'Copy to Clipboard'}
                    </button>
                  </div>
                )}

              </div>
            )}
          </div>
        </main>
      </div>
       <style>{`
          @keyframes fade-in {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .animate-fade-in {
            animation: fade-in 0.5s ease-out forwards;
          }
      `}</style>
    </div>
  );
};

export default App;
