// Campus Transport V1 — types, field definitions (docx §4.1 / §4.2) and demo seed data.
// All seed records are fictional demo data. Replace demo passwords before real use.

export type Bus = Record<string, string> & { id: string }
export type Driver = Record<string, string> & { id: string }
export type Complaint = {
  id: string
  driverId: string
  driverName: string
  category: string
  priority: string
  bus: string
  description: string
  status: string // Open | In Progress | Resolved | Closed
  reply: string
  createdAt: string
}

export type Field = {
  key: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea'
  options?: string[]
  section: string
  required?: boolean
}

// Docx §4.1 — Vehicle master (reuse HRMS Vehicle in the Frappe phase)
export const BUS_FIELDS: Field[] = [
  { key: 'regNo', label: 'Registration Number', section: 'Identity', required: true },
  { key: 'name', label: 'Bus Name / Display Name', section: 'Identity', required: true },
  { key: 'image', label: 'Vehicle Image (path or URL)', section: 'Identity' },
  { key: 'type', label: 'Vehicle Type', type: 'select', options: ['Bus', 'Mini Bus', 'Van', 'Car', 'Other'], section: 'Identity' },
  { key: 'make', label: 'Make', section: 'Identity' },
  { key: 'model', label: 'Model', section: 'Identity' },
  { key: 'year', label: 'Model Year', type: 'number', section: 'Identity' },
  { key: 'capacity', label: 'Seating Capacity', type: 'number', section: 'Capacity', required: true },
  { key: 'category', label: 'Vehicle Category', type: 'select', options: ['College-owned', 'Leased', 'Hired/Contracted'], section: 'Capacity' },
  { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Diesel', 'Petrol', 'CNG', 'Electric', 'Other'], section: 'Fuel & Operation' },
  { key: 'odometer', label: 'Last Odometer (km)', type: 'number', section: 'Fuel & Operation' },
  { key: 'status', label: 'Operational Status', type: 'select', options: ['Active', 'Inactive', 'Under Maintenance', 'Retired', 'Accident Hold'], section: 'Fuel & Operation' },
  { key: 'campus', label: 'Home Campus / Depot', section: 'Fuel & Operation' },
  { key: 'rcNo', label: 'RC Number', section: 'Registration' },
  { key: 'registrationDate', label: 'Registration Date', type: 'date', section: 'Registration' },
  { key: 'insuranceProvider', label: 'Insurance Provider', section: 'Insurance' },
  { key: 'insuranceNo', label: 'Insurance Policy Number', section: 'Insurance' },
  { key: 'insuranceExpiry', label: 'Insurance Expiry', type: 'date', section: 'Insurance' },
  { key: 'fcNo', label: 'Fitness Certificate (FC) Number', section: 'Compliance' },
  { key: 'fcExpiry', label: 'FC Expiry', type: 'date', section: 'Compliance' },
  { key: 'permitType', label: 'Permit Type', section: 'Compliance' },
  { key: 'permitNo', label: 'Permit Number', section: 'Compliance' },
  { key: 'permitExpiry', label: 'Permit Expiry', type: 'date', section: 'Compliance' },
  { key: 'pucNo', label: 'PUC Number', section: 'Compliance' },
  { key: 'pucExpiry', label: 'PUC Expiry', type: 'date', section: 'Compliance' },
  { key: 'lastService', label: 'Last Service Date', type: 'date', section: 'Service' },
  { key: 'nextService', label: 'Next Service Date', type: 'date', section: 'Service' },
  { key: 'notes', label: 'Notes', type: 'textarea', section: 'Notes' },
]

// Docx §4.2 — Transport Driver Profile (links to HRMS Employee in the Frappe phase)
export const DRIVER_FIELDS: Field[] = [
  { key: 'code', label: 'Driver Code', section: 'Person', required: true },
  { key: 'name', label: 'Driver Name', section: 'Person', required: true },
  { key: 'photo', label: 'Driver Photo (path or URL)', section: 'Person' },
  { key: 'email', label: 'Login Email', section: 'Person', required: true },
  { key: 'mobile', label: 'Mobile Number', section: 'Contact', required: true },
  { key: 'alternate', label: 'Alternate Number', section: 'Contact' },
  { key: 'address', label: 'Address', type: 'textarea', section: 'Contact' },
  { key: 'emergencyName', label: 'Emergency Contact Name', section: 'Contact' },
  { key: 'emergencyNumber', label: 'Emergency Contact Number', section: 'Contact' },
  { key: 'emergencyRelation', label: 'Emergency Contact Relationship', section: 'Contact' },
  { key: 'category', label: 'Driver Category', type: 'select', options: ['Permanent', 'Contract', 'Outsourced'], section: 'Employment' },
  { key: 'joiningDate', label: 'Joining Date', type: 'date', section: 'Employment' },
  { key: 'contractEnd', label: 'Contract End Date', type: 'date', section: 'Employment' },
  { key: 'department', label: 'Department', section: 'Employment' },
  { key: 'licenceNo', label: 'Driving Licence Number', section: 'Licence', required: true },
  { key: 'licenceClass', label: 'Licence Class', section: 'Licence' },
  { key: 'licenceAuthority', label: 'Issuing Authority', section: 'Licence' },
  { key: 'licenceIssue', label: 'Licence Issue Date', type: 'date', section: 'Licence' },
  { key: 'licenceExpiry', label: 'Licence Expiry Date', type: 'date', section: 'Licence', required: true },
  { key: 'badgeNo', label: 'Badge Number', section: 'Licence' },
  { key: 'badgeExpiry', label: 'Badge Expiry', type: 'date', section: 'Licence' },
  { key: 'availability', label: 'Availability Status', type: 'select', options: ['Available', 'On Duty', 'On Leave', 'Suspended', 'Inactive'], section: 'Status & Assignment' },
  { key: 'verification', label: 'Verification Status', type: 'select', options: ['Pending', 'Verified', 'Rejected'], section: 'Status & Assignment' },
  { key: 'assignedBus', label: 'Assigned Bus (Registration)', section: 'Status & Assignment' },
  { key: 'assignedRoute', label: 'Assigned Route', section: 'Status & Assignment' },
  { key: 'remarks', label: 'Remarks', type: 'textarea', section: 'Status & Assignment' },
]

const bus = (id: string, p: Partial<Bus>): Bus => ({
  id, regNo: '', name: '', image: '', type: 'Bus', make: '', model: '', year: '', capacity: '', category: 'College-owned',
  fuel: 'Diesel', odometer: '', status: 'Active', campus: 'Main Campus', rcNo: '', registrationDate: '',
  insuranceProvider: '', insuranceNo: '', insuranceExpiry: '', fcNo: '', fcExpiry: '', permitType: '',
  permitNo: '', permitExpiry: '', pucNo: '', pucExpiry: '', lastService: '', nextService: '', notes: '', ...p,
} as Bus)

export const SEED_BUSES: Bus[] = [
  bus('BUS-01', { regNo: 'TN30 AB 1234', name: 'Bus 01', image: '/images/buses/bus-01.svg', make: 'Ashok Leyland', model: 'Viking', year: '2022', capacity: '52', odometer: '84210', insuranceProvider: 'Demo Insurance', insuranceNo: 'INS-1001', insuranceExpiry: '2027-02-10', fcNo: 'FC-1001', fcExpiry: '2027-01-18', permitType: 'College', permitNo: 'PER-1001', permitExpiry: '2027-03-01', pucNo: 'PUC-1001', pucExpiry: '2027-01-05', lastService: '2026-11-20', nextService: '2027-01-20' }),
  bus('BUS-02', { regNo: 'TN30 CD 5678', name: 'Bus 02', image: '/images/buses/bus-02.svg', make: 'Tata', model: 'Starbus', year: '2021', capacity: '48', odometer: '96740', status: 'Under Maintenance', insuranceExpiry: '2026-12-30', fcExpiry: '2027-02-14', permitExpiry: '2027-04-01', pucExpiry: '2026-12-28', lastService: '2026-12-22', nextService: '2027-02-22', notes: 'Brake inspection in workshop.' }),
  bus('BUS-03', { regNo: 'TN30 EF 9012', name: 'Bus 03', image: '/images/buses/bus-03.svg', make: 'Ashok Leyland', model: 'Cheetah', year: '2023', capacity: '40', odometer: '45120', insuranceExpiry: '2027-06-01', fcExpiry: '2027-05-01', permitExpiry: '2027-06-01', pucExpiry: '2027-02-01' }),
  bus('BUS-04', { regNo: 'TN30 GH 3456', name: 'Bus 04', image: '/images/buses/bus-04.svg', make: 'Eicher', model: 'Skyline', year: '2020', capacity: '45', odometer: '112300', status: 'Inactive', insuranceExpiry: '2026-11-15', fcExpiry: '2026-12-01', permitExpiry: '2027-01-15', pucExpiry: '2026-10-20' }),
  bus('BUS-05', { regNo: 'TN30 JK 7890', name: 'Bus 05', image: '/images/buses/bus-05.svg', make: 'Tata', model: 'Ultra', year: '2024', capacity: '52', odometer: '18900', insuranceExpiry: '2027-09-01', fcExpiry: '2027-08-01', permitExpiry: '2027-09-01', pucExpiry: '2027-03-01' }),
  bus('BUS-06', { regNo: 'TN30 LM 2345', name: 'Bus 06', image: '/images/buses/bus-06.svg', type: 'Mini Bus', make: 'Force', model: 'Traveller', year: '2022', capacity: '26', odometer: '62340', category: 'Leased', insuranceExpiry: '2027-01-12', fcExpiry: '2027-01-25', permitExpiry: '2027-02-01', pucExpiry: '2027-01-08' }),
  bus('VAN-01', { regNo: 'TN30 NP 6789', name: 'Staff Van', image: '/images/buses/van-01.svg', type: 'Van', make: 'Force', model: 'Traveller', year: '2023', capacity: '17', odometer: '31120', category: 'Leased', insuranceExpiry: '2027-06-15', fcExpiry: '2027-05-15', permitExpiry: '2027-06-15', pucExpiry: '2027-02-15' }),
  bus('BUS-07', { regNo: 'TN30 QR 1122', name: 'Bus 07', image: '/images/buses/bus-07.svg', make: 'Ashok Leyland', model: 'Viking', year: '2019', capacity: '52', odometer: '148750', status: 'Accident Hold', insuranceExpiry: '2027-04-01', fcExpiry: '2026-12-20', permitExpiry: '2027-04-01', pucExpiry: '2026-12-10', notes: 'Awaiting insurance survey.' }),
]

const driver = (n: number, p: Partial<Driver>): Driver => ({
  id: `DRV-000${n}`, code: `DRV-000${n}`, name: '', photo: `/images/drivers/driver-${n}.svg`, email: `driver${n}@college.edu`, mobile: '', alternate: '',
  address: '', emergencyName: '', emergencyNumber: '', emergencyRelation: '', category: 'Permanent',
  joiningDate: '', contractEnd: '', department: 'Transport', licenceNo: '', licenceClass: 'HMV',
  licenceAuthority: 'RTO Salem', licenceIssue: '', licenceExpiry: '', badgeNo: '', badgeExpiry: '',
  availability: 'Available', verification: 'Verified', assignedBus: '', assignedRoute: '', remarks: '', ...p,
} as Driver)

export const SEED_DRIVERS: Driver[] = [
  driver(1, { name: 'R. Kumar', mobile: '9000000001', emergencyName: 'Demo Contact', emergencyNumber: '9000000011', emergencyRelation: 'Spouse', joiningDate: '2021-06-01', licenceNo: 'TN30 20210000001', licenceExpiry: '2027-07-15', badgeNo: 'BDG-001', badgeExpiry: '2027-07-15', availability: 'On Duty', assignedBus: 'TN30 AB 1234', assignedRoute: 'Salem North' }),
  driver(2, { name: 'S. Raj', mobile: '9000000002', joiningDate: '2020-01-10', licenceNo: 'TN30 20200000002', licenceExpiry: '2027-01-20', badgeNo: 'BDG-002', badgeExpiry: '2027-01-20', assignedBus: 'TN30 CD 5678', assignedRoute: 'Attur Route' }),
  driver(3, { name: 'M. Arun', mobile: '9000000003', category: 'Contract', joiningDate: '2024-07-01', contractEnd: '2027-06-30', licenceNo: 'TN30 20240000003', licenceExpiry: '2028-03-01', assignedBus: 'TN30 EF 9012', assignedRoute: 'Salem South' }),
  driver(4, { name: 'P. Velu', mobile: '9000000004', joiningDate: '2019-05-15', licenceNo: 'TN30 20190000004', licenceExpiry: '2026-12-28', availability: 'On Leave', assignedBus: 'TN30 JK 7890', assignedRoute: 'Omalur Route' }),
  driver(5, { name: 'K. Mani', mobile: '9000000005', category: 'Outsourced', joiningDate: '2025-01-05', contractEnd: '2026-12-31', licenceNo: 'TN30 20250000005', licenceExpiry: '2028-06-01', verification: 'Pending', assignedBus: 'TN30 LM 2345', assignedRoute: 'Staff Transport' }),
  driver(6, { name: 'D. Selvam', mobile: '9000000006', joiningDate: '2022-09-01', licenceNo: 'TN30 20220000006', licenceExpiry: '2027-11-01', availability: 'Inactive', remarks: 'Reliever driver.' }),
]

export const SEED_COMPLAINTS: Complaint[] = [
  { id: 'CMP-0001', driverId: 'DRV-0001', driverName: 'R. Kumar', category: 'Vehicle', priority: 'High', bus: 'TN30 AB 1234', description: 'AC cooling is weak on the morning trip. Please check before summer schedule.', status: 'Open', reply: '', createdAt: '2026-12-22' },
  { id: 'CMP-0002', driverId: 'DRV-0002', driverName: 'S. Raj', category: 'Vehicle', priority: 'Critical', bus: 'TN30 CD 5678', description: 'Brake pedal feels soft. Bus sent to workshop for inspection.', status: 'In Progress', reply: 'Workshop inspection booked. Do not dispatch until cleared.', createdAt: '2026-12-23' },
  { id: 'CMP-0003', driverId: 'DRV-0003', driverName: 'M. Arun', category: 'Route', priority: 'Normal', bus: 'TN30 EF 9012', description: 'Road work near the second stop is delaying the route by 10 minutes.', status: 'Resolved', reply: 'Departure moved 10 minutes earlier until road work ends.', createdAt: '2026-12-20' },
]
