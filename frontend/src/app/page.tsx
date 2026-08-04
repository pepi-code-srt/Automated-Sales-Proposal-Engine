"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import axios from "axios";
import { Upload, FileAudio, Play, Pause, CheckCircle2, AlertCircle, BarChart3, MessageSquare, FileText, Loader2, XCircle, RefreshCw, Copy, Download, Clock, Users, MessageCircle, Check, Mail, FileDown, TrendingUp, X, Sun, Moon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import jsPDF from "jspdf";
import { useSearchParams, useRouter } from "next/navigation";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Types
interface Utterance {
  speaker: number;
  text: string;
  start: number;
  end: number;
}

interface Report {
  executive_summary: string;
  pain_points: string[];
  action_items: Array<string | { task: string; owner: string; by_date: string }>;
  suggested_proposal_markdown: string;
  tts_summary: string;
}

interface AnalysisResult {
  transcript: Utterance[];
  roles: Record<string, string>;
  report: Report;
  metadata?: {
    filename: string;
    duration_seconds: number;
    speakers_count: number;
  };
  analysis_id?: string;
}

const ANALYSIS_STEPS = [
  { id: 1, label: "Uploading", icon: Upload },
  { id: 2, label: "Transcribing", icon: MessageSquare },
  { id: 3, label: "Analyzing", icon: BarChart3 },
  { id: 4, label: "Complete", icon: CheckCircle2 },
];

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"summary" | "actions" | "proposal">("proposal");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTTSLoading, setIsTTSLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark-mode-invert');
    } else {
      document.documentElement.classList.remove('dark-mode-invert');
    }
  }, [isDarkMode]);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 25 * 1024 * 1024) {
        setError(`File too large. Maximum size is 25MB.`);
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    setResult(null);
    setError(null);
    setCurrentStep(1);

    const formData = new FormData();
    formData.append("file", file);

    try {
      setCurrentStep(2);
      await new Promise(r => setTimeout(r, 500));
      setCurrentStep(3);
      const response = await axios.post(`${API_URL}/api/analyze`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      setCurrentStep(4);
      setResult(response.data);
    } catch (error: any) {
      if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        setError("Backend Connection Error: The server is offline or unreachable. Please check if the backend is running.");
      } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        setError("Timeout Error: The analysis took too long. This can happen if the AI API is overloaded or the file is too large.");
      } else if (error.response?.status === 413) {
        setError("Upload Size Problem: The file exceeds the maximum allowed size on the server.");
      } else if (error.response?.status === 429) {
        setError("Usage Limit Error: API rate limit exceeded. Please wait a moment and try again.");
      } else if (error.response?.status >= 500) {
        const detail = String(error.response?.data?.detail || "");
        if (detail.includes("getaddrinfo") || detail.includes("NameResolutionError") || detail.includes("Max retries exceeded")) {
          setError(`Backend/API Error: ${detail} (Please check your internet connection)`);
        } else if (detail.includes("API_KEY not found") || detail.toLowerCase().includes("api key") || detail.includes("not set")) {
          setError(`Configuration Error: API key is not set. Please configure your .env file in the backend.`);
        } else {
          setError(`Backend/API Error: ${detail || "An internal error occurred with the AI provider (Deepgram or Gemini)."}`);
        }
      } else {
        setError(error.response?.data?.detail || error.message || "An unexpected error occurred during analysis.");
      }
      setCurrentStep(0);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTTS = async () => {
    if (!result?.report.tts_summary) return;
    setIsTTSLoading(true);
    try {
      const response = await axios.post(`${API_URL}/api/tts`, { text: result.report.tts_summary }, { responseType: 'blob', timeout: 30000 });
      const url = URL.createObjectURL(response.data);
      setAudioUrl(url);
      setTimeout(() => { audioRef.current?.play(); setIsPlaying(true); }, 100);
    } catch (error: any) {
      if (error.code === 'ERR_NETWORK') setError("Backend Connection Error: Cannot connect to the server to generate audio.");
      else if (error.response?.status === 429) setError("Usage Limit Error: TTS API rate limit exceeded.");
      else setError("Audio generation failed: An API or backend problem occurred.");
    }
    finally { setIsTTSLoading(false); }
  };

  const handleCopyProposal = async () => {
    if (!result?.report.suggested_proposal_markdown) return;
    await navigator.clipboard.writeText(result.report.suggested_proposal_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPDF = () => {
    if (!result) return;
    const doc = new jsPDF();
    const margin = 20;
    let y = margin;

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("Sales Call Analysis Report", margin, y);
    y += 15;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Executive Summary", margin, y);
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const summaryLines = doc.splitTextToSize(result.report.executive_summary, 170);
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 5 + 10;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Pain Points", margin, y);
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    result.report.pain_points.forEach((pt) => {
      const lines = doc.splitTextToSize(`• ${pt}`, 170);
      doc.text(lines, margin, y);
      y += lines.length * 5 + 3;
    });
    y += 5;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Action Items", margin, y);
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    result.report.action_items.forEach((item: any, i) => {
      let text = '';
      if (typeof item === 'string') {
        text = item;
      } else {
        const task = item.task || item.description || item.action || "Action Item";
        const owner = item.owner || item.assigned_to || "Unassigned";
        const date = item.by_date || item.deadline || item.due_date || "No due date";
        text = `${task} (${owner}, Due: ${date})`;
      }
      const lines = doc.splitTextToSize(`${i + 1}. ${text}`, 170);
      doc.text(lines, margin, y);
      y += lines.length * 5 + 3;
    });

    doc.save(`salesai-report-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handleDownloadMarkdown = () => {
    if (!result) return;
    const content = `# Sales Call Analysis Report\n\n## Executive Summary\n${result.report.executive_summary}\n\n## Pain Points\n${result.report.pain_points.map(p => `- ${p}`).join('\n')}\n\n## Action Items\n${result.report.action_items.map((item, i) => typeof item === 'string' ? `${i + 1}. ${item}` : `${i + 1}. ${item.task} (Owner: ${item.owner}, Due: ${item.by_date})`).join('\n')}\n\n## Draft Proposal\n${result.report.suggested_proposal_markdown}\n\n---\nGenerated by Salesai`;
    const blob = new Blob([content], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `salesai-report-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
  };

  const handleSendEmail = async () => {
    if (!result || !emailAddress) return;
    setIsSendingEmail(true);
    try {
      const htmlContent = `<h1>Sales Call Analysis Report</h1><h2>Executive Summary</h2><p>${result.report.executive_summary}</p><h2>Pain Points</h2><ul>${result.report.pain_points.map(p => `<li>${p}</li>`).join('')}</ul><h2>Action Items</h2><ol>${result.report.action_items.map(item => `<li>${typeof item === 'string' ? item : `${item.task} (${item.owner})`}</li>`).join('')}</ol><p>Generated by Salesai</p>`;
      await axios.post(`${API_URL}/api/email-report`, { to_email: emailAddress, subject: "Salesai - Call Analysis Report", report_html: htmlContent });
      setEmailSent(true);
      setTimeout(() => { setShowEmailModal(false); setEmailSent(false); setEmailAddress(""); }, 2000);
    } catch { setError("Failed to send email"); }
    finally { setIsSendingEmail(false); }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setError(null); setAudioUrl(null); setIsPlaying(false); setCurrentStep(0); setCopied(false);
  };

  const getCallMetrics = () => {
    if (!result) return null;
    const totalWords = result.transcript.reduce((acc, u) => acc + u.text.split(' ').length, 0);
    const duration = result.metadata?.duration_seconds || (result.transcript.length > 0 ? result.transcript[result.transcript.length - 1].end : 0);
    const speakerCounts: Record<number, number> = {};
    result.transcript.forEach(u => { speakerCounts[u.speaker] = (speakerCounts[u.speaker] || 0) + u.text.split(' ').length; });
    return { totalWords, duration, speakersCount: Object.keys(speakerCounts).length };
  };

  const metrics = result ? getCallMetrics() : null;

  return (
    <main className="min-h-screen relative z-0 selection:bg-black selection:text-white pb-20">
      {/* Email Modal */}
      <AnimatePresence>
        {showEmailModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, rotate: -1 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.9, rotate: 1 }} className="sketch-card w-full max-w-md sketch-shadow">
              <div className="flex items-center justify-between mb-4 border-b-2 border-black pb-2">
                <h3 className="text-2xl font-bold font-handwriting flex items-center gap-2"><Mail className="w-6 h-6" strokeWidth={2.5} /> Email Report</h3>
                <button onClick={() => setShowEmailModal(false)} className="hover:scale-110 transition-transform"><X className="w-6 h-6" strokeWidth={2.5} /></button>
              </div>
              {emailSent ? (
                <div className="text-center py-8"><CheckCircle2 className="w-16 h-16 mx-auto mb-4" strokeWidth={2.5} /><p className="text-xl font-bold font-handwriting">Email sent successfully!</p></div>
              ) : (
                <>
                  <input type="email" value={emailAddress} onChange={(e) => setEmailAddress(e.target.value)} placeholder="recipient@example.com" className="w-full px-4 py-3 sketch-input mb-4 text-lg" />
                  <button onClick={handleSendEmail} disabled={!emailAddress || isSendingEmail} className="w-full sketch-button sketch-button-solid py-3 text-xl flex items-center justify-center gap-2 disabled:opacity-50">
                    {isSendingEmail ? <Loader2 className="w-6 h-6 animate-spin" /> : <Mail className="w-6 h-6" />} Send Report
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b-2 border-black">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="sketch-border p-2 rotate-[-2deg] text-black bg-white"><BarChart3 className="w-6 h-6" strokeWidth={2.5} /></div>
            <div>
              <h1 className="text-3xl font-bold font-handwriting tracking-wide">Salesai</h1>
              <p className="text-sm font-bold rotate-[1deg]">Professional Edition</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {!result ? (
              <>
                <Link href="#" className="font-bold text-lg hover:underline decoration-2 hidden sm:block font-handwriting">Docs</Link>
                <Link href="#" className="font-bold text-lg hover:underline decoration-2 hidden sm:block font-handwriting">GitHub</Link>
                <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 sketch-border rotate-[1deg] hover:rotate-[-2deg] bg-white text-black transition-transform flex items-center justify-center">
                  {isDarkMode ? <Sun className="w-5 h-5" strokeWidth={2.5} /> : <Moon className="w-5 h-5" strokeWidth={2.5} />}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setShowEmailModal(true)} className="sketch-button px-4 py-2 flex items-center gap-2 text-lg"><Mail className="w-5 h-5" strokeWidth={2.5} /> Email</button>
                <button onClick={handleDownloadPDF} className="sketch-button px-4 py-2 flex items-center gap-2 text-lg"><FileDown className="w-5 h-5" strokeWidth={2.5} /> PDF</button>
                <button onClick={handleDownloadMarkdown} className="sketch-button px-4 py-2 flex items-center gap-2 text-lg"><Download className="w-5 h-5" strokeWidth={2.5} /> MD</button>
                <button onClick={handleReset} className="sketch-button sketch-button-solid px-4 py-2 flex items-center gap-2 text-lg"><RefreshCw className="w-5 h-5" strokeWidth={2.5} /> New</button>
                <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 sketch-border rotate-[1deg] hover:rotate-[-2deg] bg-white text-black transition-transform flex items-center justify-center">
                  {isDarkMode ? <Sun className="w-5 h-5" strokeWidth={2.5} /> : <Moon className="w-5 h-5" strokeWidth={2.5} />}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 sketch-card bg-red-50 flex items-start gap-3 relative">
            <XCircle className="w-6 h-6 shrink-0 mt-1 text-red-600" strokeWidth={2.5} />
            <div className="flex-1"><p className="font-bold text-xl font-handwriting text-red-600">Error</p><p className="text-lg">{error}</p></div>
            <button onClick={() => setError(null)} className="absolute top-4 right-4 hover:scale-110 transition-transform"><X className="w-6 h-6 text-red-600" strokeWidth={2.5} /></button>
          </motion.div>
        )}

        {isAnalyzing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8 sketch-card sketch-shadow">
            <div className="flex items-center justify-between flex-wrap gap-4">
              {ANALYSIS_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isActive = currentStep === step.id;
                const isComplete = currentStep > step.id;
                return (
                  <div key={step.id} className="flex items-center">
                    <div className={cn("flex items-center gap-2 px-4 py-2 sketch-border transition-all", isActive ? "sketch-shadow-sm rotate-[1deg] bg-gray-100 font-bold text-black" : isComplete ? "text-black font-bold rotate-[-1deg]" : "opacity-50 grayscale text-gray-500")}>
                      {isComplete ? <Check className="w-5 h-5" strokeWidth={2.5} /> : isActive ? <Loader2 className="w-5 h-5 animate-spin" strokeWidth={2.5} /> : <Icon className="w-5 h-5" strokeWidth={2.5} />}
                      <span className="font-bold text-lg font-handwriting">{step.label}</span>
                    </div>
                    {idx < ANALYSIS_STEPS.length - 1 && <div className={cn("w-8 sm:w-16 h-1 mx-2 rounded-full", isComplete ? "bg-black" : "bg-gray-200")} />}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="w-full">
              {/* Hero Section */}
              <div className="max-w-6xl mx-auto mt-20 mb-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                <div className="text-left">
                  <h2 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight leading-tight font-handwriting">
                    Turn Every Sales Call
                    <br />
                    <span className="sketch-underline">Into A Winning Proposal</span>
                  </h2>
                  <p className="text-gray-700 text-xl md:text-2xl leading-relaxed">
                    Upload your sales recordings and let AI transcribe conversations, identify customer pain points, generate executive summaries, and create professional sales proposals in seconds.
                  </p>
                </div>
                
                {/* Upload Card */}
                <div className="w-full max-w-xl mx-auto sketch-card sketch-card-hover sketch-shadow relative group cursor-pointer overflow-hidden p-12">
                  <input type="file" onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" accept=".mp3,.wav,.m4a" disabled={isAnalyzing} />
                  
                  <div className="flex flex-col items-center gap-6 relative z-20 pointer-events-none">
                    <div className="w-24 h-24 sketch-border sketch-shadow-sm flex items-center justify-center group-hover:rotate-[3deg] transition-all duration-300">
                      <Upload className="w-12 h-12" strokeWidth={2.5} />
                    </div>
                    <div className="text-center">
                      {file ? (
                        <div className="flex flex-col items-center gap-2 font-bold">
                          <div className="flex items-center gap-2 sketch-badge px-4 py-2 bg-gray-100 rotate-[-1deg]">
                            <FileAudio className="w-6 h-6" strokeWidth={2.5} />
                            <span className="truncate max-w-[200px] text-lg">{file.name}</span>
                          </div>
                          <span className="text-md text-gray-600">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                        </div>
                      ) : (
                        <>
                          <span className="font-bold text-3xl block mb-2 font-handwriting">Upload Recording</span>
                          <span className="text-gray-600 font-bold block mb-4 text-lg">Drag & Drop or Click to Browse</span>
                          <div className="text-sm font-bold text-gray-500 sketch-badge px-3 py-1 inline-block rotate-[1deg]">MP3 • WAV • M4A</div>
                        </>
                      )}
                    </div>
                    <button onClick={handleAnalyze} disabled={!file || isAnalyzing} className="w-full mt-4 sketch-button sketch-button-solid py-4 px-8 flex items-center justify-center gap-3 text-2xl z-30 pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed">
                      {isAnalyzing ? <><Loader2 className="w-8 h-8 animate-spin" strokeWidth={2.5} /> Analyzing...</> : <><BarChart3 className="w-8 h-8" strokeWidth={2.5} /> Start Analysis</>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Trusted Technologies */}
              <div className="py-10 border-y-2 border-black text-center mt-24 mb-16 relative">
                <div className="absolute top-0 left-0 w-full h-full bg-gray-100/50 -z-10 transform skew-y-[1deg]"></div>
                <p className="text-xl font-bold font-handwriting uppercase tracking-widest mb-8">Powered By Trusted Technologies</p>
                <div className="flex flex-wrap justify-center items-center gap-12 md:gap-20">
                  <div className="flex items-center gap-2 font-bold text-3xl font-handwriting rotate-[-2deg]">Deepgram</div>
                  <div className="flex items-center gap-2 font-bold text-3xl font-handwriting rotate-[1deg]">Gemini</div>
                  <div className="flex items-center gap-2 font-bold text-3xl font-handwriting rotate-[-1deg]">Next.js</div>
                  <div className="flex items-center gap-2 font-bold text-3xl font-handwriting rotate-[2deg]">FastAPI</div>
                </div>
              </div>

              {/* How It Works */}
              <div className="py-20 max-w-5xl mx-auto px-6">
                <h3 className="text-5xl font-bold text-center mb-20 font-handwriting"><span className="sketch-underline">How It Works</span></h3>
                <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative">
                  <div className="hidden md:block absolute top-1/2 left-0 right-0 h-1 bg-black -translate-y-1/2 z-0 border-t-2 border-b-2 border-black border-dashed opacity-50" />
                  
                  {[
                    { step: 1, title: "Upload Call", icon: Upload },
                    { step: 2, title: "AI Transcription", icon: MessageSquare },
                    { step: 3, title: "Sales Intelligence", icon: BarChart3 },
                    { step: 4, title: "Proposal & Export", icon: FileDown }
                  ].map((item, idx) => (
                    <div key={idx} className="relative z-10 flex flex-col items-center sketch-card sketch-shadow bg-white transform hover:rotate-[-2deg] transition-transform">
                      <div className="w-20 h-20 sketch-border flex items-center justify-center mb-4 bg-gray-100 rotate-[3deg]">
                        <item.icon className="w-10 h-10" strokeWidth={2.5} />
                      </div>
                      <div className="text-lg font-bold text-gray-500 mb-1 font-handwriting">STEP {item.step}</div>
                      <div className="font-bold text-xl whitespace-nowrap">{item.title}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Features Grid */}
              <div className="py-24 max-w-6xl mx-auto px-6 border-t-2 border-black mt-20">
                <h3 className="text-5xl font-bold text-center mb-20 font-handwriting">Everything you need to close</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {[
                    { title: "Smart Transcript", desc: "Speaker diarization with accurate timestamps.", icon: MessageCircle, rot: "rotate-[1deg]" },
                    { title: "Executive Summary", desc: "Instant high-level call overview generated by AI.", icon: BarChart3, rot: "rotate-[-1deg]" },
                    { title: "Pain Point Detection", desc: "Automatically identify and extract customer challenges.", icon: AlertCircle, rot: "rotate-[2deg]" },
                    { title: "Proposal Generator", desc: "Ready-to-send Markdown proposal tailored to the call.", icon: FileText, rot: "rotate-[-2deg]" },
                    { title: "Audio Brief", desc: "Listen to a concise summary generated via TTS.", icon: Play, rot: "rotate-[1deg]" },
                    { title: "Export Anywhere", desc: "Download as PDF, Markdown, or send directly via email.", icon: Download, rot: "rotate-[-1deg]" }
                  ].map((f, i) => (
                    <div key={i} className={cn("sketch-card sketch-card-hover sketch-shadow flex flex-col items-start", f.rot)}>
                      <div className="w-16 h-16 sketch-border flex items-center justify-center mb-6 text-black rotate-[-3deg] bg-white">
                        <f.icon className="w-8 h-8" strokeWidth={2.5} />
                      </div>
                      <h4 className="text-2xl font-bold mb-3 font-handwriting">{f.title}</h4>
                      <p className="text-gray-700 text-lg leading-relaxed">{f.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <footer className="mt-20 border-t-2 border-black py-12 text-center text-gray-600 font-bold text-lg">
                <p>© {new Date().getFullYear()} Salesai. Built for modern sales teams.</p>
              </footer>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {metrics && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  <div className="sketch-card sketch-shadow-sm flex items-center gap-6 rotate-[1deg]">
                    <div className="sketch-border p-3 rotate-[-3deg]"><Clock className="w-8 h-8" strokeWidth={2.5} /></div>
                    <div><div className="text-3xl font-bold font-handwriting">{Math.round(metrics.duration / 60)}:{String(Math.round(metrics.duration % 60)).padStart(2, '0')}</div><div className="text-lg font-bold text-gray-600">Duration</div></div>
                  </div>
                  <div className="sketch-card sketch-shadow-sm flex items-center gap-6 rotate-[-1deg]">
                    <div className="sketch-border p-3 rotate-[2deg]"><Users className="w-8 h-8" strokeWidth={2.5} /></div>
                    <div><div className="text-3xl font-bold font-handwriting">{metrics.speakersCount}</div><div className="text-lg font-bold text-gray-600">Speakers</div></div>
                  </div>
                  <div className="sketch-card sketch-shadow-sm flex items-center gap-6 rotate-[0.5deg]">
                    <div className="sketch-border p-3 rotate-[-1deg]"><MessageCircle className="w-8 h-8" strokeWidth={2.5} /></div>
                    <div><div className="text-3xl font-bold font-handwriting">{metrics.totalWords.toLocaleString()}</div><div className="text-lg font-bold text-gray-600">Words</div></div>
                  </div>
                </motion.div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col">
                  <div className="sketch-card sketch-shadow flex flex-col p-0 rotate-[-0.5deg]">
                    <div className="p-6 border-b-2 border-black flex items-center justify-between bg-gray-50">
                      <div className="flex items-center gap-3 font-bold text-2xl font-handwriting"><MessageSquare className="w-6 h-6" strokeWidth={2.5} /> Transcript</div>
                      <div className="text-lg font-bold text-gray-600 sketch-badge px-3 py-1 bg-white">{result.transcript.length} Segments</div>
                    </div>
                    <div className="p-6 space-y-6 bg-white relative h-[600px] overflow-y-auto">
                      <div className="absolute left-10 top-0 bottom-0 w-0.5 bg-red-200 pointer-events-none" />
                      {result.transcript.map((utt, idx) => {
                        const role = result.roles[utt.speaker] || `Speaker ${utt.speaker}`;
                        const isRep = role.toLowerCase().includes('rep') || role.toLowerCase().includes('sales');
                        return (
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.02 }} key={idx} className={cn("flex flex-col w-full p-4 sketch-border relative z-10", isRep ? "bg-gray-100 rotate-[0.5deg]" : "bg-white rotate-[-0.5deg]")}>
                            <div className="flex items-center justify-between mb-2 border-b-2 border-dashed border-gray-300 pb-2">
                              <span className="font-bold font-handwriting text-xl uppercase tracking-wide">{role}</span>
                              <span className="sketch-badge px-2 text-sm bg-white font-bold">{Math.round(utt.start)}s</span>
                            </div>
                            <div className="text-lg leading-relaxed">{utt.text}</div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col space-y-8">
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="sketch-card sketch-shadow rotate-[0.5deg] bg-gray-50">
                    <div className="flex items-center justify-between mb-6 border-b-2 border-black pb-4">
                      <h3 className="font-bold text-2xl font-handwriting flex items-center gap-3"><CheckCircle2 className="w-7 h-7" strokeWidth={2.5} /> Executive Summary</h3>
                      <button onClick={handleTTS} disabled={isTTSLoading} className="sketch-button bg-white px-4 py-2 flex items-center gap-2 text-lg disabled:opacity-50">
                        {isTTSLoading ? <Loader2 className="w-5 h-5 animate-spin" strokeWidth={2.5} /> : isPlaying ? <><Pause className="w-5 h-5" strokeWidth={2.5} /> Pause</> : <><Play className="w-5 h-5" strokeWidth={2.5} /> Listen</>}
                      </button>
                    </div>
                    <p className="text-gray-800 text-xl leading-relaxed max-h-[300px] overflow-y-auto pr-2">{result.report.executive_summary}</p>
                    {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} className="hidden" />}
                  </motion.div>

                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="sketch-card sketch-shadow flex flex-col p-0 rotate-[-0.2deg]">
                    <div className="flex border-b-2 border-black bg-gray-50">
                      {(["summary", "actions", "proposal"] as const).map((tab) => (
                        <button key={tab} onClick={() => setActiveTab(tab)} className={cn("flex-1 py-4 text-xl font-bold font-handwriting capitalize transition-all border-b-4", activeTab === tab ? "border-black bg-white" : "border-transparent text-gray-500 hover:text-black hover:bg-gray-100")}>{tab}</button>
                      ))}
                    </div>
                    <div className="p-8 h-[600px] overflow-y-auto">
                      <AnimatePresence mode="wait">
                        {activeTab === "summary" && (
                          <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                            <h4 className="font-bold text-2xl font-handwriting flex items-center gap-3 border-b-2 border-dashed border-gray-300 pb-2"><AlertCircle className="w-7 h-7" strokeWidth={2.5} /> Pain Points</h4>
                            <div className="grid gap-4">{result.report.pain_points.length > 0 ? result.report.pain_points.map((pt, i) => (<div key={i} className="sketch-border p-4 text-xl flex gap-4 bg-red-50/30 rotate-[0.5deg]"><div className="mt-2 w-3 h-3 rounded-full bg-black shrink-0" /><span>{pt}</span></div>)) : <p className="text-gray-500 italic text-xl font-bold">No pain points identified.</p>}</div>
                          </motion.div>
                        )}
                        {activeTab === "actions" && (
                          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                            <h4 className="font-bold text-2xl font-handwriting flex items-center gap-3 border-b-2 border-dashed border-gray-300 pb-2"><CheckCircle2 className="w-7 h-7" strokeWidth={2.5} /> Action Items</h4>
                            <div className="flex flex-col gap-4">{result.report.action_items.length > 0 ? result.report.action_items.map((item, i) => { const isObj = typeof item === 'object'; return (<div key={i} className="sketch-border p-4 flex items-start gap-4 rotate-[-0.5deg] bg-green-50/30"><div className="mt-1 w-6 h-6 rounded-md sketch-border flex items-center justify-center shrink-0 bg-white" /><div className="flex-1"><div className="text-xl font-bold text-black">{isObj ? item.task : item}</div>{isObj && (<div className="flex gap-3 mt-3"><span className="text-sm uppercase font-bold text-black sketch-badge px-3 py-1 bg-white">{item.owner}</span><span className="text-sm font-bold text-black sketch-badge px-3 py-1 bg-gray-100">Due: {item.by_date}</span></div>)}</div></div>); }) : <p className="text-gray-500 italic text-xl font-bold">No action items identified.</p>}</div>
                          </motion.div>
                        )}
                        {activeTab === "proposal" && (
                          <motion.div key="proposal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <div className="flex items-center justify-between mb-6 border-b-2 border-dashed border-gray-300 pb-2">
                              <h4 className="font-bold text-2xl font-handwriting flex items-center gap-3"><FileText className="w-7 h-7" strokeWidth={2.5} /> Draft Proposal</h4>
                              <button onClick={handleCopyProposal} className={cn("sketch-button px-4 py-2 flex items-center gap-2 text-lg", copied ? "bg-black text-white" : "")}>{copied ? <><Check className="w-5 h-5" strokeWidth={2.5} /> Copied!</> : <><Copy className="w-5 h-5" strokeWidth={2.5} /> Copy</>}</button>
                            </div>
                            <div className="prose prose-lg max-w-none text-black sketch-border p-8 rotate-[0.2deg] bg-yellow-50/20">
                              <ReactMarkdown components={{ h1: ({ children }) => <h1 className="text-4xl font-bold font-handwriting mb-6 underline decoration-4 underline-offset-8">{children}</h1>, h2: ({ children }) => <h2 className="text-3xl font-bold font-handwriting mt-8 mb-4 border-b-2 border-black pb-2 inline-block">{children}</h2>, h3: ({ children }) => <h3 className="text-2xl font-bold font-handwriting mt-6 mb-3">{children}</h3>, p: ({ children }) => <p className="mb-5 leading-relaxed">{children}</p>, ul: ({ children }) => <ul className="list-none space-y-2 mb-6 ml-4">{children}</ul>, ol: ({ children }) => <ol className="list-decimal list-inside space-y-2 mb-6 ml-4 font-bold">{children}</ol>, li: ({ children }) => <li className="relative pl-6 before:content-[''] before:absolute before:left-0 before:top-2 before:w-2 before:h-2 before:bg-black before:rounded-full">{children}</li>, strong: ({ children }) => <strong className="font-bold bg-yellow-200/50 px-1 rounded-sm">{children}</strong> }}>{result.report.suggested_proposal_markdown || "No proposal content available."}</ReactMarkdown>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
