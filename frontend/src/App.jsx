import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import OrientationBoard from './components/OrientationBoard';
import MemoryTimeline from './components/MemoryTimeline';
import FamiliarPeople from './components/FamiliarPeople';
import FaceScanner from './components/FaceScanner';
import AskMemento from './components/AskMemento';
import CognitiveGames from './components/CognitiveGames';
import GroundingModal from './components/GroundingModal';
import AddMemoryModal from './components/AddMemoryModal';
import JourneyMap from './components/JourneyMap';
import CaregiverPortal from './components/CaregiverPortal';
import ProfileSettingsModal from './components/ProfileSettingsModal';
import { DEFAULT_FEATURES } from './utils/constants';
import { getMemories, getPeople, getOrientation } from './services/api';
import { Heart } from 'lucide-react';

function App() {
  const [mode, setMode] = useState('patient'); // 'patient' or 'caregiver'
  const [activeTab, setActiveTab] = useState('today');
  const [orientation, setOrientation] = useState(null);
  const [memories, setMemories] = useState([]);
  const [people, setPeople] = useState([]);
  const [selectedEra, setSelectedEra] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isGroundingOpen, setIsGroundingOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [enabledFeatures, setEnabledFeatures] = useState(() => {
    try {
      const cached = localStorage.getItem('memento_features');
      return cached ? JSON.parse(cached) : DEFAULT_FEATURES;
    } catch {
      return DEFAULT_FEATURES;
    }
  });
  const [textSize, setTextSize] = useState('normal'); // 'normal', 'large', 'xlarge'
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  // Initial data fetch
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [oriData, memData, pplData] = await Promise.all([
        getOrientation(),
        getMemories(),
        getPeople(),
      ]);
      setOrientation(oriData);
      setMemories(memData);
      setPeople(pplData);
      if (oriData?.enabled_features) {
        try {
          const parsed = JSON.parse(oriData.enabled_features);
          setEnabledFeatures(parsed);
          localStorage.setItem('memento_features', JSON.stringify(parsed));
        } catch (e) {
          console.warn('Could not parse enabled_features:', e);
        }
      }
    } catch (err) {
      console.error('Error loading Memento data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Ensure active tab is allowed under enabledFeatures
  useEffect(() => {
    if (mode === 'patient' && enabledFeatures[activeTab] === false) {
      const allowedOrder = ['today', 'memories', 'people', 'journey', 'scanner', 'companion', 'games'];
      const nextTab = allowedOrder.find((tab) => enabledFeatures[tab] !== false) || 'today';
      setActiveTab(nextTab);
    }
  }, [enabledFeatures, activeTab, mode]);

  const handleFilterMemoriesByPerson = (personName) => {
    setSearchQuery(personName);
    setActiveTab('memories');
  };

  const handleRefreshMemories = async () => {
    try {
      const memData = await getMemories({
        era: selectedEra !== 'All' ? selectedEra : undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        search: searchQuery || undefined,
      });
      setMemories(memData);
    } catch (err) {
      console.error('Error refreshing memories:', err);
    }
  };

  // Re-fetch memories when filters change
  useEffect(() => {
    handleRefreshMemories();
  }, [selectedEra, selectedCategory, searchQuery]);

  // Scalable font size class for senior accessibility
  const textSizeClass =
    textSize === 'xlarge'
      ? 'text-xl [&_p]:text-xl [&_h1]:text-4xl [&_h2]:text-3xl [&_h3]:text-2xl [&_h4]:text-xl'
      : textSize === 'large'
      ? 'text-lg [&_p]:text-lg [&_h1]:text-4xl [&_h2]:text-2xl [&_h3]:text-xl'
      : 'text-base';

  return (
    <div className={`min-h-screen bg-[#FAF7F2] text-slate-800 transition-all duration-200 ${textSizeClass}`}>
      {/* Accessible Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenGrounding={() => setIsGroundingOpen(true)}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
        textSize={textSize}
        setTextSize={setTextSize}
        voiceEnabled={voiceEnabled}
        setVoiceEnabled={setVoiceEnabled}
        patientName={orientation?.preferred_name || null}
        patientAvatar={orientation?.avatar_url}
        mode={mode}
        setMode={setMode}
        enabledFeatures={enabledFeatures}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-16 h-16 rounded-full border-4 border-rose-400 border-t-transparent animate-spin" />
            <p className="text-xl font-bold font-serif-warm text-slate-700">
              {orientation?.preferred_name ? `Opening ${orientation.preferred_name}'s Memento Vault...` : 'Opening Memento Vault...'}
            </p>
          </div>
        ) : mode === 'caregiver' ? (
          /* Caregiver / Family Portal Mode */
          <CaregiverPortal
            memories={memories}
            people={people}
            orientation={orientation}
            onDataChanged={loadAllData}
            onSwitchToPatientView={() => setMode('patient')}
            onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
          />
        ) : (
          /* Patient Mode (Simplified & Distraction-Free) */
          <>
            {activeTab === 'today' && (
              <OrientationBoard
                orientation={orientation}
                setOrientation={setOrientation}
                onNavigateTab={setActiveTab}
                onOpenGrounding={() => setIsGroundingOpen(true)}
                voiceEnabled={voiceEnabled}
              />
            )}

            {activeTab === 'memories' && (
              <MemoryTimeline
                memories={memories}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                selectedEra={selectedEra}
                setSelectedEra={setSelectedEra}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                onOpenAddModal={() => setIsAddModalOpen(true)}
                voiceEnabled={voiceEnabled}
              />
            )}

            {activeTab === 'people' && (
              <FamiliarPeople
                people={people}
                patientProfile={orientation}
                onFilterMemoriesByPerson={handleFilterMemoriesByPerson}
              />
            )}

            {activeTab === 'scanner' && (
              <FaceScanner
                onNavigateToPerson={(name) => handleFilterMemoriesByPerson(name)}
              />
            )}

            {activeTab === 'companion' && (
              <AskMemento
                patientName={orientation?.preferred_name || null}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'games' && (
              <CognitiveGames
                people={people}
                memories={memories}
              />
            )}

            {activeTab === 'journey' && (
              <JourneyMap
                orientation={orientation}
                voiceEnabled={voiceEnabled}
              />
            )}
          </>
        )}
      </main>

      {/* Reassurance Footer */}
      <footer className="mt-16 border-t border-amber-200/60 bg-amber-50/50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-500">
          <div className="flex items-center gap-2 text-slate-700 font-medium">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-400" />
            <span>
              Memento is designed with love and patience for cognitive comfort and memory care.
            </span>
          </div>
          <div className="flex items-center gap-4">
            {orientation?.emergency_contact_phone && (
              <>
                <span>Caregiver Contact: {orientation.emergency_contact_phone}</span>
                <span>•</span>
              </>
            )}
            <button
              onClick={() => setIsGroundingOpen(true)}
              className="text-rose-600 font-bold hover:underline"
            >
              Need Reassurance?
            </button>
          </div>
        </div>
      </footer>

      {/* Add Memory Modal */}
      <AddMemoryModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onMemoryAdded={() => {
          loadAllData();
          setActiveTab('memories');
          setMode('patient');
        }}
        people={people}
      />

      {/* Emergency Grounding Modal */}
      <GroundingModal
        isOpen={isGroundingOpen}
        onClose={() => setIsGroundingOpen(false)}
        orientation={orientation}
      />

      {/* Profile & Feature Settings Modal */}
      <ProfileSettingsModal
        isOpen={isProfileSettingsOpen}
        onClose={() => setIsProfileSettingsOpen(false)}
        currentOrientation={orientation}
        enabledFeatures={enabledFeatures}
        onUpdateFeatures={(newFeatures) => {
          setEnabledFeatures(newFeatures);
          try {
            localStorage.setItem('memento_features', JSON.stringify(newFeatures));
          } catch (e) {
            console.warn(e);
          }
        }}
        onProfileChanged={async () => {
          await loadAllData();
        }}
      />
    </div>
  );
}

export default App;