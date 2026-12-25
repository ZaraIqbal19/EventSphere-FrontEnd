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
  const [floorLoading, setFloorLoading] = useState(isAdmin && process.env.NODE_ENV !== 'test');
  const [floorError, setFloorError] = useState('');
  const [boothError, setBoothError] = useState('');

  useEffect(() => {
    let active = true;
    if (process.env.NODE_ENV !== 'test') {
      if (isAdmin) {
        setFloors([]);
        setBooths([]);
        setFloorLoading(true);
        setFloorError('');
        setBoothError('');
        (async () => {
          let floorResponse;
          try {
            floorResponse = await floorApi.list();
            if (!active) return;
            setFloors(floorResponse.data);
            setFloorError('');
          } catch (error) {
            if (active) {
              setFloors([]);
              setFloorError(error?.message || 'Floors could not be loaded.');
              setFloorLoading(false);
            }
            return;
          }
          try {
            const boothResponse = await boothApi.getAll();
            if (active) {
              const ownedFloorIds = new Set(floorResponse.data.map(floor => String(floor.id)));
              setBooths(boothResponse.data.filter(booth => ownedFloorIds.has(String(booth.floorId))));
            }
          } catch (error) {
            if (active) setBoothError(error?.message || 'Booths could not be loaded.');
          } finally {
            if (active) setFloorLoading(false);
          }
        })();
      } else {
        setFloors(initialFloors);
        setBooths(initialBooths);
        setFloorLoading(false);
        setFloorError('');
        setBoothError('');
        Promise.resolve(boothApi.getAll?.())
          .then(response => {
            if (active && Array.isArray(response?.data)) setBooths(response.data);
          })
          .catch(error => {
            if (active) setBoothError(error?.message || 'Booths could not be loaded.');
          });
      }
    }
    return () => { active = false; };
  }, [isAdmin]);

  const reloadFloors = useCallback(async () => {
    setFloorLoading(true);
    setFloorError('');
    setBoothError('');
    let floorResponse;
    try {
      floorResponse = await floorApi.list();
      setFloors(floorResponse.data);
    } catch (error) {
      setFloorError(error?.message || 'Floors could not be loaded.');
      setFloorLoading(false);
      return;
    }
    try {
      const boothResponse = await boothApi.getAll();
      const ownedFloorIds = new Set(floorResponse.data.map(floor => String(floor.id)));
      setBooths(boothResponse.data.filter(booth => ownedFloorIds.has(String(booth.floorId))));
    } catch (error) {
      setBoothError(error?.message || 'Booths could not be loaded.');
    } finally {
      setFloorLoading(false);
    }
  }, []);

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
    setFloors(current => current.map(floor => floor.id === created.floorId
      ? { ...floor, boothCount: (Number(floor.boothCount) || 0) + 1 }
      : floor));
    return created;
  };

  const addBooths = newBooths => {
    const timestamp = Date.now();
    const created = newBooths.map((booth, index) => ({
      ...booth,
      id: booth.id || `booth-${timestamp}-${index}`
    }));
    setBooths(current => [...current, ...created]);
    setFloors(current => current.map(floor => {
      const added = created.filter(booth => booth.floorId === floor.id).length;
      return added ? { ...floor, boothCount: (Number(floor.boothCount) || 0) + added } : floor;
    }));
    return created;
  };

  const updateBooth = (id, updates) => {
    setBooths(current => current.map(booth => booth.id === id ? { ...booth, ...updates } : booth));
  };

  const removeBooth = id => {
    const removed = booths.find(booth => booth.id === id);
    setBooths(current => current.filter(booth => booth.id !== id));
    if (removed) {
      setFloors(current => current.map(floor => floor.id === removed.floorId
        ? { ...floor, boothCount: Math.max(0, (Number(floor.boothCount) || 0) - 1) }
        : floor));
    }
  };

  const setFloorBooths = useCallback((floorId, floorBooths) => {
    setBooths(current => [
      ...current.filter(booth => booth.floorId !== floorId),
      ...floorBooths.map(booth => ({ ...booth, floorId }))
    ]);
    setFloors(current => current.map(floor => floor.id === floorId
      ? { ...floor, boothCount: floorBooths.length }
      : floor));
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
    <BoothFloorContext.Provider value={{ floors, booths, floorLoading, floorError, boothError, reloadFloors, addFloor, updateFloor, deleteFloor, addBooth, addBooths, updateBooth, removeBooth, setFloorBooths, reserveBooth }}>
      {children}
    </BoothFloorContext.Provider>
  );
}

export function useBoothFloorPlan() {
  const context = useContext(BoothFloorContext);
  if (!context) throw new Error('useBoothFloorPlan must be used within BoothFloorProvider');
  return context;
}