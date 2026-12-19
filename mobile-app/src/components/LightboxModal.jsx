import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getFallbackImage } from '../data/products';

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;
const DOUBLE_TAP_SCALE = 2.2;

function getTouchDistance(t1, t2) {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

function clampScale(val) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, val));
}

function clampPan(x, y, currentScale, containerEl) {
  if (currentScale <= 1 || !containerEl) {
    return { x: 0, y: 0 };
  }
  const rect = containerEl.getBoundingClientRect();
  const maxX = ((currentScale - 1) * rect.width) / 2;
  const maxY = ((currentScale - 1) * rect.height) / 2;
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
}

export default function LightboxModal({ isOpen, imageUrl, title, category, onClose }) {
  const [scale, setScale] = useState(MIN_SCALE);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);

  const stageRef = useRef(null);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(MIN_SCALE);
  const panStartRef = useRef({ x: 0, y: 0 });
  const isPanningRef = useRef(false);
  const lastTapTimeRef = useRef(0);

  useEffect(() => {
    setScale(MIN_SCALE);
    setTranslate({ x: 0, y: 0 });
    setIsInteracting(false);
    isPanningRef.current = false;

    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleZoomAtDefault = () => {
    if (scale > 1.05) {
      setScale(MIN_SCALE);
      setTranslate({ x: 0, y: 0 });
    } else {
      setScale(DOUBLE_TAP_SCALE);
      setTranslate({ x: 0, y: 0 });
    }
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      setIsInteracting(true);
      isPanningRef.current = false;
      pinchStartDistRef.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartScaleRef.current = scale;
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        lastTapTimeRef.current = 0;
        setIsInteracting(false);
        toggleZoomAtDefault();
        return;
      }
      lastTapTimeRef.current = now;

      if (scale > 1) {
        setIsInteracting(true);
        isPanningRef.current = true;
        panStartRef.current = {
          x: e.touches[0].clientX - translate.x,
          y: e.touches[0].clientY - translate.y,
        };
      }
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchStartDistRef.current > 0) {
      e.preventDefault();
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextScale = clampScale(
        pinchStartScaleRef.current * (dist / pinchStartDistRef.current)
      );
      setScale(nextScale);
      if (nextScale <= 1.02) {
        setTranslate({ x: 0, y: 0 });
      } else {
        setTranslate((prev) => clampPan(prev.x, prev.y, nextScale, stageRef.current));
      }
      return;
    }

    if (e.touches.length === 1 && isPanningRef.current && scale > 1) {
      e.preventDefault();
      const nextX = e.touches[0].clientX - panStartRef.current.x;
      const nextY = e.touches[0].clientY - panStartRef.current.y;
      setTranslate(clampPan(nextX, nextY, scale, stageRef.current));
    }
  };

  const handleTouchEnd = (e) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = 0;
    }
    if (e.touches.length === 0) {
      isPanningRef.current = false;
      setIsInteracting(false);
      if (scale <= 1.02) {
        setScale(MIN_SCALE);
        setTranslate({ x: 0, y: 0 });
      }
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.002;
    const nextScale = clampScale(scale + delta);
    setScale(nextScale);
    if (nextScale <= 1.02) {
      setScale(MIN_SCALE);
      setTranslate({ x: 0, y: 0 });
    } else {
      setTranslate((prev) => clampPan(prev.x, prev.y, nextScale, stageRef.current));
    }
  };

  const handleMouseDown = (e) => {
    if (scale <= 1) return;
    e.preventDefault();
    setIsInteracting(true);
    isPanningRef.current = true;
    panStartRef.current = {
      x: e.clientX - translate.x,
      y: e.clientY - translate.y,
    };
  };

  const handleMouseMove = (e) => {
    if (!isPanningRef.current || scale <= 1) return;
    const nextX = e.clientX - panStartRef.current.x;
    const nextY = e.clientY - panStartRef.current.y;
    setTranslate(clampPan(nextX, nextY, scale, stageRef.current));
  };

  const handleMouseUp = () => {
    isPanningRef.current = false;
    setIsInteracting(false);
  };

  return (
    <div
      className="lightbox-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Product Image Lightbox"
      style={{
        background: 'rgba(2, 6, 23, 0.94)',
        padding: 0,
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 130,
          width: 42,
          height: 42,
          borderRadius: '50%',
          border: '1px solid rgba(255, 255, 255, 0.28)',
          background: 'rgba(15, 23, 42, 0.8)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
        }}
      >
        <X size={20} />
      </button>

      <div
        ref={stageRef}
        onClick={onClose}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          touchAction: 'none',
          padding: 16,
        }}
      >
        <img
          src={imageUrl}
          alt={title}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            toggleZoomAtDefault();
          }}
          onMouseDown={handleMouseDown}
          style={{
            maxWidth: '94vw',
            maxHeight: '86vh',
            objectFit: 'contain',
            borderRadius: 10,
            userSelect: 'none',
            cursor: scale > 1 ? 'grab' : 'zoom-in',
            transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isInteracting ? 'none' : 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'transform',
          }}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getFallbackImage(category);
          }}
        />
      </div>
    </div>
  );
}
