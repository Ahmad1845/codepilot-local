import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderUp,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { WorkspaceFile } from '../data/sampleCodebase';

export type SidebarMode = 'explorer' | 'search' | 'model';

interface ExplorerSidebarProps {
  mode: SidebarMode;
  files: WorkspaceFile[];
  activePath: string | null;
  onSelectFile: (path: string, lineNumber?: number) => void;
  onCreateFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  onImportFiles: (imported: WorkspaceFile[]) => void;
  onResetSample: () => void;
  githubRepo: string;
  onGithubRepoChange: (nextRepo: string) => void;
  onSyncGithubRepo: () => void;
  githubLoading: boolean;
  githubStatus: string;
  modelId: string;
  onModelIdChange: (nextId: string) => void;
  onConnectModel: () => void;
  metaLoading: boolean;
  metaSummary: string;
  tokenConfigured: boolean;
}

interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children: TreeNode[];
}

function buildFileTree(files: WorkspaceFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let currentLevel = root;
    let currentPath = '';

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = i === parts.length - 1;

      let existing = currentLevel.find((node) => node.name === part && node.isFolder === !isLast);
      if (!existing) {
        existing = {
          name: part,
          path: currentPath,
          isFolder: !isLast,
          children: [],
        };
        currentLevel.push(existing);
      }
      currentLevel = existing.children;
    }
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sortNodes(n.children));
    return nodes;
  };

  return sortNodes(root);
}

export const ExplorerSidebar: React.FC<ExplorerSidebarProps> = ({
  mode,
  files,
  activePath,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onImportFiles,
  onResetSample,
  githubRepo,
  onGithubRepoChange,
  onSyncGithubRepo,
  githubLoading,
  githubStatus,
  modelId,
  onModelIdChange,
  onConnectModel,
  metaLoading,
  metaSummary,
  tokenConfigured,
}) => {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    demo: true,
    'demo/samples': true,
    cli: true,
    training: true,
    scripts: true,
    models: true,
    data: true,
    results: true,
    server: true,
    src: true,
  });
  const [creatingFile, setCreatingFile] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const tree = useMemo(() => buildFileTree(files), [files]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ path: string; line: number; preview: string }> = [];
    for (const file of files) {
      const lines = file.content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          results.push({
            path: file.path,
            line: i + 1,
            preview: lines[i].trim().slice(0, 90),
          });
          if (results.length >= 60) return results;
        }
      }
    }
    return results;
  }, [files, searchQuery]);

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folderPath]: !prev[folderPath] }));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFilePath.trim().replace(/^\/+/, '');
    if (!cleaned) return;
    onCreateFile(cleaned);
    setNewFilePath('');
    setCreatingFile(false);
  };

  const handleFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const allowedExtensions = /\.(ts|tsx|js|jsx|json|md|css|html|py|go|rs|java|sql|yml|yaml|txt|sh)$/i;
    const imported: WorkspaceFile[] = [];

    for (const file of Array.from(fileList)) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      if (rel.includes('node_modules/') || rel.includes('.git/') || rel.includes('dist/')) continue;
      if (!allowedExtensions.test(file.name)) continue;
      if (file.size > 150 * 1024) continue;

      const text = await file.text();
      // Strip top-level folder prefix if webkitRelativePath is set
      const parts = rel.split('/');
      const cleanPath = parts.length > 1 ? parts.slice(1).join('/') : rel;
      imported.push({ path: cleanPath, content: text });
      if (imported.length >= 45) break;
    }

    if (imported.length > 0) {
      onImportFiles(imported);
    }
    e.target.value = '';
  };

  const renderTreeNodes = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.isFolder) {
        const isOpen = expandedFolders[node.path] ?? true;
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleFolder(node.path)}
              style={{ paddingLeft: `${10 + depth * 12}px` }}
              className="w-full flex items-center gap-1.5 py-1 pr-2 text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white text-left"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              )}
              {isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && renderTreeNodes(node.children, depth + 1)}
          </div>
        );
      }

      const isActive = activePath === node.path;
      const fileObj = files.find((f) => f.path === node.path);
      return (
        <div
          key={node.path}
          className={`group flex items-center justify-between pr-2 ${
            isActive ? 'bg-blue-600/20 text-white' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectFile(node.path)}
            style={{ paddingLeft: `${26 + depth * 12}px` }}
            className="flex-1 min-w-0 flex items-center gap-1.5 py-1 text-xs text-left"
          >
            <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate font-mono text-[12px]">{node.name}</span>
            {fileObj?.modified && <span className="text-amber-400 text-[10px] shrink-0">M</span>}
          </button>
          {files.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteFile(node.path)}
              aria-label={`Delete ${node.path}`}
              className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-opacity"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      );
    });

  if (mode === 'search') {
    return (
      <div className="flex flex-col h-full bg-[#111622] border-r border-slate-800 text-slate-200">
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">Search Codebase</span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">{files.length} files</span>
        </div>
        <div className="p-3 border-b border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across all files..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded bg-[#0B0F17] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
          {!searchQuery.trim() ? (
            <p className="p-4 text-xs text-slate-500">Type a symbol, function name, or string to search all files.</p>
          ) : searchMatches.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">No matches found in workspace.</p>
          ) : (
            searchMatches.map((m, idx) => (
              <button
                key={`${m.path}-${m.line}-${idx}`}
                type="button"
                onClick={() => onSelectFile(m.path, m.line)}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-blue-400 truncate">{m.path}</span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0 ml-2">:{m.line}</span>
                </div>
                <p className="font-mono text-[11px] text-slate-300 truncate mt-0.5">{m.preview}</p>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'model') {
    return (
      <div className="flex flex-col h-full bg-[#111622] border-r border-slate-800 text-slate-200 overflow-y-auto">
        <div className="px-3.5 py-2.5 border-b border-slate-800">
          <span className="text-xs font-semibold text-slate-300">Hugging Face &amp; GitHub</span>
        </div>
        <div className="p-3.5 space-y-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="sidebar-github-repo" className="block text-slate-400 font-medium">
              GitHub Repository
            </label>
            <input
              id="sidebar-github-repo"
              type="text"
              value={githubRepo}
              onChange={(e) => onGithubRepoChange(e.target.value)}
              placeholder="Ahmad1845/codepilot-local"
              className="w-full px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono text-xs text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={onSyncGithubRepo}
              disabled={githubLoading}
              className="w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-medium transition-colors disabled:opacity-50"
            >
              {githubLoading ? 'Syncing GitHub Repo...' : 'Load Files from GitHub'}
            </button>
            {githubStatus && (
              <p className="text-[11px] font-mono text-emerald-400 leading-relaxed">{githubStatus}</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-1.5">
            <label htmlFor="sidebar-model-id" className="block text-slate-400 font-medium">
              Hugging Face Model ID
            </label>
            <input
              id="sidebar-model-id"
              type="text"
              value={modelId}
              onChange={(e) => onModelIdChange(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono text-xs text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={onConnectModel}
              disabled={metaLoading}
              className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors disabled:opacity-50"
            >
              {metaLoading ? 'Inspecting Hub...' : 'Sync Hub Metadata'}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <p className="font-medium text-slate-300">Hub Inspection</p>
            <p className="text-[11px] font-mono text-slate-400 leading-relaxed">{metaSummary}</p>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-1.5">
            <p className="font-medium text-slate-300">Server Token Status</p>
            <p className="text-[11px] text-slate-400">
              {tokenConfigured
                ? 'HF_TOKEN is configured on the server for Dedicated Endpoints.'
                : 'Add HF_TOKEN in Settings -> Secrets if using a private repo or Dedicated Endpoint.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#111622] border-r border-slate-800 text-slate-200">
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-300 truncate">Explorer</span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCreatingFile((prev) => !prev)}
            title="New File"
            aria-label="New File"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            title="Open Local Folder"
            aria-label="Open Local Folder"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <FolderUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetSample}
            title="Reset Sample Codebase"
            aria-label="Reset Sample Codebase"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live GitHub Repo Bar */}
      <div className="px-3 py-2 border-b border-slate-800 bg-[#0E131D] space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-mono text-slate-400 truncate">
            github.com/{githubRepo.replace(/^https?:\/\/github\.com\//i, '')}
          </span>
          <button
            type="button"
            onClick={onSyncGithubRepo}
            disabled={githubLoading}
            className="text-[11px] font-medium text-blue-400 hover:text-blue-300 disabled:opacity-50 shrink-0"
          >
            {githubLoading ? 'Syncing...' : 'Sync Repo'}
          </button>
        </div>
      </div>

      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={handleFolderUpload}
      />

      {creatingFile && (
        <form onSubmit={handleCreateSubmit} className="p-2 border-b border-slate-800 bg-[#0B0F17]">
          <input
            type="text"
            autoFocus
            value={newFilePath}
            onChange={(e) => setNewFilePath(e.target.value)}
            placeholder="demo/samples/custom_sample.py"
            className="w-full px-2 py-1 text-xs font-mono rounded bg-[#111622] border border-blue-500 text-slate-100 focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1.5">{renderTreeNodes(tree)}</div>

      <div className="px-3.5 py-2.5 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
        <span className="font-mono tabular-nums">{files.length} files loaded</span>
        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          className="text-blue-400 hover:text-blue-300 font-medium"
        >
          Open Folder
        </button>
      </div>
    </div>
  );
};
