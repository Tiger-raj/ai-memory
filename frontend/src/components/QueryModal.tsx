import { useState, useRef } from "react";
import { RecordingWaveform } from "../voice/RecordingWaveform";
import { useDictation } from "../voice/useDictation";
import { Button } from "./Button";
import { CrossIcon } from "../icons/CrossIcon";
import { QueryIcon } from "../icons/QueryIcon";
import axios from "axios";
import { BACKEND_URL } from "../config";

interface QueryModalProps {
  collectionId?: string;
  collectionName?: string;
  open: boolean;
  onClose: () => void;
}

export function QueryModal({ open, onClose, collectionId, collectionName }: QueryModalProps) {
  const queryRef = useRef<HTMLTextAreaElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<string>("");
  const [hasQueried, setHasQueried] = useState(false);
  const [queryInfo, setQueryInfo] = useState<{
    generated: boolean;
    sources: { id: string; title: string; text: string; citation: number }[];
  } | null>(null);

  const voice = useDictation(open, text => {
    const field = queryRef.current;
    if (!field) return "";
    const combined = [field.value.trimEnd(), text].filter(Boolean).join(" ");
    field.value = combined.slice(0, field.maxLength);
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    return combined.length > field.maxLength
      ? "Transcript shortened to 500 characters. Review before sending."
      : "Review your question before sending.";
  });
  const busy = voice.phase !== "idle";
  const recording = voice.phase === "recording";

  const handleQuery = async () => {
    const query = queryRef.current?.value?.trim();

    if (!query) {
      alert("Please enter a query");
      return;
    }

    setQueryInfo(null);
    setIsLoading(true);
    setHasQueried(true);
    setResponse("");

    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/v1/query`,
        { query, collectionId },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      const answer: string = response.data.response;
      const generated = response.data.generated !== false;
      const citations = new Set(
        Array.from(answer.matchAll(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g))
          .flatMap(match => match[1].split(",").map(Number)),
      );
      const sources: { id: string; title: string; text: string }[] = response.data.sources ?? [];
      setResponse(answer);
      setQueryInfo({
        generated,
        sources: sources.map((source, index) => ({ ...source, citation: index + 1 }))
          .filter(source => !generated || citations.has(source.citation)),
      });
    } catch (error) {
      console.error("Error processing query:", error);
      setResponse(axios.isAxiosError(error) && error.response?.data?.message || "Unable to query your saved notes. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setResponse("");
    setHasQueried(false);
    setQueryInfo(null);
    setIsLoading(false);
    if (queryRef.current) {
      queryRef.current.value = "";
    }
    onClose();
  };

  if (!open) return null;

  return (
    <div className="w-screen h-screen bg-white/20 backdrop-blur-sm fixed top-0 left-0 flex justify-center items-center z-50" onClick={handleClose}>
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center">
            <div className="text-purple-600 mr-3">
              <QueryIcon />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{collectionName ? "Ask about " + collectionName : "Query Your Memory"}</h3>
              <p className="text-sm text-gray-500">Powered by AI</p>
            </div>
          </div>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer">
            <CrossIcon />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[calc(90vh-120px)] overflow-y-auto">
          {/* Query Input */}
          <div>
            <label htmlFor="memory-question" className="block text-sm font-medium text-gray-700 mb-2">Ask AI about your saved content</label>
            <textarea id="memory-question" ref={queryRef} placeholder="What are the health benefits of eating fruits?" className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-vertical" rows={3} maxLength={500} />
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <button type="button" onClick={voice.toggle} disabled={isLoading}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${recording ? "bg-red-600 text-white" : "bg-purple-100 text-purple-800 hover:bg-purple-200"}`}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  {busy ? <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" /> : <>
                    <rect x="9" y="2" width="6" height="13" rx="3" />
                    <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" />
                  </>}
                </svg>
                {recording ? "Stop recording" : busy ? "Cancel" : "Dictate"}
              </button>
              <select aria-label="Speech language" value={voice.language} disabled={busy}
                onChange={event => voice.setLanguage(event.target.value)}
                className="rounded-lg border border-gray-300 p-2 text-sm">
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
              <span className="ml-auto text-xs text-gray-500">500 characters max</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              {recording && <RecordingWaveform />}
              <p role="status" className="text-xs text-gray-600">
                {voice.message || "Audio stays on this device. First use downloads about 33 MB per language."}
              </p>
            </div>
            <p className="text-sm text-gray-600 mt-2">Ask about content that has a saved note.</p>
          </div>

          {/* Send Button */}
          <div className="flex justify-center">
            <Button variant="primary" size="md" text={isLoading ? "Processing..." : "Send Query"} onClick={handleQuery} loading={isLoading || busy} startIcon={<QueryIcon />} />
          </div>

          {/* Response Box */}
          <div className="border border-gray-200 rounded-lg p-4 min-h-[200px] bg-gray-50">
            <div className="flex items-center mb-3">
              <div className="text-purple-600 mr-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
              </div>
              <h4 className="text-sm font-medium text-gray-700">AI Response</h4>
            </div>

            {/* Loading State */}
            {isLoading && (
              <div className="flex flex-col items-center justify-center py-8">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full border-4 border-purple-200"></div>
                  <div className="w-12 h-12 rounded-full border-4 border-purple-600 border-t-transparent animate-spin absolute top-0 left-0"></div>
                </div>
                <div className="mt-4 text-center">
                  <p className="text-sm font-medium text-gray-700">Processing your query...</p>
                  <p className="text-xs text-gray-500 mt-1">Analyzing your saved content with AI</p>
                </div>
                <div className="mt-3 flex space-x-1">
                  <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                  <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                </div>
              </div>
            )}

            {/* Default State */}
            {!hasQueried && !isLoading && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="text-gray-400 mb-3">
                  <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-gray-600 font-medium mb-1">AI is waiting to respond</p>
                <p className="text-sm text-gray-500">Ask a question about your saved content and get intelligent insights</p>
              </div>
            )}

            {/* Response State */}
            {response && !isLoading && (
              <div className="space-y-4">
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{response}</p>
                </div>
                {queryInfo && queryInfo.sources.length > 0 && (
                  <section aria-label={queryInfo.generated ? "Cited notes" : "Matching notes"}
                    className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <h5 className="text-sm font-semibold text-purple-800">
                      {queryInfo.generated ? "Cited notes" : "Matching notes"}
                    </h5>
                    {queryInfo.sources.map(source => (
                      <details key={source.id} className="mt-2 text-sm text-purple-900">
                        <summary className="cursor-pointer">
                          {queryInfo.generated ? `[${source.citation}] ` : ""}{source.title}
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap">{source.text}</p>
                      </details>
                    ))}
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
