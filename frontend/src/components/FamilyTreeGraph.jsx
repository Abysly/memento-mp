import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  useReactFlow,
  MarkerType,
} from '@xyflow/react';
import {
  Heart,
  Phone,
  BookOpen,
  Volume2,
  VolumeX,
  Sparkles,
  Calendar,
  X,
  Search,
  UserCheck,
  Stethoscope,
  Smile,
  Compass,
  Pencil,
  Trash2,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

// --- Custom Patient Root Node (Eleanor Vance) ---
function PatientNode({ data }) {
  return (
    <div className="relative px-5 py-4 rounded-3xl bg-gradient-to-br from-rose-50 via-amber-50 to-rose-100/80 border-3 border-rose-400 shadow-xl min-w-[280px] max-w-[320px] text-center transition-transform hover:scale-105 select-none">
      {/* Target & Source Handles for React Flow Edge Connections */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="w-3 h-3 bg-rose-500 border-2 border-white rounded-full -bottom-1.5"
      />

      {/* Floating Crown/Heart Badge */}
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-rose-500 text-white font-extrabold text-[11px] shadow-md flex items-center gap-1">
        <Heart className="w-3.5 h-3.5 fill-white" />
        <span>Center of Our Family</span>
      </div>

      <div className="flex flex-col items-center mt-1">
        <div className="relative w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-md bg-rose-200 mb-2">
          <img
            src={formatImageUrl(data.photo_url)}
            alt={data.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.src =
                'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
            }}
          />
          <div className="absolute inset-0 ring-2 ring-inset ring-rose-400/40 rounded-full" />
        </div>

        <h3 className="text-xl font-black text-slate-900 font-serif-warm tracking-tight">
          {(data.name || 'You').replace(/\s*\(You\)\s*$/, '')} (You)
        </h3>
        {/* Dynamic Identity Badge: Gender & Age */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1">
          {data.gender && (
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-bold text-xs">
              {data.gender}
            </span>
          )}
          {data.age && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 font-bold text-xs">
              {data.age} years old
            </span>
          )}
          {!data.gender && !data.age && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-200/80 text-rose-900 font-bold text-xs">
              Center of Our Family
            </span>
          )}
        </div>
        <p className="text-slate-600 text-xs mt-1.5 leading-snug line-clamp-2 px-1">
          {data.bio}
        </p>
      </div>
    </div>
  );
}

// --- Custom Family Member Node ---
function FamilyMemberNode({ data }) {
  const getRoleTheme = (role) => {
    switch (role) {
      case 'child':
        return {
          badgeBg: 'bg-rose-100 text-rose-800 border-rose-200',
          border: 'border-rose-300 hover:border-rose-400',
          ring: 'border-rose-300',
          dot: 'bg-rose-500',
        };
      case 'grandchild':
        return {
          badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          border: 'border-emerald-300 hover:border-emerald-400',
          ring: 'border-emerald-300',
          dot: 'bg-emerald-500',
        };
      case 'nephew':
      case 'sibling':
        return {
          badgeBg: 'bg-indigo-100 text-indigo-800 border-indigo-200',
          border: 'border-indigo-300 hover:border-indigo-400',
          ring: 'border-indigo-300',
          dot: 'bg-indigo-500',
        };
      case 'care_circle':
        return {
          badgeBg: 'bg-teal-100 text-teal-800 border-teal-200',
          border: 'border-teal-300 hover:border-teal-400',
          ring: 'border-teal-300',
          dot: 'bg-teal-500',
        };
      default:
        return {
          badgeBg: 'bg-amber-100 text-amber-800 border-amber-200',
          border: 'border-amber-300 hover:border-amber-400',
          ring: 'border-amber-300',
          dot: 'bg-amber-500',
        };
    }
  };

  const theme = getRoleTheme(data.family_role);

  return (
    <div
      onClick={() => data.onSelectNode(data)}
      className={`relative px-4 py-3.5 rounded-3xl bg-white border-2 ${theme.border} shadow-md hover:shadow-xl min-w-[240px] max-w-[260px] transition-all duration-200 hover:-translate-y-1 cursor-pointer select-none`}
    >
      {/* Incoming Connection (Top) */}
      <Handle
        type="target"
        position={Position.Top}
        className={`w-3 h-3 ${theme.dot} border-2 border-white rounded-full -top-1.5`}
      />

      {/* Outgoing Connection (Bottom) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className={`w-3 h-3 ${theme.dot} border-2 border-white rounded-full -bottom-1.5`}
      />

      <div className="flex items-center gap-3">
        <div className={`relative w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border-2 ${theme.ring} shadow-xs`}>
          <img
            src={formatImageUrl(data.photo_url)}
            alt={data.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.src =
                'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
            }}
          />
        </div>

        <div className="min-w-0 flex-1">
          <span
            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border truncate max-w-full ${theme.badgeBg}`}
          >
            {data.relationship}
          </span>
          <h4 className="text-base font-extrabold text-slate-900 font-serif-warm truncate mt-0.5">
            {data.name}
          </h4>
          {(data.gender || data.age) && (
            <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
              {data.gender}{data.gender && data.age ? ' • ' : ''}{data.age ? `${data.age} yrs` : ''}
            </p>
          )}
          {data.last_seen && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{data.last_seen}</span>
            </p>
          )}
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
        <span className="text-rose-600 hover:underline">Tap for loving details →</span>
        {data.phone_number && <Phone className="w-3.5 h-3.5 text-emerald-600" />}
      </div>
    </div>
  );
}

function FlowAutoCenter({ nodeCount }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (nodeCount > 0) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.22, duration: 350 });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [nodeCount, fitView]);
  return null;
}

function generateTreeFromPeople(peopleList, handleSelectPerson, patientName = 'You', patientProfile = {}) {
  const patientNode = {
    id: 'eleanor',
    type: 'patientNode',
    position: { x: 450, y: 40 },
    data: {
      id: 'eleanor',
      name: `${patientName} (You)`,
      relationship: 'Center of Our Family (You)',
      gender: patientProfile?.gender,
      date_of_birth: patientProfile?.date_of_birth,
      age: patientProfile?.age,
      bio: 'You are safe, loved, and the warm anchor of our family. Everyone here loves and cares for you deeply.',
      key_memories_summary: 'Decades of sweet family holidays and cherished moments.',
      photo_url: patientProfile?.avatar_url || null,
      is_patient: true,
      generation: 0,
      family_role: 'patient',
      onSelectNode: handleSelectPerson,
    },
  };

  const flowNodes = [patientNode];
  const flowEdges = [];

  const gen1 = [];
  const gen2 = [];

  (peopleList || []).forEach((p) => {
    const rel = (p.relationship || '').toLowerCase();
    if (rel.includes('grand')) {
      gen2.push(p);
    } else {
      gen1.push(p);
    }
  });

  const gen1Spacing = 270;
  const gen1StartX = Math.max(80, 450 - ((gen1.length - 1) * gen1Spacing) / 2);

  gen1.forEach((p, idx) => {
    const nodeId = `person-${p.id || idx}`;
    const x = gen1StartX + idx * gen1Spacing;
    const y = 230;
    const relLower = (p.relationship || '').toLowerCase();
    let role = p.family_role;
    if (!role) {
      if (relLower.includes('daughter') || relLower.includes('son') || relLower.includes('child')) role = 'child';
      else if (relLower.includes('nephew') || relLower.includes('niece')) role = 'nephew';
      else if (relLower.includes('doctor') || relLower.includes('physician')) role = 'care_circle';
      else role = 'family';
    }

    flowNodes.push({
      id: nodeId,
      type: 'familyNode',
      position: { x, y },
      data: { ...p, family_role: role, onSelectNode: handleSelectPerson },
    });

    const isCare = role === 'care_circle';
    flowEdges.push({
      id: `edge-eleanor-${nodeId}`,
      source: 'eleanor',
      target: nodeId,
      type: 'smoothstep',
      animated: true,
      style: { stroke: isCare ? '#0d9488' : '#f43f5e', strokeWidth: 3, strokeDasharray: isCare ? '5 5' : undefined },
      label: (p.relationship || '').replace('Your ', ''),
      labelStyle: { fill: '#334155', fontWeight: 700, fontSize: 11 },
      labelBgStyle: { fill: '#ffffff', fillOpacity: 0.95, rx: 8, ry: 8 },
      labelBgPadding: [6, 3],
      markerEnd: { type: MarkerType.ArrowClosed, color: isCare ? '#0d9488' : '#f43f5e', width: 16, height: 16 },
    });
  });

  const sarahNode = flowNodes.find((n) => n.data.name?.includes('Sarah')) || flowNodes[1];
  const sarahId = sarahNode ? sarahNode.id : 'eleanor';

  gen2.forEach((p, idx) => {
    const nodeId = `person-${p.id || idx + 10}`;
    const x = 150 + idx * 260;
    const y = 430;

    flowNodes.push({
      id: nodeId,
      type: 'familyNode',
      position: { x, y },
      data: { ...p, family_role: 'grandchild', onSelectNode: handleSelectPerson },
    });

    flowEdges.push({
      id: `edge-${sarahId}-${nodeId}`,
      source: sarahId,
      target: nodeId,
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#10b981', strokeWidth: 3 },
      label: (p.relationship || '').replace('Your ', ''),
      labelStyle: { fill: '#334155', fontWeight: 700, fontSize: 11 },
      labelBgStyle: { fill: '#ffffff', fillOpacity: 0.95, rx: 8, ry: 8 },
      labelBgPadding: [6, 3],
      markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981', width: 16, height: 16 },
    });
  });

  return { initialNodes: flowNodes, initialEdges: flowEdges };
}

// React Flow nodeTypes registry
const nodeTypes = {
  patientNode: PatientNode,
  familyNode: FamilyMemberNode,
};

export default function FamilyTreeGraph({
  people = [],
  treeData,
  patientProfile,
  onFilterMemoriesByPerson,
  onEditPerson,
  onDeletePerson,
  voiceEnabled = true,
}) {
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [filterRole, setFilterRole] = useState('all'); // 'all' | 'immediate' | 'grandchildren' | 'care'
  const [searchQuery, setSearchQuery] = useState('');

  const handleSelectPerson = useCallback((person) => {
    setSelectedPerson(person);
    if (voiceEnabled && person) {
      const narration = `${person.name} is ${person.relationship}. ${person.bio || ''} ${person.key_memories_summary || ''}`;
      speakText(
        narration,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  }, [voiceEnabled]);

  const handleCloseSpotlight = () => {
    stopSpeech();
    setIsSpeaking(false);
    setSelectedPerson(null);
  };

  const handleToggleVoice = () => {
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
    } else if (selectedPerson) {
      const narration = `${selectedPerson.name} is ${selectedPerson.relationship}. ${selectedPerson.bio || ''} ${selectedPerson.key_memories_summary || ''}`;
      speakText(
        narration,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  // Convert treeData from backend into React Flow Nodes and Edges with fallback
  const { initialNodes, initialEdges } = useMemo(() => {
    // 1. If backend treeData is ready and populated
    if (treeData && treeData.nodes && treeData.nodes.length > 0) {
      const flowNodes = treeData.nodes.map((node) => ({
        id: node.id,
        type: node.is_patient ? 'patientNode' : 'familyNode',
        position: { x: node.x, y: node.y },
        data: {
          ...node,
          onSelectNode: handleSelectPerson,
        },
      }));

      const flowEdges = (treeData.edges || []).map((edge) => {
        let strokeColor = '#f43f5e'; // rose default
        let strokeDash = undefined;
        let strokeWidth = 3;

        if (edge.relationship_type === 'grandparent_grandchild') {
          strokeColor = '#10b981'; // emerald
        } else if (edge.relationship_type === 'extended') {
          strokeColor = '#6366f1'; // indigo
          strokeDash = '6 6';
        } else if (edge.relationship_type === 'care_circle') {
          strokeColor = '#0d9488'; // teal
          strokeDash = '5 5';
        }

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: strokeColor,
            strokeWidth,
            strokeDasharray: strokeDash,
          },
          label: edge.label,
          labelStyle: {
            fill: '#334155',
            fontWeight: 700,
            fontSize: 11,
          },
          labelBgStyle: {
            fill: '#ffffff',
            fillOpacity: 0.95,
            rx: 8,
            ry: 8,
          },
          labelBgPadding: [6, 3],
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 16,
            height: 16,
          },
        };
      });

      return { initialNodes: flowNodes, initialEdges: flowEdges };
    }

    // 2. Fallback directly from people prop so the tree is NEVER blank!
    if (people && people.length > 0) {
      return generateTreeFromPeople(people, handleSelectPerson, patientProfile?.preferred_name || 'You', patientProfile);
    }

    return { initialNodes: [], initialEdges: [] };
  }, [treeData, people, patientProfile, handleSelectPerson]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Synchronize when initialNodes or initialEdges update
  useEffect(() => {
    if (initialNodes && initialNodes.length > 0) {
      setNodes(initialNodes);
      setEdges(initialEdges);
    }
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  // Filtered nodes based on active role filter and search
  const visibleNodes = useMemo(() => {
    return nodes.map((node) => {
      if (node.id === 'eleanor') return { ...node, hidden: false };

      const matchRole =
        filterRole === 'all' ||
        (filterRole === 'immediate' && node.data.family_role === 'child') ||
        (filterRole === 'grandchildren' && node.data.family_role === 'grandchild') ||
        (filterRole === 'care' && (node.data.family_role === 'care_circle' || node.data.family_role === 'nephew'));

      const matchSearch =
        !searchQuery ||
        node.data.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.data.relationship?.toLowerCase().includes(searchQuery.toLowerCase());

      return {
        ...node,
        hidden: !(matchRole && matchSearch),
      };
    });
  }, [nodes, filterRole, searchQuery]);

  if (nodes.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300 max-w-lg mx-auto space-y-3">
        <Users className="w-12 h-12 text-slate-300 mx-auto" />
        <h3 className="text-xl font-bold text-slate-800 font-serif-warm">No people have been added yet.</h3>
        <p className="text-slate-500 text-sm">Family members and companions will appear here in your interactive family tree once added.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Filter & Accessibility Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-amber-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
            Focus:
          </span>
          <button
            onClick={() => setFilterRole('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              filterRole === 'all'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Loved Ones ({people.length + 1})
          </button>
          <button
            onClick={() => setFilterRole('immediate')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              filterRole === 'immediate'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Children
          </button>
          <button
            onClick={() => setFilterRole('grandchildren')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              filterRole === 'grandchildren'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Grandchildren
          </button>
          <button
            onClick={() => setFilterRole('care')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              filterRole === 'care'
                ? 'bg-indigo-500 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Companions & Care Circle
          </button>
        </div>

        {/* Quick Search */}
        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search family member..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400"
          />
        </div>
      </div>

      {/* Interactive Flow Canvas */}
      <div className="relative h-[min(620px,calc(100dvh-12rem))] min-h-[360px] w-full rounded-3xl border border-amber-200/80 overflow-hidden shadow-sm bg-[#FCFBF8]">
        <ReactFlow
          nodes={visibleNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.4}
          maxZoom={1.5}
          attributionPosition="bottom-right"
          className="touch-pan-y"
        >
          <Background color="#f1ede4" gap={24} size={1.5} />
          <Controls className="bg-white rounded-2xl shadow-md border border-slate-200 text-slate-700 m-4" />
          <FlowAutoCenter nodeCount={visibleNodes.filter((n) => !n.hidden).length} />
        </ReactFlow>

        {/* Legend Overlay */}
        <div className="absolute bottom-4 left-4 z-10 bg-white/95 backdrop-blur px-3 py-2 rounded-2xl border border-amber-200 shadow-sm text-xs font-semibold text-slate-700 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500" />
            <span>Immediate Family</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500" />
            <span>Grandchildren</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-indigo-500" />
            <span>Extended Family</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-teal-500" />
            <span>Care & Medical</span>
          </div>
        </div>
      </div>

      {/* Selected Person Spotlight Reassurance Modal / Card */}
      {selectedPerson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-amber-100 relative text-slate-800 space-y-5 animate-scale-up">
            {/* Close Button */}
            <button
              onClick={handleCloseSpotlight}
              className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header: Photo & Relationship */}
            <div className="flex items-start gap-4">
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border-3 border-amber-200 shadow-md">
                <img
                  src={formatImageUrl(selectedPerson.photo_url)}
                  alt={selectedPerson.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.target.src =
                      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
                  }}
                />
              </div>

              <div className="space-y-1 min-w-0 flex-1">
                <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">
                  {selectedPerson.relationship}
                </span>
                <h3 className="text-2xl font-black text-slate-900 font-serif-warm truncate">
                  {selectedPerson.name}
                </h3>
                {(selectedPerson.gender || selectedPerson.age || selectedPerson.date_of_birth) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700 mt-1">
                    {selectedPerson.gender && (
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800">
                        {selectedPerson.gender}
                      </span>
                    )}
                    {selectedPerson.age && (
                      <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700">
                        {selectedPerson.age} years old
                      </span>
                    )}
                    {selectedPerson.date_of_birth && (
                      <span className="text-slate-500 font-normal">
                        (DOB: {selectedPerson.date_of_birth})
                      </span>
                    )}
                  </div>
                )}
                {selectedPerson.last_seen && (
                  <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Last visited you: {selectedPerson.last_seen}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Bio */}
            <p className="text-slate-700 text-base leading-relaxed font-medium">
              {selectedPerson.bio}
            </p>

            {/* Things You Love Together */}
            {selectedPerson.key_memories_summary && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1">
                <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Things You Love Together:</span>
                </span>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  {selectedPerson.key_memories_summary}
                </p>
              </div>
            )}

            {/* Action Buttons: Audio Narration, Call, Memories */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={handleToggleVoice}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs transition flex items-center gap-2 ${
                  isSpeaking
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                }`}
              >
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{isSpeaking ? 'Pause Audio' : 'Listen to Reassurance'}</span>
              </button>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {onEditPerson && !selectedPerson.is_patient && (
                  <button
                    onClick={() => {
                      stopSpeech();
                      setIsSpeaking(false);
                      onEditPerson(selectedPerson);
                      setSelectedPerson(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs transition flex items-center gap-1.5"
                  >
                    <Pencil className="w-4 h-4" />
                    <span>Edit</span>
                  </button>
                )}
                {onDeletePerson && !selectedPerson.is_patient && (
                  <button
                    onClick={async () => {
                      const deleted = await onDeletePerson(selectedPerson);
                      if (deleted) handleCloseSpotlight();
                    }}
                    className="rounded-xl bg-rose-50 p-2.5 text-rose-700 transition hover:bg-rose-100"
                    title={`Delete ${selectedPerson.name}`}
                    aria-label={`Delete ${selectedPerson.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {onFilterMemoriesByPerson && !selectedPerson.is_patient && (
                  <button
                    onClick={() => {
                      onFilterMemoriesByPerson(selectedPerson.name);
                      handleCloseSpotlight();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-1.5"
                  >
                    <BookOpen className="w-4 h-4 text-slate-500" />
                    <span>View Memories</span>
                  </button>
                )}

                {selectedPerson.phone_number && (
                  <a
                    href={`tel:${selectedPerson.phone_number}`}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call {selectedPerson.name.split(' ')[0]}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
