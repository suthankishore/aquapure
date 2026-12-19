import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIconUrl from 'leaflet/dist/images/marker-icon.png';
import markerShadowUrl from 'leaflet/dist/images/marker-shadow.png';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocationAccuracy } from '../utils/locationAccuracy';
import { LocateFixed, MapPin, Loader2 } from 'lucide-react';

// Ensure Leaflet default marker assets load cleanly in Vite bundles
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIconUrl,
  shadowUrl: markerShadowUrl,
});

export const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };

function isAsciiPart(value) {
  return typeof value === 'string' && value.trim().length > 0 && !/[^\x00-\x7F]/.test(value);
}

function formatEnglishAddress(data) {
  if (!data) return '';

  const addr = data.address || {};
  const structuredCandidates = [
    addr.road,
    addr.neighbourhood,
    addr.suburb,
    addr.city || addr.town || addr.village,
    addr.state,
    addr.postcode,
  ];

  const seen = new Set();
  const structuredParts = [];
  for (const raw of structuredCandidates) {
    if (!isAsciiPart(raw)) continue;
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      structuredParts.push(clean);
    }
  }

  if (structuredParts.length >= 2) {
    return structuredParts.join(', ');
  }

  if (typeof data.display_name === 'string') {
    const displayParts = data.display_name
      .split(',')
      .map((part) => part.trim())
      .filter((part) => isAsciiPart(part));
    if (displayParts.length > 0) {
      return displayParts.join(', ');
    }
  }

  return structuredParts.join(', ');
}

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function MapAddressPicker({
  lat = DEFAULT_CENTER.lat,
  lng = DEFAULT_CENTER.lng,
  address = '',
  onCoordinatesChange,
  onAddressChange,
}) {
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geoError, setGeoError] = useState('');
  const abortRef = useRef(null);

  const reverseGeocode = async (nextLat, nextLng) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setGeocoding(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(nextLat)}&lon=${encodeURIComponent(nextLng)}&accept-language=en`,
        {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'Accept-Language': 'en',
          },
        }
      );
      if (!response.ok) {
        throw new Error('Could not look up address for this pin.');
      }
      const data = await response.json();
      const englishAddress = formatEnglishAddress(data);
      if (englishAddress && onAddressChange) {
        onAddressChange(englishAddress);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setGeoError('Pin updated, but auto-address lookup failed. You can edit the address below.');
      }
    } finally {
      if (abortRef.current === controller) {
        setGeocoding(false);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const handleSelectPoint = (nextLat, nextLng) => {
    setGeoError('');
    if (onCoordinatesChange) {
      onCoordinatesChange(nextLat, nextLng);
    }
    reverseGeocode(nextLat, nextLng);
  };

  const handleUseCurrentLocation = async () => {
    setGeoError('');

    if (Capacitor.isNativePlatform()) {
      setLocating(true);
      try {
        let perm = null;
        try {
          perm = await Geolocation.requestPermissions();
        } catch (permErr) {
          const msg = String(permErr?.message || '').toLowerCase();
          // On Android, @capacitor/geolocation rejects requestPermissions() if device GPS is OFF.
          if (!msg.includes('location services are not enabled')) {
            throw permErr;
          }
        }

        if (perm && perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          setGeoError('Please allow location permission to fetch your current location.');
          return;
        }

        const canRequestAccuracy = await LocationAccuracy.canRequest();
        if (canRequestAccuracy) {
          try {
            await LocationAccuracy.request(LocationAccuracy.REQUEST_PRIORITY_HIGH_ACCURACY);
          } catch {
            setGeoError('Please turn on GPS to fetch your location.');
            return;
          }
        }

        if (!perm) {
          perm = await Geolocation.requestPermissions();
          if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
            setGeoError('Please allow location permission to fetch your current location.');
            return;
          }
        }

        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 15000,
        });
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        handleSelectPoint(nextLat, nextLng);
      } catch (err) {
        setGeoError(
          err?.message || 'Unable to detect current location. Please pin manually on the map.'
        );
      } finally {
        setLocating(false);
      }
      return;
    }

    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLocating(false);
        handleSelectPoint(nextLat, nextLng);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Tap or drag the map pin manually.');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('GPS request timed out. Please try again or tap the map.');
        } else {
          setGeoError('Unable to detect current location. Please pin manually on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const markerEventHandlers = useMemo(
    () => ({
      dragend(e) {
        const marker = e.target;
        const pos = marker.getLatLng();
        handleSelectPoint(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onCoordinatesChange, onAddressChange]
  );

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span
          className="form-label"
          style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          <MapPin size={15} color="var(--primary)" /> Tap map or drag pin to select location
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleUseCurrentLocation}
          disabled={locating}
        >
          {locating ? <Loader2 size={14} className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : <LocateFixed size={14} />}
          {locating ? 'Locating...' : 'Use My Current Location'}
        </button>
      </div>

      {geoError && (
        <div className="alert alert-error" style={{ marginBottom: 0, padding: '8px 12px', fontSize: '0.82rem' }}>
          {geoError}
        </div>
      )}

      <div className="map-picker-wrap" style={{ marginBottom: 0 }}>
        <MapContainer center={[lat, lng]} zoom={13} scrollWheelZoom={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={lat} lng={lng} />
          <MapClickHandler onSelect={handleSelectPoint} />
          <Marker
            position={[lat, lng]}
            draggable
            eventHandlers={markerEventHandlers}
          />
        </MapContainer>
      </div>

      <div
        style={{
          padding: '10px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--surface-alt)',
          border: '1px solid var(--border)',
          fontSize: '0.82rem',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
          <span className="text-muted" style={{ fontSize: '0.78rem' }}>
            Selected GPS Coordinates
          </span>
          <span>
            Lat: <strong>{lat}</strong> · Lng: <strong>{lng}</strong>
          </span>
        </div>
        <div style={{ color: 'var(--text)', wordBreak: 'break-word' }}>
          <span className="text-muted" style={{ fontSize: '0.78rem' }}>Selected Address: </span>
          {geocoding ? (
            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Fetching address from OpenStreetMap...</span>
          ) : address ? (
            <strong>{address}</strong>
          ) : (
            <span className="text-muted">Tap map, drag marker, or click &ldquo;Use My Current Location&rdquo;</span>
          )}
        </div>
      </div>
    </div>
  );
}
