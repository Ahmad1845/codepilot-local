import React, { useEffect, useRef } from 'react';
import { Check, FileCode2, Play, Save, X } from 'lucide-react';
import type { WorkspaceFile } from '../data/sampleCodebase';

interface CodeEditorPaneProps {
  files: WorkspaceFile[];
  openTabs: string[];
  activePath: string | null;
  jumpToLine: number | null;
  cursorLine: number;
  cursorCol: number;
  guessPreview: string | null;
  isGuessing: boolean;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChangeContent: (path: string, content: string) => void;
  onSaveFile: (path: string) => void;
  onCursorChange: (offset: number, line: number, col: number) => void;
  onTriggerGuess: () => void;
  onTriggerExplain: () => void;
  onAcceptGuess: () => void;
  onDismissGuess: () => void;
}

export const CodeEditorPane: React.FC<CodeEditorPaneProps> = ({
  files,
  openTabs,
  activePath,
  jumpToLine,
  cursorLine,
  cursorCol,
  guessPreview,
  isGuessing,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onSaveFile,
  onCursorChange,
  onTriggerGuess,
  onTriggerExplain,
  onAcceptGuess,
  onDismissGuess,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const activeFile = files.find((f) => f.path === activePath) ?? null;
  const lines = activeFile ? activeFile.content.split('\n') : [];

  useEffect(() => {
    if (!jumpToLine || !textareaRef.current || !activeFile) return;
    const allLines = activeFile.content.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(jumpToLine - 1, allLines.length); i++) {
      offset += allLines[i].length + 1;
    }
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(offset, offset);
    const lineHeight = 22;
    textareaRef.current.scrollTop = Math.max(0, (jumpToLine - 4) * lineHeight);
    onCursorChange(offset, jumpToLine, 1);
  }, [jumpToLine, activeFile?.path]);

  const syncCursor = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const split = before.split('\n');
    const line = split.length;
    const col = split[split.length - 1].length + 1;
    onCursorChange(pos, line, col);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!activeFile) return;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveFile(activeFile.path);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const updated = activeFile.content.slice(0, start) + '  ' + activeFile.content.slice(end);
      onChangeContent(activeFile.path, updated);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
          syncCursor(textareaRef.current);
        }
      });
    }
  };

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  if (!activeFile) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#0B0F17] text-slate-400 p-8 text-center">
        <FileCode2 className="w-10 h-10 text-slate-600 mb-3" />
        <p className="text-sm font-semibold text-slate-200">No File Open</p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          Select a file from the Explorer sidebar or open a local project folder to inspect and edit code with
          CodePilot.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#0B0F17] overflow-hidden">
      {/* Editor Tabs Bar */}
      <div className="h-9 bg-[#111622] border-b border-slate-800 flex items-center overflow-x-auto shrink-0">
        {openTabs.map((tabPath) => {
          const fileObj = files.find((f) => f.path === tabPath);
          const name = tabPath.split('/').pop() ?? tabPath;
          const isActive = tabPath === activePath;
          return (
            <div
              key={tabPath}
              className={`group flex items-center gap-2 h-full px-3 border-r border-slate-800 text-xs shrink-0 ${
                isActive
                  ? 'bg-[#0B0F17] text-white border-t-2 border-t-blue-500'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border-t-2 border-t-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTab(tabPath)}
                className="flex items-center gap-1.5 font-mono text-[12px] whitespace-nowrap"
              >
                <span>{name}</span>
                {fileObj?.modified && <span className="text-amber-400 text-[10px]">*</span>}
              </button>
              <button
                type="button"
                onClick={() => onCloseTab(tabPath)}
                aria-label={`Close ${name}`}
                className="p-0.5 rounded hover:bg-slate-700 text-slate-500 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Breadcrumb & Quick Model Actions */}
      <div className="h-10 px-4 bg-[#0B0F17] border-b border-slate-800/80 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 truncate">
          {activeFile.path.split('/').map((seg, idx, arr) => (
            <React.Fragment key={`${seg}-${idx}`}>
              <span className={idx === arr.length - 1 ? 'text-slate-200 font-medium' : 'text-slate-500'}>{seg}</span>
              {idx < arr.length - 1 && <span className="text-slate-600">/</span>}
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeFile.modified && (
            <button
              type="button"
              onClick={() => onSaveFile(activeFile.path)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 bg-slate-800/80 text-xs text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Save className="w-3 h-3" />
              <span>Save</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTriggerExplain}
            className="px-2.5 py-1 rounded border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
          >
            Explain File
          </button>
          <button
            type="button"
            onClick={onTriggerGuess}
            disabled={isGuessing}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>{isGuessing ? 'Guessing...' : 'Guess Next Code'}</span>
          </button>
        </div>
      </div>

      {/* Inline Guess / Completion Preview Banner */}
      {guessPreview && (
        <div className="border-b border-blue-500/40 bg-blue-950/30 px-4 py-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-blue-300">
              CodePilot Completion Suggestion (at Line {cursorLine})
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onAcceptGuess}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
              >
                <Check className="w-3 h-3" />
                <span>Insert at Cursor</span>
              </button>
              <button
                type="button"
                onClick={onDismissGuess}
                className="px-2.5 py-1 rounded border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
              >
                Dismiss
              </button>
            </div>
          </div>
          <pre className="p-2.5 rounded bg-[#0B0F17] border border-slate-800 text-xs font-mono text-emerald-300 overflow-x-auto max-h-36">
            {guessPreview}
          </pre>
        </div>
      )}

      {/* Code Editor Surface */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-12 py-3 pr-3 bg-[#0B0F17] border-r border-slate-800/70 text-right font-mono text-[13px] leading-[22px] text-slate-600 select-none overflow-hidden tabular-nums shrink-0"
        >
          {lines.map((_, idx) => (
            <div key={idx} className={idx + 1 === cursorLine ? 'text-slate-300' : ''}>
              {idx + 1}
            </div>
          ))}
        </div>

        {/* Editable Monospace Buffer */}
        <textarea
          ref={textareaRef}
          value={activeFile.content}
          onChange={(e) => {
            onChangeContent(activeFile.path, e.target.value);
            syncCursor(e.target);
          }}
          onClick={(e) => syncCursor(e.currentTarget)}
          onKeyUp={(e) => syncCursor(e.currentTarget)}
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          spellCheck={false}
          wrap="off"
          aria-label={`Code editor for ${activeFile.path}`}
          className="flex-1 h-full py-3 px-4 bg-[#0B0F17] text-slate-100 font-mono text-[13px] leading-[22px] resize-none focus:outline-none overflow-auto selection:bg-blue-600/35"
        />
      </div>

      {/* Editor Status Line */}
      <div className="h-6 px-4 bg-[#111622] border-t border-slate-800 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
        <div className="flex items-center gap-3">
          <span>
            Ln {cursorLine}, Col {cursorCol}
          </span>
          <span aria-hidden="true">&middot;</span>
          <span>{lines.length} lines</span>
        </div>
        <div className="flex items-center gap-3">
          <span>Spaces: 2</span>
          <span aria-hidden="true">&middot;</span>
          <span>UTF-8</span>
        </div>
      </div>
    </div>
  );
};
