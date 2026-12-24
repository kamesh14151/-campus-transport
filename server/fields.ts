// Column lists mirroring docx §4.1 (Vehicle) and §4.2 (Driver Profile).
export const VEHICLE_FIELDS = [
  'regNo','name','image','type','make','model','year','capacity','category','fuel','odometer','status','campus',
  'rcNo','registrationDate','insuranceProvider','insuranceNo','insuranceExpiry','fcNo','fcExpiry',
  'permitType','permitNo','permitExpiry','pucNo','pucExpiry','lastService','nextService','notes',
] as const
export const DRIVER_FIELDS = [
  'code','name','photo','email','mobile','alternate','address','emergencyName','emergencyNumber','emergencyRelation',
  'category','joiningDate','contractEnd','department','licenceNo','licenceClass','licenceAuthority',
  'licenceIssue','licenceExpiry','badgeNo','badgeExpiry','availability','verification','assignedBus',
  'assignedRoute','remarks',
] as const
