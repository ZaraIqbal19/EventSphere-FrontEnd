export const initialFloors = [
  {
    id: 'floor-ground',
    name: 'Ground Floor',
    number: 0,
    description: 'Main exhibition hall beside the venue entrance.',
    expoId: 'e1'
  },
  {
    id: 'floor-first',
    name: 'First Floor',
    number: 1,
    description: 'Technology and innovation showcase.',
    expoId: 'e1'
  },
  {
    id: 'floor-second',
    name: 'Second Floor',
    number: 2,
    description: 'Partner and startup exhibition spaces.',
    expoId: 'e1'
  }
];

export const initialBooths = [
  { id: 'booth-a01', floorId: 'floor-ground', number: 'A01', size: '3m × 3m', price: 1200, status: 'Available', exhibitor: '' },
  { id: 'booth-a02', floorId: 'floor-ground', number: 'A02', size: '3m × 3m', price: 1200, status: 'Reserved', exhibitor: 'Nova Exhibitions' },
  { id: 'booth-a03', floorId: 'floor-ground', number: 'A03', size: '6m × 3m', price: 2200, status: 'Booked', exhibitor: 'Vertex Labs' },
  { id: 'booth-a04', floorId: 'floor-ground', number: 'A04', size: '3m × 3m', price: 1200, status: 'Unavailable', exhibitor: '' },
  { id: 'booth-a05', floorId: 'floor-ground', number: 'A05', size: '3m × 6m', price: 1950, status: 'Available', exhibitor: '' },
  { id: 'booth-b01', floorId: 'floor-first', number: 'B01', size: '3m × 3m', price: 1100, status: 'Available', exhibitor: '' },
  { id: 'booth-b02', floorId: 'floor-first', number: 'B02', size: '6m × 3m', price: 2050, status: 'Booked', exhibitor: 'GreenTech Co.' },
  { id: 'booth-b03', floorId: 'floor-first', number: 'B03', size: '3m × 3m', price: 1100, status: 'Reserved', exhibitor: 'Brightworks Studio' },
  { id: 'booth-b04', floorId: 'floor-first', number: 'B04', size: '3m × 3m', price: 1100, status: 'Unavailable', exhibitor: '' },
  { id: 'booth-c01', floorId: 'floor-second', number: 'C01', size: '3m × 3m', price: 950, status: 'Available', exhibitor: '' },
  { id: 'booth-c02', floorId: 'floor-second', number: 'C02', size: '6m × 3m', price: 1800, status: 'Reserved', exhibitor: 'Northstar Media' },
  { id: 'booth-c03', floorId: 'floor-second', number: 'C03', size: '3m × 3m', price: 950, status: 'Available', exhibitor: '' },
  { id: 'booth-c04', floorId: 'floor-second', number: 'C04', size: '6m × 6m', price: 3200, status: 'Booked', exhibitor: 'Orbit Interactive' }
];
