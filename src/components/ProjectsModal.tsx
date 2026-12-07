import React, { useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Plus, Trash2, Upload, X, Edit3 } from 'lucide-react';
import { StudioProject } from '../types/studio';
import { formatTimecode } from '../utils/mediaProbe';
import { computeTimelineDuration } from '../engine/exporter';

interface ProjectsModalProps {
  open: boolean;
  currentProject: StudioProject;
  projects: StudioProject[];
  onClose: () => void;
  onNewProject: () => void;
  onOpenProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectFile: (file: File) => void;
  onExportProjectFile: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  open,
  currentProject,
  projects,
  onClose,
  onNewProject,
  onOpenProject,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onImportProjectFile,
  onExportProjectFile,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#12161F] border border-[#242B38] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2430]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white font-[var(--font-display)]">
              Local Projects &amp; Recovery
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Private local-first workspace storage — media stays on your device
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close projects manager"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1C222F]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#1E2430] bg-[#0F131B] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onNewProject();
              onClose();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#091018] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A202C] hover:bg-[#232B3A] border border-[#2A3344] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Open Project File (.json)
          </button>

          <button
            type="button"
            onClick={onExportProjectFile}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A202C] hover:bg-[#232B3A] border border-[#2A3344] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Save Editable Project File
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onImportProjectFile(f);
                onClose();
              }
              e.target.value = '';
            }}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {projects.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No saved projects yet. Your active project autosaves automatically.
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.id === currentProject.id;
              const dur = computeTimelineDuration(proj);
              return (
                <div
                  key={proj.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-sky-500/10 border-sky-500/50'
                      : 'bg-[#161B24] border-[#242B38] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-20 h-12 rounded-lg bg-[#0D1016] border border-[#262E3D] overflow-hidden shrink-0 flex items-center justify-center">
                      {proj.thumbnailDataUrl ? (
                        <img
                          src={proj.thumbnailDataUrl}
                          alt={proj.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-mono text-slate-500">
                          {proj.canvas.aspectRatioId}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      {editingId === proj.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (draftName.trim()) {
                              onRenameProject(proj.id, draftName.trim());
                            }
                            setEditingId(null);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            autoFocus
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            className="px-2 py-1 rounded bg-[#0C0F14] border border-sky-400 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded bg-sky-500 text-[#091018] text-xs font-semibold"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {proj.name}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-medium text-sky-300">· Active</span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1 tabular-nums">
                        <span>
                          {proj.canvas.width}×{proj.canvas.height} ({proj.canvas.aspectRatioId})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimecode(dur)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{proj.clips.length} clips</span>
                        <span aria-hidden="true">·</span>
                        <span>Updated {new Date(proj.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProject(proj.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#212836] hover:bg-[#2B3446] text-xs font-medium text-white whitespace-nowrap shrink-0"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Open
                      </button>
                    )}

                    <button
                      type="button"
                      title="Rename project"
                      onClick={() => {
                        setEditingId(proj.id);
                        setDraftName(proj.name);
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#212836]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      title="Duplicate project"
                      onClick={() => onDuplicateProject(proj.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#212836]"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    {!isActive &&
                      (confirmDeleteId === proj.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProject(proj.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Delete project"
                          onClick={() => setConfirmDeleteId(proj.id)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#212836]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
