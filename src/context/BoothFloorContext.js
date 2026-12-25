import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { initialBooths, initialFloors } from '../mock-data/floorPlan';
import { boothApi } from '../api/boothApi';
import { floorApi } from '../api/floorApi';
import { useAuth } from './AuthContext';

const BoothFloorContext = createContext(null);

export function BoothFloorProvider({ children }) {
  const user = useAuth()?.user;
  const isAdmin = ['organizer', 'admin'].includes(user?.role);
  const [floors, setFloors] = useState(initialFloors);
  const [booths, setBooths] = useState(initialBooths);

  useEffect(() => {
    let active = true;
    if (process.env.NODE_ENV !== 'test') {
      if (isAdmin) {
        setFloors([]);
        floorApi.list()
          .then(response => { if (active) setFloors(response.data); })
          .catch(() => {});
      } else {
        setFloors(initialFloors);
      }
      Promise.resolve(boothApi.getAll?.())
        .then(response => {
          if (active && Array.isArray(response?.data)) setBooths(response.data);
        })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [isAdmin]);

  const addFloor = async floor => {
    const { data: created } = await floorApi.create(floor);
    setFloors(current => [...current, created]);
    return created;
  };

  const updateFloor = async (id, updates) => {
    const current = floors.find(floor => floor.id === id);
    const { data: saved } = await floorApi.update(id, { ...current, ...updates });
    setFloors(list => list.map(floor => floor.id === id ? saved : floor));
  };

  const deleteFloor = async id => {
    await floorApi.remove(id);
    setFloors(current => current.filter(floor => floor.id !== id));
    setBooths(current => current.filter(booth => booth.floorId !== id));
  };

  const addBooth = booth => {
    const created = { ...booth, id: booth.id || `booth-${Date.now()}` };
    setBooths(current => [...current, created]);
    return created;
  };

  const addBooths = newBooths => {
    const timestamp = Date.now();
    const created = newBooths.map((booth, index) => ({
      ...booth,
      id: booth.id || `booth-${timestamp}-${index}`
    }));
    setBooths(current => [...current, ...created]);
    return created;
  };

  const updateBooth = (id, updates) => {
    setBooths(current => current.map(booth => booth.id === id ? { ...booth, ...updates } : booth));
  };

  const removeBooth = id => {
    setBooths(current => current.filter(booth => booth.id !== id));
  };

  const setFloorBooths = useCallback((floorId, floorBooths) => {
    setBooths(current => [
      ...current.filter(booth => booth.floorId !== floorId),
      ...floorBooths.map(booth => ({ ...booth, floorId }))
    ]);
  }, []);

  const reserveBooth = (id, exhibitor) => {
    const booth = booths.find(item => item.id === id);
    if (!booth || booth.status !== 'Available') return false;
    setBooths(current => current.map(item => item.id === id
      ? { ...item, status: 'Reserved', exhibitor }
      : item));
    return true;
  };

  return (
    <BoothFloorContext.Provider value={{ floors, booths, addFloor, updateFloor, deleteFloor, addBooth, addBooths, updateBooth, removeBooth, setFloorBooths, reserveBooth }}>
      {children}
    </BoothFloorContext.Provider>
  );
}

export function useBoothFloorPlan() {
  const context = useContext(BoothFloorContext);
  if (!context) throw new Error('useBoothFloorPlan must be used within BoothFloorProvider');
  return context;
}