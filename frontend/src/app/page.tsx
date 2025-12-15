"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import axios from "axios";
import { Upload, FileAudio, Play, Pause, CheckCircle2, AlertCircle, BarChart3, MessageSquare, FileText, Loader2, XCircle, RefreshCw, Copy, Download, Clock, Users, MessageCircle, Check, Mail, FileDown, TrendingUp, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import jsPDF from "jspdf";
import { useSearchParams, useRouter } from "next/navigation";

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
      const response = await axios.post("http://localhost:8000/api/analyze", formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      setCurrentStep(4);
      setResult(response.data);
    } catch (error: any) {
      setError(error.response?.data?.detail || error.message || "Analysis failed");
      setCurrentStep(0);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTTS = async () => {
    if (!result?.report.tts_summary) return;
    setIsTTSLoading(true);
    try {
      const response = await axios.post("http://localhost:8000/api/tts", { text: result.report.tts_summary }, { responseType: 'blob', timeout: 30000 });
      const url = URL.createObjectURL(response.data);
      setAudioUrl(url);
      setTimeout(() => { audioRef.current?.play(); setIsPlaying(true); }, 100);
    } catch { setError("Audio generation failed."); }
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
      await axios.post("http://localhost:8000/api/email-report", { to_email: emailAddress, subject: "Salesai - Call Analysis Report", report_html: htmlContent });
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
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 text-slate-900 font-sans">
      {/* Email Modal */}
      <AnimatePresence>
        {showEmailModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Mail className="w-5 h-5 text-blue-600" /> Email Report</h3>
                <button onClick={() => setShowEmailModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              {emailSent ? (
                <div className="text-center py-8"><CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" /><p className="text-green-700 font-medium">Email sent successfully!</p></div>
              ) : (
                <>
                  <input type="email" value={emailAddress} onChange={(e) => setEmailAddress(e.target.value)} placeholder="recipient@example.com" className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4" />
                  <button onClick={handleSendEmail} disabled={!emailAddress || isSendingEmail} className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
                    {isSendingEmail ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mail className="w-5 h-5" />} Send Report
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-600/20"><BarChart3 className="text-white w-6 h-6" /></div>
            <div><h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-700 to-indigo-600">Salesai</h1><p className="text-xs text-slate-500 font-medium">Professional Edition</p></div>
          </div>
          <div className="flex items-center gap-2">
            {result && (
              <>
                <button onClick={() => setShowEmailModal(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors"><Mail className="w-4 h-4" /> Email</button>
                <button onClick={handleDownloadPDF} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"><FileDown className="w-4 h-4" /> PDF</button>
                <button onClick={handleDownloadMarkdown} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"><Download className="w-4 h-4" /> MD</button>
                <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"><RefreshCw className="w-4 h-4" /> New</button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl flex items-start gap-3">
            <XCircle className="w-5 h-5 mt-0.5 shrink-0" /><div className="flex-1"><p className="font-medium">Error</p><p className="text-sm">{error}</p></div>
            <button onClick={() => setError(null)}><XCircle className="w-5 h-5" /></button>
          </motion.div>
        )}

        {isAnalyzing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center justify-between">
              {ANALYSIS_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isActive = currentStep === step.id;
                const isComplete = currentStep > step.id;
                return (
                  <div key={step.id} className="flex items-center">
                    <div className={cn("flex items-center gap-2 px-4 py-2 rounded-full transition-all", isActive && "bg-blue-100 text-blue-700", isComplete && "bg-green-100 text-green-700", !isActive && !isComplete && "text-slate-400")}>
                      {isComplete ? <Check className="w-5 h-5" /> : isActive ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
                      <span className="font-medium text-sm">{step.label}</span>
                    </div>
                    {idx < ANALYSIS_STEPS.length - 1 && <div className={cn("w-12 h-0.5 mx-2", isComplete ? "bg-green-300" : "bg-slate-200")} />}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="max-w-2xl mx-auto text-center mt-16">
              <h2 className="text-5xl font-extrabold text-slate-900 mb-4 tracking-tight">Turn Conversations into <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">Deals</span></h2>
              <p className="text-slate-600 mb-12 text-lg max-w-xl mx-auto">Upload your sales calls and get instant AI-powered summaries, action items, and proposals.</p>
              <div className="bg-white p-10 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 transition-all duration-300 cursor-pointer relative group hover:shadow-xl">
                <input type="file" onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" accept=".mp3,.wav,.m4a" disabled={isAnalyzing} />
                <div className="flex flex-col items-center gap-6">
                  <div className="w-20 h-20 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-full flex items-center justify-center group-hover:from-blue-100 group-hover:to-indigo-100 transition-all duration-300 group-hover:scale-110"><Upload className="w-10 h-10 text-blue-600" /></div>
                  <div>{file ? (<div className="flex items-center gap-3 text-slate-900 font-semibold"><FileAudio className="w-6 h-6 text-blue-600" /><span className="text-lg">{file.name}</span><span className="text-xs text-slate-400">({(file.size / 1024 / 1024).toFixed(1)}MB)</span></div>) : (<><span className="text-slate-700 font-semibold text-lg block mb-2">Click to upload or drag & drop</span><div className="text-sm text-slate-500">MP3, WAV, M4A • Max 25MB</div></>)}</div>
                </div>
              </div>
              <div className="mt-10">
                <button onClick={handleAnalyze} disabled={!file || isAnalyzing} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-4 px-10 rounded-xl shadow-lg shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-3 mx-auto text-lg hover:scale-105 active:scale-95">
                  {isAnalyzing ? <><Loader2 className="w-6 h-6 animate-spin" /> Analyzing...</> : <><BarChart3 className="w-6 h-6" /> Start Analysis</>}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {metrics && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4"><div className="bg-blue-100 p-3 rounded-lg"><Clock className="w-5 h-5 text-blue-600" /></div><div><div className="text-2xl font-bold text-slate-900">{Math.round(metrics.duration / 60)}:{String(Math.round(metrics.duration % 60)).padStart(2, '0')}</div><div className="text-xs text-slate-500 font-medium">Duration</div></div></div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4"><div className="bg-green-100 p-3 rounded-lg"><Users className="w-5 h-5 text-green-600" /></div><div><div className="text-2xl font-bold text-slate-900">{metrics.speakersCount}</div><div className="text-xs text-slate-500 font-medium">Speakers</div></div></div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4"><div className="bg-purple-100 p-3 rounded-lg"><MessageCircle className="w-5 h-5 text-purple-600" /></div><div><div className="text-2xl font-bold text-slate-900">{metrics.totalWords.toLocaleString()}</div><div className="text-xs text-slate-500 font-medium">Words</div></div></div>
                </motion.div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col h-[calc(100vh-14rem)]">
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex-1 flex flex-col overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white"><div className="flex items-center gap-2 font-bold text-slate-800"><MessageSquare className="w-5 h-5 text-blue-600" /> Transcript</div><div className="text-xs text-slate-500">{result.transcript.length} Segments</div></div>
                    <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-slate-50/50 to-white">
                      {result.transcript.map((utt, idx) => {
                        const role = result.roles[utt.speaker] || `Speaker ${utt.speaker}`;
                        const isRep = role.toLowerCase().includes('rep') || role.toLowerCase().includes('sales');
                        return (<motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.02 }} key={idx} className={cn("flex flex-col max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm", isRep ? "self-end bg-gradient-to-br from-blue-600 to-indigo-600 text-white ml-auto rounded-tr-sm" : "self-start bg-white border border-slate-200 text-slate-700 mr-auto rounded-tl-sm")}><div className="flex items-center justify-between mb-2 opacity-90 text-xs font-bold uppercase tracking-wide"><span>{role}</span><span className="ml-3 font-mono opacity-70">{Math.round(utt.start)}s</span></div>{utt.text}</motion.div>);
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col h-[calc(100vh-14rem)] space-y-6">
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-br from-white to-blue-50/30 p-6 rounded-2xl shadow-sm border border-slate-200">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-green-600" /> Executive Summary</h3>
                      <button onClick={handleTTS} disabled={isTTSLoading} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm font-medium disabled:opacity-50">
                        {isTTSLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : isPlaying ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> Listen</>}
                      </button>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{result.report.executive_summary}</p>
                    {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} className="hidden" />}
                  </motion.div>

                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl shadow-sm border border-slate-200 flex-1 flex flex-col overflow-hidden">
                    <div className="flex border-b border-slate-100 bg-slate-50">
                      {(["summary", "actions", "proposal"] as const).map((tab) => (<button key={tab} onClick={() => setActiveTab(tab)} className={cn("flex-1 py-3 text-sm font-semibold capitalize transition-all border-b-2", activeTab === tab ? "border-blue-600 text-blue-700 bg-white" : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100")}>{tab}</button>))}
                    </div>
                    <div className="p-6 flex-1 overflow-y-auto">
                      <AnimatePresence mode="wait">
                        {activeTab === "summary" && (
                          <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
                            <h4 className="font-bold text-slate-900 flex items-center gap-2"><AlertCircle className="w-5 h-5 text-red-500" /> Pain Points</h4>
                            <div className="grid gap-3">{result.report.pain_points.length > 0 ? result.report.pain_points.map((pt, i) => (<div key={i} className="bg-gradient-to-r from-red-50 to-orange-50 text-red-900 p-4 rounded-xl text-sm border border-red-100 flex gap-3"><div className="mt-1.5 w-2 h-2 rounded-full bg-red-500 shrink-0" /><span>{pt}</span></div>)) : <p className="text-slate-500 italic">No pain points identified.</p>}</div>
                          </motion.div>
                        )}
                        {activeTab === "actions" && (
                          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
                            <h4 className="font-bold text-slate-900 flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-green-600" /> Action Items</h4>
                            <div className="divide-y divide-slate-100">{result.report.action_items.length > 0 ? result.report.action_items.map((item, i) => { const isObj = typeof item === 'object'; return (<div key={i} className="py-4 flex items-start gap-3 hover:bg-slate-50 px-2 rounded-lg transition-colors"><div className="mt-1 w-5 h-5 rounded-full border-2 border-green-500 flex items-center justify-center shrink-0" /><div className="flex-1"><div className="text-sm font-medium text-slate-800">{isObj ? item.task : item}</div>{isObj && (<div className="flex gap-2 mt-2"><span className="text-[11px] uppercase font-bold text-green-700 bg-green-100 px-2.5 py-1 rounded-full">{item.owner}</span><span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">Due: {item.by_date}</span></div>)}</div></div>); }) : <p className="text-slate-500 italic">No action items identified.</p>}</div>
                          </motion.div>
                        )}
                        {activeTab === "proposal" && (
                          <motion.div key="proposal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <div className="flex items-center justify-between mb-5">
                              <h4 className="font-bold text-slate-900 flex items-center gap-2"><FileText className="w-5 h-5 text-blue-600" /> Draft Proposal</h4>
                              <button onClick={handleCopyProposal} className={cn("flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all", copied ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>{copied ? <><Check className="w-4 h-4" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy</>}</button>
                            </div>
                            <div className="prose prose-sm max-w-none text-slate-700 bg-slate-50 p-6 rounded-xl border border-slate-200">
                              <ReactMarkdown components={{ h1: ({ children }) => <h1 className="text-xl font-bold text-slate-900 mb-4">{children}</h1>, h2: ({ children }) => <h2 className="text-lg font-bold text-slate-800 mt-6 mb-3">{children}</h2>, h3: ({ children }) => <h3 className="text-base font-semibold text-slate-800 mt-4 mb-2">{children}</h3>, p: ({ children }) => <p className="text-slate-700 mb-4 leading-relaxed">{children}</p>, ul: ({ children }) => <ul className="list-disc list-inside space-y-1 mb-4 text-slate-600">{children}</ul>, ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 mb-4 text-slate-600">{children}</ol>, li: ({ children }) => <li className="text-slate-700">{children}</li>, strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong> }}>{result.report.suggested_proposal_markdown || "No proposal content available."}</ReactMarkdown>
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

