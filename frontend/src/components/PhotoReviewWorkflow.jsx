import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Upload,
  Users,
  CheckCircle,
  XCircle,
  UserPlus,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  ScanFace,
  Layers,
  User,
  Heart,
  Tag,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  uploadPhotosForRecognition,
  getPendingFaces,
  getFaceCropUrl,
  getRecognitionPeople,
  resetRecognitionStore,
  confirmFaceMatch,
  confirmUnknownFace,
  getPeople,
  confirmFaceAsPatient,
  getPendingClusters,
  getClusterDetails,
  confirmCluster,
  dismissFace,
  dismissAllPendingFaces,
  dismissCluster,
} from '../services/api';

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    suggested_match: { label: 'Suggested Match', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    unknown_candidate: { label: 'Unknown Face', cls: 'bg-[#F7F7F5] text-[#9AA5B5] border-[#EAEAEC]' },
    confirmed: { label: 'Confirmed', cls: 'bg-green-50 text-green-700 border-green-200' },
    needs_review: { label: 'Needs Review', cls: 'bg-[#F7F7F5] text-[#9AA5B5] border-[#EAEAEC]' },
  };
  const { label, cls } = map[status] || { label: status, cls: 'bg-[#F7F7F5] text-[#9AA5B5] border-[#EAEAEC]' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
      {label}
    </span>
  );
}

// ─── Face crop image ──────────────────────────────────────────────────────────
function FaceCropImg({ faceId, className = '' }) {
  const [err, setErr] = useState(false);
  const src = getFaceCropUrl(faceId);
  if (err) {
    return (
      <div className={`bg-[#F7F7F5] flex items-center justify-center rounded-xl ${className}`}>
        <User className="w-8 h-8 text-[#EAEAEC]" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt="Face crop"
      className={`object-cover rounded-xl ${className}`}
      onError={() => setErr(true)}
    />
  );
}

// ─── Per-face action panel ────────────────────────────────────────────────────
function FaceActionPanel({ face, knownPeople, lovedOnes, onActionDone }) {
  const [mode, setMode] = useState(null); // null | 'name' | 'suggest'
  const [nameInput, setNameInput] = useState('');
  const [relInput, setRelInput] = useState('');
  const [lovedOneId, setLovedOneId] = useState('');
  const [createLovedOne, setCreateLovedOne] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState(null);

  const doAction = async (fn, label) => {
    setBusy(true);
    setLocalError(null);
    try {
      await fn();
      onActionDone(label);
    } catch (e) {
      const detail = e?.response?.data?.detail || e?.message || 'Unexpected error.';
      setLocalError(detail);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSuggested = () =>
    doAction(
      () => confirmFaceMatch(face.face_id, face.suggested_person_id),
      `Confirmed as ${face.suggested_name}`
    );

  const handleConfirmPatient = () =>
    doAction(() => confirmFaceAsPatient(face.face_id), 'Marked as patient');

  const handleNameSubmit = () => {
    if (!nameInput.trim()) return;
    doAction(
      () => confirmUnknownFace(face.face_id, nameInput.trim(), relInput.trim(), lovedOneId || null, createLovedOne),
      `Named as ${nameInput.trim()}`
    );
  };

  const handleMatchExisting = (person) =>
    doAction(
      () => confirmFaceMatch(face.face_id, person.id),
      `Confirmed as ${person.name}`
    );

  return (
    <div className="space-y-3">
      {localError && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{localError}</span>
        </div>
      )}

      {/* Primary actions */}
      <div className="flex flex-wrap gap-2">
        {face.status === 'suggested_match' && face.suggested_person_id && (
          <button
            disabled={busy}
            onClick={handleConfirmSuggested}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white text-xs font-bold transition disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
            <span>Yes, this is {face.suggested_name}</span>
          </button>
        )}

        <button
          disabled={busy}
          onClick={() => setMode(mode === 'name' ? null : 'name')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] text-xs font-semibold transition disabled:opacity-50"
        >
          <UserPlus className="w-3.5 h-3.5 text-[#89BE88]" />
          {face.status === 'suggested_match' ? 'Different person…' : 'Name this person…'}
        </button>

        {knownPeople.length > 0 && (
          <button
            disabled={busy}
            onClick={() => setMode(mode === 'suggest' ? null : 'suggest')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] text-xs font-semibold transition disabled:opacity-50"
          >
            <Users className="w-3.5 h-3.5 text-[#89BE88]" />
            Pick from known…
          </button>
        )}

        <button
          disabled={busy}
          onClick={handleConfirmPatient}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] text-xs font-semibold transition disabled:opacity-50"
        >
          <Heart className="w-3.5 h-3.5 text-rose-400" />
          This is the patient
        </button>

        <button
          disabled={busy}
          onClick={() => doAction(() => dismissFace(face.face_id), 'Face removed / ignored')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-rose-50 border border-[#EAEAEC] hover:border-rose-200 text-[#9AA5B5] hover:text-rose-600 text-xs font-semibold transition disabled:opacity-50 ml-auto"
          title="Don't need this face (ignore / remove)"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove / Ignore</span>
        </button>
      </div>

      {/* Name panel */}
      {mode === 'name' && (
        <div className="p-3 bg-[#F7F7F5] rounded-xl border border-[#EAEAEC] space-y-2">
          {lovedOnes.length > 0 && (
            <select
              value={lovedOneId}
              onChange={(e) => {
                const selected = lovedOnes.find((person) => String(person.id) === e.target.value);
                setLovedOneId(e.target.value);
                setCreateLovedOne(false);
                if (selected) {
                  setNameInput(selected.name || '');
                  setRelInput(selected.relationship || '');
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#EAEAEC] focus:outline-none focus:border-[#89BE88] bg-white text-[#37384F]"
            >
              <option value="">Link to a loved one (optional)</option>
              {lovedOnes.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.relationship}</option>)}
            </select>
          )}
          <input
            type="text"
            placeholder="Person's name *"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              const selected = lovedOnes.find((person) => String(person.id) === lovedOneId);
              if (selected && selected.name !== e.target.value) setLovedOneId('');
            }}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#EAEAEC] focus:outline-none focus:border-[#89BE88] bg-white text-[#37384F]"
          />
          <input
            type="text"
            placeholder="Relationship (optional)"
            value={relInput}
            onChange={(e) => setRelInput(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#EAEAEC] focus:outline-none focus:border-[#89BE88] bg-white text-[#37384F]"
          />
          {!lovedOneId && (
            <label className="flex items-start gap-2 rounded-lg border border-[#EAEAEC] bg-white px-3 py-2 text-xs text-[#37384F]">
              <input
                type="checkbox"
                checked={createLovedOne}
                onChange={(e) => setCreateLovedOne(e.target.checked)}
                className="mt-0.5 accent-[#89BE88]"
              />
              <span><strong>Also add to Who’s Who</strong><span className="block text-[10px] text-[#9AA5B5]">Use this scanned photo as their loved-one profile picture.</span></span>
            </label>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy || !nameInput.trim()}
              onClick={handleNameSubmit}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white text-xs font-bold transition disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
              Save
            </button>
            <button onClick={() => setMode(null)} className="px-3 py-1.5 rounded-xl bg-white border border-[#EAEAEC] text-xs text-[#9AA5B5] hover:text-[#37384F] transition">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Pick from known people */}
      {mode === 'suggest' && (
        <div className="p-3 bg-[#F7F7F5] rounded-xl border border-[#EAEAEC] space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#9AA5B5] mb-2">
            Select a known person
          </p>
          {knownPeople.map((person) => (
            <button
              key={person.id}
              disabled={busy}
              onClick={() => handleMatchExisting(person)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-[#EAEAEC] hover:border-[#89BE88]/50 text-xs text-[#37384F] font-semibold transition disabled:opacity-50"
            >
              <span>{person.name}</span>
              {person.is_patient && (
                <span className="text-[10px] bg-rose-50 text-rose-500 px-1.5 py-0.5 rounded-full border border-rose-200 font-bold">
                  Patient
                </span>
              )}
              {person.relationship && !person.is_patient && (
                <span className="text-[10px] text-[#9AA5B5]">{person.relationship}</span>
              )}
            </button>
          ))}
          <button onClick={() => setMode(null)} className="w-full mt-1 px-3 py-1.5 rounded-xl bg-white border border-[#EAEAEC] text-xs text-[#9AA5B5] hover:text-[#37384F] transition">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Single face card ─────────────────────────────────────────────────────────
function FaceCard({ face, knownPeople, lovedOnes, onActionDone }) {
  const [busy, setBusy] = useState(false);

  const handleQuickDismiss = async () => {
    setBusy(true);
    try {
      await dismissFace(face.face_id);
      onActionDone('Face removed / ignored');
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`bg-white rounded-2xl border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] overflow-hidden transition ${busy ? 'opacity-40 pointer-events-none' : ''}`}>
      <div className="flex gap-4 p-4 relative">
        {/* Quick Dismiss in top-right */}
        <button
          onClick={handleQuickDismiss}
          disabled={busy}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition"
          title="Remove / Ignore this face"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Face crop */}
        <FaceCropImg faceId={face.face_id} className="w-20 h-20 shrink-0" />

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-2 pr-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={face.status} />
            {face.cluster_id && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#9AA5B5]">
                <Layers className="w-3 h-3" />
                Cluster
              </span>
            )}
          </div>

          {face.suggested_name && (
            <div className="text-xs text-[#37384F]">
              <span className="font-bold">Looks like: </span>
              {face.suggested_name}
              {face.similarity != null && (
                <span className="ml-1 text-[#9AA5B5]">
                  ({Math.round(face.similarity * 100)}% similarity)
                </span>
              )}
            </div>
          )}

          {face.image_filename && (
            <div className="flex items-center gap-1 text-[10px] text-[#9AA5B5]">
              <Tag className="w-3 h-3" />
              {face.image_filename} · face #{(face.face_index ?? 0) + 1}
            </div>
          )}
        </div>
      </div>

      {/* Action panel */}
      <div className="px-4 pb-4 border-t border-[#EAEAEC] pt-3">
        <FaceActionPanel face={face} knownPeople={knownPeople} lovedOnes={lovedOnes} onActionDone={onActionDone} />
      </div>
    </div>
  );
}

// ─── Cluster inspection modal ─────────────────────────────────────────────────
function ClusterInspectModal({ clusterId, knownPeople, onClose, onConfirmed }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [nameInput, setNameInput] = useState('');
  const [relInput, setRelInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmError, setConfirmError] = useState(null);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    getClusterDetails(clusterId)
      .then(setDetails)
      .catch((e) => setError(e?.response?.data?.detail || e.message))
      .finally(() => setLoading(false));
  }, [clusterId]);

  const handleBulkConfirm = async () => {
    if (!nameInput.trim()) return;
    setBusy(true);
    setConfirmError(null);
    try {
      await confirmCluster(clusterId, nameInput.trim(), relInput.trim());
      onConfirmed(`Cluster confirmed as ${nameInput.trim()}`);
    } catch (e) {
      setConfirmError(e?.response?.data?.detail || e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDismissCluster = async () => {
    if (!window.confirm('Dismiss this cluster? None of these faces will be registered.')) return;
    setBusy(true);
    setConfirmError(null);
    try {
      await dismissCluster(clusterId);
      onConfirmed('Cluster dismissed');
    } catch (e) {
      setConfirmError(e?.response?.data?.detail || e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDismissSingleFace = async (faceId) => {
    try {
      await dismissFace(faceId);
      const updated = await getClusterDetails(clusterId);
      setDetails(updated);
      onConfirmed('Face removed from cluster');
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAEAEC]">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#89BE88]" />
            <h3 className="text-base font-bold text-[#37384F]">Inspect Cluster</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDismissCluster}
              disabled={busy}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
              title="Dismiss entire cluster"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Dismiss Cluster</span>
            </button>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-[#F7F7F5] transition">
              <XCircle className="w-5 h-5 text-[#9AA5B5]" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-[#89BE88]" />
            </div>
          )}
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          {details && (
            <>
              <p className="text-xs text-[#9AA5B5]">
                {details.face_count} face(s) in this cluster. Review each face before confirming.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {details.faces.map((face) => (
                  <div key={face.face_id} className="relative flex flex-col items-center gap-2 p-2 rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] group">
                    <button
                      onClick={() => handleDismissSingleFace(face.face_id)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-white/90 hover:bg-rose-600 hover:text-white text-slate-400 shadow-xs transition"
                      title="Remove this face from cluster"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <FaceCropImg faceId={face.face_id} className="w-20 h-20" />
                    <div className="text-center space-y-1">
                      <StatusBadge status={face.status} />
                      {face.suggested_name && (
                        <p className="text-[10px] text-[#9AA5B5]">≈ {face.suggested_name}</p>
                      )}
                      {face.image_filename && (
                        <p className="text-[10px] text-[#9AA5B5] truncate max-w-[80px]">{face.image_filename}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Caregiver acknowledgment */}
              <label className="flex items-start gap-2 p-3 rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                  className="mt-0.5 accent-[#89BE88]"
                />
                <span className="text-xs text-[#37384F] font-semibold">
                  I have reviewed all faces above and confirm they are the same person.
                </span>
              </label>

              {/* Name fields */}
              {reviewed && (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Person's name *"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#EAEAEC] focus:outline-none focus:border-[#89BE88] bg-white text-[#37384F]"
                  />
                  <input
                    type="text"
                    placeholder="Relationship (optional)"
                    value={relInput}
                    onChange={(e) => setRelInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#EAEAEC] focus:outline-none focus:border-[#89BE88] bg-white text-[#37384F]"
                  />
                  {confirmError && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      {confirmError}
                    </div>
                  )}
                  <button
                    disabled={busy || !nameInput.trim()}
                    onClick={handleBulkConfirm}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    Confirm All as {nameInput || '…'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Cluster summary card ─────────────────────────────────────────────────────
function ClusterCard({ cluster, onInspect, onDismiss }) {
  return (
    <div className="bg-white rounded-2xl border border-[#EAEAEC] p-4 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F7F7F5] flex items-center justify-center">
          <Layers className="w-5 h-5 text-[#89BE88]" />
        </div>
        <div>
          <p className="text-sm font-bold text-[#37384F]">
            {cluster.face_count} unknown face{cluster.face_count !== 1 ? 's' : ''}
          </p>
          {cluster.image_filenames?.length > 0 && (
            <p className="text-[11px] text-[#9AA5B5] mt-0.5">
              {cluster.image_filenames.slice(0, 2).join(', ')}
              {cluster.image_filenames.length > 2 ? ` +${cluster.image_filenames.length - 2} more` : ''}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto">
        <button
          onClick={() => onInspect(cluster.cluster_id)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] text-xs font-semibold transition"
        >
          <Eye className="w-3.5 h-3.5 text-[#89BE88]" />
          Inspect
        </button>
        <button
          onClick={() => onDismiss(cluster.cluster_id)}
          className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition"
          title="Dismiss cluster (not needed)"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Upload zone ──────────────────────────────────────────────────────────────
function UploadZone({ onUpload, loading }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length) onUpload(valid);
  };

  return (
    <div
      className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
        dragging
          ? 'border-[#89BE88] bg-[#89BE88]/5'
          : 'border-[#EAEAEC] hover:border-[#89BE88]/50 bg-white'
      }`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {loading ? (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-[#89BE88] animate-spin" />
          <p className="text-sm font-bold text-[#37384F]">Processing photos…</p>
          <p className="text-xs text-[#9AA5B5]">
            InsightFace is detecting faces. This may take a moment.
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#89BE88]/10 flex items-center justify-center">
            <Upload className="w-6 h-6 text-[#89BE88]" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#37384F]">Drop photos here or click to upload</p>
            <p className="text-xs text-[#9AA5B5] mt-1">
              JPG, PNG, WEBP · Multiple photos supported
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function PhotoReviewWorkflow() {
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  const [pendingFaces, setPendingFaces] = useState([]);
  const [facesLoading, setFacesLoading] = useState(false);

  const [clusters, setClusters] = useState([]);
  const [clustersLoading, setClustersLoading] = useState(false);

  const [knownPeople, setKnownPeople] = useState([]);
  const [lovedOnes, setLovedOnes] = useState([]);
  const [resettingStore, setResettingStore] = useState(false);

  const [inspectClusterId, setInspectClusterId] = useState(null);

  const [showPending, setShowPending] = useState(true);
  const [showClusters, setShowClusters] = useState(true);

  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadPendingFaces = useCallback(async () => {
    setFacesLoading(true);
    try {
      const data = await getPendingFaces();
      setPendingFaces(data);
    } catch (e) {
      console.error('Failed to load pending faces', e);
    } finally {
      setFacesLoading(false);
    }
  }, []);

  const loadClusters = useCallback(async () => {
    setClustersLoading(true);
    try {
      const data = await getPendingClusters();
      setClusters(data);
    } catch (e) {
      console.error('Failed to load clusters', e);
    } finally {
      setClustersLoading(false);
    }
  }, []);

  const loadKnownPeople = useCallback(async () => {
    try {
      const data = await getRecognitionPeople();
      setKnownPeople(data);
    } catch (e) {
      console.error('Failed to load known people', e);
    }
  }, []);

  const loadLovedOnes = useCallback(async () => {
    try {
      setLovedOnes(await getPeople());
    } catch (e) {
      console.error('Failed to load loved ones', e);
    }
  }, []);

  useEffect(() => {
    loadPendingFaces();
    loadClusters();
    loadKnownPeople();
    loadLovedOnes();
  }, [loadPendingFaces, loadClusters, loadKnownPeople, loadLovedOnes]);

  const handleUpload = async (files) => {
    setUploadLoading(true);
    setUploadError(null);
    setUploadResult(null);
    try {
      const result = await uploadPhotosForRecognition(files);
      setUploadResult(result);
      // Refresh lists after upload
      await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
    } catch (e) {
      const detail = e?.response?.data?.detail || e?.message || 'Upload failed.';
      setUploadError(detail);
    } finally {
      setUploadLoading(false);
    }
  };

  const handleActionDone = async (label) => {
    showToast(label);
    await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
  };

  const handleClusterConfirmed = async (label) => {
    setInspectClusterId(null);
    showToast(label);
    await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
  };

  const handleDismissAll = async () => {
    if (!window.confirm(`Are you sure you want to dismiss all ${pendingFaces.length} pending faces?`)) return;
    try {
      await dismissAllPendingFaces();
      showToast('All pending faces dismissed');
      await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
    } catch (e) {
      console.error(e);
    }
  };

  const handleResetPhotoStore = async () => {
    if (!window.confirm('Reset the face-recognition store? This permanently deletes scanned photos, pending reviews, saved face identities, and their matching data. Who’s Who profiles will stay, but their face links must be confirmed again.')) return;
    setResettingStore(true);
    try {
      const result = await resetRecognitionStore();
      setUploadResult(null);
      setUploadError(null);
      showToast(`Recognition store cleared · ${result.photos_deleted} photo(s) and ${result.identities_cleared} identity(ies) removed`);
      await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
    } catch (error) {
      console.error('Could not reset scanned photo history:', error);
      setUploadError(error?.response?.data?.detail || 'Could not reset the scanned photo history.');
    } finally {
      setResettingStore(false);
    }
  };

  const handleDismissCluster = async (clusterId) => {
    if (!window.confirm('Dismiss this cluster? None of its faces will be registered.')) return;
    try {
      await dismissCluster(clusterId);
      showToast('Cluster dismissed');
      await Promise.all([loadPendingFaces(), loadClusters(), loadKnownPeople()]);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
            <ScanFace className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Face Recognition · Caregiver Review</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
            Photo Review
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
            Upload photos, review detected faces, and confirm identities. All suggestions require your explicit approval.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetPhotoStore}
          disabled={resettingStore}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-60"
          title="Delete scanned photos, review history, and saved face identities while keeping Who's Who profiles"
        >
          {resettingStore ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          {resettingStore ? 'Resetting…' : 'Reset scan store'}
        </button>
      </div>

      {/* Upload zone */}
      <UploadZone onUpload={handleUpload} loading={uploadLoading} />

      {/* Upload result summary */}
      {uploadResult && (
        <div className="p-4 rounded-2xl bg-white border border-[#EAEAEC] text-xs space-y-1">
          <p className="font-bold text-[#37384F]">
            ✓ Processed {uploadResult.images_requested} photo(s) — {uploadResult.faces_returned} face(s) detected
          </p>
          {uploadResult.pending_clusters_created > 0 && (
            <p className="text-[#9AA5B5]">
              {uploadResult.pending_clusters_created} new unknown cluster(s) created for review below.
            </p>
          )}
          {uploadResult.errors?.length > 0 && (
            <div className="mt-2 space-y-1">
              {uploadResult.errors.map((err, i) => (
                <div key={i} className="flex items-start gap-2 text-red-600">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{err.image_filename}: {err.error}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <div className="flex items-start gap-2 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Pending faces for individual review */}
      <section>
        <button
          className="flex items-center justify-between w-full mb-3 group"
          onClick={() => setShowPending(!showPending)}
        >
          <h3 className="text-base font-bold text-[#37384F] flex items-center gap-2">
            <ScanFace className="w-4 h-4 text-[#89BE88]" />
            Faces Awaiting Review
            {pendingFaces.length > 0 && (
              <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                {pendingFaces.length}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            {pendingFaces.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDismissAll();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition"
                title="Dismiss all pending faces"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dismiss All</span>
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); loadPendingFaces(); loadKnownPeople(); }}
              className="p-1.5 rounded-lg hover:bg-[#F7F7F5] text-[#9AA5B5] hover:text-[#37384F] transition"
              title="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {showPending ? <ChevronUp className="w-4 h-4 text-[#9AA5B5]" /> : <ChevronDown className="w-4 h-4 text-[#9AA5B5]" />}
          </div>
        </button>

        {showPending && (
          <>
            {facesLoading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-[#89BE88]" />
              </div>
            )}
            {!facesLoading && pendingFaces.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-[#EAEAEC]">
                <CheckCircle className="w-8 h-8 text-[#89BE88] mx-auto mb-2 opacity-60" />
                <h4 className="font-bold text-[#37384F] text-sm">No faces pending review</h4>
                <p className="text-xs text-[#9AA5B5] mt-0.5">
                  Upload a photo above to begin.
                </p>
              </div>
            )}
            <div className="space-y-3">
              {pendingFaces.map((face) => (
                <FaceCard
                  key={face.face_id}
                  face={face}
                  knownPeople={knownPeople}
                  lovedOnes={lovedOnes}
                  onActionDone={handleActionDone}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Pending clusters */}
      <section>
        <button
          className="flex items-center justify-between w-full mb-3 group"
          onClick={() => setShowClusters(!showClusters)}
        >
          <h3 className="text-base font-bold text-[#37384F] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#89BE88]" />
            Unknown Face Clusters
            {clusters.length > 0 && (
              <span className="text-xs bg-[#F7F7F5] text-[#9AA5B5] border border-[#EAEAEC] px-2 py-0.5 rounded-full font-bold">
                {clusters.length}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); loadClusters(); }}
              className="p-1.5 rounded-lg hover:bg-[#F7F7F5] text-[#9AA5B5] hover:text-[#37384F] transition"
              title="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {showClusters ? <ChevronUp className="w-4 h-4 text-[#9AA5B5]" /> : <ChevronDown className="w-4 h-4 text-[#9AA5B5]" />}
          </div>
        </button>

        {showClusters && (
          <>
            {clustersLoading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-[#89BE88]" />
              </div>
            )}
            {!clustersLoading && clusters.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-[#EAEAEC]">
                <Layers className="w-8 h-8 text-[#EAEAEC] mx-auto mb-2" />
                <h4 className="font-bold text-[#37384F] text-sm">No pending clusters</h4>
                <p className="text-xs text-[#9AA5B5] mt-0.5">
                  Clusters appear when multiple photos contain the same unknown person.
                </p>
              </div>
            )}
            <div className="space-y-3">
              {clusters.map((cluster) => (
                <ClusterCard
                  key={cluster.cluster_id}
                  cluster={cluster}
                  onInspect={setInspectClusterId}
                  onDismiss={handleDismissCluster}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Cluster inspection modal */}
      {inspectClusterId && (
        <ClusterInspectModal
          clusterId={inspectClusterId}
          knownPeople={knownPeople}
          onClose={() => setInspectClusterId(null)}
          onConfirmed={handleClusterConfirmed}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#37384F] text-white text-sm font-semibold shadow-xl animate-fade-in">
          <CheckCircle className="w-4 h-4 text-[#89BE88]" />
          {toast}
        </div>
      )}
    </div>
  );
}
