import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Circle,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Navigation,
  MapPin,
  Home,
  AlertTriangle,
  Compass,
  Calendar,
  Clock,
  Volume2,
  VolumeX,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Footprints,
  Play,
  Pause,
  Trash2,
  RotateCcw,
  Radio,
  LocateFixed,
  X,
} from 'lucide-react';
import {
  getCurrentLocationStatus,
  getLocationHistory,
  getGeofence,
  updateGeofence,
  getReturnHomeRoute,
  logLocation,
  clearLocationHistory,
  getLocationMarkers,
  clearLocationMarker,
} from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

// Fix standard Leaflet default icon asset paths in Vite bundles
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Great-circle Haversine formula (meters)
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Custom Leaflet Markers
const createSequenceIcon = (number, isStart = false) => {
  const bg = isStart ? '#059669' : '#4f46e5';
  return L.divIcon({
    className: 'custom-sequence-marker',
    html: `<div style="background-color: ${bg}; color: white; width: 30px; height: 30px; border-radius: 50%; border: 2.5px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px;">${number}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
};

const createLiveLocationIcon = (isBreached = false) => {
  const color = isBreached ? '#e11d48' : '#2563eb';
  return L.divIcon({
    className: 'custom-live-marker',
    html: `<div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; width: 44px; height: 44px; border-radius: 50%; background-color: ${color}; opacity: 0.35; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <div style="position: relative; background-color: ${color}; width: 34px; height: 34px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; color: white; font-size: 16px;">
        📍
      </div>
    </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22],
  });
};

const createHomeIcon = () => {
  return L.divIcon({
    className: 'custom-home-marker',
    html: `<div style="background-color: #059669; width: 38px; height: 38px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 8px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; color: white; font-size: 18px;">
      🏡
    </div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20],
  });
};

const createSavedMarkerIcon = (sourceType) => {
  const isEvent = sourceType === 'event';
  const color = isEvent ? '#dc2626' : '#2563eb';
  const symbol = isEvent
    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="white"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>';
  return L.divIcon({
    className: 'saved-record-marker',
    html: `<div style="width:38px;height:38px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 3px 8px rgba(15,23,42,.35);display:flex;align-items:center;justify-content:center">${symbol}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -19],
  });
};

// Helper component to auto-pan / fit bounds
function MapAutoBounds({ bounds, center, target, onTargetApplied }) {
  const map = useMap();
  const hasNavigatedToTarget = useRef(false);
  useEffect(() => {
    try {
      if (target) {
        map.setView(target, 16, { animate: false });
        hasNavigatedToTarget.current = true;
        onTargetApplied?.();
      } else if (bounds && bounds.length > 1) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
      } else if (bounds && bounds.length === 1) {
        map.setView(bounds[0], 16, { animate: false });
      } else if (center && !hasNavigatedToTarget.current) {
        map.setView(center, 15);
      }
    } catch (err) {
      console.warn('Map bounds adjustment skipped:', err);
    }
  }, [bounds, center, target, map, onTargetApplied]);
  return null;
}

function DebugRouteMapClick({ enabled, onSelect }) {
  useMapEvents({
    click(event) {
      if (enabled) onSelect([event.latlng.lat, event.latlng.lng]);
    },
  });
  return null;
}

export default function JourneyMap({ orientation, voiceEnabled = true, onOpenMarker, focusCoordinates, onFocusApplied }) {
  const patientName = orientation?.preferred_name || null;

  // State: Data from backend
  const [historyLocations, setHistoryLocations] = useState([]);
  const [currentStatus, setCurrentStatus] = useState(null);
  const [geofence, setGeofence] = useState(null);
  const [returnRoute, setReturnRoute] = useState(null);
  const [isGuidingHome, setIsGuidingHome] = useState(false);
  const [isDebugRouteOpen, setIsDebugRouteOpen] = useState(false);
  const [debugStart, setDebugStart] = useState(null);
  const [debugRoute, setDebugRoute] = useState(null);
  const [isDebugRouteLoading, setIsDebugRouteLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSpeakingDirections, setIsSpeakingDirections] = useState(false);
  const [toastMessage, setToastMessage] = useState({ type: '', text: '' });
  const [savedMarkers, setSavedMarkers] = useState([]);
  const [mapSearch, setMapSearch] = useState('');
  const [searchCoords, setSearchCoords] = useState(null);
  const [coordinateLat, setCoordinateLat] = useState('');
  const [coordinateLng, setCoordinateLng] = useState('');

  // State: Live GPS Tracking
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('off'); // 'off' | 'searching' | 'active' | 'denied' | 'unavailable'
  const [liveCoords, setLiveCoords] = useState(null); // { latitude, longitude, accuracy, timestamp }
  const [walkedTrail, setWalkedTrail] = useState([]); // [[lat, lng], ...]
  const [walkDistanceMeters, setWalkDistanceMeters] = useState(0);
  const [walkDurationSeconds, setWalkDurationSeconds] = useState(0);

  // State: Simulation Mode (for testing indoors/desktop)
  const [isSimulatingWalk, setIsSimulatingWalk] = useState(false);
  const simulationRef = useRef(null);
  const watchIdRef = useRef(null);
  const lastLoggedCoordRef = useRef(null);

  // Timer for active walk duration
  useEffect(() => {
    let timer = null;
    if (isLiveTracking || isSimulatingWalk) {
      timer = setInterval(() => {
        setWalkDurationSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLiveTracking, isSimulatingWalk]);

  // Initial Load: Fetch DB data
  useEffect(() => {
    loadMapData();
  }, []);

  const loadMapData = async () => {
    setIsLoading(true);
    try {
      const [statusData, historyData, geofenceData, markerData] = await Promise.all([
        getCurrentLocationStatus(),
        getLocationHistory('today'),
        getGeofence(),
        getLocationMarkers(),
      ]);

      setCurrentStatus(statusData);
      setGeofence(geofenceData);
      setHistoryLocations(historyData || []);
      setSavedMarkers(markerData || []);

      // Initialize walked trail from today's saved database locations
      if (historyData && historyData.length > 0) {
        const trail = historyData.map((loc) => [loc.latitude, loc.longitude]);
        setWalkedTrail(trail);

        // Compute cumulative distance of existing trail
        let dist = 0;
        for (let i = 1; i < trail.length; i++) {
          dist += calculateHaversineDistance(trail[i - 1][0], trail[i - 1][1], trail[i][0], trail[i][1]);
        }
        setWalkDistanceMeters(Math.round(dist));
      }
    } catch (err) {
      console.error('Error loading journey data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const goToCoordinates = () => {
    if (!coordinateLat.trim() || !coordinateLng.trim()) { showToast('error', 'Enter both latitude and longitude.'); return; }
    const lat = Number(coordinateLat), lng = Number(coordinateLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      showToast('error', 'Enter a valid latitude and longitude.'); return;
    }
    setSearchCoords([lat, lng]);
  };
  const searchMapPlace = async (e) => {
    e.preventDefault();
    if (!mapSearch.trim()) return;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(mapSearch)}`);
      const results = await response.json();
      if (!results.length) { showToast('error', 'Place not found. Try a nearby town or address.'); return; }
      const coords = [Number(results[0].lat), Number(results[0].lon)];
      setSearchCoords(coords); setCoordinateLat(coords[0].toFixed(6)); setCoordinateLng(coords[1].toFixed(6));
    } catch { showToast('error', 'Place search is unavailable right now.'); }
  };
  const removeSavedMarker = async (marker) => {
    try { await clearLocationMarker(marker.source_type, marker.id); setSavedMarkers((prev) => prev.filter((item) => !(item.source_type === marker.source_type && item.id === marker.id))); showToast('success', 'Map marker removed.'); }
    catch { showToast('error', 'Could not remove this map marker.'); }
  };
  const copyMarkerCoordinates = async (marker) => {
    const coordinates = `${Number(marker.latitude).toFixed(6)}, ${Number(marker.longitude).toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(coordinates);
      showToast('success', `Coordinates copied: ${coordinates}`);
    } catch {
      showToast('error', 'Could not copy coordinates. Your browser may block clipboard access.');
    }
  };

  // --- Real-Time Browser Geolocation Tracking ---
  const startLiveTracking = () => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      showToast('error', 'Geolocation is not supported by your browser.');
      return;
    }

    // Stop simulation if running
    if (isSimulatingWalk) stopSimulatedWalk();

    setIsLiveTracking(true);
    setGpsStatus('searching');
    showToast('info', 'Connecting to device GPS satellite lock...');

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude, accuracy, heading, speed } = pos.coords;
        const newCoords = {
          latitude,
          longitude,
          accuracy: Math.round(accuracy || 5),
          heading,
          speed,
          timestamp: new Date(),
        };

        setLiveCoords(newCoords);
        setGpsStatus('active');

        // Check if moved significantly (> 4 meters) from last logged coordinate
        let shouldLog = false;
        if (!lastLoggedCoordRef.current) {
          shouldLog = true;
        } else {
          const movedDist = calculateHaversineDistance(
            lastLoggedCoordRef.current.latitude,
            lastLoggedCoordRef.current.longitude,
            latitude,
            longitude
          );
          if (movedDist >= 4) {
            shouldLog = true;
            setWalkDistanceMeters((prev) => prev + Math.round(movedDist));
          }
        }

        if (shouldLog) {
          lastLoggedCoordRef.current = newCoords;
          setWalkedTrail((prev) => [...prev, [latitude, longitude]]);

          try {
            await logLocation({
              latitude,
              longitude,
              address: `Live Walk Point (±${Math.round(accuracy)}m)`,
              user_id: 'eleanor',
            });
          } catch (err) {
            console.warn('Failed to log live coordinate to backend:', err);
          }
        }
      },
      (err) => {
        console.error('Geolocation watch error:', err);
        if (err.code === 1) {
          setGpsStatus('denied');
          showToast('error', 'Location permission denied. Please allow location access in your browser settings.');
        } else {
          setGpsStatus('error');
          showToast('error', `GPS signal lost: ${err.message}`);
        }
        stopLiveTracking();
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      }
    );
  };

  const stopLiveTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsLiveTracking(false);
    setGpsStatus('off');
    showToast('info', 'Live GPS tracking paused.');
  };

  // Cleanup watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (simulationRef.current) {
        clearInterval(simulationRef.current);
      }
    };
  }, []);

  // --- Simulated Live Walk (Interactive testing indoors/desktop) ---
  const startSimulatedWalk = () => {
    if (isLiveTracking) stopLiveTracking();

    setIsSimulatingWalk(true);
    showToast('info', 'Simulated Live Walk started: Generating real-time walking trail.');

    // Starting point: current live coords, or home center, or fallback
    let currentLat = liveCoords?.latitude || geofence?.center_latitude || 47.6205;
    let currentLng = liveCoords?.longitude || geofence?.center_longitude || -122.3493;
    let angle = Math.random() * Math.PI * 2;

    simulationRef.current = setInterval(async () => {
      // Step ~15-20 meters with slight curving wandering angle
      angle += (Math.random() - 0.5) * 0.4;
      const stepDistanceMeters = 15 + Math.random() * 5;
      const latDelta = (stepDistanceMeters / 111111) * Math.cos(angle);
      const lngDelta = (stepDistanceMeters / (111111 * Math.cos((currentLat * Math.PI) / 180))) * Math.sin(angle);

      currentLat += latDelta;
      currentLng += lngDelta;

      const simCoords = {
        latitude: currentLat,
        longitude: currentLng,
        accuracy: 3,
        timestamp: new Date(),
      };

      setLiveCoords(simCoords);
      setWalkedTrail((prev) => [...prev, [currentLat, currentLng]]);
      setWalkDistanceMeters((prev) => prev + Math.round(stepDistanceMeters));

      try {
        await logLocation({
          latitude: currentLat,
          longitude: currentLng,
          address: `Simulated Walk Trail Point`,
          user_id: 'eleanor',
        });
        // Check current status
        const status = await getCurrentLocationStatus();
        setCurrentStatus(status);
      } catch (err) {
        console.warn('Simulation log error:', err);
      }
    }, 2500);
  };

  const stopSimulatedWalk = () => {
    if (simulationRef.current) {
      clearInterval(simulationRef.current);
      simulationRef.current = null;
    }
    setIsSimulatingWalk(false);
    showToast('info', 'Simulated walk paused.');
  };

  // --- Align Safe Zone with Current Physical Location ---
  const handleSetCurrentAsHome = async () => {
    const targetLat = liveCoords?.latitude || (walkedTrail.length > 0 ? walkedTrail[walkedTrail.length - 1][0] : null);
    const targetLng = liveCoords?.longitude || (walkedTrail.length > 0 ? walkedTrail[walkedTrail.length - 1][1] : null);

    if (!targetLat || !targetLng) {
      showToast('error', 'No live coordinates available yet. Please start tracking first.');
      return;
    }

    try {
      const updated = await updateGeofence({
        user_id: 'eleanor',
        center_latitude: targetLat,
        center_longitude: targetLng,
        radius_meters: 500.0,
        zone_name: 'Home - Safe Haven',
        is_active: true,
      });
      setGeofence(updated);
      showToast('success', 'Safe-Zone perimeter successfully calibrated around your real physical location!');
      await loadMapData();
    } catch (err) {
      console.error('Error updating geofence:', err);
      showToast('error', 'Failed to update Home Safe Zone.');
    }
  };

  // --- Reset / Clear Today's Walked Trail ---
  const handleClearTrail = async () => {
    if (window.confirm('Are you sure you want to clear today’s walk trail and start a fresh route?')) {
      try {
        await clearLocationHistory('today');
        setWalkedTrail([]);
        setWalkDistanceMeters(0);
        setWalkDurationSeconds(0);
        lastLoggedCoordRef.current = null;
        showToast('success', 'Today’s walked trail cleared. Ready for a fresh route!');
        await loadMapData();
      } catch (err) {
        console.error('Error clearing trail:', err);
        showToast('error', 'Failed to clear trail.');
      }
    }
  };

  // --- Return-Home Guidance ---
  const handleGuideMeHome = async () => {
    setIsGuidingHome(true);
    try {
      const routeData = await getReturnHomeRoute();
      setReturnRoute(routeData);

      if (voiceEnabled) {
        const destName = routeData?.destination?.address || 'your home';
        const mins = routeData?.estimated_walk_minutes || 5;
        const speechMsg = `You are safe, ${patientName}. It is about a ${mins}-minute walk back to ${destName}. Follow the bright rose line on the map straight to your home.`;
        speakText(
          speechMsg,
          () => setIsSpeakingDirections(true),
          () => setIsSpeakingDirections(false)
        );
      }
    } catch (err) {
      console.error('Error calculating return route, using direct line:', err);
      const fallbackRoute = {
        origin: {
          latitude: activeCurrentCoords[0],
          longitude: activeCurrentCoords[1],
          address: 'Current Location',
        },
        destination: {
          latitude: homeCenter[0],
          longitude: homeCenter[1],
          address: geofence?.zone_name || 'Home Safe Haven',
        },
        distance_meters: Math.round(distanceFromHome),
        estimated_walk_minutes: Math.max(1, Math.round(distanceFromHome / 75)),
        polyline: [activeCurrentCoords, homeCenter],
        waypoints: [],
      };
      setReturnRoute(fallbackRoute);
    }
  };

  const handleStopGuidance = () => {
    stopSpeech();
    setIsSpeakingDirections(false);
    setIsGuidingHome(false);
    setReturnRoute(null);
  };

  const closeDebugRoute = () => {
    setIsDebugRouteOpen(false);
    setDebugStart(null);
    setDebugRoute(null);
    setIsDebugRouteLoading(false);
  };

  const handleGenerateDebugRoute = async () => {
    if (!debugStart) {
      showToast('error', 'Click a point on the map to place the route start marker.');
      return;
    }
    if (!geofence) {
      showToast('error', 'Set the Home Safe Zone before generating a route.');
      return;
    }
    setIsDebugRouteLoading(true);
    setDebugRoute(null);
    try {
      const route = await getReturnHomeRoute({
        origin_latitude: debugStart[0],
        origin_longitude: debugStart[1],
      });
      setDebugRoute(route);
      if (route.origin?.latitude != null && route.origin?.longitude != null) {
        setDebugStart([route.origin.latitude, route.origin.longitude]);
      }
    } catch (err) {
      console.error('Debug route request failed:', err);
      showToast('error', err?.response?.data?.detail || 'Could not generate a walking route from that point.');
    } finally {
      setIsDebugRouteLoading(false);
    }
  };

  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage({ type: '', text: '' }), 4500);
  };

  // Coordinates Calculations
  const homeCenter = useMemo(() => {
    if (geofence) return [geofence.center_latitude, geofence.center_longitude];
    return [47.6205, -122.3493];
  }, [geofence]);

  const activeCurrentCoords = useMemo(() => {
    if (liveCoords) return [liveCoords.latitude, liveCoords.longitude];
    if (walkedTrail.length > 0) return walkedTrail[walkedTrail.length - 1];
    if (currentStatus?.current_location) {
      return [currentStatus.current_location.latitude, currentStatus.current_location.longitude];
    }
    return homeCenter;
  }, [liveCoords, walkedTrail, currentStatus, homeCenter]);

  // Real-time distance from Home
  const distanceFromHome = useMemo(() => {
    return Math.round(calculateHaversineDistance(
      activeCurrentCoords[0],
      activeCurrentCoords[1],
      homeCenter[0],
      homeCenter[1]
    ));
  }, [activeCurrentCoords, homeCenter]);

  const isPerimeterBreached = geofence ? distanceFromHome > geofence.radius_meters : false;

  // Format Duration timer (MM:SS)
  const formatDuration = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Active Map Bounds to auto-fit
  const mapBounds = useMemo(() => {
    if (isDebugRouteOpen && debugRoute?.polyline) return debugRoute.polyline;
    if (isGuidingHome && returnRoute?.polyline) {
      return returnRoute.polyline;
    }
    if (savedMarkers.length > 0) {
      return [homeCenter, ...savedMarkers.map((marker) => [Number(marker.latitude), Number(marker.longitude)])];
    }
    return null;
  }, [isDebugRouteOpen, debugRoute, isGuidingHome, returnRoute, savedMarkers, homeCenter]);

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto select-none">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
            <Compass className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Real-Time GPS Safe Haven & Journey Route</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#37384F] tracking-tight">
            Live Journey & Safe Zone
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5 max-w-2xl">
            Watch real-time walked routes, live GPS coordinates, and distance traveled. {patientName ? `${patientName} is` : 'You are'} gently guided and always protected within your safe-zone perimeter.
          </p>
        </div>

        {/* Big Touch-Friendly Return-Home Button */}
        <div className="flex flex-wrap items-center gap-3">
          {isGuidingHome ? (
            <button
              onClick={handleStopGuidance}
              className="px-5 py-3 rounded-xl bg-[#37384F] hover:bg-[#28293B] text-white font-bold text-sm shadow-xs transition flex items-center gap-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Exit Guidance</span>
            </button>
          ) : (
            <button
              onClick={handleGuideMeHome}
              className="px-6 py-3 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-extrabold text-sm sm:text-base shadow-xs transition flex items-center gap-2.5 cursor-pointer"
              aria-label="Guide me home"
            >
              <Home className="w-5 h-5" />
              <span>Guide Me Home 🏡</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast Alert */}
      {toastMessage.text && (
        <div
          className={`p-4 rounded-2xl text-sm font-semibold flex items-center gap-2.5 transition animate-fade-in shadow-xs ${
            toastMessage.type === 'error'
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : toastMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
          }`}
        >
          <Radio className="w-4 h-4 shrink-0" />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Perimeter Breach Alert Banner */}
      {isPerimeterBreached && (
        <div className="p-5 sm:p-6 rounded-3xl bg-rose-600 text-white shadow-lg border-2 border-rose-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-bounce">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold font-serif-warm tracking-tight">
                ⚠️ Safe-Zone Perimeter Notice
              </h3>
              <p className="text-sm text-rose-100 font-medium">
                {patientName || 'Patient'} is {distanceFromHome}m from home ({distanceFromHome - (geofence?.radius_meters || 500)}m outside safe zone perimeter).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleGuideMeHome}
              className="px-5 py-2.5 rounded-xl bg-white text-rose-700 font-extrabold text-sm shadow-md hover:bg-rose-50 transition cursor-pointer"
            >
              Start Return Route
            </button>
          </div>
        </div>
      )}

      {/* Active Return-Home Guidance Banner */}
      {isGuidingHome && returnRoute && (
        <div className="p-6 rounded-3xl bg-emerald-600 text-white shadow-xl border border-emerald-700 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white text-emerald-700 flex items-center justify-center font-bold text-2xl shrink-0">
              🏡
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full text-white">
                  Active Walking Navigation
                </span>
                <span className="text-xs font-bold bg-white/30 px-2.5 py-0.5 rounded-full">
                  ~{returnRoute.estimated_walk_minutes} min walk ({returnRoute.distance_meters}m)
                </span>
              </div>
              <h3 className="text-xl font-extrabold font-serif-warm mt-1">
                Head Toward {returnRoute.destination?.address || 'Home Safe Haven'}
              </h3>
              <p className="text-sm text-emerald-100 mt-0.5">
                Follow the bright rose line on the map. You are safe and on your way home.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (isSpeakingDirections) {
                stopSpeech();
                setIsSpeakingDirections(false);
              } else {
                const msg = `You are ${returnRoute.estimated_walk_minutes} minutes from home. Follow the line directly to your home.`;
                speakText(msg, () => setIsSpeakingDirections(true), () => setIsSpeakingDirections(false));
              }
            }}
            className="px-5 py-2.5 rounded-xl bg-white text-emerald-800 font-bold text-sm shadow-md hover:bg-emerald-50 transition flex items-center gap-2 cursor-pointer self-start md:self-auto"
          >
            {isSpeakingDirections ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{isSpeakingDirections ? 'Mute Directions' : 'Read Directions'}</span>
          </button>
        </div>
      )}

      {/* Live Walk Metrics Dashboard (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: GPS Satellite Status */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            gpsStatus === 'active'
              ? 'bg-emerald-100 text-emerald-600'
              : gpsStatus === 'searching'
              ? 'bg-amber-100 text-amber-600 animate-pulse'
              : 'bg-slate-100 text-slate-500'
          }`}>
            <Radio className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Live GPS Signal</p>
            <p className="text-base font-extrabold text-slate-900 truncate">
              {gpsStatus === 'active'
                ? `Locked (±${liveCoords?.accuracy || 5}m)`
                : gpsStatus === 'searching'
                ? 'Acquiring Lock...'
                : isSimulatingWalk
                ? 'Simulated Walk'
                : 'Standby / Paused'}
            </p>
            <p className="text-xs text-slate-400 truncate">
              {activeCurrentCoords[0].toFixed(4)}, {activeCurrentCoords[1].toFixed(4)}
            </p>
          </div>
        </div>

        {/* Card 2: Cumulative Distance Walked */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Footprints className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Distance Walked</p>
            <p className="text-xl font-extrabold text-indigo-700">
              {walkDistanceMeters >= 1000
                ? `${(walkDistanceMeters / 1000).toFixed(2)} km`
                : `${walkDistanceMeters} meters`}
            </p>
            <p className="text-xs text-slate-400">
              ~{Math.round(walkDistanceMeters / 0.75)} estimated steps
            </p>
          </div>
        </div>

        {/* Card 3: Active Walk Time */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Tracking Duration</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono">
              {formatDuration(walkDurationSeconds)}
            </p>
            <p className="text-xs text-slate-400">
              {walkedTrail.length} breadcrumb points
            </p>
          </div>
        </div>

        {/* Card 4: Safe Zone Perimeter Distance */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            !geofence && !currentStatus?.current_location && !liveCoords
              ? 'bg-slate-100 text-slate-500'
              : isPerimeterBreached
              ? 'bg-rose-100 text-rose-600'
              : 'bg-emerald-100 text-emerald-600'
          }`}>
            {!geofence && !currentStatus?.current_location && !liveCoords ? (
              <Compass className="w-6 h-6" />
            ) : isPerimeterBreached ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <ShieldCheck className="w-6 h-6" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Perimeter Status</p>
            {!geofence && !currentStatus?.current_location && !liveCoords ? (
              <>
                <p className="text-base font-extrabold text-slate-700 truncate">No location set</p>
                <p className="text-xs text-slate-500 truncate">No current location information is available.</p>
              </>
            ) : (
              <>
                <p className={`text-base font-extrabold truncate ${isPerimeterBreached ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {isPerimeterBreached ? 'Outside Boundary' : 'Safe Inside'}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {distanceFromHome}m from Home ({geofence?.radius_meters || 500}m radius)
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Control Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Live Tracking Toggle */}
          {isLiveTracking ? (
            <button
              onClick={stopLiveTracking}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center gap-2 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span>Pause Live GPS</span>
            </button>
          ) : (
            <button
              onClick={startLiveTracking}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center gap-2 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
              <span>Start Live GPS Tracking</span>
            </button>
          )}

          {/* Set Current as Safe Zone */}
          <button
            onClick={handleSetCurrentAsHome}
            className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
            title="Calibrate Home safe-zone radius to your current GPS position"
          >
            <Home className="w-4 h-4 text-emerald-600" />
            <span>Set Current Location as Home Base</span>
          </button>

          <button
            onClick={() => isDebugRouteOpen ? closeDebugRoute() : setIsDebugRouteOpen(true)}
            className={`px-4 py-2.5 rounded-xl border font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer ${isDebugRouteOpen ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200' : 'bg-violet-50 hover:bg-violet-100 text-violet-800 border-violet-200'}`}
            title={isDebugRouteOpen ? 'Close debug route and remove its temporary marker' : 'Click a map point to generate a temporary route to home'}
          >
            {isDebugRouteOpen ? <X className="w-4 h-4" /> : <Navigation className="w-4 h-4" />}
            <span>{isDebugRouteOpen ? 'Close Debug Route' : 'Debug Route'}</span>
          </button>

          {/* Indoor / Desktop Walk Simulation */}
          {isSimulatingWalk ? (
            <button
              onClick={stopSimulatedWalk}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span>Stop Simulation</span>
            </button>
          ) : (
            <button
              onClick={startSimulatedWalk}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
              title="Step through a realistic walk route in real time without leaving your desk"
            >
              <Play className="w-4 h-4 text-indigo-600" />
              <span>Simulate Walk Route</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Clear Trail */}
          <button
            onClick={handleClearTrail}
            className="px-3.5 py-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            title="Clear today's trail coordinates and reset walk counter"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Trail</span>
          </button>

          <button
            onClick={loadMapData}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
            title="Refresh map data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isDebugRouteOpen && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-violet-950">
            {debugStart
              ? `Start marker placed at ${debugStart[0].toFixed(5)}, ${debugStart[1].toFixed(5)}. Generate a temporary route to home.`
              : 'Click any point on the map to place a temporary route start marker.'}
          </p>
          <button
            type="button"
            onClick={handleGenerateDebugRoute}
            disabled={!debugStart || isDebugRouteLoading || !geofence}
            className="shrink-0 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDebugRouteLoading ? 'Generating Route…' : 'Generate Route to Home'}
          </button>
        </div>
      )}

      {isDebugRouteOpen && debugRoute && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900">Route Instructions</h3>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-900">
              {debugRoute.distance_meters >= 1000 ? `${(debugRoute.distance_meters / 1000).toFixed(1)} km` : `${Math.round(debugRoute.distance_meters)} m`} · about {debugRoute.estimated_walk_minutes} min
            </span>
          </div>
          <ol className="max-h-64 space-y-2 overflow-y-auto">
            {debugRoute.waypoints.map((step, index) => (
              <li key={`${index}-${step.latitude}-${step.longitude}`} className="flex gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-700 text-xs font-bold text-white">{index + 1}</span>
                <span className="text-slate-700">{step.step_label}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-end gap-3">
        <form onSubmit={searchMapPlace} className="flex w-full min-w-0 flex-col gap-2 sm:flex-1 sm:flex-row">
          <label className="min-w-0 flex-1"><span className="mb-1 block text-xs font-semibold text-slate-600">Search places</span><input type="search" name="map-place-search" autoComplete="new-password" value={mapSearch} onChange={(e) => setMapSearch(e.target.value)} placeholder="Search a town, address, or landmark" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <button className="min-h-11 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white sm:self-end">Search</button>
        </form>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-end">
          <label className="min-w-0"><span className="mb-1 block text-xs font-semibold text-slate-600">Latitude</span><input value={coordinateLat} onChange={e=>setCoordinateLat(e.target.value)} className="w-full sm:w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="min-w-0"><span className="mb-1 block text-xs font-semibold text-slate-600">Longitude</span><input value={coordinateLng} onChange={e=>setCoordinateLng(e.target.value)} className="w-full sm:w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
          <button onClick={goToCoordinates} className="col-span-2 min-h-11 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 sm:col-span-1">Go to coordinates</button>
        </div>
      </div>

      {/* Main Map Container */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm relative">
        <div className="h-[min(550px,calc(100dvh-13rem))] min-h-[320px] w-full relative z-0">
          <MapContainer
            center={focusCoordinates || homeCenter}
            zoom={focusCoordinates ? 16 : 15}
            scrollWheelZoom={true}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapAutoBounds
              bounds={mapBounds}
              center={homeCenter}
              target={searchCoords || focusCoordinates}
              onTargetApplied={focusCoordinates ? onFocusApplied : undefined}
            />
            <DebugRouteMapClick
              enabled={isDebugRouteOpen}
              onSelect={(point) => {
                setDebugStart(point);
                setDebugRoute(null);
              }}
            />
            {searchCoords && <Marker position={searchCoords}><Popup><div className="space-y-1"><div className="text-sm font-semibold">Map search result</div><div className="text-xs font-mono text-slate-500">{searchCoords[0].toFixed(6)}, {searchCoords[1].toFixed(6)}</div><div className="flex gap-3 pt-1"><button className="text-xs font-bold text-slate-700" onClick={() => copyMarkerCoordinates({ latitude: searchCoords[0], longitude: searchCoords[1] })}>Copy coordinates</button><a className="text-xs font-bold text-blue-700" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${searchCoords[0]},${searchCoords[1]}`)}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></div></div></Popup></Marker>}
            {savedMarkers.map((saved) => <Marker key={`${saved.source_type}-${saved.id}`} position={[saved.latitude, saved.longitude]} icon={createSavedMarkerIcon(saved.source_type)}>
              <Popup><div className="min-w-40 space-y-1"><div className="font-bold text-slate-900">{saved.title}</div><div className="text-xs text-slate-500">{saved.location || (saved.source_type === 'event' ? saved.event_date : saved.date_occurred) || (saved.source_type === 'event' ? 'Calendar event' : 'Memory')}</div><div className="text-xs font-mono text-slate-500">{Number(saved.latitude).toFixed(6)}, {Number(saved.longitude).toFixed(6)}</div><div className="flex flex-wrap gap-x-3 gap-y-1 pt-1"><button className="text-xs font-bold text-emerald-700" onClick={() => onOpenMarker?.(saved)}>Open {saved.source_type === 'event' ? 'event' : 'memory'}</button><button className="text-xs font-bold text-slate-700" onClick={() => copyMarkerCoordinates(saved)}>Copy coordinates</button><a className="text-xs font-bold text-blue-700" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${saved.latitude},${saved.longitude}`)}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a><button className="text-xs font-bold text-rose-600" onClick={() => removeSavedMarker(saved)}>Remove pin</button></div></div></Popup>
            </Marker>)}

            {isDebugRouteOpen && debugStart && (
              <Marker position={debugStart} icon={createSequenceIcon('S', true)}>
                <Popup>
                  <div className="space-y-1 p-1">
                    <h4 className="text-sm font-bold text-slate-900">Debug route start</h4>
                    <p className="text-xs text-slate-600">Temporary marker. It disappears when Debug Route is closed.</p>
                  </div>
                </Popup>
              </Marker>
            )}

            {/* 1. Safe Zone Geofence Circle (Green) */}
            {geofence && (
              <Circle
                center={homeCenter}
                radius={geofence.radius_meters || 500}
                pathOptions={{
                  color: isPerimeterBreached ? '#e11d48' : '#059669',
                  fillColor: isPerimeterBreached ? '#fda4af' : '#a7f3d0',
                  fillOpacity: 0.18,
                  weight: 2.5,
                  dashArray: '6, 6',
                }}
              />
            )}

            {/* Home Marker */}
            <Marker position={homeCenter} icon={createHomeIcon()}>
              <Popup>
                <div className="p-1 space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">🏡 {geofence?.zone_name || 'Home Safe Haven'}</h4>
                  <p className="text-xs text-slate-600">Designated safe home base perimeter ({geofence?.radius_meters || 500}m radius).</p>
                </div>
              </Popup>
            </Marker>

            {/* 2. Walked Route Polyline (Live Indigo Line) */}
            {walkedTrail.length > 1 && (
              <Polyline
                positions={walkedTrail}
                pathOptions={{
                  color: '#4f46e5',
                  weight: 5,
                  opacity: 0.85,
                  lineJoin: 'round',
                  lineCap: 'round',
                }}
              />
            )}

            {/* Sequence Markers along the Walked Trail */}
            {walkedTrail.map((coord, idx) => {
              // Show start marker, milestone every ~5th point, and last point
              if (idx === 0) {
                return (
                  <Marker key={`start-point`} position={coord} icon={createSequenceIcon('Start', true)}>
                    <Popup>
                      <div className="p-1">
                        <h4 className="font-bold text-slate-900 text-xs">🟢 Walk Departure Point</h4>
                        <p className="text-xs text-slate-500">Journey began here.</p>
                      </div>
                    </Popup>
                  </Marker>
                );
              }
              if (idx > 0 && idx % 4 === 0 && idx < walkedTrail.length - 1) {
                return (
                  <Marker key={`mile-${idx}`} position={coord} icon={createSequenceIcon(Math.floor(idx / 4) + 1)}>
                    <Popup>
                      <div className="p-1">
                        <h4 className="font-bold text-slate-900 text-xs">Milestone #{Math.floor(idx / 4) + 1}</h4>
                        <p className="text-xs text-slate-500">Coordinate point along walked route.</p>
                      </div>
                    </Popup>
                  </Marker>
                );
              }
              return null;
            })}

            {/* 3. Live Active Location Marker (Pulsing Radar) */}
            <Marker position={activeCurrentCoords} icon={createLiveLocationIcon(isPerimeterBreached)}>
              <Popup>
                <div className="p-1 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>{isLiveTracking ? 'Live GPS Location' : 'Current Position'}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {distanceFromHome}m from {geofence?.zone_name || 'Home'}
                  </p>
                  <p className="text-xs font-mono text-slate-400">
                    {activeCurrentCoords[0].toFixed(5)}, {activeCurrentCoords[1].toFixed(5)}
                  </p>
                </div>
              </Popup>
            </Marker>

            {/* 4. Return Home Guidance Polyline (Bright Rose) */}
            {isGuidingHome && returnRoute?.polyline && (
              <Polyline
                positions={returnRoute.polyline}
                pathOptions={{
                  color: '#e11d48',
                  weight: 5,
                  dashArray: '8, 8',
                  opacity: 0.9,
                }}
              />
            )}
            {isDebugRouteOpen && debugRoute?.polyline && (
              <Polyline positions={debugRoute.polyline} pathOptions={{ color: '#7c3aed', weight: 5, opacity: 0.95 }} />
            )}
          </MapContainer>
        </div>

        {/* Floating Map Legend Bar */}
        <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-slate-600">
          <div className="flex flex-wrap items-center gap-5">
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 border border-emerald-600"></span>
              <span>Home Safe-Zone ({geofence?.radius_meters || 500}m)</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="w-4 h-1 bg-indigo-600 rounded-full"></span>
              <span>Live Walked Trail ({walkedTrail.length} pts)</span>
            </span>
            {isGuidingHome && (
              <span className="flex items-center gap-2">
                <span className="w-4 h-1 bg-rose-600 border-dashed rounded-full"></span>
                <span>Return Path to Home</span>
              </span>
            )}
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow-xs"></span>
              <span>Current Live Position</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-slate-500">
            <span>Powered by OpenStreetMap & Device Geolocation</span>
          </div>
        </div>
      </div>
    </div>
  );
}
